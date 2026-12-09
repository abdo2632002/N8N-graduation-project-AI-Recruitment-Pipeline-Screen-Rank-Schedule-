"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckSquare, Mail, Send } from "lucide-react";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { EmptyState, StatusChip, WorkflowResultAlert } from "@/components/ui/Primitives";
import { formatDateTime } from "@/lib/format";
import type {
  NotificationDeliveryRecord,
  RequisitionOverview,
  WorkflowEventRecord,
  WorkflowExecutionResult,
} from "@/types/domain";

export function NotificationsClient({
  deliveries,
  pendingApprovals,
  pendingFeedback,
  pendingOffers,
  events,
  requisitions,
  isAdminUser,
  internalEnabled,
}: {
  deliveries: NotificationDeliveryRecord[];
  pendingApprovals: Array<{
    id: string;
    requisition_id: string;
    title: string;
    created_at: string;
  }>;
  pendingFeedback: Array<{
    interview_id: string;
    candidate_name: string;
    job_title: string;
    scheduled_at: string | null;
  }>;
  pendingOffers: Array<{
    offer_id: string;
    job_title: string;
    candidate_name: string;
    created_at: string;
  }>;
  events: WorkflowEventRecord[];
  requisitions: RequisitionOverview[];
  isAdminUser: boolean;
  internalEnabled: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [selectedReq, setSelectedReq] = useState(
    requisitions[0]?.requisition_id || ""
  );
  const [lang, setLang] = useState<"en" | "ar">("en");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  const sentCount = deliveries.filter((d) => d.status === "sent").length;
  const failedCount = deliveries.filter((d) => d.status === "failed").length;
  const sendingCount = deliveries.filter((d) => d.status === "sending").length;

  async function sendTestNotification() {
    if (!selectedReq) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-13-notify", {
        requisition_id: selectedReq,
        language: lang,
      });
      setResult(res);
      pushToast({
        tone: res.outcome === "failed" ? "error" : "info",
        title: "WF-13 staging notification sent",
        description:
          res.warning ||
          "HTTP 200 does not guarantee SMTP success — refresh delivery table below.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <WorkflowResultAlert result={result} onRefresh={() => router.refresh()} />

      {/* Derived Operational Tasks */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="card-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <CheckSquare className="h-4 w-4 text-amber-500" />
            Pending Requisition Approvals ({pendingApprovals.length})
          </h2>
          {pendingApprovals.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No approvals awaiting you.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {pendingApprovals.map((a) => (
                <li key={a.id} className="rounded-lg border border-slate-200 p-2.5 dark:border-navy-800">
                  <Link
                    href={`/jobs/${a.requisition_id}`}
                    className="font-semibold hover:text-teal-600"
                  >
                    {a.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <Bell className="h-4 w-4 text-teal-600" />
            Pending Interview Evaluations ({pendingFeedback.length})
          </h2>
          {pendingFeedback.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No evaluations pending.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {pendingFeedback.map((f) => (
                <li
                  key={f.interview_id}
                  className="rounded-lg border border-slate-200 p-2.5 dark:border-navy-800"
                >
                  <Link
                    href={`/interviews/${f.interview_id}/feedback`}
                    className="font-semibold hover:text-teal-600"
                  >
                    {f.candidate_name} · {f.job_title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <Mail className="h-4 w-4 text-indigo-500" />
            Pending Offer Approvals ({pendingOffers.length})
          </h2>
          {pendingOffers.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No offers awaiting approval.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {pendingOffers.map((o) => (
                <li
                  key={o.offer_id}
                  className="rounded-lg border border-slate-200 p-2.5 dark:border-navy-800"
                >
                  <Link href="/offers" className="font-semibold hover:text-teal-600">
                    {o.candidate_name} · {o.job_title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Admin Staging Notification Trigger (WF-13) */}
      {isAdminUser && (
        <section className="card-surface p-5">
          <h2 className="text-sm font-bold text-navy-900 dark:text-white">
            Staging Email Delivery Test (WF-13 · Admin Only)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Sends a scoped <code>approval.reminder</code> event to your own active
            account (redirected by n8n to the configured staging mailbox). Requires{" "}
            <code>ENABLE_INTERNAL_TESTS=true</code>.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <select
              value={selectedReq}
              onChange={(e) => setSelectedReq(e.target.value)}
              className="input-base max-w-xs"
            >
              <option value="">Select requisition…</option>
              {requisitions.map((r) => (
                <option key={r.requisition_id} value={r.requisition_id}>
                  {r.title}
                </option>
              ))}
            </select>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as "en" | "ar")}
              className="input-base w-28"
            >
              <option value="en">English</option>
              <option value="ar">Arabic</option>
            </select>
            <button
              type="button"
              disabled={busy || !selectedReq || !internalEnabled}
              onClick={sendTestNotification}
              className="btn-primary text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              Trigger WF-13 Test
            </button>
          </div>
        </section>
      )}

      {/* True Email Delivery Log */}
      <section className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-navy-800">
          <div>
            <h2 className="text-sm font-bold text-navy-900 dark:text-white">
              Email Delivery Bookkeeping (<code>automation.notification_delivery</code>)
            </h2>
            <p className="text-xs text-slate-500">
              Displays only supported schema columns (this table does not store email
              bodies or inbox content).
            </p>
          </div>
          <div className="flex gap-2 text-xs">
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
              Sent: {sentCount}
            </span>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              Sending: {sendingCount}
            </span>
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-800 dark:bg-rose-900/40 dark:text-rose-300">
              Failed: {failedCount}
            </span>
          </div>
        </div>

        {deliveries.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No delivery records for this company" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-navy-800 dark:bg-navy-950">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Event / Dedupe Key</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Updated At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {deliveries.map((d) => (
                  <tr key={d.id}>
                    <td className="px-5 py-2.5 font-mono">{d.dedupe_key}</td>
                    <td className="px-4 py-2.5">
                      <StatusChip status={d.status} />
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {formatDateTime(d.updated_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Workflow Events */}
      <section className="card-surface overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-navy-800">
          <h2 className="text-sm font-bold text-navy-900 dark:text-white">
            Recent Workflow Events ({events.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-navy-800 dark:bg-navy-950">
              <tr>
                <th className="px-5 py-2.5 font-semibold">Event Type</th>
                <th className="px-4 py-2.5 font-semibold">Entity</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {events.map((e) => (
                <tr key={e.id}>
                  <td className="px-5 py-2.5 font-mono">{e.event_type}</td>
                  <td className="px-4 py-2.5 text-slate-500">{e.entity_type || "—"}</td>
                  <td className="px-4 py-2.5">
                    <StatusChip status={e.status} />
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">
                    {formatDateTime(e.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
