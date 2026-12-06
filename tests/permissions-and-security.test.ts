import { describe, expect, it } from "vitest";
import {
  canApproveOffer,
  canApproveRequisition,
  canForceCloseRequisition,
  canSubmitInterviewFeedback,
  isAdmin,
  isHrOrAdmin,
  isRecruitingStaff,
} from "@/lib/auth/permissions";
import { scrubSensitiveData } from "@/lib/security/scrub";
import { mapWorkflowError } from "@/lib/n8n/catalog";

const USER_A = "189ad91c-8587-426d-a5de-821ea70c3bc6";
const USER_B = "340925ba-6896-4ecb-8fd2-2fd75ccfe5cf";

describe("RBAC Permissions & Self-Approval Guards", () => {
  it("prevents requisition self-approval even if user is listed", () => {
    expect(
      canApproveRequisition(USER_A, USER_A, [
        { approver_user_id: USER_A, status: "pending" },
      ])
    ).toBe(false);

    expect(
      canApproveRequisition(USER_B, USER_A, [
        { approver_user_id: USER_B, status: "pending" },
      ])
    ).toBe(true);

    // Non-pending approver cannot decide
    expect(
      canApproveRequisition(USER_B, USER_A, [
        { approver_user_id: USER_B, status: "approved" },
      ])
    ).toBe(false);
  });

  it("enforces admin-only and non-self-approval on offers", () => {
    expect(canApproveOffer("hr_manager", USER_B, USER_A, "pending_approval")).toBe(
      false
    );
    expect(canApproveOffer("company_admin", USER_A, USER_A, "pending_approval")).toBe(
      false
    );
    expect(canApproveOffer("company_admin", USER_B, USER_A, "pending_approval")).toBe(
      true
    );
  });

  it("restricts force-close to company_admin only", () => {
    expect(canForceCloseRequisition("company_admin")).toBe(true);
    expect(canForceCloseRequisition("hr_manager")).toBe(false);
    expect(canForceCloseRequisition("recruiter")).toBe(false);
  });

  it("checks role helpers accurately", () => {
    expect(isAdmin("company_admin")).toBe(true);
    expect(isAdmin("hr_manager")).toBe(false);
    expect(isHrOrAdmin("hr_manager")).toBe(true);
    expect(isHrOrAdmin("recruiter")).toBe(false);
    expect(isRecruitingStaff("recruiter")).toBe(true);
    expect(isRecruitingStaff("interviewer")).toBe(false);
  });

  it("restricts interview feedback submission to assigned interviewer on completed interviews", () => {
    expect(canSubmitInterviewFeedback(USER_A, USER_A, "completed", false)).toBe(true);
    expect(canSubmitInterviewFeedback(USER_B, USER_A, "completed", false)).toBe(false);
    expect(canSubmitInterviewFeedback(USER_A, USER_A, "scheduled", false)).toBe(false);
    expect(canSubmitInterviewFeedback(USER_A, USER_A, "completed", true)).toBe(false);
  });
});

describe("Security Scrubbing & Error Mapping", () => {
  it("redacts JWTs, 64-hex tokens, secrets, and Postgres URLs", () => {
    const sample = {
      ok: true,
      token: "a".repeat(64),
      nested: {
        api_key: "super-secret",
        note: "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig123 and postgresql://user:pass@host:5432/db",
      },
    };
    const scrubbed = scrubSensitiveData(sample) as {
      token: string;
      nested: { api_key: string; note: string };
    };
    expect(scrubbed.token).toBe("[redacted]");
    expect(scrubbed.nested.api_key).toBe("[redacted]");
    expect(scrubbed.nested.note).toContain("[redacted JWT]");
    expect(scrubbed.nested.note).toContain("[redacted connection string]");
    expect(scrubbed.nested.note).not.toContain("pass@host");
  });

  it("maps SQL/n8n error codes cleanly", () => {
    expect(mapWorkflowError(403, { error: "SELF_APPROVAL" }).code).toBe(
      "SELF_APPROVAL"
    );
    expect(mapWorkflowError(422, { error: "OVER_BUDGET" }).code).toBe("OVER_BUDGET");
    expect(mapWorkflowError(404, null).code).toBe("WEBHOOK_NOT_FOUND");
    expect(mapWorkflowError(401, null).code).toBe("UNAUTHORIZED");
  });
});
