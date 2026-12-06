import { NextResponse } from "next/server";
import { AuthError, requireApiSession } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/permissions";
import {
  clearDiagnosticsEntries,
  getDiagnosticsEntries,
} from "@/lib/n8n/diagnostics-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireApiSession();
    if (!isAdmin(session.activeCompany.role)) {
      return NextResponse.json(
        { ok: false, error: "FORBIDDEN", message: "Admin role required" },
        { status: 403 }
      );
    }
    const entries = getDiagnosticsEntries(session.activeCompany.id);
    return NextResponse.json(
      { ok: true, entries },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json({ ok: false, error: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const session = await requireApiSession();
    if (!isAdmin(session.activeCompany.role)) {
      return NextResponse.json(
        { ok: false, error: "FORBIDDEN", message: "Admin role required" },
        { status: 403 }
      );
    }
    clearDiagnosticsEntries(session.activeCompany.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json({ ok: false, error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
