"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { ConfirmDialog, EmptyState, StatusChip, WorkflowResultAlert } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";
import type { WorkflowExecutionResult } from "@/types/domain";

interface ReadyItem {
  application_id: string;
  candidate_id: string;
  candidate_name: string;
  job_title: string;
  requisition_id: string;
  headcount: number;
  hired_count: number;
  stage: string;
  offer_start_date: string | null;
  readiness: { ok: boolean; missing: string[] };
}

export function ReadyToHireClient({
  items,
  internalEnabled,
}: {
  items: ReadyItem[];
  internalEnabled: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [confirmTarget, setConfirmTarget] = useState<ReadyItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  async function triggerCheck(applicationId: string) {
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-11-check", {
        application_id: applicationId,
      });
      setResult(res);
      const missing = (res.body as { missing?: string[] } | null)?.missing;
      pushToast({
        tone: res.outcome === "failed" ? "error" : "info",
        title: missing?.length ? "Not ready yet: documents missing" : "Readiness check triggered (WF-11)",
        description:
          missing && missing.length > 0
            ? `Upload ${missing.join(", ")} under Background checks, then run the check again.`
            : res.warning || "Refresh to see if application moved to ready_to_hire.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function confirmHire() {
    if (!confirmTarget) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-11-confirm", {
        application_id: confirmTarget.application_id,
      });
      setResult(res);
      setConfirmTarget(null);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: "Hire Confirmed (WF-11)",
          description: `${confirmTarget.candidate_name} is now officially hired.`,
        });
        router.refresh();
      } else {
        pushToast({
          tone: "error",
          title: "Hire confirmation rejected",
          description: res.warning || "Verify all prerequisites and open headcount.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <WorkflowResultAlert result={result} onRefresh={() => router.refresh()} />

      {items.length === 0 ? (
        <EmptyState
          title="No candidates in final hiring stages"
          description="Applications appear here once they enter background_check, ready_to_hire, or hired."
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const canConfirm =
              item.stage === "ready_to_hire" &&
              item.readiness?.ok &&
              item.hired_count < item.headcount;

            return (
              <div key={item.application_id} className="card-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/applications/${item.application_id}`}
                        className="text-base font-bold text-navy-900 hover:text-teal-600 dark:text-white"
                      >
                        {item.candidate_name}
                      </Link>
                      <StatusChip status={item.stage} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Role:{" "}
                      <Link
                        href={`/jobs/${item.requisition_id}`}
                        className="font-semibold hover:text-teal-600"
                      >
                        {item.job_title}
                      </Link>{" "}
                      · Headcount: {item.hired_count}/{item.headcount} hired · Start
                      Date: {formatDate(item.offer_start_date)}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                      {item.readiness?.ok ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                          <CheckCircle2 className="h-4 w-4" />
                          All SQL readiness checks passed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="h-4 w-4" />
                          Missing items: {(item.readiness?.missing || []).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {item.stage === "background_check" && (
                      <button
                        type="button"
                        disabled={busy || !internalEnabled}
                        onClick={() => triggerCheck(item.application_id)}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Run Readiness Check (WF-11)
                      </button>
                    )}

                    {item.stage === "ready_to_hire" && (
                      <button
                        type="button"
                        disabled={busy || !canConfirm}
                        onClick={() => setConfirmTarget(item)}
                        className="btn-primary px-4 py-1.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirm Final Hire (WF-11)
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        busy={busy}
        title="Confirm Final Hire?"
        description={
          confirmTarget
            ? `Explicit human confirmation to hire ${confirmTarget.candidate_name} for ${confirmTarget.job_title} via WF-11. This moves the application to "hired" and triggers WF-12 closure evaluation.`
            : ""
        }
        confirmLabel="Confirm Hire"
        onConfirm={confirmHire}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
