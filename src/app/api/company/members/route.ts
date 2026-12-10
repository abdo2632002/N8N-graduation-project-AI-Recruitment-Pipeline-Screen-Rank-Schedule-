import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AuthError, requireApiSession } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/permissions";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";
import {
  SupabaseAdminConfigError,
  SupabaseAdminError,
  adminCreateAuthUser,
  adminInsert,
  adminListAuthUsers,
  adminPatch,
  adminSelect,
} from "@/lib/supabase/admin";

const addMemberSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72),
  role: z.enum([
    "company_admin",
    "hr_manager",
    "recruiter",
    "hiring_manager",
    "interviewer",
  ]),
});

export async function POST(request: NextRequest) {
  try {
    // 1) Caller identity and company come ONLY from the server-verified session.
    const session = await requireApiSession();
    const companyId = session.activeCompany.id;

    if (!isAdmin(session.activeCompany.role)) {
      return NextResponse.json(
        {
          ok: false,
          error: "FORBIDDEN",
          message: "Only a Company Admin of this company can add team members.",
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = addMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "INVALID_INPUT",
          message: parsed.error.issues[0]?.message || "Invalid member details.",
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const fullName = parsed.data.fullName;
    const role = parsed.data.role;

    // 2) Reuse an existing Auth user instead of failing on a duplicate email.
    const authUsers = await adminListAuthUsers();
    const existing = authUsers.find(
      (u) => (u.email || "").toLowerCase() === email
    );

    let userId: string;
    let createdAuthUser = false;

    if (existing) {
      userId = existing.id;
      const alreadyMember = await adminSelect<{ id: string }>(
        "company_members",
        `company_id=eq.${companyId}&user_id=eq.${userId}&select=id&limit=1`,
        { schema: "operational" }
      );
      if (alreadyMember.length > 0) {
        return NextResponse.json(
          {
            ok: false,
            error: "ALREADY_MEMBER",
            message: "That email already belongs to a member of this company.",
          },
          { status: 409 }
        );
      }
    } else {
      const created = await adminCreateAuthUser({
        email,
        password: parsed.data.password,
      });
      if (!created?.id) {
        return NextResponse.json(
          {
            ok: false,
            error: "AUTH_USER_CREATE_FAILED",
            message: "Supabase Auth did not return a user id for the new member.",
          },
          { status: 502 }
        );
      }
      userId = created.id;
      createdAuthUser = true;
    }

    // 3) Membership row for the caller's active company (never a client-supplied id).
    await adminInsert(
      "company_members",
      {
        company_id: companyId,
        user_id: userId,
        role,
        is_active: true,
      },
      { schema: "operational" }
    );

    // 4) Display name in the profile row, so the member list shows a name.
    try {
      const profile = await adminSelect<{ id: string }>(
        "profiles",
        `id=eq.${userId}&select=id&limit=1`,
        { schema: "operational" }
      );
      if (profile.length > 0) {
        await adminPatch(
          "profiles",
          `id=eq.${userId}`,
          { full_name: fullName },
          { schema: "operational" }
        );
      } else {
        await adminInsert(
          "profiles",
          { id: userId, full_name: fullName },
          { schema: "operational" }
        );
      }
    } catch {
      // The membership is what grants access; a missing display name is not fatal.
    }

    return NextResponse.json(
      {
        ok: true,
        userId,
        email,
        fullName,
        role,
        companyId,
        companyName: session.activeCompany.name,
        createdAuthUser,
        message: createdAuthUser
          ? `${fullName} can sign in now with ${email}.`
          : `${fullName} was added to ${session.activeCompany.name}. Their existing password is unchanged.`,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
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
      "Add team member error:",
      err instanceof Error ? err.name : "unknown"
    );
    return NextResponse.json(
      {
        ok: false,
        error: "ADD_MEMBER_FAILED",
        message: "Could not add the team member.",
      },
      { status: 500 }
    );
  }
}
