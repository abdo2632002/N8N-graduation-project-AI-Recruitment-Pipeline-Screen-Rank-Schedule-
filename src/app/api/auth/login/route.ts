import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/auth/supabase";
import { ACTIVE_COMPANY_COOKIE } from "@/lib/auth/session";
import { getUserMemberships, getUserProfile } from "@/lib/db/queries";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(1024),
  redirect: z.string().max(500).optional(),
});

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const now = Date.now();
    if (rateBuckets.size > 2000) {
      for (const [k, v] of rateBuckets) {
        if (v.resetAt < now) rateBuckets.delete(k);
      }
    }
    let bucket = rateBuckets.get(ip);
    if (!bucket || bucket.resetAt < now) {
      bucket = { count: 0, resetAt: now + 60_000 };
      rateBuckets.set(ip, bucket);
    }
    if (++bucket.count > 30) {
      return NextResponse.json(
        { ok: false, error: "RATE_LIMITED", message: "Too many sign-in attempts. Wait a minute." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", message: "Valid email and password are required." },
        { status: 400 }
      );
    }

    const redirectTo = parsed.data.redirect || "/dashboard";

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error || !data.user || !data.session) {
      return NextResponse.json(
        {
          ok: false,
          error: "INVALID_CREDENTIALS",
          message: "Sign-in failed. Check your staging account email and password.",
        },
        { status: 401 }
      );
    }

    const [companies, profile] = await Promise.all([
      getUserMemberships(data.user.id),
      getUserProfile(data.user.id).catch(() => null),
    ]);

    if (companies.length === 0) {
      // User has no company - redirect to company creation instead of error
      const response = NextResponse.json(
        {
          ok: true,
          user: {
            id: data.user.id,
            email: data.user.email,
            fullName: profile?.full_name || null,
          },
          companies: [],
          activeCompany: null,
          redirectTo: "/company/new",
          onboardingRequired: true,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
      // Don't set active company cookie since they have no companies yet
      return response;
    }

    const activeCompany = companies[0];
    const response = NextResponse.json(
      {
        ok: true,
        user: {
          id: data.user.id,
          email: data.user.email,
          fullName: profile?.full_name || null,
        },
        companies,
        activeCompany,
        redirectTo,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );

    response.cookies.set(ACTIVE_COMPANY_COOKIE, activeCompany.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    if (err instanceof DatabaseConfigError || err instanceof DatabaseQueryError) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        error: "LOGIN_ERROR",
        message:
          err instanceof Error ? err.message : "Unable to complete sign-in",
      },
      { status: 500 }
    );
  }
}
