import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AuthError, requireApiSession } from "@/lib/auth/session";
import { canForceCloseRequisition, hasRole, isAdmin } from "@/lib/auth/permissions";
import { WORKFLOW_ENDPOINTS } from "@/lib/n8n/catalog";
import { GatewayError, invokeWorkflow } from "@/lib/n8n/gateway";
import { recordDiagnosticsEntry } from "@/lib/n8n/diagnostics-store";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";
import {
  getActiveInterviewForApplication,
  getApplicationDepartmentManager,
  getApplicationScreeningState,
  getOfferDeliveryState,
  getPendingRequisitionApproval,
  verifyApproverMemberships,
  verifyRecordOwnership,
} from "@/lib/db/queries";
import {
  applicationIdSchema,
  candidateDecisionSchema,
  closeRequisitionSchema,
  createOfferSchema,
  createRequisitionSchema,
  decideOfferSchema,
  decideRequisitionSchema,
  interviewIdSchema,
  manageInterviewSchema,
  managementReportSchema,
  offerIdSchema,
  requisitionIdSchema,
  reviewBackgroundCheckSchema,
  screenCvSchema,
  sendStagingNotificationSchema,
  shortlistDecideSchema,
  stageTransitionSchema,
  submitFeedbackSchema,
  uploadVerificationDocSchema,
  validateVerificationBuffer,
} from "@/lib/validators/workflows";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string }> }
) {
  try {
    const { path: wfPath } = await context.params;
    const spec = WORKFLOW_ENDPOINTS[wfPath];

    if (!spec || spec.roles === "public") {
      return NextResponse.json(
        {
          ok: false,
          error: "UNKNOWN_WORKFLOW",
          message:
            spec?.roles === "public"
              ? "Use the dedicated public portal route for this endpoint."
              : "Unknown workflow endpoint.",
        },
        { status: 404 }
      );
    }

    const headerCompany = request.headers.get("x-company-id");
    const session = await requireApiSession(headerCompany);
    const companyId = session.activeCompany.id;
    const role = session.activeCompany.role;

    if (!hasRole(role, spec.roles)) {
      return NextResponse.json(
        {
          ok: false,
          error: "FORBIDDEN",
          message: `Role "${role}" is not permitted to invoke ${spec.workflow} (${spec.path}).`,
        },
        { status: 403 }
      );
    }

    const useTestWebhook = request.headers.get("x-webhook-mode") === "test";
    if (useTestWebhook && !isAdmin(role)) {
      return NextResponse.json(
        {
          ok: false,
          error: "FORBIDDEN",
          message: "Only company_admin may invoke test webhooks.",
        },
        { status: 403 }
      );
    }

    let deliverOfferId: string | null = null;

    // Handle multipart upload for WF-10 (wf-10-upload)
    if (wfPath === "wf-10-upload") {
      const ct = request.headers.get("content-type") || "";
      if (!ct.includes("multipart/form-data")) {
        return NextResponse.json(
          { ok: false, error: "INVALID_INPUT", message: "Multipart upload required" },
          { status: 400 }
        );
      }
      const fd = await request.formData();
      const parsed = uploadVerificationDocSchema.safeParse({
        application_id: String(fd.get("application_id") || ""),
        doc_type: String(fd.get("doc_type") || ""),
      });
      if (!parsed.success) {
        return NextResponse.json(
          {
            ok: false,
            error: "INVALID_INPUT",
            message: parsed.error.issues[0]?.message || "Invalid upload fields",
          },
          { status: 400 }
        );
      }
      const fileEntry = fd.get("file");
      if (!fileEntry || typeof fileEntry === "string") {
        return NextResponse.json(
          { ok: false, error: "INVALID_INPUT", message: "Verification document file is required" },
          { status: 400 }
        );
      }
      const buffer = new Uint8Array(await fileEntry.arrayBuffer());
      const check = validateVerificationBuffer(fileEntry.name || "doc.pdf", buffer);
      if (!check.ok) {
        return NextResponse.json(
          { ok: false, error: "INVALID_INPUT", message: check.error },
          { status: 400 }
        );
      }

      const ownsApp = await verifyRecordOwnership(
        companyId,
        "application",
        parsed.data.application_id
      );
      if (!ownsApp) {
        return NextResponse.json(
          { ok: false, error: "NOT_FOUND", message: "Application not found in active company" },
          { status: 404 }
        );
      }

      const mimeMap: Record<string, string> = {
        pdf: "application/pdf",
        png: "image/png",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
      };

      const result = await invokeWorkflow({
        path: wfPath,
        userAccessToken: session.accessToken,
        useTestWebhook,
        multipartFields: {
          company_id: companyId,
          application_id: parsed.data.application_id,
          doc_type: parsed.data.doc_type,
        },
        multipartFile: {
          fieldName: "file",
          fileName: fileEntry.name || `document.${check.ext}`,
          mimeType: mimeMap[check.ext] || "application/octet-stream",
          buffer,
        },
      });
      recordDiagnosticsEntry(companyId, session.user.id, result);
      return NextResponse.json(result, {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
    }

    // Standard JSON workflows
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", message: "JSON object payload is required" },
        { status: 400 }
      );
    }

    let validatedPayload: Record<string, unknown>;

    switch (wfPath) {
      case "wf-01-create-requisition": {
        const p = createRequisitionSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        const ownsDept = await verifyRecordOwnership(
          companyId,
          "department",
          p.data.department_id
        );
        if (!ownsDept) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Department not found in active company" },
            { status: 404 }
          );
        }
        const approverCheck = await verifyApproverMemberships(
          companyId,
          p.data.approver_ids,
          session.user.id
        );
        if (!approverCheck.ok) {
          return NextResponse.json(
            {
              ok: false,
              error: approverCheck.reason,
              message:
                approverCheck.reason === "SELF_APPROVAL"
                  ? "Creator cannot be listed as an approver."
                  : "Selected approvers must be active company_admin, hr_manager, or hiring_manager members.",
            },
            { status: approverCheck.reason === "SELF_APPROVAL" ? 403 : 400 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-01-decide-requisition": {
        const p = decideRequisitionSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "requisition", p.data.requisition_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Requisition not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-03-screen-cv": {
        const p = screenCvSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (
          !(await verifyRecordOwnership(
            companyId,
            "resume",
            p.data.document_id,
            p.data.application_id
          ))
        ) {
          return NextResponse.json(
            {
              ok: false,
              error: "NOT_FOUND",
              message: "Resume document does not belong to this application",
            },
            { status: 404 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-04-prepare":
      case "wf-04-list":
      case "wf-12-evaluate": {
        const p = requisitionIdSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "requisition", p.data.requisition_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Requisition not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-04-decide": {
        const p = shortlistDecideSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "application", p.data.application_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Application not found in active company" },
            { status: 404 }
          );
        }
        const screening = await getApplicationScreeningState(companyId, p.data.application_id);
        if (!screening || screening.ai_match_score === null) {
          return NextResponse.json(
            {
              ok: false,
              error: "SCREENING_NOT_READY",
              message:
                "This application has no screening score yet, so there is no ranked shortlist to decide on. Run the CV screening step first (it starts automatically after a public application), then reload the ranked list.",
            },
            { status: 409 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-05-propose": {
        const p = applicationIdSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "application", p.data.application_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Application not found in active company" },
            { status: 404 }
          );
        }
        const dept = await getApplicationDepartmentManager(companyId, p.data.application_id);
        if (dept && !dept.manager_user_id) {
          return NextResponse.json(
            {
              ok: false,
              error: "DEPARTMENT_MANAGER_MISSING",
              message: `No interviewer can be scheduled: the department of requisition "${dept.requisition_title ?? ""}" has no manager. Set a department manager in Settings > Departments, then propose the interview again.`,
            },
            { status: 409 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-07-prepare":
      case "wf-08-draft":
      case "wf-10-start":
      case "wf-11-check":
      case "wf-11-confirm": {

      case "wf-05-manage": {
        const p = manageInterviewSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "interview", p.data.interview_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Interview not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = {
          company_id: companyId,
          interview_id: p.data.interview_id,
          action: p.data.action,
          new_time:
            p.data.action === "reschedule" && p.data.new_time
              ? new Date(p.data.new_time).toISOString()
              : null,
          reason: p.data.reason || null,
        };
        break;
      }

      case "wf-06-request": {
        const p = interviewIdSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "interview", p.data.interview_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Interview not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-06-submit": {
        const p = submitFeedbackSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "interview", p.data.interview_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Interview not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-07-decide": {
        const p = candidateDecisionSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "application", p.data.application_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Application not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-08-create": {
        const p = createOfferSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "application", p.data.application_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Application not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-08-decide": {
        const p = decideOfferSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "offer", p.data.offer_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Offer not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-09-deliver": {
        const p = offerIdSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "offer", p.data.offer_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Offer not found in active company" },
            { status: 404 }
          );
        }
        const offerState = await getOfferDeliveryState(companyId, p.data.offer_id);
        if (!offerState) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Offer not found in active company" },
            { status: 404 }
          );
        }
        if (offerState.offer_status === "sent") {
          return NextResponse.json(
            {
              ok: false,
              error: "OFFER_ALREADY_SENT",
              message: `This offer was already sent${offerState.sent_at ? ` on ${offerState.sent_at}` : ""}. It cannot be sent twice; wait for the candidate to respond or let it expire.`,
            },
            { status: 409 }
          );
        }
        if (offerState.offer_status !== "approved") {
          return NextResponse.json(
            {
              ok: false,
              error: "OFFER_NOT_APPROVED",
              message: `Only an approved offer can be delivered. This offer is currently "${offerState.offer_status}".`,
            },
            { status: 409 }
          );
        }
        validatedPayload = {
          ...p.data,
          company_id: companyId,
          app_base_url: cfg.appUrl,
          sender_email: cfg.offerSenderEmail,
        };
        deliverOfferId = p.data.offer_id;
        break;
      }

      case "wf-10-review": {
        const p = reviewBackgroundCheckSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "check", p.data.check_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Background check not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-12-close": {
        const p = closeRequisitionSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (p.data.force && !canForceCloseRequisition(role)) {
          return NextResponse.json(
            {
              ok: false,
              error: "FORBIDDEN",
              message: "Force close requires the company_admin role.",
            },
            { status: 403 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "requisition", p.data.requisition_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Requisition not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "wf-13-notify": {
        const p = sendStagingNotificationSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "requisition", p.data.requisition_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Requisition not found in active company" },
            { status: 404 }
          );
        }
        // Strictly scoped to the authenticated staging admin user (never arbitrary external recipients)
        validatedPayload = {
          company_id: companyId,
          event: "approval.reminder",
          recipient_kind: "user",
          recipient_ref: session.user.id,
          related_id: p.data.requisition_id,
          language: p.data.language,
          data: {
            title: "SmartHire AI Staging Notification Check",
            bucket: randomUUID(),
          },
        };
        break;
      }

      case "wf-14-report": {
        const p = managementReportSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        validatedPayload = { ...p.data, company_id: companyId };
        break;
      }

      case "svc-01-transition": {
        const p = stageTransitionSchema.safeParse(rawBody);
        if (!p.success) {
          return NextResponse.json(
            { ok: false, error: "INVALID_INPUT", message: p.error.issues[0]?.message },
            { status: 400 }
          );
        }
        if (!(await verifyRecordOwnership(companyId, "application", p.data.application_id))) {
          return NextResponse.json(
            { ok: false, error: "NOT_FOUND", message: "Application not found in active company" },
            { status: 404 }
          );
        }
        validatedPayload = {
          company_id: companyId,
          application_id: p.data.application_id,
          to_stage: p.data.to_stage,
          actor: session.user.id,
          reason: p.data.reason || null,
        };
        break;
      }

      default:
        return NextResponse.json(
          { ok: false, error: "UNKNOWN_WORKFLOW", message: "Unsupported route" },
          { status: 404 }
        );
    }

    const result = await invokeWorkflow({
      path: wfPath,
      jsonBody: validatedPayload,
      userAccessToken: session.accessToken,
      useTestWebhook,
    });

    recordDiagnosticsEntry(companyId, session.user.id, result);

    if (deliverOfferId) {
      // WF-09 runs asynchronously, so the webhook only says "started". Watch the offer
      // row until the delivery actually lands so the UI reports the real outcome.
      const deadline = Date.now() + 15_000;
      let state = await getOfferDeliveryState(companyId, deliverOfferId);
      while (Date.now() < deadline && state && state.offer_status === "approved") {
        await new Promise((resolve) => setTimeout(resolve, 1_200));
        state = await getOfferDeliveryState(companyId, deliverOfferId);
      }
      if (state && state.offer_status === "sent") {
        const confirmed = {
          ...result,
          httpStatus: 200,
          mode: "sync" as const,
          outcome: "confirmed" as const,
          body: { ok: true, status: "sent", sent_at: state.sent_at },
          warning: null,
        };
        recordDiagnosticsEntry(companyId, session.user.id, confirmed);
        return NextResponse.json(confirmed, {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        });
      }
      const notDelivered = {
        ...result,
        httpStatus: 502,
        mode: "sync" as const,
        outcome: "failed" as const,
        errorCode: "OFFER_DELIVERY_NOT_CONFIRMED",
        body: {
          ok: false,
          error: "OFFER_DELIVERY_NOT_CONFIRMED",
          message: `Offer delivery did not complete: the offer is still "${state?.offer_status ?? "unknown"}". Check the WF-09 execution in n8n for the reason.`,
        },
        warning: "Offer delivery did not complete.",
      };
      recordDiagnosticsEntry(companyId, session.user.id, notDelivered);
      return NextResponse.json(notDelivered, {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      });
    }

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (
      err instanceof AuthError ||
      err instanceof GatewayError ||
      err instanceof DatabaseConfigError ||
      err instanceof DatabaseQueryError
    ) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    const detail = err instanceof Error ? err.message : String(err);
    console.error("[workflows] unexpected error:", detail);
    return NextResponse.json(
      { ok: false, error: "INTERNAL_ERROR", message: "Workflow request failed", detail },
      { status: 500 }
    );
  }
}
