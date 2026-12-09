"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, ShieldCheck, Upload } from "lucide-react";
import { callWorkflowJson, callWorkflowMultipart } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { DOC_TYPES } from "@/lib/validators/workflows";
import { EmptyState, StatusChip, WorkflowResultAlert } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";
import type {
  BackgroundCheckRecord,
  CandidateDocumentRecord,
  WorkflowExecutionResult,
} from "@/types/domain";

interface EligibleApp {
  application_id: string;
  candidate_id: string;
  candidate_name: string;
  job_title: string;
  stage: string;
}

export function BackgroundChecksClient({
  checks,
  eligibleApps,
  documents,
  canHr,
  internalEnabled,
}: {
  checks: BackgroundCheckRecord[];
  eligibleApps: EligibleApp[];
  documents: CandidateDocumentRecord[];
  canHr: boolean;
  internalEnabled: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useApp();

  const uploadableApps = eligibleApps.filter((a) =>
    ["background_check", "ready_to_hire"].includes(a.stage)
  );

  const [startAppId, setStartAppId] = useState(
    eligibleApps.find((a) => a.stage === "offer_accepted")?.application_id ||
      eligibleApps[0]?.application_id ||
      ""
  );
  const [uploadAppId, setUploadAppId] = useState(
    uploadableApps[0]?.application_id || ""
  );
  const [docType, setDocType] = useState<(typeof DOC_TYPES)[number]>("identity");
  const [file, setFile] = useState<File | null>(null);
  const [reviewStatuses, setReviewStatuses] = useState<
    Record<string, "pending" | "needs_documents" | "passed" | "failed">
  >({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  async function startCheck() {
    if (!startAppId) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-10-start", {
        application_id: startAppId,
      });
      setResult(res);
      pushToast({
        tone: res.outcome === "failed" ? "error" : "info",
        title: "Background check initiated (WF-10)",
        description: res.warning || "Refresh to view check record.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadAppId || !file) {
      pushToast({
        tone: "warning",
        title: "Select application and file",
        description: "PDF, JPG, JPEG, or PNG up to 8 MB.",
      });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("application_id", uploadAppId);
      fd.append("doc_type", docType);
      fd.append("file", file, file.name);
      const res = await callWorkflowMultipart("wf-10-upload", fd);
      setResult(res);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: "Verification document uploaded (WF-10)",
          description: `Saved ${docType} document.`,
        });
        setFile(null);
        router.refresh();
      } else {
        pushToast({
          tone: "error",
          title: "Upload failed",
          description: res.warning || "Check file type, size (≤8 MB), and stage.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(checkId: string) {
    const status = reviewStatuses[checkId] || "passed";
    const notes = (reviewNotes[checkId] || "").trim() || null;
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-10-review", {
        check_id: checkId,
        status,
        notes,
      });
      setResult(res);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: `Background check marked "${status}"`,
          description: "Updated via WF-10.",
        });
        router.refresh();
      } else {
        pushToast({
          tone: "error",
          title: "Review update failed",
          description: res.warning || "Check current status.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <WorkflowResultAlert result={result} onRefresh={() => router.refresh()} />

      <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-4 text-xs text-slate-700 dark:border-navy-800 dark:bg-navy-900/60 dark:text-slate-300">
        <strong>Document Policy Note (matching live SQL):</strong> WF-10 creates a
        5-item checklist (<code>identity</code>, <code>education</code>,{" "}
        <code>experience</code>, <code>references</code>, <code>consent</code>),
        while <code>fn_ready_to_hire_check</code> / WF-11 specifically require{" "}
        <code>identity</code> and <code>education</code> documents plus a{" "}
        <code>passed</code> background check. Choosing <code>needs_documents</code>{" "}
        stores <code>in_progress</code> in PostgreSQL.
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upload Verification Document (WF-10 B) */}
        <section className="card-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <Upload className="h-4 w-4 text-teal-600" />
            Upload Verification Document (WF-10)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Supported formats: PDF, JPG, JPEG, PNG (≤ 8 MB, validated by magic bytes).
            Application must be in <code>background_check</code> or{" "}
            <code>ready_to_hire</code>.
          </p>
          <form onSubmit={handleUpload} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Application *</label>
              <select
                required
                value={uploadAppId}
                onChange={(e) => setUploadAppId(e.target.value)}
                className="input-base"
              >
                <option value="">Select eligible application…</option>
                {uploadableApps.map((a) => (
                  <option key={a.application_id} value={a.application_id}>
                    {a.candidate_name} · {a.job_title} ({a.stage})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Document Type *</label>
                <select
                  value={docType}
                  onChange={(e) =>
                    setDocType(e.target.value as (typeof DOC_TYPES)[number])
                  }
                  className="input-base"
                >
                  {DOC_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">File *</label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="input-base py-1.5 text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy || !uploadAppId || !file}
              className="btn-primary text-xs"
            >
              {busy ? "Uploading…" : "Upload Document"}
            </button>
          </form>
        </section>

        {/* Start Background Check (WF-10 A — Internal opt-in) */}
        {canHr && (
          <section className="card-surface p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-teal-600" />
              Initiate Background Check (WF-10 Internal)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Normally triggered automatically when a candidate accepts an offer
              (WF-09). Use this internal trigger only if needed in staging.
            </p>
            <div className="mt-4 space-y-3">
              <select
                value={startAppId}
                onChange={(e) => setStartAppId(e.target.value)}
                className="input-base"
              >
                <option value="">Select offer_accepted / background_check app…</option>
                {eligibleApps.map((a) => (
                  <option key={a.application_id} value={a.application_id}>
                    {a.candidate_name} · {a.job_title} ({a.stage})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy || !startAppId || !internalEnabled}
                onClick={startCheck}
                className="btn-secondary text-xs"
              >
                Start Background Check (WF-10)
              </button>
              {!internalEnabled && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Disabled while ENABLE_INTERNAL_TESTS=false.
                </p>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Checks List */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-navy-900 dark:text-white">
          Background Checks ({checks.length})
        </h2>
        {checks.length === 0 ? (
          <EmptyState
            title="No background checks yet"
            description="Background checks start after candidate offer acceptance (WF-09 → WF-10)."
          />
        ) : (
          checks.map((chk) => {
            const candidateDocs = documents.filter(
              (d) => d.candidate_id === chk.candidate_id
            );
            const reviewable =
              canHr && ["pending", "in_progress"].includes(chk.status);

            return (
              <div key={chk.id} className="card-surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/applications/${chk.application_id}`}
                        className="text-base font-bold text-navy-900 hover:text-teal-600 dark:text-white"
                      >
                        {chk.candidate_name}
                      </Link>
                      <StatusChip status={chk.status} />
                      <StatusChip status={chk.check_type} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {chk.job_title} · Initiated {formatDate(chk.initiated_at)}
                      {chk.completed_at ? ` · Completed ${formatDate(chk.completed_at)}` : ""}
                    </p>
                    {chk.result_summary && (
                      <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                        Notes: {chk.result_summary}
                      </p>
                    )}
                  </div>
                </div>

                {/* Checklist & Uploaded Docs */}
                <div className="mt-4 grid gap-4 border-t border-slate-100 pt-3 text-xs dark:border-navy-800 sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-slate-500">Checklist Items</p>
                    {Array.isArray(chk.checklist) && chk.checklist.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {chk.checklist.map((item, idx) => (
                          <span
                            key={idx}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] dark:border-navy-700 dark:bg-navy-950"
                          >
                            {item.key}
                            {item.required ? " *" : ""} ({item.status || "pending"})
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-slate-400">No JSON checklist stored.</p>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-500">
                      Uploaded Verification Docs ({candidateDocs.length})
                    </p>
                    {candidateDocs.length === 0 ? (
                      <p className="mt-1 text-slate-400">No verification files yet.</p>
                    ) : (
                      <ul className="mt-1.5 space-y-1">
                        {candidateDocs.map((d) => (
                          <li key={d.id} className="flex items-center justify-between gap-2">
                            <span className="truncate">
                              <strong>{d.document_subtype || d.document_type}</strong>:{" "}
                              {d.file_name}
                            </span>
                            <a
                              href={`/api/documents/${d.id}/download`}
                              className="inline-flex items-center gap-1 text-teal-600 hover:underline"
                            >
                              <Download className="h-3 w-3" />
                              File
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {reviewable && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-navy-800">
                    <select
                      value={reviewStatuses[chk.id] || "passed"}
                      onChange={(e) =>
                        setReviewStatuses((prev) => ({
                          ...prev,
                          [chk.id]: e.target.value as
                            | "pending"
                            | "needs_documents"
                            | "passed"
                            | "failed",
                        }))
                      }
                      className="input-base w-44 py-1.5 text-xs"
                    >
                      <option value="passed">passed</option>
                      <option value="needs_documents">needs_documents</option>
                      <option value="pending">pending</option>
                      <option value="failed">failed</option>
                    </select>
                    <input
                      type="text"
                      value={reviewNotes[chk.id] || ""}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [chk.id]: e.target.value }))
                      }
                      placeholder="Reviewer notes…"
                      className="input-base min-w-[200px] flex-1 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleReview(chk.id)}
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      Update Check (WF-10)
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
