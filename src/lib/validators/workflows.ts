import { z } from "zod";

export const uuidSchema = z
  .string()
  .trim()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "Invalid UUID format"
  )
  .transform((v) => v.toLowerCase());

export const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .refine((val) => {
    const d = new Date(val + "T00:00:00.000Z");
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === val;
  }, "Invalid calendar date");

export const CURRENCIES = ["EGP", "USD", "EUR", "SAR", "AED", "GBP"] as const;
export const DOC_TYPES = [
  "identity",
  "education",
  "experience_letter",
  "reference",
  "consent",
  "other",
] as const;

export const ALLOWED_TRANSITION_STAGES = [
  "applied",
  "pre_screening",
  "under_review",
  "screened",
  "shortlisted",
  "interview",
  "offer",
  "offer_accepted",
  "background_check",
  "ready_to_hire",
  "hired",
  "rejected",
  "withdrawn",
] as const;

// WF-01
export const createRequisitionSchema = z.object({
  department_id: uuidSchema,
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(150),
  description: z
    .string()
    .trim()
    .min(30, "Description must be at least 30 characters")
    .max(10000),
  headcount: z.coerce
    .number()
    .int("Headcount must be a whole number")
    .min(1)
    .max(500),
  budget: z.coerce.number().finite().min(0).max(1e12),
  approver_ids: z
    .array(uuidSchema)
    .min(1, "Select at least one approver")
    .max(5, "Maximum 5 approvers")
    .transform((arr) => [...new Set(arr)]),
});

export const decideRequisitionSchema = z
  .object({
    requisition_id: uuidSchema,
    decision: z.enum(["approved", "rejected"]),
    comments: z.string().trim().max(2000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (
      data.decision === "rejected" &&
      (!data.comments || data.comments.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["comments"],
        message: "Comments (at least 3 characters) are required when rejecting",
      });
    }
  });

// WF-02
export const candidateApplySchema = z.object({
  posting_id: uuidSchema,
  full_name: z.string().trim().min(2).max(120),
  email: z
    .string()
    .trim()
    .min(5)
    .max(254)
    .email("Enter a valid email address")
    .transform((v) => v.toLowerCase()),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[^\d+]/g, ""))
    .refine(
      (v) => v.length >= 7 && v.length <= 16,
      "Phone must contain 7 to 16 digits"
    ),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Candidate consent is required" }),
  }),
});

export function validateCvBuffer(
  fileName: string,
  buffer: Uint8Array
): { ok: true; ext: "pdf" | "docx" } | { ok: false; error: string } {
  const ext = (fileName.split(".").pop() || "").toLowerCase();
  if (ext !== "pdf" && ext !== "docx") {
    return { ok: false, error: "CV must be a PDF or DOCX file" };
  }
  if (buffer.byteLength <= 0 || buffer.byteLength > 5 * 1024 * 1024) {
    return { ok: false, error: "CV file must be between 1 byte and 5 MB" };
  }
  if (buffer.byteLength < 4) {
    return { ok: false, error: "CV file is corrupted or empty" };
  }
  const head = Buffer.from(buffer.subarray(0, 4)).toString("latin1");
  const validMagic = ext === "pdf" ? head === "%PDF" : head.startsWith("PK");
  if (!validMagic) {
    return {
      ok: false,
      error: "File content does not match its extension (magic bytes check failed)",
    };
  }
  return { ok: true, ext };
}

// WF-03
export const screenCvSchema = z.object({
  application_id: uuidSchema,
  document_id: uuidSchema,
});

// WF-04
export const requisitionIdSchema = z.object({
  requisition_id: uuidSchema,
});

export const shortlistDecideSchema = z
  .object({
    application_id: uuidSchema,
    decision: z.enum(["approve", "exclude"]),
    reason: z.string().trim().max(1000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (
      data.decision === "exclude" &&
      (!data.reason || data.reason.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "Reason (at least 3 characters) is required when excluding",
      });
    }
  });

// WF-05
export const applicationIdSchema = z.object({
  application_id: uuidSchema,
});

// WF-05 propose: the interviewer is optional. When it is omitted the
// workflow falls back to the requisition department's manager.
export const proposeInterviewSchema = z.object({
  application_id: uuidSchema,
  interviewer_user_id: uuidSchema.optional().nullable(),
});

export const manageInterviewSchema = z
  .object({
    interview_id: uuidSchema,
    action: z.enum(["cancel", "reschedule", "complete"]),
    new_time: z.string().trim().optional().nullable(),
    reason: z.string().trim().max(500).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.action === "reschedule") {
      if (!data.new_time) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["new_time"],
          message: "A future date/time is required to reschedule",
        });
        return;
      }
      const parsed = new Date(data.new_time);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["new_time"],
          message: "Reschedule time must be a valid future date/time",
        });
      }
    }
  });

// WF-06
export const interviewIdSchema = z.object({
  interview_id: uuidSchema,
});

const scoreIntSchema = z.coerce
  .number()
  .int("Score must be an integer from 1 to 5")
  .min(1)
  .max(5);

