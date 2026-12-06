import { describe, expect, it } from "vitest";
import {
  candidateApplySchema,
  candidateDecisionSchema,
  createOfferSchema,
  createRequisitionSchema,
  decideOfferSchema,
  decideRequisitionSchema,
  manageInterviewSchema,
  managementReportSchema,
  offerResponseSchema,
  shortlistDecideSchema,
  submitFeedbackSchema,
  validateCvBuffer,
  validateVerificationBuffer,
} from "@/lib/validators/workflows";

const UUID1 = "78ccc173-460a-4014-b0aa-212ce9de2de7";
const UUID2 = "340925ba-6896-4ecb-8fd2-2fd75ccfe5cf";

describe("Workflow Validators — Positive & Negative Cases", () => {
  it("WF-01 createRequisition accepts valid payload and rejects fractional headcount", () => {
    const valid = createRequisitionSchema.safeParse({
      department_id: UUID1,
      title: "Data Analyst",
      description: "Analyze SQL, Python, and Power BI dashboards for business teams.",
      headcount: 2,
      budget: 40000,
      approver_ids: [UUID2, UUID2],
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.approver_ids).toEqual([UUID2]); // deduplicated
    }

    const fractional = createRequisitionSchema.safeParse({
      department_id: UUID1,
      title: "Data Analyst",
      description: "Analyze SQL, Python, and Power BI dashboards for business teams.",
      headcount: 1.5,
      budget: 40000,
      approver_ids: [UUID2],
    });
    expect(fractional.success).toBe(false);
  });

  it("WF-01 decideRequisition requires comments on reject", () => {
    expect(
      decideRequisitionSchema.safeParse({
        requisition_id: UUID1,
        decision: "rejected",
        comments: "",
      }).success
    ).toBe(false);

    expect(
      decideRequisitionSchema.safeParse({
        requisition_id: UUID1,
        decision: "approved",
      }).success
    ).toBe(true);
  });

  it("WF-02 candidateApply requires explicit consent and valid phone", () => {
    expect(
      candidateApplySchema.safeParse({
        posting_id: UUID1,
        full_name: "Demo Candidate",
        email: "CANDIDATE01@EXAMPLE.TEST",
        phone: "+20 100-000-0001",
        consent: true,
      }).success
    ).toBe(true);

    expect(
      candidateApplySchema.safeParse({
        posting_id: UUID1,
        full_name: "Demo Candidate",
        email: "candidate01@example.test",
        phone: "+201000000001",
        consent: false,
      }).success
    ).toBe(false);
  });

  it("WF-02 validateCvBuffer checks PDF/DOCX extension, 5MB limit, and magic bytes", () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]); // %PDF-1
    expect(validateCvBuffer("resume.pdf", pdfBytes).ok).toBe(true);

    const docxBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04]); // PK..
    expect(validateCvBuffer("resume.docx", docxBytes).ok).toBe(true);

    // Spoofed extension (text disguised as PDF)
    const spoofed = new Uint8Array([0x48, 0x65, 0x6c, 0x6c, 0x6f]);
    expect(validateCvBuffer("spoofed.pdf", spoofed).ok).toBe(false);

    // Unsupported extension
    expect(validateCvBuffer("virus.exe", pdfBytes).ok).toBe(false);

    // Oversized (>5MB)
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(pdfBytes);
    expect(validateCvBuffer("huge.pdf", big).ok).toBe(false);
  });

  it("WF-04 shortlistDecide requires reason on exclude", () => {
    expect(
      shortlistDecideSchema.safeParse({
        application_id: UUID1,
        decision: "exclude",
        reason: "no",
      }).success
    ).toBe(false);
    expect(
      shortlistDecideSchema.safeParse({
        application_id: UUID1,
        decision: "exclude",
        reason: "Missing required SQL experience",
      }).success
    ).toBe(true);
  });

  it("WF-05 manageInterview requires future timestamp on reschedule", () => {
    expect(
      manageInterviewSchema.safeParse({
        interview_id: UUID1,
        action: "reschedule",
        new_time: "2020-01-01T10:00:00Z",
      }).success
    ).toBe(false);

    const future = new Date(Date.now() + 86_400_000).toISOString();
    expect(
      manageInterviewSchema.safeParse({
        interview_id: UUID1,
        action: "reschedule",
        new_time: future,
      }).success
    ).toBe(true);
  });

  it("WF-06 submitFeedback rejects fractional scores", () => {
    expect(
      submitFeedbackSchema.safeParse({
        interview_id: UUID1,
        scores: {
          technical: 4.5,
          communication: 4,
          problem_solving: 4,
          experience_fit: 4,
          culture_fit: 4,
        },
        recommendation: "hire",
      }).success
    ).toBe(false);

    expect(
      submitFeedbackSchema.safeParse({
        interview_id: UUID1,
        scores: {
          technical: 5,
          communication: 4,
          problem_solving: 4,
          experience_fit: 4,
          culture_fit: 5,
        },
        recommendation: "strong_hire",
        comments: "Strong technical performance",
      }).success
    ).toBe(true);
  });

  it("WF-07 candidateDecision requires reason for reject and hold", () => {
    expect(
      candidateDecisionSchema.safeParse({
        application_id: UUID1,
        decision: "hold",
      }).success
    ).toBe(false);
    expect(
      candidateDecisionSchema.safeParse({
        application_id: UUID1,
        decision: "hire",
      }).success
    ).toBe(true);
  });

  it("WF-08 createOffer rejects impossible calendar dates and invalid valid_days", () => {
    expect(
      createOfferSchema.safeParse({
        application_id: UUID1,
        title: "Data Analyst",
        salary: 20000,
        currency: "EGP",
        start_date: "2026-02-30",
        valid_days: 7,
      }).success
    ).toBe(false);

    expect(
      createOfferSchema.safeParse({
        application_id: UUID1,
        title: "Data Analyst",
        salary: 20000,
        currency: "EGP",
        start_date: "2026-06-01",
        valid_days: 0,
      }).success
    ).toBe(false);

    expect(
      decideOfferSchema.safeParse({
        offer_id: UUID1,
        decision: "revise",
        comments: "",
      }).success
    ).toBe(false);
  });

  it("WF-09 offerResponse validates 64-hex token", () => {
    expect(
      offerResponseSchema.safeParse({
        token: "a".repeat(64),
        response: "accepted",
      }).success
    ).toBe(true);
    expect(
      offerResponseSchema.safeParse({
        token: "short-token",
        response: "accepted",
      }).success
    ).toBe(false);
  });

  it("WF-10 validateVerificationBuffer verifies PDF/PNG/JPG magic bytes", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]);
    expect(validateVerificationBuffer("id.png", png).ok).toBe(true);
    expect(validateVerificationBuffer("id.jpg", png).ok).toBe(false);
  });

  it("WF-14 managementReport rejects ranges > 366 days or reversed dates", () => {
    expect(
      managementReportSchema.safeParse({
        from: "2026-01-01",
        to: "2027-02-01",
      }).success
    ).toBe(false);
    expect(
      managementReportSchema.safeParse({
        from: "2026-05-10",
        to: "2026-05-01",
      }).success
    ).toBe(false);
    expect(
      managementReportSchema.safeParse({
        from: "2026-01-01",
        to: "2026-12-31",
      }).success
    ).toBe(true);
  });
});
