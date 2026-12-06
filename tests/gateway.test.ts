import { describe, expect, it } from "vitest";
import { WORKFLOW_ENDPOINTS } from "@/lib/n8n/catalog";
import { GatewayError, invokeWorkflow } from "@/lib/n8n/gateway";

const BASE_ENV: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  N8N_WEBHOOK_BASE: "https://n8n.example.test/webhook",
  N8N_INTERNAL_HEADER_NAME: "X-SmartHire-Internal-Key",
  N8N_INTERNAL_KEY: "internal-secret-value",
  N8N_PORTAL_HEADER_NAME: "X-SmartHire-Portal-Key",
  N8N_PORTAL_KEY: "portal-secret-value",
  ENABLE_INTERNAL_TESTS: "false",
  ENABLE_TEST_WEBHOOKS: "false",
};

describe("n8n Allowlisted Gateway & 28 Route Catalog", () => {
  it("contains exactly 28 unique POST endpoints across WF-01..WF-14 and WF-SVC-01", () => {
    expect(Object.keys(WORKFLOW_ENDPOINTS)).toHaveLength(28);
    expect(WORKFLOW_ENDPOINTS["wf-sys-01"]).toBeUndefined();
  });

  it("rejects unknown arbitrary paths", async () => {
    await expect(
      invokeWorkflow({
        path: "arbitrary-endpoint",
        env: BASE_ENV,
      })
    ).rejects.toThrow(GatewayError);
  });

  it("blocks internal endpoints by default when ENABLE_INTERNAL_TESTS=false", async () => {
    await expect(
      invokeWorkflow({
        path: "wf-05-propose",
        jsonBody: { company_id: "x", application_id: "y" },
        env: BASE_ENV,
      })
    ).rejects.toMatchObject({ status: 403, code: "INTERNAL_TESTS_DISABLED" });
  });

  it("forwards real user JWT and scrubs secrets from sync responses", async () => {
    let capturedUrl = "";
    let capturedHeaders: Record<string, string> = {};

    const fakeFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedHeaders = (init?.headers || {}) as Record<string, string>;
      return new Response(
        JSON.stringify({
          ok: true,
          requisition_id: "78ccc173-460a-4014-b0aa-212ce9de2de7",
          secret_token: "a".repeat(64),
        }),
        { status: 201, headers: { "content-type": "application/json" } }
      );
    };

    const res = await invokeWorkflow({
      path: "wf-01-create-requisition",
      jsonBody: { title: "Data Analyst" },
      userAccessToken: "user-jwt-abc",
      env: BASE_ENV,
      fetcher: fakeFetch,
    });

    expect(capturedUrl).toBe("https://n8n.example.test/webhook/wf-01-create-requisition");
    expect(capturedHeaders.Authorization).toBe("Bearer user-jwt-abc");
    expect(res.outcome).toBe("confirmed");
    expect(res.httpStatus).toBe(201);
    expect((res.body as { secret_token: string }).secret_token).toBe("[redacted]");
  });

  it("marks asynchronous 2xx responses as pending rather than confirmed", async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ message: "Workflow was started" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });

    const res = await invokeWorkflow({
      path: "wf-03-screen-cv",
      jsonBody: { company_id: "c", application_id: "a", document_id: "d" },
      env: { ...BASE_ENV, ENABLE_INTERNAL_TESTS: "true" },
      fetcher: fakeFetch,
    });

    expect(res.mode).toBe("async");
    expect(res.outcome).toBe("pending");
    expect(res.warning).toContain("asynchronously");
  });

  it("does not treat sync 200 without ok:true as confirmed", async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ status: "partial" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });

    const res = await invokeWorkflow({
      path: "wf-14-report",
      jsonBody: { from: "2026-01-01", to: "2026-01-31" },
      userAccessToken: "jwt-123",
      env: BASE_ENV,
      fetcher: fakeFetch,
    });

    expect(res.outcome).toBe("failed");
    expect(res.warning).toContain("without ok:true");
  });

  it("sends multipart form-data with server-side portal key for WF-02", async () => {
    let seenPortalKey = "";
    let hasCvFile = false;

    const fakeFetch: typeof fetch = async (_input, init) => {
      const h = (init?.headers || {}) as Record<string, string>;
      seenPortalKey = h["X-SmartHire-Portal-Key"] || "";
      const fd = init?.body as FormData;
      hasCvFile = fd instanceof FormData && fd.get("cv") !== null;
      return new Response(
        JSON.stringify({ ok: true, duplicate: false, application_id: "app-1" }),
        { status: 202, headers: { "content-type": "application/json" } }
      );
    };

    const res = await invokeWorkflow({
      path: "wf-02-candidate-apply",
      multipartFields: { posting_id: "p1", full_name: "Test", consent: "true" },
      multipartFile: {
        fieldName: "cv",
        fileName: "resume.pdf",
        mimeType: "application/pdf",
        buffer: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
      },
      env: BASE_ENV,
      fetcher: fakeFetch,
    });

    expect(seenPortalKey).toBe("portal-secret-value");
    expect(hasCvFile).toBe(true);
    expect(res.outcome).toBe("confirmed");
    expect(res.httpStatus).toBe(202);
  });

  it("handles upstream HTML or network failure gracefully", async () => {
    const htmlFetch: typeof fetch = async () =>
      new Response("<html><body>ngrok offline</body></html>", { status: 502 });

    const res = await invokeWorkflow({
      path: "wf-14-report",
      jsonBody: {},
      userAccessToken: "jwt-123",
      env: BASE_ENV,
      fetcher: htmlFetch,
    });

    expect(res.outcome).toBe("failed");
    expect(res.httpStatus).toBe(502);
    expect((res.body as { error: string }).error).toBe("HTML_UPSTREAM_RESPONSE");
  });
});
