"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, CheckCircle2, RefreshCw, Sparkles, XCircle } from "lucide-react";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { WorkflowResultAlert } from "@/components/ui/Primitives";
import type { ApplicationStage, MemberRecord, WorkflowExecutionResult } from "@/types/domain";

export function ApplicationActionBar({
  applicationId,
  stage,
  latestResumeId,
  canRecruit,
  canHr,
  internalEnabled,
  members,
}: {
  applicationId: string;
  stage: ApplicationStage;
  latestResumeId: string | null;
  canRecruit: boolean;
  canHr: boolean;
  internalEnabled: boolean;
  members: MemberRecord[];
}) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [excludeReason, setExcludeReason] = useState("");
  const [interviewerUserId, setInterviewerUserId] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  async function runAction(path: string, payload: Record<string, unknown>, label: string) {
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson(path, payload);
      setResult(res);
      pushToast({
        tone:
          res.outcome === "confirmed"
            ? "success"
            : res.outcome === "pending"
            ? "info"
            : "error",
        title: label,
        description: res.warning || "Action confirmed.",
      });
      if (res.outcome === "confirmed") {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <WorkflowResultAlert result={result} onRefresh={() => router.refresh()} />

      <div className="card-surface flex flex-wrap items-center gap-2.5 p-4">
        <span className="me-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Stage Actions:
        </span>

        {/* WF-03 Retry CV Screening (internal opt-in) */}
        {canHr &&
          latestResumeId &&
          ["applied", "pre_screening", "under_review"].includes(stage) && (
            <button
              type="button"
              disabled={busy || !internalEnabled}
              title={
                internalEnabled
                  ? "Trigger WF-03 AI CV Screening"
                  : "Enable ENABLE_INTERNAL_TESTS=true to trigger internal workflows"
              }
              onClick={() =>
                runAction(
                  "wf-03-screen-cv",
                  { application_id: applicationId, document_id: latestResumeId },
                  "CV Screening Triggered (WF-03)"
                )
              }
              className="btn-secondary text-xs"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-600" />
              Retry AI Screening (WF-03)
            </button>
          )}

        {/* WF-04 Shortlist Approve / Exclude */}
        {canRecruit && stage === "under_review" && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  "wf-04-decide",
                  { application_id: applicationId, decision: "approve", reason: null },
                  "Candidate Shortlisted (WF-04)"
                )
              }
              className="btn-primary text-xs"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve for Shortlist
            </button>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={excludeReason}
                onChange={(e) => setExcludeReason(e.target.value)}
                placeholder="Exclusion reason (min 3 chars)"
                className="input-base w-52 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={busy || excludeReason.trim().length < 3}
                onClick={() =>
                  runAction(
                    "wf-04-decide",
                    {
                      application_id: applicationId,
                      decision: "exclude",
                      reason: excludeReason.trim(),
                    },
                    "Candidate Excluded (WF-04)"
                  )
                }
                className="btn-danger text-xs"
              >
                <XCircle className="h-3.5 w-3.5" />
                Exclude
              </button>
            </div>
          </>
        )}

        {/* WF-05 Propose Interview */}
        {canHr && ["shortlisted", "interview"].includes(stage) && (
          <select
            value={interviewerUserId}
            onChange={(e) => setInterviewerUserId(e.target.value)}
            className="input-base max-w-[16rem] text-xs"
            title="Interviewer. Leave unset to use the department manager."
          >
            <option value="">Interviewer: department manager (default)</option>
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.full_name || m.user_id} · {m.role}
              </option>
            ))}
          </select>
        )}
        {canHr && ["shortlisted", "interview"].includes(stage) && (
          <button
            type="button"
            disabled={busy || !internalEnabled}
            title={
              internalEnabled
                ? "Propose interview slot via WF-05"
                : "Enable ENABLE_INTERNAL_TESTS=true after verifying staging calendar redirection"
            }
            onClick={() =>
              runAction(
                "wf-05-propose",
                {
                  application_id: applicationId,
                  ...(interviewerUserId
                    ? { interviewer_user_id: interviewerUserId }
                    : {}),
                },
                "Interview Proposal Sent (WF-05)"
              )
            }
            className="btn-secondary text-xs"
          >
            <Calendar className="h-3.5 w-3.5 text-teal-600" />
            Propose Interview Slot (WF-05)
          </button>
        )}

        {/* WF-10 Start Background Check */}
        {canHr && stage === "offer_accepted" && (
          <button
            type="button"
            disabled={busy || !internalEnabled}
            onClick={() =>
              runAction(
                "wf-10-start",
                { application_id: applicationId },
                "Background Check Triggered (WF-10)"
              )
            }
            className="btn-secondary text-xs"
          >
            Start Background Check (WF-10)
          </button>
        )}

        {/* WF-11 Check Readiness & Confirm Hire */}
        {canHr && stage === "background_check" && (
          <button
            type="button"
            disabled={busy || !internalEnabled}
            onClick={() =>
              runAction(
                "wf-11-check",
                { application_id: applicationId },
                "Readiness Check Triggered (WF-11)"
              )
            }
            className="btn-secondary text-xs"
          >
            Check Hire Readiness (WF-11)
          </button>
        )}

        {canHr && stage === "ready_to_hire" && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              runAction(
                "wf-11-confirm",
                { application_id: applicationId },
                "Hire Confirmed (WF-11)"
              )
            }
            className="btn-primary text-xs"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Confirm Final Hire (WF-11)
          </button>
        )}

        <button
          type="button"
          onClick={() => router.refresh()}
          className="btn-secondary ms-auto px-3 py-1.5 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>
    </div>
  );
}
