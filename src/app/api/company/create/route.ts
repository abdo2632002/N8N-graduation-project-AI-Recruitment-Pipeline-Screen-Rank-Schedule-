import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AuthError, requireApiSessionForOnboarding } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase";
import { ACTIVE_COMPANY_COOKIE } from "@/lib/auth/session";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";
import {
  SupabaseAdminConfigError,
  SupabaseAdminError,
  adminCreateAuthUser,
  adminInsert,
  adminListAuthUsers,
  adminRpc,
  adminSelect,
} from "@/lib/supabase/admin";

const createCompanySchema = z.object({
  name: z.string().trim().min(1).max(120),
  employeeCount: z.number().int().min(1).max(1000000).nullable().optional(),
  requestId: z.string().uuid().optional(),
  admin: z
    .object({
      fullName: z.string().trim().min(1).max(100),
      email: z.string().trim().email().max(254),
      password: z.string().min(8).max(72),
    })
    .optional(),
  teamMembers: z
    .array(
      z.object({
        fullName: z.string().trim().min(1).max(100),
        email: z.string().trim().email().max(254).nullable().optional(),
        role: z.enum(["hr_manager", "recruiter", "company_admin"]),
      })
    )
    .max(5)
    .optional(),
});

type RpcUuid = string | null;

function uuidFromRpc(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    for (const key of ["id", "company_id", "department_id", "r"]) {
      if (typeof obj[key] === "string") return obj[key] as string;
    }
  }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createCompanySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", message: "Invalid request payload." },
        { status: 400 }
      );
    }

    // 1) Caller identity: the server-verified session, or a new Company Admin
    //    account created from the email + password entered on /company/new.
    let userId: string;
    let newAdminId: string | null = null;
    let session: Awaited<ReturnType<typeof requireApiSessionForOnboarding>> | null =
      null;

    try {
      session = await requireApiSessionForOnboarding();
      userId = session.user.id;
    } catch (authErr) {
      if (!(authErr instanceof AuthError) || authErr.status !== 401) throw authErr;

      const admin = parsed.data.admin;
      if (!admin) {
        return NextResponse.json(
          {
            ok: false,
            error: "UNAUTHORIZED",
            message:
              "Sign in first, or enter the name, email and password for the new Company Admin.",
          },
          { status: 401 }
        );
      }

      const email = admin.email.toLowerCase();
      const authUsers = await adminListAuthUsers();
      if (authUsers.some((u) => (u.email || "").toLowerCase() === email)) {
        return NextResponse.json(
          {
            ok: false,
            error: "EMAIL_EXISTS",
            message:
              "An account already exists for this email. Sign in first, then create the company from inside your session.",
          },
          { status: 409 }
        );
      }

      const created = await adminCreateAuthUser({ email, password: admin.password });
      if (!created?.id) {
        return NextResponse.json(
          {
            ok: false,
            error: "AUTH_USER_CREATE_FAILED",
            message: "Supabase Auth did not return a user id for the new admin.",
          },
          { status: 502 }
        );
      }
      userId = created.id;
      newAdminId = created.id;

      // Sign the brand-new admin in so the browser lands inside the app.
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signInWithPassword({ email, password: admin.password });
    }

    const { name, employeeCount, teamMembers = [] } = parsed.data;

    // Idempotency: prefer an explicit request id, otherwise a per-request UUID.
    const headerKey = request.headers.get("idempotency-key");
    const requestId =
      parsed.data.requestId ||
      (headerKey && /^[0-9a-f-]{36}$/i.test(headerKey) ? headerKey : undefined) ||
      randomUUID();

    // 2) Company creation via the existing server-only RPC.
    const created = await adminRpc<RpcUuid>("smarthire_create_company", {
      p_owner: userId,
      p_request_id: requestId,
      p_name: name,
      p_employee_count: employeeCount ?? null,
    });

    const companyId = uuidFromRpc(created);
    if (!companyId) {
      return NextResponse.json(
        {
          ok: false,
          error: "CREATE_COMPANY_FAILED",
          message:
            "smarthire_create_company returned no company id. Verify the RPC and SUPABASE_SERVICE_ROLE_KEY.",
        },
        { status: 502 }
      );
    }

    // 2b) Profile display name for a brand-new admin account.
    if (newAdminId) {
      try {
        await adminInsert(
          "profiles",
          {
            id: newAdminId,
            full_name: parsed.data.admin?.fullName || null,
          },
          { schema: "operational" }
        );
      } catch {
        // The membership created by smarthire_create_company is what grants access.
      }
    }

    // 3) Invitations via the existing server-only RPC.
    const warnings: string[] = [];
    for (const member of teamMembers) {
      if (!member.email) continue;
      try {
        await adminRpc<RpcUuid>("smarthire_invite_member", {
          p_actor: userId,
          p_company: companyId,
          p_full_name: member.fullName,
          p_email: member.email.toLowerCase(),
          p_role: member.role,
        });
      } catch (inviteErr) {
        const msg =
          inviteErr instanceof SupabaseAdminError
            ? `${member.email}: ${inviteErr.code}`
            : `${member.email}: invite failed`;
        warnings.push(msg);
      }
    }

    // 4) Prepare a demo department for the first requisition.
    // No department RPC exists, so insert through the service-role REST API
    // using the exposed `operational` schema. Idempotent by name+company.
    let demoDepartmentId: string | null = null;
    try {
      const existing = await adminSelect<{ id: string }>(
        "departments",
        `company_id=eq.${companyId}&name=eq.${encodeURIComponent(
          "Engineering"
        )}&select=id&limit=1`,
        { schema: "operational" }
      );
      if (existing.length > 0) {
        demoDepartmentId = existing[0].id;
      } else {
        const rows = await adminInsert<Array<{ id: string }>>(
          "departments",
          {
            company_id: companyId,
            name: "Engineering",
            description: "Demo department created during onboarding.",
            is_active: true,
          },
          { schema: "operational" }
        );
        demoDepartmentId = rows?.[0]?.id ?? null;
      }
    } catch (deptErr) {
      const msg =
        deptErr instanceof SupabaseAdminError
          ? deptErr.code
          : "DEMO_DEPARTMENT_FAILED";
      warnings.push(`demo department: ${msg}`);
    }

    // 5) Set the active company so the switcher shows the real membership.
    const response = NextResponse.json(
      {
        ok: true,
        companyId,
        demoDepartmentId,
        redirectTo: "/dashboard",
        companyName: name,
        warnings,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );

    response.cookies.set(ACTIVE_COMPANY_COOKIE, companyId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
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
            "Set SUPABASE_SERVICE_ROLE_KEY in .env.local (Supabase Dashboard → Project Settings → API → service_role secret) and restart the dev server. Never commit this value.",
        },
        { status: 503 }
      );
    }
    if (err instanceof SupabaseAdminError) {
      return NextResponse.json(
        {
          ok: false,
          error: err.code,
          message: err.message,
          action:
            "Ensure public.smarthire_create_company/smarthire_invite_member are executable by the service role, and .env.local has a valid SUPABASE_SERVICE_ROLE_KEY.",
        },
        { status: err.status }
      );
    }
    if (err instanceof DatabaseConfigError || err instanceof DatabaseQueryError) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { ok: false, error: "VALIDATION_ERROR", message: err.errors[0].message },
        { status: 400 }
      );
    }
    console.error("Company creation error:", err instanceof Error ? err.name : "unknown");
    return NextResponse.json(
      { ok: false, error: "CREATE_COMPANY_FAILED", message: "Failed to create company" },
      { status: 500 }
    );
  }
}
