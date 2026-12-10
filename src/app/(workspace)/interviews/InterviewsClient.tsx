"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { EmptyState, StatusChip, WorkflowResultAlert } from "@/components/ui/Primitives";
import { formatDateTime } from "@/lib/format";
import type {
  ApplicationDetailsRecord,
  InterviewRecord,
  MemberRecord,
  WorkflowExecutionResult,
} from "@/types/domain";

export function InterviewsClient({
  interviews,
  shortlistedApps,
  currentUserId,
  canRecruit,
  canHr,
  internalEnabled,
  members,
}: {
  interviews: InterviewRecord[];
  shortlistedApps: ApplicationDetailsRecord[];
  currentUserId: string;
  canRecruit: boolean;
  canHr: boolean;
  internalEnabled: boolean;
  members: MemberRecord[];
}) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [proposeAppId, setProposeAppId] = useState(
    shortlistedApps[0]?.application_id || ""
  );
  const [interviewerUserId, setInterviewerUserId] = useState("");
  const [rescheduleTimes, setRescheduleTimes] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  async function proposeSlot() {
    if (!proposeAppId) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-05-propose", {
        application_id: proposeAppId,
        ...(interviewerUserId ? { interviewer_user_id: interviewerUserId } : {}),
      });
      setResult(res);
      pushToast({
        tone: res.outcome === "failed" ? "error" : "info",
        title: "Interview proposal triggered (WF-05)",
        description: res.warning || "Refresh to check created interview.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function manageInterview(
    interviewId: string,
    action: "complete" | "cancel" | "reschedule"
  ) {
    const newTime = rescheduleTimes[interviewId] || "";
    if (action === "reschedule" && !newTime) {
      pushToast({
        tone: "warning",
        title: "New time required",
        description: "Pick a future date and time before rescheduling.",
      });
      return;
    }

    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-05-manage", {
        interview_id: interviewId,
        action,
        new_time: action === "reschedule" ? new Date(newTime).toISOString() : null,
        reason: (reasons[interviewId] || "").trim() || null,
      });
      setResult(res);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: `Interview ${action}d`,
          description: "Updated via WF-05.",
        });
        router.refresh();
      } else {
        pushToast({
          tone: "error",
          title: "Interview update failed",
          description: res.warning || "Check slot conflict or interview state.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function requestFeedback(interviewId: string) {
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-06-request", {
        interview_id: interviewId,
      });
      setResult(res);
      pushToast({
        tone: res.outcome === "failed" ? "error" : "info",
        title: "Feedback request sent (WF-06)",
        description: res.warning || "Interviewer notification queued.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <WorkflowResultAlert result={result} onRefresh={() => router.refresh()} />

      {/* Supported Propose Flow (WF-05 has no manual slot picker endpoint) */}
      {canHr && (
        <div className="card-surface p-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-[260px] flex-1">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
                <Calendar className="h-4 w-4 text-teal-600" />
                Propose Automated Interview Slot (WF-05)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                WF-05 queries Google Calendar FreeBusy for the chosen interviewer and books
                the next available 60-minute slot. Leave the interviewer unset to fall back
                to the requisition department&apos;s manager (staging redirection applies).
              </p>
              <select
                value={proposeAppId}
                onChange={(e) => setProposeAppId(e.target.value)}
                className="input-base mt-3 max-w-md"
              >
                <option value="">Select shortlisted / interview application…</option>
                {shortlistedApps.map((a) => (
                  <option key={a.application_id} value={a.application_id}>
                    {a.candidate_name} · {a.job_title} ({a.stage})
                  </option>
                ))}
              </select>
              <select
                value={interviewerUserId}
                onChange={(e) => setInterviewerUserId(e.target.value)}
                className="input-base mt-2 max-w-md"
              >
                <option value="">Interviewer: department manager (default)</option>
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.full_name || m.user_id} · {m.role}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={busy || !proposeAppId || !internalEnabled}
              title={
                internalEnabled
                  ? "Trigger wf-05-propose"
                  : "Enable ENABLE_INTERNAL_TESTS=true after verifying staging calendar redirection"
              }
              onClick={proposeSlot}
              className="btn-primary text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              Propose Slot (WF-05)
            </button>
          </div>
          {!internalEnabled && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
              Internal trigger disabled (`ENABLE_INTERNAL_TESTS=false`). Confirm
              staging calendar redirection before enabling.
            </p>
          )}
        </div>
      )}

      {/* Interviews List */}
      {interviews.length === 0 ? (
        <EmptyState
          title="No interviews scheduled yet"
          description="Shortlist a candidate in WF-04 to trigger WF-05 interview scheduling."
        />
      ) : (
        <div className="space-y-4">
          {interviews.map((iv) => {
            const isActive = ["scheduled", "rescheduled"].includes(iv.status);
            const isAssignedInterviewer = iv.interviewer_user_id === currentUserId;
            return (
              <div key={iv.id} className="card-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/applications/${iv.application_id}`}
                        className="text-base font-bold text-navy-900 hover:text-teal-600 dark:text-white"
                      >
                        {iv.candidate_name}
                      </Link>
                      <StatusChip status={iv.status} />
                      <StatusChip status={iv.interview_type} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Role: <strong>{iv.job_title}</strong> · Scheduled:{" "}
                      <strong>{formatDateTime(iv.scheduled_at)}</strong> (
                      {iv.duration_minutes || 60} min)
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Interviewer:{" "}
                      {iv.interviewer_name || iv.interviewer_user_id?.slice(0, 8) || "Unassigned"}
                      {iv.location ? ` · Location: ${iv.location}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {iv.meeting_url && (
                      <a
                        href={iv.meeting_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        Join Meeting
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}

                    {iv.status === "completed" &&
                      isAssignedInterviewer &&
                      !iv.feedback_submitted && (
                        <Link
                          href={`/interviews/${iv.id}/feedback`}
                          className="btn-primary px-3 py-1.5 text-xs"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          Submit Evaluation
                        </Link>
                      )}

                    {iv.feedback_submitted && (
                      <Link
                        href={`/interviews/${iv.id}/feedback`}
                        className="btn-secondary px-3 py-1.5 text-xs text-emerald-700 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        View Feedback
                      </Link>
                    )}

                    {canHr && iv.status === "completed" && !iv.feedback_submitted && (
                      <button
                        type="button"
                        disabled={busy || !internalEnabled}
                        onClick={() => requestFeedback(iv.id)}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        Request Feedback (WF-06)
                      </button>
                    )}
                  </div>
                </div>

                {canRecruit && isActive && (
                  <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4 dark:border-navy-800">
                    <input
                      type="datetime-local"
                      value={rescheduleTimes[iv.id] || ""}
                      onChange={(e) =>
                        setRescheduleTimes((prev) => ({
                          ...prev,
                          [iv.id]: e.target.value,
                        }))
                      }
                      className="input-base w-52 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={reasons[iv.id] || ""}
                      onChange={(e) =>
                        setReasons((prev) => ({ ...prev, [iv.id]: e.target.value }))
                      }
                      placeholder="Optional note / reason"
                      className="input-base w-48 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => manageInterview(iv.id, "reschedule")}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Reschedule
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => manageInterview(iv.id, "complete")}
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Completed
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => manageInterview(iv.id, "cancel")}
                      className="btn-danger px-3 py-1.5 text-xs"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </button>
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
