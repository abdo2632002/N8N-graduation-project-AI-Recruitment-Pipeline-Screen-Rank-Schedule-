import { NextResponse, type NextRequest } from "next/server";
import { getPublicOfferByToken } from "@/lib/db/queries";
import { DatabaseConfigError, DatabaseQueryError } from "@/lib/db/pool";
import { offerResponseSchema } from "@/lib/validators/workflows";
import { GatewayError, invokeWorkflow } from "@/lib/n8n/gateway";

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json().catch(() => null);
    const parsed = offerResponseSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "INVALID_INPUT",
          message: parsed.error.issues[0]?.message || "Invalid offer token or response",
        },
        { status: 400 }
      );
    }

    // Verify active sent offer exists for this token hash before hitting n8n
    const offer = await getPublicOfferByToken(parsed.data.token);
    if (
      !offer ||
      offer.offer_status !== "sent" ||
      (offer.expires_at && new Date(offer.expires_at).getTime() <= Date.now())
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "NOT_FOUND",
          message: "This offer link is invalid, expired, or has already been responded to.",
        },
        { status: 404 }
      );
    }

    const result = await invokeWorkflow({
      path: "wf-09-respond",
      jsonBody: {
        token: parsed.data.token,
        response: parsed.data.response,
      },
    });

    if (result.outcome === "confirmed") {
      const bodyObj = (result.body || {}) as Record<string, unknown>;
      return NextResponse.json(
        {
          ok: true,
          status: bodyObj.status || parsed.data.response,
          httpStatus: result.httpStatus,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: result.errorCode || "OFFER_RESPONSE_FAILED",
        message: result.warning || "Could not record offer response.",
        httpStatus: result.httpStatus,
      },
      {
        status: result.httpStatus >= 400 ? result.httpStatus : 502,
        headers: { "Cache-Control": "no-store" },
      }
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
      { ok: false, error: "INTERNAL_ERROR", message: "Unable to submit offer response" },
      { status: 500 }
    );
  }
}
