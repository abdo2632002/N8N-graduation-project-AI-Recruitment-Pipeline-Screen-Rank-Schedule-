import { getServerConfig } from "@/lib/config";

/**
 * Server-only Supabase admin access.
 *
 * These helpers MUST only be imported from Route Handlers / Server Actions.
 * They use SUPABASE_SERVICE_ROLE_KEY which bypasses RLS and is never sent to
 * the browser. Secret values are never logged or returned to clients.
 */

export class SupabaseAdminConfigError extends Error {
  status = 503;
  code = "ONBOARDING_NOT_CONFIGURED";
  constructor(message: string) {
    super(message);
  }
}

export class SupabaseAdminError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function resolveAdminConfig() {
  const cfg = getServerConfig();
  if (!cfg.supabaseUrl) {
    throw new SupabaseAdminConfigError(
      "Supabase URL is not configured (NEXT_PUBLIC_SUPABASE_URL)."
    );
  }
  if (!cfg.serviceRoleKey) {
    throw new SupabaseAdminConfigError(
      "Company onboarding requires SUPABASE_SERVICE_ROLE_KEY. Add it to .env.local (server-only) and restart the dev server."
    );
  }
  return { url: cfg.supabaseUrl, key: cfg.serviceRoleKey };
}

async function adminFetch(path: string, init: RequestInit): Promise<Response> {
  const { url, key } = resolveAdminConfig();
  const res = await fetch(`${url}${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(20_000),
  });
  return res;
}

function extractErrorCode(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    const raw = String(b.message || b.error_description || b.error || "");
    const match = raw.match(/[A-Z][A-Z0-9_]{2,}/);
    if (match) return match[0];
  }
  return fallback;
}

export async function adminRpc<T = unknown>(
  fn: string,
  args: Record<string, unknown>
): Promise<T> {
  const res = await adminFetch(`/rest/v1/rpc/${fn}`, {
    method: "POST",
    body: JSON.stringify(args),
  });
  const text = await res.text();
  const parsed = text ? safeJson(text) : null;
  if (!res.ok) {
    const code = extractErrorCode(parsed, `RPC_${res.status}`);
    throw new SupabaseAdminError(
      res.status === 401 || res.status === 403 ? 503 : res.status,
      code,
      `Server RPC ${fn} failed (HTTP ${res.status}).`
    );
  }
  return parsed as T;
}

export async function adminSelect<T = unknown>(
  table: string,
  query: string,
  options: { schema?: string } = {}
): Promise<T[]> {
  const headers: Record<string, string> = {};
  if (options.schema && options.schema !== "public") {
    headers["Accept-Profile"] = options.schema;
  }
  const res = await adminFetch(`/rest/v1/${table}?${query}`, {
    method: "GET",
    headers,
  });
  const text = await res.text();
  const parsed = text ? safeJson(text) : [];
  if (!res.ok) {
    const code = extractErrorCode(parsed, `SELECT_${res.status}`);
    throw new SupabaseAdminError(
      res.status === 401 || res.status === 403 ? 503 : res.status,
      code,
      `Server select from ${table} failed (HTTP ${res.status}).`
    );
  }
  return Array.isArray(parsed) ? (parsed as T[]) : [];
}

export interface AdminAuthUser {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
}

/** List Supabase Auth users via the service-role Admin API (paginated). */
export async function adminListAuthUsers(): Promise<AdminAuthUser[]> {
  const all: AdminAuthUser[] = [];
  const perPage = 1000;
  for (let page = 1; page <= 10; page += 1) {
    const res = await adminFetch(
      `/auth/v1/admin/users?page=${page}&per_page=${perPage}`,
      { method: "GET" }
    );
    const text = await res.text();
    const parsed = text ? safeJson(text) : null;
    if (!res.ok) {
      const code = extractErrorCode(parsed, `AUTH_LIST_${res.status}`);
      throw new SupabaseAdminError(
        res.status === 401 || res.status === 403 ? 503 : res.status,
        code,
        `Server auth user list failed (HTTP ${res.status}).`
      );
    }
    const batch: AdminAuthUser[] = Array.isArray(parsed)
      ? (parsed as AdminAuthUser[])
      : ((parsed as { users?: AdminAuthUser[] })?.users ?? []);
    all.push(...batch);
    if (batch.length < perPage) break;
  }
  return all;
}

/** Create a confirmed Auth user via the service-role Admin API. */
export async function adminCreateAuthUser(input: {
  email: string;
  password: string;
}): Promise<AdminAuthUser> {
  const res = await adminFetch(`/auth/v1/admin/users`, {
    method: "POST",
    body: JSON.stringify({
      email: input.email.toLowerCase(),
      password: input.password,
      email_confirm: true,
    }),
  });
  const text = await res.text();
  const parsed = text ? safeJson(text) : null;
  if (!res.ok) {
    const code = extractErrorCode(parsed, `AUTH_CREATE_${res.status}`);
    throw new SupabaseAdminError(
      res.status === 401 || res.status === 403 ? 503 : res.status,
      code,
      `Server auth user create failed (HTTP ${res.status}).`
    );
  }
  return parsed as AdminAuthUser;
}

/** Update an existing Auth user's password via the service-role Admin API. */
export async function adminUpdateAuthUserPassword(
  userId: string,
  password: string
): Promise<void> {
  const res = await adminFetch(`/auth/v1/admin/users/${userId}`, {
    method: "PUT",
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    const text = await res.text();
    const parsed = text ? safeJson(text) : null;
    const code = extractErrorCode(parsed, `AUTH_PASSWORD_${res.status}`);
    throw new SupabaseAdminError(
      res.status === 401 || res.status === 403 ? 503 : res.status,
      code,
      `Server auth password update failed (HTTP ${res.status}).`
    );
  }
}

export async function adminInsert<T = unknown>(
  table: string,
  row: Record<string, unknown>,
  options: { schema?: string } = {}
): Promise<T> {
  const headers: Record<string, string> = { Prefer: "return=representation" };
  if (options.schema && options.schema !== "public") {
    headers["Content-Profile"] = options.schema;
    headers["Accept-Profile"] = options.schema;
  }
  const res = await adminFetch(`/rest/v1/${table}`, {
    method: "POST",
    headers,
    body: JSON.stringify(row),
  });
  const text = await res.text();
  const parsed = text ? safeJson(text) : null;
  if (!res.ok) {
    const code = extractErrorCode(parsed, `INSERT_${res.status}`);
    throw new SupabaseAdminError(
      res.status === 401 || res.status === 403 ? 503 : res.status,
      code,
      `Server insert into ${table} failed (HTTP ${res.status}).`
    );
  }
  return parsed as T;
}

export async function adminPatch(
  table: string,
  filterQuery: string,
  patch: Record<string, unknown>,
  options: { schema?: string } = {}
): Promise<void> {
  const headers: Record<string, string> = { Prefer: "return=minimal" };
  if (options.schema && options.schema !== "public") {
    headers["Content-Profile"] = options.schema;
    headers["Accept-Profile"] = options.schema;
  }
  const res = await adminFetch(`/rest/v1/${table}?${filterQuery}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const text = await res.text();
    const parsed = text ? safeJson(text) : null;
    const code = extractErrorCode(parsed, `PATCH_${res.status}`);
    throw new SupabaseAdminError(
      res.status === 401 || res.status === 403 ? 503 : res.status,
      code,
      `Server update of ${table} failed (HTTP ${res.status}).`
    );
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text.slice(0, 300) };
  }
}
