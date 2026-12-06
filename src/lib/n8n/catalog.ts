import type { CompanyRole } from "@/types/domain";
import {
  ADMIN_ROLES,
  ALL_MEMBER_ROLES,
  HR_ROLES,
  RECRUITING_ROLES,
} from "@/lib/auth/permissions";

export type WorkflowAuthType = "jwt" | "internal" | "portal" | "offerToken";

export interface WorkflowEndpointSpec {
  workflow: string;
  path: string;
  label: string;
  auth: WorkflowAuthType;
  mode: "sync" | "async";
  roles: readonly CompanyRole[] | "public";
  contentType: "json" | "multipart";
  fileField?: "cv" | "file";
  expectedSuccessCodes: number[];
}

/**
 * Exact allowlist of the 28 unique POST webhook routes across the 16 n8n workflows.
 * WF-SYS-01 has no HTTP webhook (n8n Error Trigger only).
 * Do NOT invent endpoints or accept arbitrary URLs from clients.
 */
export const WORKFLOW_ENDPOINTS: Record<string, WorkflowEndpointSpec> = {
  "wf-01-create-requisition": {
    workflow: "WF-01",
    path: "wf-01-create-requisition",
    label: "Create Job Requisition",
    auth: "jwt",
    mode: "sync",
    roles: RECRUITING_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 201],
  },
  "wf-01-decide-requisition": {
    workflow: "WF-01",
    path: "wf-01-decide-requisition",
    label: "Approve or Reject Requisition",
    auth: "jwt",
    mode: "sync",
    roles: ALL_MEMBER_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-02-candidate-apply": {
    workflow: "WF-02",
    path: "wf-02-candidate-apply",
    label: "Candidate Application & CV Upload",
    auth: "portal",
    mode: "sync",
    roles: "public",
    contentType: "multipart",
    fileField: "cv",
    expectedSuccessCodes: [200, 202],
  },
  "wf-03-screen-cv": {
    workflow: "WF-03",
    path: "wf-03-screen-cv",
    label: "Trigger CV Parsing & AI Screening",
    auth: "internal",
    mode: "async",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-04-prepare": {
    workflow: "WF-04",
    path: "wf-04-prepare",
    label: "Prepare Shortlist Ranking",
    auth: "internal",
    mode: "async",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-04-list": {
    workflow: "WF-04",
    path: "wf-04-list",
    label: "List Ranked Shortlist Candidates",
    auth: "jwt",
    mode: "sync",
    roles: RECRUITING_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-04-decide": {
    workflow: "WF-04",
    path: "wf-04-decide",
    label: "Shortlist Approve / Exclude Candidate",
    auth: "jwt",
    mode: "sync",
    roles: RECRUITING_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-05-propose": {
    workflow: "WF-05",
    path: "wf-05-propose",
    label: "Propose Interview Slot",
    auth: "internal",
    mode: "async",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-05-manage": {
    workflow: "WF-05",
    path: "wf-05-manage",
    label: "Manage Interview (Reschedule / Cancel / Complete)",
    auth: "jwt",
    mode: "sync",
    roles: RECRUITING_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-06-request": {
    workflow: "WF-06",
    path: "wf-06-request",
    label: "Request Interviewer Feedback",
    auth: "internal",
    mode: "async",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-06-submit": {
    workflow: "WF-06",
    path: "wf-06-submit",
    label: "Submit Interview Evaluation Feedback",
    auth: "jwt",
    mode: "sync",
    roles: ALL_MEMBER_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-07-prepare": {
    workflow: "WF-07",
    path: "wf-07-prepare",
    label: "Prepare AI Decision Support Summary",
    auth: "internal",
    mode: "async",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-07-decide": {
    workflow: "WF-07",
    path: "wf-07-decide",
    label: "Record Human Hiring Decision",
    auth: "jwt",
    mode: "sync",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-08-draft": {
    workflow: "WF-08",
    path: "wf-08-draft",
    label: "Request Offer Draft",
    auth: "internal",
    mode: "async",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-08-create": {
    workflow: "WF-08",
    path: "wf-08-create",
    label: "Create Offer",
    auth: "jwt",
    mode: "sync",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 201],
  },
  "wf-08-decide": {
    workflow: "WF-08",
    path: "wf-08-decide",
    label: "Approve or Request Offer Revision",
    auth: "jwt",
    mode: "sync",
    roles: ADMIN_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-09-deliver": {
    workflow: "WF-09",
    path: "wf-09-deliver",
    label: "Deliver Approved Offer PDF & Email",
    auth: "internal",
    mode: "async",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-09-respond": {
    workflow: "WF-09",
    path: "wf-09-respond",
    label: "Candidate Offer Response",
    auth: "offerToken",
    mode: "sync",
    roles: "public",
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-10-start": {
    workflow: "WF-10",
    path: "wf-10-start",
    label: "Start Background Verification",
    auth: "internal",
    mode: "async",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-10-upload": {
    workflow: "WF-10",
    path: "wf-10-upload",
    label: "Upload Verification Document",
    auth: "jwt",
    mode: "sync",
    roles: RECRUITING_ROLES,
    contentType: "multipart",
    fileField: "file",
    expectedSuccessCodes: [200, 201],
  },
  "wf-10-review": {
    workflow: "WF-10",
    path: "wf-10-review",
    label: "Review Background Verification",
    auth: "jwt",
    mode: "sync",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-11-check": {
    workflow: "WF-11",
    path: "wf-11-check",
    label: "Check Ready-to-Hire Conditions",
    auth: "internal",
    mode: "async",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-11-confirm": {
    workflow: "WF-11",
    path: "wf-11-confirm",
    label: "Confirm Final Hire",
    auth: "jwt",
    mode: "sync",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-12-evaluate": {
    workflow: "WF-12",
    path: "wf-12-evaluate",
    label: "Evaluate Requisition Closure",
    auth: "internal",
    mode: "async",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-12-close": {
    workflow: "WF-12",
    path: "wf-12-close",
    label: "Close Requisition",
    auth: "jwt",
    mode: "sync",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "wf-13-notify": {
    workflow: "WF-13",
    path: "wf-13-notify",
    label: "Send Staging Notification",
    auth: "internal",
    mode: "async",
    roles: ADMIN_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200, 202],
  },
  "wf-14-report": {
    workflow: "WF-14",
    path: "wf-14-report",
    label: "Generate Management KPI Report",
    auth: "jwt",
    mode: "sync",
    roles: HR_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
  "svc-01-transition": {
    workflow: "WF-SVC-01",
    path: "svc-01-transition",
    label: "Internal Stage Transition Service",
    auth: "internal",
    mode: "sync",
    roles: ADMIN_ROLES,
    contentType: "json",
    expectedSuccessCodes: [200],
  },
};

