"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Lock, RefreshCw } from "lucide-react";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { ConfirmDialog, WorkflowResultAlert } from "@/components/ui/Primitives";
import type { WorkflowExecutionResult } from "@/types/domain";

export function RequisitionActions({
  requisitionId,
  requisitionStatus,
  canApprove,
  canClose,
  canForceClose,
  internalEnabled,
}: {
  requisitionId: string;
  requisitionStatus: string;
  canApprove: boolean;
  canClose: boolean;
  canForceClose: boolean;
  internalEnabled: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [comments, setComments] = useState("");
  const [closeReason, setCloseReason] = useState<
    "filled" | "cancelled" | "expired" | "closed"
  >("filled");
  const [forceClose, setForceClose] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  async function handleDecision(decision: "approved" | "rejected") {
    if (decision === "rejected" && comments.trim().length < 3) {
      pushToast({
        tone: "warning",
        title: "Comments required",
        description: "Provide at least 3 characters explaining why the requisition is rejected.",
      });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-01-decide-requisition", {
        requisition_id: requisitionId,
        decision,
        comments: comments.trim() || null,
      });
      setResult(res);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: `Requisition ${decision}`,
          description: "Live status updated via WF-01.",
        });
        router.refresh();
      } else {
        pushToast({
          tone: "error",
          title: "Decision failed",
          description: res.warning || "See status alert.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluateClosure() {
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-12-evaluate", {
        requisition_id: requisitionId,
      });
      setResult(res);
      pushToast({
        tone: res.outcome === "failed" ? "error" : "info",
        title: "Closure evaluation sent (WF-12)",
        description: res.warning || "Refresh to confirm DB state.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCloseRequisition() {
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-12-close", {
        requisition_id: requisitionId,
        reason: closeReason,
        force: forceClose,
      });
      setResult(res);
      setConfirmOpen(false);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: "Requisition closed",
          description: `Closed with reason: ${closeReason}`,
        });
        router.refresh();
      } else {
        pushToast({
          tone: "error",
          title: "Closure rejected",
          description: res.warning || "Verify headcount and pending items.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  const isClosed = ["closed", "cancelled", "rejected"].includes(requisitionStatus);

  return (
    <div className="space-y-4">
      <WorkflowResultAlert result={result} onRefresh={() => router.refresh()} />

      {canApprove && requisitionStatus === "pending_approval" && (
        <div className="card-surface border-amber-300 p-5 dark:border-amber-700">
          <h3 className="text-sm font-bold text-navy-900 dark:text-white">
            Your Assigned Approval Decision (WF-01)
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Approving publishes the job posting automatically once all required
            approvers approve.
          </p>
          <textarea
            rows={2}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Optional notes for approval; required (min 3 chars) when rejecting…"
            className="input-base mt-3"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDecision("approved")}
              className="btn-primary text-xs"
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve Requisition
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDecision("rejected")}
              className="btn-danger text-xs"
            >
              <XCircle className="h-4 w-4" />
              Reject Requisition
            </button>
          </div>
        </div>
      )}

      {canClose && !isClosed && (
        <div className="card-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-navy-900 dark:text-white">
                Job Closure Controls (WF-12)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Close requisition and unpublish active postings. Force close cancels
                pending interviews and offers (company_admin only).
              </p>
            </div>
            {internalEnabled && (
              <button
                type="button"
                disabled={busy}
                onClick={handleEvaluateClosure}
                className="btn-secondary text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Run Auto-Evaluate (Internal)
              </button>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-4">
            <div className="min-w-[180px]">
              <label htmlFor="close_reason" className="mb-1 block text-xs font-medium">
                Closure Reason
              </label>
              <select
                id="close_reason"
                value={closeReason}
                onChange={(e) =>
                  setCloseReason(
                    e.target.value as "filled" | "cancelled" | "expired" | "closed"
                  )
                }
                className="input-base"
              >
                <option value="filled">filled</option>
                <option value="closed">closed</option>
                <option value="cancelled">cancelled</option>
                <option value="expired">expired</option>
              </select>
            </div>

            {canForceClose && (
              <label className="flex items-center gap-2 pb-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                <input
                  type="checkbox"
                  checked={forceClose}
                  onChange={(e) => setForceClose(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                Force close (cancels pending offers & interviews)
              </label>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmOpen(true)}
              className={forceClose ? "btn-danger text-xs" : "btn-secondary text-xs"}
            >
              <Lock className="h-3.5 w-3.5" />
              Close Requisition
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        danger={forceClose}
        busy={busy}
        title={forceClose ? "Force Close Requisition?" : "Close Requisition?"}
        description={
          forceClose
            ? `This will close the requisition (${closeReason}) and cancel any pending interviews or offers via WF-12.`
            : `Close this requisition with reason "${closeReason}"? Active postings will be closed.`
        }
        confirmLabel="Confirm Closure"
        onConfirm={handleCloseRequisition}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
