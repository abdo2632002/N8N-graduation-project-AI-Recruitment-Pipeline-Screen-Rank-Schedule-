import { NextResponse, type NextRequest } from "next/server";
import { AuthError, requireApiSession } from "@/lib/auth/session";
import { isHrOrAdmin } from "@/lib/auth/permissions";
import { managementReportSchema } from "@/lib/validators/workflows";
import { getAnalyticsReport } from "@/lib/db/queries";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  // Mitigate spreadsheet formula injection
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireApiSession();
    if (!isHrOrAdmin(session.activeCompany.role)) {
      return NextResponse.json(
        { ok: false, error: "FORBIDDEN", message: "HR Manager or Admin role required" },
        { status: 403 }
      );
    }

    const from = request.nextUrl.searchParams.get("from") || "";
    const to = request.nextUrl.searchParams.get("to") || "";
    const parsed = managementReportSchema.safeParse({ from, to });
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", message: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const report = await getAnalyticsReport(
      session.activeCompany.id,
      parsed.data.from,
      parsed.data.to
    );

    const header = [
      "Application Code",
      "Candidate Name",
      "Job Title",
      "Stage",
      "Status",
      "AI Match Score",
      "Applied At (UTC)",
    ];
    const lines = [
      header.map(escapeCsvCell).join(","),
      ...report.exportRows.map((row) =>
        [
          row.application_code,
          row.candidate_name,
          row.job_title,
          row.stage,
          row.status,
          row.ai_match_score ?? "",
          row.applied_at,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const fileName = `smarthire-applications-${parsed.data.from}-to-${parsed.data.to}.csv`;
    return new NextResponse(lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (
      err instanceof AuthError ||
      err instanceof DatabaseConfigError ||
      err instanceof DatabaseQueryError
    ) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { ok: false, error: "INTERNAL_ERROR", message: "CSV export failed" },
      { status: 500 }
    );
  }
}
