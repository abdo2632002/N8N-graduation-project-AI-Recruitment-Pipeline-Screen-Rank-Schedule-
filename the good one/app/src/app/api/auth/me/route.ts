import { NextResponse } from "next/server";
import { getOptionalSession, requireApiSessionForOnboarding, AuthError } from "@/lib/auth/session";
import { getConfigStatus } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = getConfigStatus();
  const session = await getOptionalSession();

  if (session) {
    return NextResponse.json(
      {
        authenticated: true,
        onboardingRequired: false,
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

  // A signed-in Supabase user with no active company still needs onboarding.
  try {
    const onboarding = await requireApiSessionForOnboarding();
    return NextResponse.json(
      {
        authenticated: true,
        onboardingRequired: true,
        user: onboarding.user,
        companies: [],
        activeCompany: null,
        flags: {
          internalTestsEnabled: cfg.internalTestsEnabled,
          testWebhooksEnabled: cfg.testWebhooksEnabled,
          n8nEditorUrl: cfg.n8nEditorUrl,
        },
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { authenticated: false },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json(
      { authenticated: false },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
}
