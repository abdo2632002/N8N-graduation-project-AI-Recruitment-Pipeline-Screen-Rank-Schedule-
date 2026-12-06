import { NextResponse, type NextRequest } from "next/server";
import { AuthError, requireApiSession } from "@/lib/auth/session";
import { globalCompanySearch } from "@/lib/db/queries";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireApiSession();
    const q = (request.nextUrl.searchParams.get("q") || "").trim();
    if (q.length < 2) {
      return NextResponse.json({ jobs: [], candidates: [], applications: [] });
    }
    const results = await globalCompanySearch(session.activeCompany.id, q);
    return NextResponse.json(results, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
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
      { ok: false, error: "INTERNAL_ERROR", message: "Search failed" },
      { status: 500 }
    );
  }
}
