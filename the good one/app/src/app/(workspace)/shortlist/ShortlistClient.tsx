"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, RefreshCw, Sparkles, XCircle } from "lucide-react";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import {
  EmptyState,
  StatusChip,
  WorkflowResultAlert,
} from "@/components/ui/Primitives";
import type { RequisitionOverview, WorkflowExecutionResult } from "@/types/domain";

interface RankedCandidate {
  application_id: string;
  candidate_id: string;
  full_name: string;
  screening_score: number | null;
  band: string | null;
  strengths: string[] | null;
  concerns: string[] | null;
  headcount: number;
  rank: number;
}

export function ShortlistClient({
  requisitions,
  canHr,
  internalEnabled,
}: {
  requisitions: RequisitionOverview[];
  canHr: boolean;
  internalEnabled: boolean;
}) {
  const { pushToast } = useApp();
  const [selectedReq, setSelectedReq] = useState(
    requisitions[0]?.requisition_id || ""
  );
  const [candidates, setCandidates] = useState<RankedCandidate[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  async function loadRanked() {
    if (!selectedReq) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-04-list", {
        requisition_id: selectedReq,
      });
      setResult(res);
      if (res.outcome === "confirmed") {
        const body = (res.body || {}) as { candidates?: RankedCandidate[] };
        setCandidates(Array.isArray(body.candidates) ? body.candidates : []);
        setLoaded(true);
      } else {
        pushToast({
          tone: "error",
          title: "Failed to load ranked candidates",
          description: res.warning || "Check WF-04 status.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function triggerPrepare() {
    if (!selectedReq) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-04-prepare", {
        requisition_id: selectedReq,
      });
      setResult(res);
      pushToast({
        tone: res.outcome === "failed" ? "error" : "info",
        title: "WF-04 Prepare sent",
        description: res.warning || "Notification triggered.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function decide(appId: string, decision: "approve" | "exclude") {
    const reason = (reasons[appId] || "").trim();
    if (decision === "exclude" && reason.length < 3) {
      pushToast({
        tone: "warning",
        title: "Reason required",
        description: "Enter at least 3 characters explaining exclusion.",
      });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-04-decide", {
        application_id: appId,
        decision,
        reason: reason || null,
      });
      setResult(res);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: decision === "approve" ? "Candidate shortlisted" : "Candidate excluded",
          description: "Reloading ranked list…",
        });
        await loadRanked();
      } else {
        pushToast({
          tone: "error",
          title: "Shortlist decision failed",
          description: res.warning || "Check stage/permissions.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <WorkflowResultAlert result={result} onRefresh={loadRanked} />

      <div className="card-surface flex flex-wrap items-end gap-3 p-5">
        <div className="min-w-[260px] flex-1">
          <label htmlFor="req-select" className="mb-1 block text-xs font-semibold">
            Select Job Requisition
          </label>
          <select
            id="req-select"
            value={selectedReq}
            onChange={(e) => {
              setSelectedReq(e.target.value);
              setLoaded(false);
              setCandidates([]);
            }}
            className="input-base"
          >
            {requisitions.map((r) => (
              <option key={r.requisition_id} value={r.requisition_id}>
                {r.title} ({r.status} · {r.application_count} apps)
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          disabled={busy || !selectedReq}
          onClick={loadRanked}
          className="btn-primary text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Load Ranked Candidates (WF-04)
        </button>

        {canHr && (
          <button
            type="button"
            disabled={busy || !selectedReq || !internalEnabled}
            title={
              internalEnabled
                ? "Notify recruiters via wf-04-prepare"
                : "Requires ENABLE_INTERNAL_TESTS=true"
            }
            onClick={triggerPrepare}
            className="btn-secondary text-xs"
          >
            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
            Notify Shortlist Ready
          </button>
        )}
      </div>

      {!loaded ? (
        <EmptyState
          title="Load live rankings from WF-04"
          description="Select a requisition above and click Load Ranked Candidates to fetch candidates currently in the under_review stage."
        />
      ) : candidates.length === 0 ? (
        <EmptyState
          title="No candidates in under_review"
          description="Candidates appear here after CV screening (WF-03) moves them to under_review."
        />
      ) : (
        <div className="space-y-3">
          {candidates.map((c) => (
            <div key={c.application_id} className="card-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-teal-300">
                      #{c.rank}
                    </span>
                    <Link
                      href={`/applications/${c.application_id}`}
                      className="text-base font-bold text-navy-900 hover:text-teal-600 dark:text-white"
                    >
                      {c.full_name}
                    </Link>
                    {c.band && <StatusChip status={c.band} />}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    AI Score:{" "}
                    <strong className="font-mono text-navy-900 dark:text-slate-100">
                      {c.screening_score !== null ? `${c.screening_score}/100` : "Manual Review"}
                    </strong>{" "}
                    · Target headcount: {c.headcount}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => decide(c.application_id, "approve")}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Shortlist
                  </button>
                  <input
                    type="text"
                    value={reasons[c.application_id] || ""}
                    onChange={(e) =>
                      setReasons((prev) => ({
                        ...prev,
                        [c.application_id]: e.target.value,
                      }))
                    }
                    placeholder="Reason to exclude…"
                    className="input-base w-44 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => decide(c.application_id, "exclude")}
                    className="btn-danger px-3 py-1.5 text-xs"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Exclude
                  </button>
                </div>
              </div>

              {(c.strengths?.length || c.concerns?.length) && (
                <div className="mt-4 grid gap-3 border-t border-slate-100 pt-3 text-xs dark:border-navy-800 sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Strengths
                    </p>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                      {(c.strengths || []).join(" · ") || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-amber-700 dark:text-amber-400">
                      Concerns
                    </p>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                      {(c.concerns || []).join(" · ") || "—"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
