import { NextResponse, type NextRequest } from "next/server";
import { ACTIVE_COMPANY_COOKIE, AuthError, requireApiSession } from "@/lib/auth/session";
import { uuidSchema } from "@/lib/validators/workflows";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = uuidSchema.safeParse(body?.company_id);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", message: "Valid company_id is required" },
        { status: 400 }
      );
    }

    const session = await requireApiSession(parsed.data);
    const response = NextResponse.json(
      { ok: true, activeCompany: session.activeCompany },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );

    response.cookies.set(ACTIVE_COMPANY_COOKIE, session.activeCompany.id, {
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
    return NextResponse.json(
      { ok: false, error: "INTERNAL_ERROR", message: "Unable to switch company" },
      { status: 500 }
    );
  }
}
