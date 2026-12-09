import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/auth/supabase";
import { getUserMemberships, getUserProfile } from "@/lib/db/queries";
import { isValidUuid } from "@/lib/config";
import type { OnboardingSession, SessionContext } from "@/types/domain";

export const ACTIVE_COMPANY_COOKIE = "smarthire_company_id";

export class AuthError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function getOptionalSession(): Promise<SessionContext | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user || !isValidUuid(user.id)) {
      return null;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      return null;
    }

    const [memberships, profile] = await Promise.all([
      getUserMemberships(user.id),
      getUserProfile(user.id).catch(() => null),
    ]);

    if (memberships.length === 0) {
      return null;
    }

    const cookieStore = await cookies();
    const requestedCompany = cookieStore.get(ACTIVE_COMPANY_COOKIE)?.value;
    const activeCompany =
      memberships.find((m) => m.id === requestedCompany) || memberships[0];

    return {
      user: {
        id: user.id,
        email: user.email || "",
        fullName: profile?.full_name || null,
      },
      accessToken: session.access_token,
      companies: memberships,
      activeCompany,
    };
  } catch {
    return null;
  }
}

export async function requirePageSession(): Promise<SessionContext> {
  const session = await getOptionalSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireApiSession(
  overrideCompanyId?: string | null
): Promise<SessionContext> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !isValidUuid(user.id)) {
    throw new AuthError(401, "UNAUTHORIZED", "Authentication required");
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new AuthError(401, "UNAUTHORIZED", "Session expired — sign in again");
  }

  const [memberships, profile] = await Promise.all([
    getUserMemberships(user.id),
    getUserProfile(user.id).catch(() => null),
  ]);

  if (memberships.length === 0) {
    throw new AuthError(
      403,
      "NO_COMPANY_MEMBERSHIP",
      "No active company membership found within configured staging scope"
    );
  }

  const cookieStore = await cookies();
  const preferredId =
    overrideCompanyId || cookieStore.get(ACTIVE_COMPANY_COOKIE)?.value;

  let activeCompany = memberships[0];
  if (overrideCompanyId) {
    const matched = memberships.find((m) => m.id === overrideCompanyId);
    if (!matched) {
      throw new AuthError(
        403,
        "FORBIDDEN",
        "Requested company is outside your active memberships"
      );
    }
    activeCompany = matched;
  } else if (preferredId) {
    activeCompany = memberships.find((m) => m.id === preferredId) || memberships[0];
  }

  return {
    user: {
      id: user.id,
      email: user.email || "",
      fullName: profile?.full_name || null,
    },
    accessToken: session.access_token,
    companies: memberships,
    activeCompany,
  };
}

/**
 * Session for onboarding: allows authenticated users WITHOUT company membership.
 * Used for company creation by new users who signed up but don't have a company yet.
 * Returns SessionContext with empty companies array and null activeCompany.
 */
export async function requireApiSessionForOnboarding(): Promise<OnboardingSession> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !isValidUuid(user.id)) {
    throw new AuthError(401, "UNAUTHORIZED", "Authentication required");
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new AuthError(401, "UNAUTHORIZED", "Session expired — sign in again");
  }

  const [memberships, profile] = await Promise.all([
    getUserMemberships(user.id),
    getUserProfile(user.id).catch(() => null),
  ]);

  // For onboarding, we ALLOW zero memberships
  // The user will create a company and become company_admin

  return {
    user: {
      id: user.id,
      email: user.email || "",
      fullName: profile?.full_name || null,
    },
    accessToken: session.access_token,
    companies: memberships, // May be empty
    activeCompany: null,
  };
}
