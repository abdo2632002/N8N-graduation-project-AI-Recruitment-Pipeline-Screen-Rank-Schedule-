import type { CompanyRole } from "@/types/domain";

export const ALL_MEMBER_ROLES: CompanyRole[] = [
  "company_admin",
  "hr_manager",
  "recruiter",
  "hiring_manager",
  "interviewer",
];

export const RECRUITING_ROLES: CompanyRole[] = [
  "company_admin",
  "hr_manager",
  "recruiter",
];

export const HR_ROLES: CompanyRole[] = ["company_admin", "hr_manager"];

export const ADMIN_ROLES: CompanyRole[] = ["company_admin"];

export const APPROVER_ROLES: CompanyRole[] = [
  "company_admin",
  "hr_manager",
  "hiring_manager",
];

export function hasRole(role: CompanyRole, allowed: readonly CompanyRole[]): boolean {
  return allowed.includes(role);
}

export function isAdmin(role: CompanyRole): boolean {
  return role === "company_admin";
}

export function isHrOrAdmin(role: CompanyRole): boolean {
  return HR_ROLES.includes(role);
}

export function isRecruitingStaff(role: CompanyRole): boolean {
  return RECRUITING_ROLES.includes(role);
}

export function canForceCloseRequisition(role: CompanyRole): boolean {
  return role === "company_admin";
}

export function canApproveRequisition(
  userId: string,
  requisitionCreatedBy: string | null | undefined,
  approvals: Array<{ approver_user_id: string | null; status: string }>
): boolean {
  if (!userId) return false;
  if (requisitionCreatedBy && requisitionCreatedBy === userId) return false;
  return approvals.some(
    (a) => a.approver_user_id === userId && a.status === "pending"
  );
}

export function canApproveOffer(
  role: CompanyRole,
  userId: string,
  offerCreatedBy: string | null | undefined,
  offerStatus: string
): boolean {
  if (role !== "company_admin") return false;
  if (offerStatus !== "pending_approval") return false;
  if (offerCreatedBy && offerCreatedBy === userId) return false;
  return true;
}

export function canSubmitInterviewFeedback(
  userId: string,
  interviewerUserId: string | null | undefined,
  interviewStatus: string,
  alreadySubmitted: boolean
): boolean {
  if (!userId || !interviewerUserId) return false;
  return (
    interviewerUserId === userId &&
    interviewStatus === "completed" &&
    !alreadySubmitted
  );
}
