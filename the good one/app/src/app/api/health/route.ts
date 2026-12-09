import { NextResponse } from "next/server";
import { getConfigStatus } from "@/lib/config";
import { checkDatabaseHealth } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = getConfigStatus();
  const db = config.databaseUrl
    ? await checkDatabaseHealth()
    : {
        connected: false,
        code: "DATABASE_NOT_CONFIGURED",
        message: "DATABASE_URL is not set in .env.local",
      };

  const coreReady =
    config.supabaseUrl &&
    config.supabasePublishableKey &&
    config.databaseUrl &&
    config.n8nWebhookBaseValid &&
    config.testCompanyIds &&
    db.connected;

  return NextResponse.json(
    {
      ok: coreReady,
      environment: "staging",
      syntheticDataOnly: true,
      timestamp: new Date().toISOString(),
      config: {
        supabaseUrl: config.supabaseUrl,
        supabasePublishableKey: config.supabasePublishableKey,
        databaseUrl: config.databaseUrl,
        pgCaFile: config.pgCaFile,
        n8nWebhookBase: config.n8nWebhookBase,
        n8nWebhookBaseValid: config.n8nWebhookBaseValid,
        n8nInternalAuth: config.n8nInternalAuth,
        n8nPortalAuth: config.n8nPortalAuth,
        testCompanyIds: config.testCompanyIds,
        serviceRoleKey: config.serviceRoleKey,
        internalTestsEnabled: config.internalTestsEnabled,
        testWebhooksEnabled: config.testWebhooksEnabled,
      },
      database: db,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