export const submitFeedbackSchema = z.object({
  interview_id: uuidSchema,
  scores: z.object({
    technical: scoreIntSchema,
    communication: scoreIntSchema,
    problem_solving: scoreIntSchema,
    experience_fit: scoreIntSchema,
    culture_fit: scoreIntSchema,
  }),
  recommendation: z.enum(["strong_hire", "hire", "hold", "no_hire"]),
  comments: z.string().trim().max(4000).optional().default(""),
});

// WF-07
export const candidateDecisionSchema = z
  .object({
    application_id: uuidSchema,
    decision: z.enum(["hire", "reject", "hold", "reinterview"]),
    reason: z.string().trim().max(1000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (
      (data.decision === "reject" || data.decision === "hold") &&
      (!data.reason || data.reason.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "Reason (at least 3 characters) is required for reject or hold",
      });
    }
  });

// WF-08
export const createOfferSchema = z.object({
  application_id: uuidSchema,
  title: z.string().trim().min(3).max(150),
  salary: z.coerce.number().finite().positive().max(1e9),
  currency: z.enum(CURRENCIES),
  benefits: z
    .array(z.string().trim().min(1).max(200))
    .max(30)
    .optional()
    .default([]),
  start_date: isoDateSchema,
  valid_days: z.coerce.number().int().min(1).max(30).default(7),
  terms: z.string().trim().max(5000).optional().default(""),
});

export const decideOfferSchema = z
  .object({
    offer_id: uuidSchema,
    decision: z.enum(["approved", "revise"]),
    comments: z.string().trim().max(2000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (
      data.decision === "revise" &&
      (!data.comments || data.comments.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["comments"],
        message: "Comments (at least 3 characters) are required to request revision",
      });
    }
  });

// WF-09
export const offerIdSchema = z.object({
  offer_id: uuidSchema,
});

export const offerResponseSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^[0-9a-f]{64}$/i, "Offer response token must be 64 hex characters")
    .transform((v) => v.toLowerCase()),
  response: z.enum(["accepted", "rejected"]),
});

// WF-10
export const uploadVerificationDocSchema = z.object({
  application_id: uuidSchema,
  doc_type: z.enum(DOC_TYPES),
});

export function validateVerificationBuffer(
  fileName: string,
  buffer: Uint8Array
):
  | { ok: true; ext: "pdf" | "jpg" | "jpeg" | "png" }
  | { ok: false; error: string } {
  const ext = (fileName.split(".").pop() || "").toLowerCase();
  if (!["pdf", "jpg", "jpeg", "png"].includes(ext)) {
    return { ok: false, error: "File must be PDF, JPG, JPEG, or PNG" };
  }
  if (buffer.byteLength <= 0 || buffer.byteLength > 8 * 1024 * 1024) {
    return { ok: false, error: "File must be between 1 byte and 8 MB" };
  }
  if (buffer.byteLength < 4) {
    return { ok: false, error: "File is corrupted or empty" };
  }
  const magic = Buffer.from(buffer.subarray(0, 4)).toString("hex");
  const validMagic =
    ext === "pdf"
      ? magic.startsWith("25504446")
      : ext === "png"
      ? magic.startsWith("89504e47")
      : magic.startsWith("ffd8ff");
  if (!validMagic) {
    return {
      ok: false,
      error: "File signature does not match extension (magic bytes check failed)",
    };
  }
  return { ok: true, ext: ext as "pdf" | "jpg" | "jpeg" | "png" };
}

export const reviewBackgroundCheckSchema = z.object({
  check_id: uuidSchema,
  status: z.enum(["pending", "needs_documents", "passed", "failed"]),
  notes: z.string().trim().max(2000).optional().nullable(),
});

// WF-12
export const closeRequisitionSchema = z.object({
  requisition_id: uuidSchema,
  reason: z.enum(["filled", "cancelled", "expired", "closed"]),
  force: z.boolean().optional().default(false),
});

// WF-13 (Staging Admin Notification Test)
export const sendStagingNotificationSchema = z.object({
  requisition_id: uuidSchema,
  language: z.enum(["en", "ar"]).optional().default("en"),
});

// WF-14
export const managementReportSchema = z
  .object({
    from: isoDateSchema,
    to: isoDateSchema,
  })
  .superRefine((data, ctx) => {
    if (data.from > data.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to"],
        message: "End date must be on or after start date",
      });
      return;
    }
    const diffDays =
      (new Date(data.to + "T00:00:00Z").getTime() -
        new Date(data.from + "T00:00:00Z").getTime()) /
      86_400_000;
    if (diffDays > 366) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to"],
        message: "Date range cannot exceed 366 days",
      });
    }
  });

// WF-SVC-01 (Admin Staging Diagnostics Only)
export const stageTransitionSchema = z.object({
  application_id: uuidSchema,
  to_stage: z.enum(ALLOWED_TRANSITION_STAGES),
  reason: z.string().trim().max(500).optional().nullable(),
});
