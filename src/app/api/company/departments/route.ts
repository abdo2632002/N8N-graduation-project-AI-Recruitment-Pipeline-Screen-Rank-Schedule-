import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AuthError, requireApiSession } from "@/lib/auth/session";
import { isHrOrAdmin } from "@/lib/auth/permissions";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";
import {
  SupabaseAdminConfigError,
  SupabaseAdminError,
  adminInsert,
  adminPatch,
  adminSelect,
} from "@/lib/supabase/admin";

const createDepartmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Department name must be at least 2 characters.")
    .max(80, "Department name must be 80 characters or fewer."),
  managerUserId: z.string().uuid().nullable().optional(),
});

const updateDepartmentSchema = z.object({
  departmentId: z.string().uuid(),
  managerUserId: z.string().uuid().nullable(),
});

const NO_MANAGER_NOTE =
  "No manager set: interviews in this department cannot be scheduled until a manager is assigned, because WF-05 uses the department manager as the interviewer.";

async function memberName(companyId: string, userId: string): Promise<string | null> {
  const rows = await adminSelect<{ full_name: string | null }>(
    "profiles",
    `id=eq.${userId}&select=full_name&limit=1`,
    { schema: "operational" }
  );
  void companyId;
  return rows[0]?.full_name ?? null;
}

async function activeMemberExists(companyId: string, userId: string): Promise<boolean> {
  const rows = await adminSelect<{ id: string }>(
    "company_members",
    `company_id=eq.${companyId}&user_id=eq.${userId}&is_active=eq.true&select=id&limit=1`,
    { schema: "operational" }
  );
  return rows.length > 0;
}

export async function POST(request: NextRequest) {
  try {
    // 1) Caller and company come ONLY from the server-verified session.
    const session = await requireApiSession();
    const companyId = session.activeCompany.id;

    if (!isHrOrAdmin(session.activeCompany.role)) {
      return NextResponse.json(
        {
          ok: false,
          error: "FORBIDDEN",
          message: "Only a Company Admin or HR Manager can add departments.",
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = createDepartmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "INVALID_INPUT",
          message: parsed.error.issues[0]?.message || "Invalid department name.",
        },
        { status: 400 }
      );
    }

    const name = parsed.data.name;
    const managerUserId = parsed.data.managerUserId ?? null;

    // 2) The manager must be an active member of this company (composite FK).
    if (managerUserId && !(await activeMemberExists(companyId, managerUserId))) {
      return NextResponse.json(
        {
          ok: false,
          error: "INVALID_MANAGER",
          message: "The selected manager is not an active member of this company.",
        },
        { status: 400 }
      );
    }

    // 3) Duplicate names are per company (uq_departments_company_name); catch
    //    case variants too so the select does not end up with two "Marketing".
    const existing = await adminSelect<{ id: string }>(
      "departments",
      `company_id=eq.${companyId}&name=ilike.${encodeURIComponent(name)}&select=id&limit=1`,
      { schema: "operational" }
    );
    if (existing.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "DEPARTMENT_EXISTS",
          message: `"${name}" already exists in ${session.activeCompany.name}.`,
        },
        { status: 409 }
      );
    }

    // 4) Insert for the caller's active company.
    const inserted = await adminInsert<
      Array<{ id: string; name: string; manager_user_id: string | null }>
    >(
      "departments",
      { company_id: companyId, name, is_active: true, manager_user_id: managerUserId },
      { schema: "operational" }
    );
    const row = Array.isArray(inserted) ? inserted[0] : null;
    if (!row?.id) {
      return NextResponse.json(
        {
          ok: false,
          error: "DEPARTMENT_INSERT_FAILED",
          message: "The department was not created.",
        },
        { status: 502 }
      );
    }

    const managerName = row.manager_user_id
      ? await memberName(companyId, row.manager_user_id)
      : null;

    return NextResponse.json(
      {
        ok: true,
        companyId,
        companyName: session.activeCompany.name,
        department: {
          id: row.id,
          name: row.name,
          manager_user_id: row.manager_user_id,
          manager_name: managerName,
        },
        note: row.manager_user_id ? null : NO_MANAGER_NOTE,
        message: row.manager_user_id
          ? `"${row.name}" was added to ${session.activeCompany.name}. Interviews in it will use ${
              managerName || "its manager"
            } as the interviewer.`
          : `"${row.name}" was added to ${session.activeCompany.name}, without a manager. ${NO_MANAGER_NOTE}`,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleError(err, "Create department error", "CREATE_DEPARTMENT_FAILED");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireApiSession();
    const companyId = session.activeCompany.id;

    if (!isHrOrAdmin(session.activeCompany.role)) {
      return NextResponse.json(
        {
          ok: false,
          error: "FORBIDDEN",
          message: "Only a Company Admin or HR Manager can change a department manager.",
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateDepartmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "INVALID_INPUT",
          message: parsed.error.issues[0]?.message || "Invalid department update.",
        },
        { status: 400 }
      );
    }

    const { departmentId, managerUserId } = parsed.data;

    // The department must belong to the caller's active company.
    const owned = await adminSelect<{ id: string; name: string }>(
      "departments",
      `id=eq.${departmentId}&company_id=eq.${companyId}&select=id,name&limit=1`,
      { schema: "operational" }
    );
    if (owned.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "NOT_FOUND",
          message: "Department not found in the active company.",
        },
        { status: 404 }
      );
    }

    if (managerUserId && !(await activeMemberExists(companyId, managerUserId))) {
      return NextResponse.json(
        {
          ok: false,
          error: "INVALID_MANAGER",
          message: "The selected manager is not an active member of this company.",
        },
        { status: 400 }
      );
    }

    await adminPatch(
      "departments",
      `id=eq.${departmentId}&company_id=eq.${companyId}`,
      { manager_user_id: managerUserId },
      { schema: "operational" }
    );

    const managerName = managerUserId ? await memberName(companyId, managerUserId) : null;

    return NextResponse.json(
      {
        ok: true,
        department: {
          id: owned[0].id,
          name: owned[0].name,
          manager_user_id: managerUserId,
          manager_name: managerName,
        },
        note: managerUserId ? null : NO_MANAGER_NOTE,
        message: managerUserId
          ? `${owned[0].name} now uses ${managerName || "the selected member"} as the interviewer for WF-05.`
          : `${owned[0].name} has no manager. ${NO_MANAGER_NOTE}`,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return handleError(err, "Update department manager error", "UPDATE_DEPARTMENT_FAILED");
  }
}

function handleError(err: unknown, logLabel: string, fallbackCode: string) {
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
        action: "Set SUPABASE_SERVICE_ROLE_KEY in .env.local and restart the dev server.",
      },
      { status: 503 }
    );
  }
  if (err instanceof SupabaseAdminError) {
    if (err.code === "23505" || err.status === 409) {
      return NextResponse.json(
        {
          ok: false,
          error: "DEPARTMENT_EXISTS",
          message: "A department with that name already exists.",
        },
        { status: 409 }
      );
    }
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
  console.error(logLabel + ":", err instanceof Error ? err.name : "unknown");
  return NextResponse.json(
    { ok: false, error: fallbackCode, message: "Could not save the department." },
    { status: 500 }
  );
}
