import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool, types, type QueryResult, type QueryResultRow } from "pg";
import { getServerConfig } from "@/lib/config";

// Keep date/timestamp columns as clean strings so RSC serialization & ISO handling stay deterministic
types.setTypeParser(1082, (v) => v); // date
types.setTypeParser(1114, (v) => v); // timestamp without time zone
types.setTypeParser(1184, (v) => v); // timestamptz

export class DatabaseConfigError extends Error {
  status = 503;
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export class DatabaseQueryError extends Error {
  status = 502;
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const globalForPg = globalThis as unknown as {
  __smarthirePool?: Pool;
  __smarthirePoolKey?: string;
};

function resolveCaCertificate(caFile: string): string {
  const resolved = path.isAbsolute(caFile)
    ? caFile
    : path.resolve(process.cwd(), caFile);
  try {
    const content = readFileSync(resolved, "utf8");
    if (!content.includes("BEGIN CERTIFICATE")) {
      throw new DatabaseConfigError(
        "INVALID_CA_CERT",
        `CA file at ${caFile} does not appear to be a valid PEM certificate`
      );
    }
    return content;
  } catch (err) {
    if (err instanceof DatabaseConfigError) throw err;
    throw new DatabaseConfigError(
      "MISSING_CA_CERT",
      `Unable to read PG_CA_FILE (${caFile}). Place the official Supabase CA certificate at that path.`
    );
  }
}

export function getDbPool(): Pool {
  const cfg = getServerConfig();
  if (!cfg.databaseUrl) {
    throw new DatabaseConfigError(
      "DATABASE_NOT_CONFIGURED",
      "DATABASE_URL is not configured in .env.local"
    );
  }

  const poolKey = `${cfg.databaseUrl}|${cfg.pgCaFile}`;
  if (globalForPg.__smarthirePool && globalForPg.__smarthirePoolKey === poolKey) {
    return globalForPg.__smarthirePool;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(cfg.databaseUrl);
  } catch {
    throw new DatabaseConfigError(
      "INVALID_DATABASE_URL",
      "DATABASE_URL is not a valid PostgreSQL connection URL"
    );
  }

  // Enforce strict TLS verification; never allow sslmode=disable/no-verify via URL params
  parsedUrl.searchParams.delete("sslmode");
  parsedUrl.searchParams.delete("sslcert");
  parsedUrl.searchParams.delete("sslkey");
  parsedUrl.searchParams.delete("sslrootcert");

  const ssl: { rejectUnauthorized: true; ca?: string } = {
    rejectUnauthorized: true,
  };
  if (cfg.pgCaFile) {
    ssl.ca = resolveCaCertificate(cfg.pgCaFile);
  }

  const pool = new Pool({
    connectionString: parsedUrl.toString(),
    ssl,
    max: 6,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 12_000,
  });

  pool.on("error", (err: Error & { code?: string }) => {
    console.error("SmartHire DB pool error:", err.code || err.name);
  });

  globalForPg.__smarthirePool = pool;
  globalForPg.__smarthirePoolKey = poolKey;
  return pool;
}

/**
 * Execute a parameterized, strictly read-only SQL SELECT query.
 * Mutations MUST go through the allowlisted n8n webhooks.
 */
export async function readQuery<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const trimmed = sql.trim().toLowerCase();
  if (!trimmed.startsWith("select ") && !trimmed.startsWith("with ")) {
    throw new DatabaseQueryError(
      "READ_ONLY_VIOLATION",
      "Direct database mutations are forbidden; use n8n workflows."
    );
  }

  const pool = getDbPool();
  try {
    const res: QueryResult<T> = await pool.query<T>(sql, params);
    return res.rows;
  } catch (err) {
    const pgErr = err as Error & { code?: string };
    const code = pgErr.code || "CONNECTION_ERROR";
    console.error("SmartHire DB read error:", code);
    throw new DatabaseQueryError(
      code,
      code === "28P01"
        ? "Database authentication failed (28P01). Verify DATABASE_URL password."
        : code === "SELF_SIGNED_CERT_IN_CHAIN"
        ? "TLS certificate verification failed (SELF_SIGNED_CERT_IN_CHAIN). Configure PG_CA_FILE."
        : `Database read failed (${code})`
    );
  }
}

export async function checkDatabaseHealth(): Promise<{
  connected: boolean;
  code: string | null;
  message: string;
}> {
  try {
    await readQuery<{ ok: number }>("SELECT 1 AS ok");
    return { connected: true, code: null, message: "Connected with TLS CA verification" };
  } catch (err) {
    if (err instanceof DatabaseConfigError || err instanceof DatabaseQueryError) {
      return { connected: false, code: err.code, message: err.message };
    }
    return {
      connected: false,
      code: "UNKNOWN",
      message: "Database connection unavailable",
    };
  }
}
