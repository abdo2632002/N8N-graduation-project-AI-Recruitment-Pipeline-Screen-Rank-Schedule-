"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, RefreshCw, Terminal, Trash2, AlertTriangle } from "lucide-react";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { StatusChip, WorkflowResultAlert } from "@/components/ui/Primitives";
import { formatDateTime } from "@/lib/format";
import type {
  NotificationDeliveryRecord,
  WorkflowEventRecord,
  WorkflowExecutionResult,
} from "@/types/domain";

interface DiagLog extends WorkflowExecutionResult {
  id: string;
}

export function DiagnosticsClient({
  events,
  notifications,
  applications,
  auditLogsNote,
  internalEnabled,
  testWebhooksEnabled,
  n8nEditorUrl,
}: {
  events: WorkflowEventRecord[];
  notifications: NotificationDeliveryRecord[];
  applications: Array<{
    id: string;
    candidate_name: string;
    stage: string;
    job_title: string;
  }>;
  auditLogsNote: string | null;
  internalEnabled: boolean;
  testWebhooksEnabled: boolean;
  n8nEditorUrl: string | null;
}) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [logs, setLogs] = useState<DiagLog[]>([]);
  const [svcAppId, setSvcAppId] = useState(applications[0]?.id || "");
  const [svcStage, setSvcStage] = useState<"pre_screening" | "withdrawn">(
    "pre_screening"
  );
  const [svcReason, setSvcReason] = useState("Staging transition check");
  const [testMode, setTestMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  async function refreshLogs() {
    const res = await fetch("/api/diagnostics/logs");
    if (res.ok) {
      const data = await res.json();
      setLogs(data.entries || []);
    }
  }

  useEffect(() => {
    refreshLogs();
  }, []);

  async function clearLogs() {
    await fetch("/api/diagnostics/logs", { method: "DELETE" });
    setLogs([]);
  }

  async function runStageService() {
    if (!svcAppId) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson(
        "svc-01-transition",
        {
          application_id: svcAppId,
          to_stage: svcStage,
          reason: svcReason.trim() || null,
        },
        { testMode }
      );
      setResult(res);
      await refreshLogs();
      pushToast({
        tone: res.outcome === "confirmed" ? "success" : "error",
        title: "WF-SVC-01 executed",
        description: res.warning || "Transition confirmed by database.",
      });
      if (res.outcome === "confirmed") router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <WorkflowResultAlert
        result={result}
        onRefresh={() => {
          refreshLogs();
          router.refresh();
        }}
      />

      {/* Info Banner for WF-SYS-01 & n8n Editor */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="space-y-1 text-xs">
          <p className="font-bold text-navy-900 dark:text-white">
            WF-SYS-01 (Global Error Handler) & n8n Observability
          </p>
          <p className="text-slate-600 dark:text-slate-400">
            <code>WF-SYS-01</code> uses n8n&apos;s Error Trigger and has{" "}
            <strong>no HTTP webhook</strong>. Verify it is attached as the Error
            Workflow inside each n8n workflow&apos;s settings. All responses logged
            below are scrubbed of tokens, JWTs, keys, and passwords.
          </p>
          {auditLogsNote && (
            <p className="text-amber-700 dark:text-amber-300">{auditLogsNote}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {n8nEditorUrl && (
            <a
              href={n8nEditorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary text-xs"
            >
              Open n8n Executions
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              refreshLogs();
              router.refresh();
            }}
            className="btn-primary text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Live DB
          </button>
        </div>
      </div>

      {/* Gateway Execution Log */}
      <section className="card-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-navy-800">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <Terminal className="h-4 w-4 text-teal-600" />
            Sanitized Gateway Execution Log ({logs.length})
          </h2>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={clearLogs}
              className="btn-secondary px-2.5 py-1 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {logs.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            No workflow calls recorded in this server session for the active company.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-navy-800">
            {logs.map((entry) => (
              <div key={entry.id} className="p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-navy-900 dark:text-white">
                      {entry.method} /{entry.path}
                    </span>
                    <StatusChip
                      status={
                        entry.outcome === "confirmed"
                          ? "completed"
                          : entry.outcome === "pending"
                          ? "pending"
                          : "failed"
                      }
                      label={`${entry.outcome} · HTTP ${entry.httpStatus}`}
                    />
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] dark:bg-navy-800">
                      {entry.mode}
                    </span>
                  </div>
                  <span className="text-slate-500">
                    {entry.durationMs} ms · {formatDateTime(entry.timestamp)}
                  </span>
                </div>
                {entry.warning && (
                  <p className="mt-1.5 text-amber-700 dark:text-amber-300">
                    {entry.warning}
                  </p>
                )}
                <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                  {JSON.stringify(entry.body, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Limited Admin Staging Test for WF-SVC-01 */}
      <section className="card-surface p-5">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-500" />
          <div>
            <h2 className="text-sm font-bold text-navy-900 dark:text-white">
              Internal Stage Service Test (WF-SVC-01 · Admin Diagnostics Only)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Not a normal recruiting action. Restricted to safe staging values (
              <code>pre_screening</code> / <code>withdrawn</code>) and requires{" "}
              <code>ENABLE_INTERNAL_TESTS=true</code>.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <select
            value={svcAppId}
            onChange={(e) => setSvcAppId(e.target.value)}
            className="input-base max-w-xs"
          >
            <option value="">Select application…</option>
            {applications.map((a) => (
              <option key={a.id} value={a.id}>
                {a.candidate_name} · {a.job_title} ({a.stage})
              </option>
            ))}
          </select>
          <select
            value={svcStage}
            onChange={(e) =>
              setSvcStage(e.target.value as "pre_screening" | "withdrawn")
            }
            className="input-base w-44"
          >
            <option value="pre_screening">pre_screening</option>
            <option value="withdrawn">withdrawn</option>
          </select>
          <input
            type="text"
            value={svcReason}
            onChange={(e) => setSvcReason(e.target.value)}
            placeholder="Reason"
            className="input-base w-52"
          />
          {testWebhooksEnabled && (
            <label className="flex items-center gap-1.5 pb-2 text-xs">
              <input
                type="checkbox"
                checked={testMode}
                onChange={(e) => setTestMode(e.target.checked)}
              />
              Use /webhook-test
            </label>
          )}
          <button
            type="button"
            disabled={busy || !svcAppId || !internalEnabled}
            onClick={runStageService}
            className="btn-secondary text-xs"
          >
            Run WF-SVC-01
          </button>
        </div>
      </section>

      {/* Live DB Tables Snapshot */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-surface overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3 dark:border-navy-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              automation.workflow_events ({events.length})
            </h3>
          </div>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {events.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-2 font-mono">{e.event_type}</td>
                    <td className="px-3 py-2">
                      <StatusChip status={e.status} />
                    </td>
                    <td className="px-4 py-2 text-slate-500">
                      {formatDateTime(e.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card-surface overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3 dark:border-navy-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              automation.notification_delivery ({notifications.length})
            </h3>
          </div>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {notifications.map((n) => (
                  <tr key={n.id}>
                    <td className="px-4 py-2 font-mono text-[11px]">{n.dedupe_key}</td>
                    <td className="px-3 py-2">
                      <StatusChip status={n.status} />
                    </td>
                    <td className="px-4 py-2 text-slate-500">
                      {formatDateTime(n.updated_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
