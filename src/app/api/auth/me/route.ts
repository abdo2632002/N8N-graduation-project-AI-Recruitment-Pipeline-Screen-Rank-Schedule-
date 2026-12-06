import { NextResponse } from "next/server";
import { getOptionalSession } from "@/lib/auth/session";
import { getConfigStatus } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getOptionalSession();
  const cfg = getConfigStatus();
  if (!session) {
    return NextResponse.json(
      { authenticated: false },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    {
      authenticated: true,
      user: session.user,
      companies: session.companies,
      activeCompany: session.activeCompany,
      flags: {
        internalTestsEnabled: cfg.internalTestsEnabled,
        testWebhooksEnabled: cfg.testWebhooksEnabled,
        n8nEditorUrl: cfg.n8nEditorUrl,
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
