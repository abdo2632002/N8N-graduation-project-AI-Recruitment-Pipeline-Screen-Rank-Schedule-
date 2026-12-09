const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ServerConfigStatus {
  supabaseUrl: boolean;
  supabasePublishableKey: boolean;
  databaseUrl: boolean;
  pgCaFile: boolean;
  n8nWebhookBase: boolean;
  n8nWebhookBaseValid: boolean;
  n8nInternalAuth: boolean;
  n8nPortalAuth: boolean;
  testCompanyIds: boolean;
  serviceRoleKey: boolean;
  internalTestsEnabled: boolean;
  testWebhooksEnabled: boolean;
  appUrl: string;
  offerSenderEmail: string;
  n8nEditorUrl: string | null;
}

export function isValidUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_RE.test(value.trim());
}

export function normalizeSafeHttpUrl(raw: string | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    const u = new URL(raw.trim());
    if (!["http:", "https:"].includes(u.protocol)) return null;
    if (u.username || u.password || u.search || u.hash) return null;
    return u.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

export function getAllowedCompanyIds(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = env.TEST_COMPANY_IDS || "";
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => UUID_RE.test(s));
}

export function isHeaderNameSafe(name: string | undefined): boolean {
  if (!name) return false;
  const trimmed = name.trim();
  if (!/^[a-zA-Z0-9-]+$/.test(trimmed)) return false;
  const blocked = ["host", "content-type", "content-length", "authorization", "cookie"];
  return !blocked.includes(trimmed.toLowerCase());
}

export function getServerConfig(env: NodeJS.ProcessEnv = process.env) {
  const supabaseUrl = normalizeSafeHttpUrl(
    env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL
  );
  const supabasePublishableKey = (
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    env.SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();
  const databaseUrl = (env.DATABASE_URL || "").trim();
  const pgCaFile = (env.PG_CA_FILE || "").trim();
  const n8nWebhookBase = normalizeSafeHttpUrl(env.N8N_WEBHOOK_BASE);
  const n8nInternalHeaderName = (env.N8N_INTERNAL_HEADER_NAME || "").trim();
  const n8nInternalKey = (env.N8N_INTERNAL_KEY || "").trim();
  const n8nPortalHeaderName = (env.N8N_PORTAL_HEADER_NAME || "").trim();
  const n8nPortalKey = (env.N8N_PORTAL_KEY || "").trim();
  const allowedCompanyIds = getAllowedCompanyIds(env);
  const enableInternalTests = env.ENABLE_INTERNAL_TESTS === "true";
  const enableTestWebhooks = env.ENABLE_TEST_WEBHOOKS === "true";
  const appUrl = normalizeSafeHttpUrl(env.APP_URL) || "http://localhost:3000";
  const offerSenderEmail = (env.OFFER_SENDER_EMAIL || "").trim();
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const n8nEditorUrl = normalizeSafeHttpUrl(env.N8N_EDITOR_URL);

  return {
    supabaseUrl,
    supabasePublishableKey,
    databaseUrl,
    pgCaFile,
    n8nWebhookBase,
    n8nInternalHeaderName,
    n8nInternalKey,
    n8nPortalHeaderName,
    n8nPortalKey,
    allowedCompanyIds,
    enableInternalTests,
    enableTestWebhooks,
    appUrl,
    offerSenderEmail,
    serviceRoleKey,
    n8nEditorUrl,
  };
}

export function getConfigStatus(env: NodeJS.ProcessEnv = process.env): ServerConfigStatus {
  const cfg = getServerConfig(env);
  return {
    supabaseUrl: Boolean(cfg.supabaseUrl),
    supabasePublishableKey: Boolean(cfg.supabasePublishableKey),
    databaseUrl: Boolean(cfg.databaseUrl),
    pgCaFile: Boolean(cfg.pgCaFile),
    n8nWebhookBase: Boolean(cfg.n8nWebhookBase),
    n8nWebhookBaseValid: Boolean(
      cfg.n8nWebhookBase && cfg.n8nWebhookBase.endsWith("/webhook")
    ),
    n8nInternalAuth: Boolean(
      isHeaderNameSafe(cfg.n8nInternalHeaderName) && cfg.n8nInternalKey
    ),
    n8nPortalAuth: Boolean(
      isHeaderNameSafe(cfg.n8nPortalHeaderName) && cfg.n8nPortalKey
    ),
    testCompanyIds: cfg.allowedCompanyIds.length > 0,
    serviceRoleKey: Boolean(cfg.serviceRoleKey),
    internalTestsEnabled: cfg.enableInternalTests,
    testWebhooksEnabled: cfg.enableTestWebhooks,
    appUrl: cfg.appUrl,
    offerSenderEmail: cfg.offerSenderEmail,
    n8nEditorUrl: cfg.n8nEditorUrl,
  };
}

export const STAGING_COMPANIES_META = [
  {
    id: "78ccc173-460a-4014-b0aa-212ce9de2de7",
    name: "NovaTech Egypt",
    note: "Primary staging tenant (3 active members in snapshot)",
  },
  {
    id: "a630db77-7ece-4e0f-b11b-15aaec94dfda",
    name: "Nile Solutions",
    note: "Secondary staging tenant (3 active members in snapshot)",
  },
  {
    id: "b7b3b929-9cda-45b6-bc2e-a3215a913b60",
    name: "Delta Analytics",
    note: "0 active members in last snapshot; requires owner-authorized membership",
  },
] as const;
