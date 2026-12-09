import { NextResponse, type NextRequest } from "next/server";
import { getPublishedJobPostingById } from "@/lib/db/queries";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";
import {
  candidateApplySchema,
  validateCvBuffer,
} from "@/lib/validators/workflows";
import { GatewayError, invokeWorkflow, type InvokeWorkflowParams } from "@/lib/n8n/gateway";
import { recordDiagnosticsEntry } from "@/lib/n8n/diagnostics-store";

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", message: "Multipart form-data is required" },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const rawFields = {
      posting_id: String(formData.get("posting_id") || ""),
      full_name: String(formData.get("full_name") || ""),
      email: String(formData.get("email") || ""),
      phone: String(formData.get("phone") || ""),
      consent: formData.get("consent") === "true",
    };

    const parsed = candidateApplySchema.safeParse(rawFields);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "INVALID_INPUT",
          message: parsed.error.issues[0]?.message || "Invalid application details",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const cvEntry = formData.get("cv");
    if (!cvEntry || typeof cvEntry === "string") {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", message: "CV file (PDF or DOCX) is required" },
        { status: 400 }
      );
    }

    const arrayBuf = await cvEntry.arrayBuffer();
    const buffer = new Uint8Array(arrayBuf);
    const cvCheck = validateCvBuffer(cvEntry.name || "resume.pdf", buffer);
    if (!cvCheck.ok) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", message: cvCheck.error },
        { status: 400 }
      );
    }

    // Verify posting is currently published & within configured staging scope (never trust client company_id)
    const posting = await getPublishedJobPostingById(parsed.data.posting_id);
    if (!posting) {
      return NextResponse.json(
        {
          ok: false,
          error: "JOB_NOT_OPEN",
          message: "This job posting is not published or is no longer accepting applications.",
        },
        { status: 409 }
      );
    }

    const applyParams: InvokeWorkflowParams = {
      path: "wf-02-candidate-apply",
      multipartFields: {
        posting_id: parsed.data.posting_id,
        full_name: parsed.data.full_name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        consent: "true",
      },
      multipartFile: {
        fieldName: "cv",
        fileName: cvEntry.name || `cv.${cvCheck.ext}`,
        mimeType:
          cvCheck.ext === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        buffer,
      },
    };

    const result = await invokeWorkflow(applyParams);

    recordDiagnosticsEntry(posting.company_id, null, result);

    if (result.outcome === "confirmed") {
      const bodyObj = (result.body || {}) as Record<string, unknown>;
      return NextResponse.json(
        {
          ok: true,
          httpStatus: result.httpStatus,
          duplicate: Boolean(bodyObj.duplicate),
          application_id: bodyObj.application_id || null,
          candidate_id: bodyObj.candidate_id || null,
          document_id: bodyObj.document_id || null,
        },
        { status: result.httpStatus === 202 ? 202 : 200 }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: result.errorCode || "APPLY_FAILED",
        message:
          result.warning ||
          "Application submission did not succeed. Please verify n8n WF-02 and Portal Header Auth configuration.",
        httpStatus: result.httpStatus,
      },
      { status: result.httpStatus >= 400 ? result.httpStatus : 502 }
    );
  } catch (err) {
    if (
      err instanceof GatewayError ||
      err instanceof DatabaseConfigError ||
      err instanceof DatabaseQueryError
    ) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { ok: false, error: "INTERNAL_ERROR", message: "Unable to process application" },
      { status: 500 }
    );
  }
}
