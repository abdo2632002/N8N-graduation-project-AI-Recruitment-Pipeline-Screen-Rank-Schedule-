import Link from "next/link";
import { CheckCircle2, XCircle, AlertTriangle, ShieldCheck } from "lucide-react";
import { getConfigStatus } from "@/lib/config";
import { checkDatabaseHealth } from "@/lib/db/pool";
import { PublicHeader } from "@/components/layout/PublicHeader";

export const dynamic = "force-dynamic";

export default async function HealthPage() {
  const cfg = getConfigStatus();
  const db = cfg.databaseUrl
    ? await checkDatabaseHealth()
    : {
        connected: false,
        code: "DATABASE_NOT_CONFIGURED",
        message: "DATABASE_URL is not configured in frontend/.env.local",
      };

  const checks = [
    {
      label: "NEXT_PUBLIC_SUPABASE_URL",
      ok: cfg.supabaseUrl,
      required: true,
      note: "Supabase project base URL",
    },
    {
      label: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      ok: cfg.supabasePublishableKey,
      required: true,
      note: "Public publishable key for Auth",
    },
    {
      label: "DATABASE_URL",
      ok: cfg.databaseUrl,
      required: true,
      note: "Server-only PostgreSQL pooler URL",
    },
    {
      label: "PG_CA_FILE",
      ok: cfg.pgCaFile,
      required: true,
      note: "Official Supabase CA certificate path (TLS verification stays enabled)",
    },
    {
      label: "PostgreSQL Read Connection (TLS + CA)",
      ok: db.connected,
      required: true,
      note: db.message,
    },
    {
      label: "N8N_WEBHOOK_BASE (ends with /webhook)",
      ok: cfg.n8nWebhookBaseValid,
      required: true,
      note: cfg.n8nWebhookBase
        ? "Configured (must point to published /webhook base)"
        : "Missing in .env.local",
    },
    {
      label: "N8N_PORTAL_HEADER_NAME + N8N_PORTAL_KEY",
      ok: cfg.n8nPortalAuth,
      required: true,
      note: "Required server-side for Career Portal applications (WF-02)",
    },
    {
      label: "N8N_INTERNAL_HEADER_NAME + N8N_INTERNAL_KEY",
      ok: cfg.n8nInternalAuth,
      required: true,
      note: "Required server-side for internal workflows (WF-03..WF-13, WF-SVC-01)",
    },
    {
      label: "TEST_COMPANY_IDS",
      ok: cfg.testCompanyIds,
      required: true,
      note: "Configured staging tenant UUID allowlist",
    },
    {
      label: "ENABLE_INTERNAL_TESTS",
      ok: cfg.internalTestsEnabled,
      required: false,
      note: cfg.internalTestsEnabled
        ? "Enabled — ensure staging email/calendar redirection is active"
        : "Disabled by default for staging safety",
    },
    {
      label: "SUPABASE_SERVICE_ROLE_KEY (Optional Storage Reads)",
      ok: cfg.serviceRoleKey,
      required: false,
      note: cfg.serviceRoleKey
        ? "Configured server-side for authorized private bucket downloads"
        : "Optional: document metadata displays without it; downloads require it",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
              System Configuration & Health Check
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Checks environment variable presence and TLS PostgreSQL connectivity
              without leaking any secret values.
            </p>
          </div>
          <Link href="/login" className="btn-primary text-xs">
            Go to Sign In
          </Link>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs font-semibold text-navy-800 dark:border-navy-800 dark:bg-navy-900 dark:text-slate-200">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            Environment Presence Checklist (No Secret Values Exposed)
          </div>
          <ul className="divide-y divide-slate-200 dark:divide-navy-800">
            {checks.map((item) => (
              <li
                key={item.label}
                className="flex items-start justify-between gap-4 px-5 py-3.5"
              >
                <div>
                  <p className="font-mono text-xs font-semibold text-navy-900 dark:text-slate-100">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {item.note}
                  </p>
                </div>
                <span className="shrink-0">
                  {item.ok ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Present
                    </span>
                  ) : item.required ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800 dark:bg-rose-900/40 dark:text-rose-300">
                      <XCircle className="h-3.5 w-3.5" />
                      Missing
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Optional / Off
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
