import { getServerConfig, isHeaderNameSafe } from "@/lib/config";
import { scrubSensitiveData } from "@/lib/security/scrub";
import {
  WORKFLOW_ENDPOINTS,
  mapWorkflowError,
  type WorkflowAuthType,
  type WorkflowEndpointSpec,
} from "@/lib/n8n/catalog";
import type { WorkflowExecutionResult } from "@/types/domain";

export interface InvokeWorkflowParams {
  path: string;
  jsonBody?: Record<string, unknown>;
  multipartFields?: Record<string, string>;
  multipartFile?: {
    fieldName: "cv" | "file";
    fileName: string;
    mimeType: string;
    buffer: Uint8Array;
  };
  userAccessToken?: string;
  useTestWebhook?: boolean;
  /**
   * Staging-only override for endpoints whose live n8n webhook credential
   * differs from the catalog.
   */
  authOverride?: WorkflowAuthType;
  env?: NodeJS.ProcessEnv;
  fetcher?: typeof fetch;
}

export class GatewayError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function invokeWorkflow(
  params: InvokeWorkflowParams
): Promise<WorkflowExecutionResult> {
  const spec: WorkflowEndpointSpec | undefined = WORKFLOW_ENDPOINTS[params.path];
  if (!spec) {
    throw new GatewayError(404, "UNKNOWN_WORKFLOW", "Unknown workflow endpoint");
  }

  const cfg = getServerConfig(params.env);
  if (!cfg.n8nWebhookBase || !cfg.n8nWebhookBase.endsWith("/webhook")) {
    throw new GatewayError(
      503,
      "N8N_NOT_CONFIGURED",
      "N8N_WEBHOOK_BASE is missing or does not end with /webhook"
    );
  }

  const authType: WorkflowAuthType = params.authOverride ?? spec.auth;

  if (authType === "internal" && !cfg.enableInternalTests) {
    throw new GatewayError(
      403,
      "INTERNAL_TESTS_DISABLED",
      "Internal workflow triggers are disabled until staging email/calendar redirection is confirmed (ENABLE_INTERNAL_TESTS=true)."
    );
  }

  let baseUrl = cfg.n8nWebhookBase;
  if (params.useTestWebhook) {
    if (!cfg.enableTestWebhooks) {
      throw new GatewayError(
        403,
        "TEST_WEBHOOKS_DISABLED",
        "Test webhook mode (/webhook-test) is disabled."
      );
    }
    baseUrl = baseUrl.replace(/\/webhook$/, "/webhook-test");
  }

  const headers: Record<string, string> = {
    "ngrok-skip-browser-warning": "1",
  };

  if (authType === "jwt") {
    if (!params.userAccessToken) {
      throw new GatewayError(401, "UNAUTHORIZED", "User JWT is required");
    }
    headers.Authorization = `Bearer ${params.userAccessToken}`;
  } else if (authType === "internal") {
    if (!isHeaderNameSafe(cfg.n8nInternalHeaderName) || !cfg.n8nInternalKey) {
      throw new GatewayError(
        503,
        "MISSING_INTERNAL_AUTH",
        "Set N8N_INTERNAL_HEADER_NAME and N8N_INTERNAL_KEY in .env.local"
      );
    }
    headers[cfg.n8nInternalHeaderName] = cfg.n8nInternalKey;
  } else if (authType === "portal") {
    if (!isHeaderNameSafe(cfg.n8nPortalHeaderName) || !cfg.n8nPortalKey) {
      throw new GatewayError(
        503,
        "MISSING_PORTAL_AUTH",
        "Set N8N_PORTAL_HEADER_NAME and N8N_PORTAL_KEY in .env.local"
      );
    }
    headers[cfg.n8nPortalHeaderName] = cfg.n8nPortalKey;
  }

  let body: BodyInit;
  if (spec.contentType === "multipart") {
    if (!params.multipartFile || params.multipartFile.fieldName !== spec.fileField) {
      throw new GatewayError(
        400,
        "INVALID_INPUT",
        `Required file field "${spec.fileField}" is missing`
      );
    }
    const fd = new FormData();
    for (const [k, v] of Object.entries(params.multipartFields || {})) {
      fd.append(k, v);
    }
    const arrayCopy = Uint8Array.from(params.multipartFile.buffer);
    const blob = new Blob([arrayCopy], {
      type: params.multipartFile.mimeType || "application/octet-stream",
    });
    fd.append(
      params.multipartFile.fieldName,
      blob,
      params.multipartFile.fileName
    );
    body = fd;
  } else {
    headers["content-type"] = "application/json";
    body = JSON.stringify(params.jsonBody || {});
  }

  const fetchImpl = params.fetcher || fetch;
  const startedAt = Date.now();
  let response: Response;
  try {
    response = await fetchImpl(`${baseUrl}/${spec.path}`, {
      method: "POST",
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    const mapped = mapWorkflowError(
      502,
      null,
      isTimeout ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNREACHABLE"
    );
    return {
      workflow: spec.workflow,
      path: spec.path,
      method: "POST",
      httpStatus: 502,
      durationMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      mode: spec.mode,
      outcome: "failed",
      body: { ok: false, error: mapped.code, message: mapped.messageEn },
      warning: mapped.messageEn,
      errorCode: mapped.code,
    };
  }

  const durationMs = Date.now() - startedAt;
  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText.trim().length > 0) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = /<html|<!doctype/i.test(rawText)
        ? {
            error: "HTML_UPSTREAM_RESPONSE",
            detail: "Received HTML instead of JSON — check ngrok tunnel or n8n webhook URL",
          }
        : { raw: rawText.slice(0, 1500) };
    }
  }

  const scrubbedBody = scrubSensitiveData(parsed);
  const okFlag =
    Boolean(scrubbedBody) &&
    typeof scrubbedBody === "object" &&
    "ok" in (scrubbedBody as Record<string, unknown>) &&
    (scrubbedBody as { ok: unknown }).ok === true;

  if (spec.mode === "async") {
    if (response.ok) {
      return {
        workflow: spec.workflow,
        path: spec.path,
        method: "POST",
        httpStatus: response.status,
        durationMs,
        timestamp: new Date().toISOString(),
        mode: "async",
        outcome: "pending",
        body: scrubbedBody,
        warning:
          "Webhook accepted asynchronously (HTTP 2xx). Refresh live database records or inspect n8n Executions to confirm completion.",
      };
    }
    const mapped = mapWorkflowError(response.status, scrubbedBody);
    return {
      workflow: spec.workflow,
      path: spec.path,
      method: "POST",
      httpStatus: response.status,
      durationMs,
      timestamp: new Date().toISOString(),
      mode: "async",
      outcome: "failed",
      body: scrubbedBody,
      warning: mapped.messageEn,
      errorCode: mapped.code,
    };
  }

  // Sync mode: require both 2xx expected code and explicit ok === true
  if (response.ok && okFlag) {
    return {
      workflow: spec.workflow,
      path: spec.path,
      method: "POST",
      httpStatus: response.status,
      durationMs,
      timestamp: new Date().toISOString(),
      mode: "sync",
      outcome: "confirmed",
      body: scrubbedBody,
      warning: null,
    };
  }

  const mapped = mapWorkflowError(response.status, scrubbedBody);
  return {
    workflow: spec.workflow,
    path: spec.path,
    method: "POST",
    httpStatus: response.status,
    durationMs,
    timestamp: new Date().toISOString(),
    mode: "sync",
    outcome: "failed",
    body: scrubbedBody,
    warning: response.ok
      ? "HTTP 2xx returned without ok:true — result unconfirmed; verify database state."
      : mapped.messageEn,
    errorCode: mapped.code,
  };
}
