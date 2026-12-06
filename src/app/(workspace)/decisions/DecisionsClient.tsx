"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, Scale } from "lucide-react";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import {
  EmptyState,
  StatusChip,
  WorkflowResultAlert,
} from "@/components/ui/Primitives";
import type { WorkflowExecutionResult } from "@/types/domain";

interface DecisionQueueItem {
  application_id: string;
  candidate_id: string;
  candidate_name: string;
  job_title: string;
  stage: string;
  ai_match_score: number | null;
  decision_status: string | null;
  decision_reason: string | null;
  decision_at: string | null;
  aggregate: {
    complete: boolean;
    avg_overall: number | null;
    count: number;
    expected: number;
  };
  ai_suggestion: Record<string, unknown> | null;
}

export function DecisionsClient({
  queue,
  internalEnabled,
}: {
  queue: DecisionQueueItem[];
  internalEnabled: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  async function prepareAiSummary(applicationId: string) {
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-07-prepare", {
        application_id: applicationId,
      });
      setResult(res);
      pushToast({
        tone: res.outcome === "failed" ? "error" : "info",
        title: "AI Decision Summary Requested (WF-07)",
        description: res.warning || "Refresh to see logged AI advisory note.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function submitDecision(
    applicationId: string,
    decision: "hire" | "reject" | "hold" | "reinterview"
  ) {
    const reason = (reasons[applicationId] || "").trim();
    if ((decision === "reject" || decision === "hold") && reason.length < 3) {
      pushToast({
        tone: "warning",
        title: "Reason required",
        description: "Provide at least 3 characters when rejecting or placing on hold.",
      });
      return;
    }

    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-07-decide", {
        application_id: applicationId,
        decision,
        reason: reason || null,
      });
      setResult(res);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: `Human decision recorded: ${decision}`,
          description: "Processed via WF-07.",
        });
        router.refresh();
      } else {
        pushToast({
          tone: "error",
          title: "Decision rejected",
          description: res.warning || "Verify all interview feedback is submitted.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <WorkflowResultAlert result={result} onRefresh={() => router.refresh()} />

      {queue.length === 0 ? (
        <EmptyState
          title="No candidates in decision stage"
          description="Applications reach this queue once interviews are scheduled and evaluated."
        />
      ) : (
        <div className="space-y-4">
          {queue.map((item) => {
            const agg = item.aggregate;
            const readyToDecide = item.stage === "interview" && agg?.complete;
            const aiSug = item.ai_suggestion as {
              suggested_decision?: string;
              confidence?: string;
              summary?: string;
            } | null;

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
                      {item.decision_status && (
                        <StatusChip
                          status={item.decision_status}
                          label={`Decision: ${item.decision_status}`}
                        />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Role: <strong>{item.job_title}</strong> · Screening Score:{" "}
                      <strong className="font-mono">
                        {item.ai_match_score !== null ? `${item.ai_match_score}%` : "Manual"}
                      </strong>{" "}
                      · Interview Feedback:{" "}
                      <strong>
                        {agg?.count ?? 0}/{agg?.expected ?? 0}
                      </strong>
                      {agg?.avg_overall
                        ? ` (Avg ${Number(agg.avg_overall).toFixed(2)}/5)`
                        : ""}
                    </p>
                  </div>

                  {item.stage === "interview" && (
                    <button
                      type="button"
                      disabled={busy || !internalEnabled}
                      onClick={() => prepareAiSummary(item.application_id)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                      Generate Advisory Summary
                    </button>
                  )}
                </div>

                {aiSug && (
                  <div className="mt-3 rounded-lg border border-teal-200 bg-teal-50/70 p-3 text-xs text-navy-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-slate-100">
                    <p className="font-semibold text-teal-800 dark:text-teal-300">
                      AI Advisory Suggestion (Non-Binding):{" "}
                      {aiSug.suggested_decision || "Review manually"}{" "}
                      {aiSug.confidence ? `(confidence: ${aiSug.confidence})` : ""}
                    </p>
                    {aiSug.summary && <p className="mt-1">{aiSug.summary}</p>}
                  </div>
                )}

                {item.stage === "interview" && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-navy-800">
                    {!readyToDecide && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Waiting for all non-cancelled interviews to be completed and
                        evaluated before a final decision can be recorded.
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={reasons[item.application_id] || ""}
                        onChange={(e) =>
                          setReasons((prev) => ({
                            ...prev,
                            [item.application_id]: e.target.value,
                          }))
                        }
                        placeholder="Decision rationale (required for Reject / Hold)"
                        className="input-base min-w-[240px] flex-1 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy || !readyToDecide}
                        onClick={() => submitDecision(item.application_id, "hire")}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        <Scale className="h-3.5 w-3.5" />
                        Hire (Move to Offer)
                      </button>
                      <button
                        type="button"
                        disabled={busy || !readyToDecide}
                        onClick={() => submitDecision(item.application_id, "reinterview")}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        Re-interview
                      </button>
                      <button
                        type="button"
                        disabled={busy || !readyToDecide}
                        onClick={() => submitDecision(item.application_id, "hold")}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        Hold
                      </button>
                      <button
                        type="button"
                        disabled={busy || !readyToDecide}
                        onClick={() => submitDecision(item.application_id, "reject")}
                        className="btn-danger px-3 py-1.5 text-xs"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
