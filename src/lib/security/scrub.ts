const SENSITIVE_KEY_RE =
  /token|password|passwd|authorization|api[-_]?key|secret|cookie|private[-_]?key|smtp|credential|connection[-_]?string/i;

const JWT_RE = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const HEX64_RE = /\b[a-f0-9]{64}\b/gi;
const SUPABASE_SECRET_RE = /sb_secret_[A-Za-z0-9_-]+/g;
const PG_CONN_RE = /postgres(?:ql)?:\/\/[^\s"'`]+/gi;

export function scrubSensitiveData(value: unknown, depth = 0): unknown {
  if (depth > 12) return "[truncated]";
  if (Array.isArray(value)) {
    return value.map((item) => scrubSensitiveData(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(key)) {
        out[key] = "[redacted]";
      } else {
        out[key] = scrubSensitiveData(val, depth + 1);
      }
    }
    return out;
  }
  if (typeof value === "string") {
    return value
      .replace(JWT_RE, "[redacted JWT]")
      .replace(HEX64_RE, "[redacted token]")
      .replace(SUPABASE_SECRET_RE, "[redacted key]")
      .replace(PG_CONN_RE, "[redacted connection string]");
  }
  return value;
}

export function sanitizeErrorMessage(codeOrMessage: string): string {
  const scrubbed = String(scrubSensitiveData(codeOrMessage));
  return scrubbed.length > 300 ? scrubbed.slice(0, 300) + "…" : scrubbed;
}
