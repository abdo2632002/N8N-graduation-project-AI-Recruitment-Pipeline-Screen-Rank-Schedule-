import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/auth/supabase";
import { ACTIVE_COMPANY_COOKIE } from "@/lib/auth/session";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // Clear cookies regardless
  }

  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
  response.cookies.delete(ACTIVE_COMPANY_COOKIE);
  return response;
}
