import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AuthError, requireApiSession } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/permissions";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";
import {
  SupabaseAdminConfigError,
  SupabaseAdminError,
  adminSelect,
  adminUpdateAuthUserPassword,
} from "@/lib/supabase/admin";

// Same rule as the add-member form: 8 to 72 characters.
const setPasswordSchema = z.object({
  password: z.string().min(8).max(72),
});

/**
 * Set a member's password.
 *
 * Admin-only, and the company comes from the verified session, never from the
 * request body. The target must be an active member of that company, which also
 * covers the admin's own account (they are a member of their own company).
 * The password is written through the service-role Auth Admin API; no email or
 * recovery link is sent, and the value is never echoed back.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await context.params;
    const session = await requireApiSession();
    const companyId = session.activeCompany.id;

    if (!isAdmin(session.activeCompany.role)) {
      return NextResponse.json(
        {
          ok: false,
          error: "FORBIDDEN",
          message: "Only a Company Admin of this company can set a member's password.",
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = setPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "INVALID_INPUT",
          message:
            parsed.error.issues[0]?.message ||
            "The new password must be at least 8 characters.",
        },
        { status: 400 }
      );
    }

    // The member must belong to the caller's active company. This is what stops
    // an admin of one company from resetting a user who only belongs to another.
    const membership = await adminSelect<{ id: string; role: string; full_name: string | null }>(
      "company_members",
      `company_id=eq.${companyId}&user_id=eq.${userId}&is_active=eq.true&select=id,role&limit=1`,
      { schema: "operational" }
    );
    if (membership.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "NOT_FOUND",
          message: "That member does not belong to this company.",
        },
        { status: 404 }
      );
    }

    await adminUpdateAuthUserPassword(userId, parsed.data.password);

    const isSelf = userId === session.user.id;
    return NextResponse.json(
      {
        ok: true,
        userId,
        self: isSelf,
        message: isSelf
          ? "Password updated. You sign in with the new password from now on."
          : "Password updated. This member signs in with the new password from now on.",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    if (err instanceof SupabaseAdminConfigError) {
      return NextResponse.json(
        {
          ok: false,
          error: err.code,
          message: err.message,
          action:
            "Set SUPABASE_SERVICE_ROLE_KEY in .env.local and restart the dev server.",
        },
        { status: 503 }
      );
    }
    if (err instanceof SupabaseAdminError) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    if (err instanceof DatabaseConfigError || err instanceof DatabaseQueryError) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    console.error(
      "Set member password error:",
      err instanceof Error ? err.name : "unknown"
    );
    return NextResponse.json(
      {
        ok: false,
        error: "SET_PASSWORD_FAILED",
        message: "Could not set the new password.",
      },
      { status: 500 }
    );
  }
}