export interface MappedWorkflowError {
  code: string;
  httpStatus: number;
  messageEn: string;
  messageAr: string;
}

const ERROR_MESSAGES: Record<string, { en: string; ar: string }> = {
  UNAUTHORIZED: {
    en: "Your session is invalid or expired. Please sign in again.",
    ar: "انتهت الجلسة أو غير مصرح بها. يرجى تسجيل الدخول مرة أخرى.",
  },
  FORBIDDEN: {
    en: "Your role or company membership is not permitted to perform this action.",
    ar: "دورك الوظيفي أو عضويتك في الشركة لا تسمح بتنفيذ هذا الإجراء.",
  },
  SELF_APPROVAL: {
    en: "Self-approval is strictly prohibited. Another authorized approver must decide.",
    ar: "الموافقة الذاتية ممنوعة تماماً. يجب أن يعتمد الطلب موافق آخر مخوّل.",
  },
  NOT_PENDING_APPROVER: {
    en: "You are not a pending assigned approver for this requisition.",
    ar: "أنت لست موافقاً معيّناً بانتظار القرار على هذا الطلب.",
  },
  NOT_FOUND: {
    en: "The requested record was not found in the active company scope.",
    ar: "السجل المطلوب غير موجود ضمن نطاق الشركة النشطة.",
  },
  DUPLICATE: {
    en: "A duplicate record already exists for this operation.",
    ar: "يوجد سجل مكرر بالفعل لهذه العملية.",
  },
  SLOT_CONFLICT: {
    en: "The selected time conflicts with an existing interview for the interviewer or candidate.",
    ar: "الموعد المحدد يتعارض مع مقابلة أخرى للمُقابل أو المرشح.",
  },
  OVER_BUDGET: {
    en: "The proposed salary exceeds the requisition budget cap.",
    ar: "الراتب المقترح يتجاوز سقف الميزانية المحدد لطلب الوظيفة.",
  },
  INVALID_BUDGET_OR_CURRENCY: {
    en: "Offer currency must match the requisition currency and budget must be defined.",
    ar: "عملة العرض يجب أن تطابق عملة طلب الوظيفة مع وجود ميزانية محددة.",
  },
  JOB_NOT_OPEN: {
    en: "This job posting is no longer open or published.",
    ar: "هذه الوظيفة لم تعد مفتوحة أو منشورة للتقديم.",
  },
  PENDING_ITEMS: {
    en: "Cannot close this requisition while pending offers, interviews, or unfilled headcount remain (Admin Force Close required).",
    ar: "لا يمكن إغلاق الطلب لوجود عروض أو مقابلات معلقة أو شواغر لم تكتمل (يتطلب إغلاقاً قسرياً من الأدمن).",
  },
  NOT_READY: {
    en: "Prerequisites are not met yet (e.g., incomplete feedback, missing documents, or background check not passed).",
    ar: "لم تكتمل الشروط المسبقة بعد (تقييمات غير مكتملة أو مستندات ناقصة أو تحقق لم يكتمل).",
  },
  INVALID_STAGE: {
    en: "This action is not valid for the application's current stage.",
    ar: "هذا الإجراء غير مسموح به في المرحلة الحالية للطلب.",
  },
  INVALID_STAGE_TRANSITION: {
    en: "The requested application stage transition is not allowed by the database state machine.",
    ar: "الانتقال المطلوب بين مراحل الطلب غير مسموح به وفق قواعد قاعدة البيانات.",
  },
  INVALID_STATE: {
    en: "The current record status does not allow this operation.",
    ar: "حالة السجل الحالية لا تسمح بتنفيذ هذه العملية.",
  },
  INVALID_INPUT: {
    en: "One or more input fields failed validation.",
    ar: "أحد الحقول المدخلة لم يجتز التحقق.",
  },
  CV_UPLOAD_FAILED: {
    en: "Upstream CV upload to storage failed (HTTP 502). Please verify Storage config before retrying.",
    ar: "فشل رفع السيرة الذاتية إلى التخزين (HTTP 502). يرجى التحقق من إعدادات التخزين قبل المحاولة.",
  },
  CONFIG_ENV_DENIED: {
    en: "n8n workflow encountered a blocked environment variable reference.",
    ar: "واجه مسار n8n مرجع متغير بيئة محظور.",
  },
  UPSTREAM_TIMEOUT: {
    en: "The n8n workflow timed out. Check live database records and n8n Executions before retrying to avoid duplicates.",
    ar: "انتهت مهلة انتظار n8n. تحقق من قاعدة البيانات وعمليات التنفيذ قبل إعادة المحاولة لتجنب التكرار.",
  },
  UPSTREAM_UNREACHABLE: {
    en: "Unable to reach n8n webhook service. Verify n8n and ngrok/tunnel are running.",
    ar: "تعذر الوصول إلى خدمة n8n. تأكد من تشغيل n8n ورابط ngrok.",
  },
  WEBHOOK_NOT_FOUND: {
    en: "n8n returned 404 — ensure the workflow is published and N8N_WEBHOOK_BASE ends with /webhook.",
    ar: "أرجع n8n خطأ 404 — تأكد من نشر المسار وأن N8N_WEBHOOK_BASE ينتهي بـ /webhook.",
  },
};

