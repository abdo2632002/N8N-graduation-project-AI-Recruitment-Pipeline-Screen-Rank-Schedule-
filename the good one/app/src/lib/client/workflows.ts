import type { WorkflowExecutionResult } from "@/types/domain";

export async function callWorkflowJson(
  path: string,
  payload: Record<string, unknown>,
  options?: { testMode?: boolean }
): Promise<WorkflowExecutionResult> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (options?.testMode) {
    headers["x-webhook-mode"] = "test";
  }

  const res = await fetch(`/api/workflows/${encodeURIComponent(path)}`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => null);
  if (data && typeof data === "object" && "outcome" in data) {
    return data as WorkflowExecutionResult;
  }

  return {
    workflow: path.toUpperCase(),
    path,
    method: "POST",
    httpStatus: res.status,
    durationMs: 0,
    timestamp: new Date().toISOString(),
    mode: "sync",
    outcome: "failed",
    body: data,
    warning:
      (data && typeof data === "object" && "message" in data
        ? String((data as { message: unknown }).message)
        : null) || `Request failed with HTTP ${res.status}`,
    errorCode:
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : "REQUEST_FAILED",
  };
}

export async function callWorkflowMultipart(
  path: string,
  formData: FormData
): Promise<WorkflowExecutionResult> {
  const res = await fetch(`/api/workflows/${encodeURIComponent(path)}`, {
    method: "POST",
    body: formData,
  });

  const data = await res.json().catch(() => null);
  if (data && typeof data === "object" && "outcome" in data) {
    return data as WorkflowExecutionResult;
  }

  return {
    workflow: path.toUpperCase(),
    path,
    method: "POST",
    httpStatus: res.status,
    durationMs: 0,
    timestamp: new Date().toISOString(),
    mode: "sync",
    outcome: "failed",
    body: data,
    warning:
      (data && typeof data === "object" && "message" in data
        ? String((data as { message: unknown }).message)
        : null) || `Upload failed with HTTP ${res.status}`,
    errorCode:
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : "UPLOAD_FAILED",
  };
}
