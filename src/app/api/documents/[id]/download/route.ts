import { NextResponse, type NextRequest } from "next/server";
import { AuthError, requireApiSession } from "@/lib/auth/session";
import { getDocumentByIdForCompany } from "@/lib/db/queries";
import { getServerConfig, isValidUuid } from "@/lib/config";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT", message: "Invalid document ID" },
        { status: 400 }
      );
    }

    const session = await requireApiSession();
    const doc = await getDocumentByIdForCompany(session.activeCompany.id, id);
    if (!doc) {
      return NextResponse.json(
        { ok: false, error: "NOT_FOUND", message: "Document not found in active company" },
        { status: 404 }
      );
    }

    // Validate storage path prefix belongs to company + candidate and has no path traversal
    const expectedPrefix = `${session.activeCompany.id}/${doc.candidate_id}/`;
    if (
      !doc.storage_path.startsWith(expectedPrefix) ||
      doc.storage_path.includes("..")
    ) {
      return NextResponse.json(
        { ok: false, error: "FORBIDDEN", message: "Document path fails tenant ownership check" },
        { status: 403 }
      );
    }

    const cfg = getServerConfig();
    if (!cfg.supabaseUrl || !cfg.serviceRoleKey) {
      return NextResponse.json(
        {
          ok: false,
          error: "STORAGE_READ_NOT_CONFIGURED",
          message:
            "Private Storage buckets (cvs/offers/docs) require optional server-only SUPABASE_SERVICE_ROLE_KEY in .env.local to stream authorized downloads.",
        },
        { status: 503 }
      );
    }

    const bucket = doc.document_type === "resume" ? "cvs" : "docs";
    const storageUrl = `${cfg.supabaseUrl}/storage/v1/object/authenticated/${bucket}/${doc.storage_path}`;

    const upstream = await fetch(storageUrl, {
      headers: {
        apikey: cfg.serviceRoleKey,
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
      },
      signal: AbortSignal.timeout(30_000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "STORAGE_DOWNLOAD_FAILED",
          message: `Storage returned HTTP ${upstream.status} while reading ${bucket} object.`,
        },
        { status: 502 }
      );
    }

    const bytes = await upstream.arrayBuffer();
    const safeFileName = (doc.file_name || "document").replace(/[^a-zA-Z0-9._-]/g, "_");
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type":
          doc.mime_type || upstream.headers.get("content-type") || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (
      err instanceof AuthError ||
      err instanceof DatabaseConfigError ||
      err instanceof DatabaseQueryError
    ) {
      return NextResponse.json(
        { ok: false, error: err.code, message: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { ok: false, error: "INTERNAL_ERROR", message: "Document download failed" },
      { status: 500 }
    );
  }
}