export function mapWorkflowError(
  httpStatus: number,
  body: unknown,
  fallbackCode = "INTERNAL_ERROR"
): MappedWorkflowError {
  let code = fallbackCode;
  if (body && typeof body === "object" && "error" in body) {
    const raw = String((body as { error: unknown }).error || "");
    const match = raw.match(/[A-Z][A-Z0-9_]{2,}/);
    if (match) code = match[0];
  } else if (httpStatus === 404) {
    code = "WEBHOOK_NOT_FOUND";
  } else if (httpStatus === 401) {
    code = "UNAUTHORIZED";
  } else if (httpStatus === 403) {
    code = "FORBIDDEN";
  } else if (httpStatus === 409) {
    code = "INVALID_STATE";
  } else if (httpStatus === 422) {
    code = "INVALID_INPUT";
  } else if (httpStatus === 502) {
    code = "UPSTREAM_UNREACHABLE";
  }

  const known = ERROR_MESSAGES[code];
  return {
    code,
    httpStatus,
    messageEn:
      known?.en ||
      `Workflow returned HTTP ${httpStatus} (${code}). Inspect diagnostics or n8n executions.`,
    messageAr:
      known?.ar ||
      `أرجع مسار العمل رمز الحالة HTTP ${httpStatus} (${code}). راجع التشخيص أو سجل تنفيذ n8n.`,
  };
}
