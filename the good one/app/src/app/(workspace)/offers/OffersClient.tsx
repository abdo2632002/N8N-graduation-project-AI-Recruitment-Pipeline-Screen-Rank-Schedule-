"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, FileSignature, Send } from "lucide-react";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { EmptyState, StatusChip, WorkflowResultAlert } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";
import { CURRENCIES } from "@/lib/validators/workflows";
import { canApproveOffer } from "@/lib/auth/permissions";
import type {
  CompanyRole,
  OfferRecord,
  WorkflowExecutionResult,
} from "@/types/domain";

interface EligibleApp {
  application_id: string;
  candidate_name: string;
  job_title: string;
  budget: number | null;
  salary_currency: string | null;
}

export function OffersClient({
  offers,
  eligibleApps,
  currentUserId,
  currentRole,
  internalEnabled,
}: {
  offers: OfferRecord[];
  eligibleApps: EligibleApp[];
  currentUserId: string;
  currentRole: CompanyRole;
  internalEnabled: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useApp();

  const firstApp = eligibleApps[0];
  const defaultStart = new Date(Date.now() + 14 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const [applicationId, setApplicationId] = useState(
    firstApp?.application_id || ""
  );
  const [title, setTitle] = useState(firstApp?.job_title || "");
  const [salary, setSalary] = useState(
    firstApp?.budget ? String(Math.min(firstApp.budget, 20000)) : "20000"
  );
  const [currency, setCurrency] = useState(firstApp?.salary_currency || "EGP");
  const [startDate, setStartDate] = useState(defaultStart);
  const [validDays, setValidDays] = useState("7");
  const [benefitsText, setBenefitsText] = useState(
    "Medical Insurance\nAnnual Bonus"
  );
  const [terms, setTerms] = useState("");
  const [reviseNotes, setReviseNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  const selectedApp = eligibleApps.find((a) => a.application_id === applicationId);

  function handleSelectApp(appId: string) {
    setApplicationId(appId);
    const match = eligibleApps.find((a) => a.application_id === appId);
    if (match) {
      setTitle(match.job_title);
      setCurrency(match.salary_currency || "EGP");
      if (match.budget) setSalary(String(match.budget));
    }
  }

  async function handleCreateOffer(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const benefits = benefitsText
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      const res = await callWorkflowJson("wf-08-create", {
        application_id: applicationId,
        title: title.trim(),
        salary: Number(salary),
        currency,
        benefits,
        start_date: startDate,
        valid_days: Number(validDays),
        terms: terms.trim(),
      });
      setResult(res);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: "Offer created (WF-08)",
          description: "Submitted for company_admin approval.",
        });
        router.refresh();
      } else {
        pushToast({
          tone: "error",
          title: "Offer creation rejected",
          description: res.warning || "Check budget cap, currency, and duplicates.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function decideOffer(offerId: string, decision: "approved" | "revise") {
    const comments = (reviseNotes[offerId] || "").trim();
    if (decision === "revise" && comments.length < 3) {
      pushToast({
        tone: "warning",
        title: "Comments required",
        description: "Provide at least 3 characters when requesting revision.",
      });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-08-decide", {
        offer_id: offerId,
        decision,
        comments: comments || null,
      });
      setResult(res);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: `Offer ${decision}`,
          description: "Updated via WF-08.",
        });
        router.refresh();
      } else {
        pushToast({
          tone: "error",
          title: "Offer decision failed",
          description: res.warning || "Self-approval is prohibited.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function deliverOffer(offerId: string) {
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-09-deliver", { offer_id: offerId });
      setResult(res);
      pushToast({
        tone: res.outcome === "failed" ? "error" : "info",
        title: "Offer delivery triggered (WF-09)",
        description:
          res.warning ||
          "Check DB status and workflow_events (offer.delivery_failed) to confirm SMTP delivery.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <WorkflowResultAlert result={result} onRefresh={() => router.refresh()} />

      {/* Create Offer Form */}
      <section className="card-surface p-6">
        <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
          <FileSignature className="h-4 w-4 text-teal-600" />
          Draft & Submit New Offer (WF-08)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Only applications in the <code>offer</code> stage for published requisitions
          are eligible. Currency must match requisition currency and salary must not
          exceed budget.
        </p>

        {eligibleApps.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-navy-700">
            No applications are currently in the <code>offer</code> stage. Record a
            “Hire” decision in Hiring Decisions (WF-07) first.
          </p>
        ) : (
          <form onSubmit={handleCreateOffer} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Application (Offer Stage) *
                </label>
                <select
                  required
                  value={applicationId}
                  onChange={(e) => handleSelectApp(e.target.value)}
                  className="input-base"
                >
                  {eligibleApps.map((a) => (
                    <option key={a.application_id} value={a.application_id}>
                      {a.candidate_name} · {a.job_title} (Cap:{" "}
                      {a.budget ?? "N/A"} {a.salary_currency})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Job Title *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={150}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="input-base"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Salary * {selectedApp?.budget ? `(≤ ${selectedApp.budget})` : ""}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  className="input-base"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Currency *</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="input-base"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Start Date *</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="input-base"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Valid Days (1–30) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={30}
                  step={1}
                  value={validDays}
                  onChange={(e) => setValidDays(e.target.value)}
                  className="input-base"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Benefits (one per line)
                </label>
                <textarea
                  rows={3}
                  value={benefitsText}
                  onChange={(e) => setBenefitsText(e.target.value)}
                  className="input-base"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Terms & Conditions
                </label>
                <textarea
                  rows={3}
                  maxLength={5000}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  placeholder="Probation period, notice period, confidentiality…"
                  className="input-base"
                />
              </div>
            </div>

            <button type="submit" disabled={busy} className="btn-primary text-xs">
              {busy ? "Submitting Offer…" : "Submit Offer for Approval (WF-08)"}
            </button>
          </form>
        )}
      </section>

      {/* Offers List */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-navy-900 dark:text-white">
          Company Offers ({offers.length})
        </h2>
        {offers.length === 0 ? (
          <EmptyState
            title="No offers created yet"
            description="Create an offer above once a candidate reaches the offer stage."
          />
        ) : (
          offers.map((o) => {
            const approvable = canApproveOffer(
              currentRole,
              currentUserId,
              o.created_by,
              o.offer_status
            );
            return (
              <div key={o.id} className="card-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/applications/${o.application_id}`}
                        className="text-base font-bold text-navy-900 hover:text-teal-600 dark:text-white"
                      >
                        {o.candidate_name} — {o.job_title}
                      </Link>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] dark:bg-navy-800">
                        v{o.offer_version}
                      </span>
                      <StatusChip status={o.offer_status} />
                      {o.delivery_failed && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800 dark:bg-rose-900/40 dark:text-rose-300">
                          <AlertTriangle className="h-3 w-3" />
                          SMTP Delivery Failed
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Compensation:{" "}
                      <strong>
                        {Number(o.salary).toLocaleString()} {o.currency}
                      </strong>{" "}
                      · Start: <strong>{formatDate(o.start_date)}</strong> · Valid:{" "}
                      {o.valid_days}d · Expires: {formatDate(o.expires_at)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Created by: {o.created_by_name || o.created_by?.slice(0, 8) || "—"} ·
                      Approved by: {o.approved_by_name || o.approved_by?.slice(0, 8) || "Pending"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {o.offer_status === "approved" && (
                      <button
                        type="button"
                        disabled={busy || !internalEnabled}
                        title={
                          internalEnabled
                            ? "Trigger WF-09 PDF generation & staging email"
                            : "Requires ENABLE_INTERNAL_TESTS=true"
                        }
                        onClick={() => deliverOffer(o.id)}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Deliver Offer (WF-09)
                      </button>
                    )}
                  </div>
                </div>

                {o.delivery_failed && (
                  <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                    WF-09 logged <code>offer.delivery_failed</code> after marking the
                    offer sent. Do NOT assume the candidate received the email. Inspect
                    n8n SMTP execution logs before taking action.
                  </p>
                )}

                {approvable && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-navy-800">
                    <input
                      type="text"
                      value={reviseNotes[o.id] || ""}
                      onChange={(e) =>
                        setReviseNotes((prev) => ({ ...prev, [o.id]: e.target.value }))
                      }
                      placeholder="Revision notes (required if requesting revise)"
                      className="input-base max-w-xs py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decideOffer(o.id, "approved")}
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve Offer
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decideOffer(o.id, "revise")}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      Request Revision
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
