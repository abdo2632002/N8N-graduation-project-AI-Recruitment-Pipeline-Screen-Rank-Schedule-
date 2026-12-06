"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, FileText, Upload } from "lucide-react";

interface ApplyResult {
  ok: boolean;
  httpStatus?: number;
  duplicate?: boolean;
  application_id?: string | null;
  candidate_id?: string | null;
  document_id?: string | null;
  message?: string;
  error?: string;
}

export function ApplyForm({
  postingId,
  jobTitle,
}: {
  postingId: string;
  jobTitle: string;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ApplyResult | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setResult({ ok: false, message: "Please attach your CV (PDF or DOCX, max 5 MB)." });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setResult({ ok: false, message: "CV exceeds the 5 MB limit." });
      return;
    }
    if (!consent) {
      setResult({ ok: false, message: "Explicit candidate consent is required." });
      return;
    }

    setBusy(true);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("posting_id", postingId);
      fd.append("full_name", fullName.trim());
      fd.append("email", email.trim());
      fd.append("phone", phone.trim());
      fd.append("consent", "true");
      fd.append("cv", file, file.name);

      const res = await fetch("/api/public/apply", {
        method: "POST",
        body: fd,
      });
      const data: ApplyResult = await res.json().catch(() => ({
        ok: false,
        message: `Unexpected server response (HTTP ${res.status})`,
      }));
      setResult({ ...data, httpStatus: data.httpStatus || res.status });
    } catch {
      setResult({
        ok: false,
        message: "Network error submitting application. Verify server connectivity.",
      });
    } finally {
      setBusy(false);
    }
  }

  if (result?.ok) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="space-y-2">
            <h3 className="text-base font-bold">
              {result.duplicate
                ? "Application Already Recorded"
                : "Application Received"}
            </h3>
            <p className="text-sm">
              {result.duplicate
                ? `An application for ${jobTitle} with this email already exists. No duplicate record was created.`
                : `Your application and CV for ${jobTitle} were accepted (HTTP ${result.httpStatus}) and queued for AI screening.`}
            </p>
            <dl className="mt-3 grid grid-cols-1 gap-1.5 rounded-lg bg-white/70 p-3 font-mono text-xs dark:bg-navy-900/60">
              <div>
                <dt className="inline text-slate-500">Application ID: </dt>
                <dd className="inline font-semibold">
                  {result.application_id || "—"}
                </dd>
              </div>
              <div>
                <dt className="inline text-slate-500">CV Document ID: </dt>
                <dd className="inline font-semibold">
                  {result.document_id || "Not returned"}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {result && !result.ok && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">
              Submission Failed {result.httpStatus ? `(HTTP ${result.httpStatus})` : ""}
            </p>
            <p className="mt-0.5 text-xs">{result.message || result.error}</p>
          </div>
        </div>
      )}

      <div>
        <label htmlFor="full_name" className="mb-1 block text-sm font-medium">
          Full Name *
        </label>
        <input
          id="full_name"
          type="text"
          required
          minLength={2}
          maxLength={120}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Synthetic Test Candidate"
          className="input-base"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">
            Email Address *
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="candidate01@example.test"
            className="input-base"
          />
        </div>
        <div>
          <label htmlFor="phone" className="mb-1 block text-sm font-medium">
            Phone Number *
          </label>
          <input
            id="phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+201000000001"
            className="input-base"
          />
        </div>
      </div>

      <div>
        <label htmlFor="cv" className="mb-1 block text-sm font-medium">
          CV / Resume (PDF or DOCX, max 5 MB) *
        </label>
        <label
          htmlFor="cv"
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition hover:border-teal-500 dark:border-navy-700 dark:bg-navy-950"
        >
          {file ? (
            <div className="flex items-center gap-2 text-sm font-medium text-teal-700 dark:text-teal-300">
              <FileText className="h-5 w-5" />
              <span>
                {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </span>
            </div>
          ) : (
            <>
              <Upload className="mb-2 h-6 w-6 text-slate-400" />
              <span className="text-sm font-medium text-navy-800 dark:text-slate-200">
                Click to select PDF or DOCX file
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Validated by extension, size (≤5 MB), and file signature
              </span>
            </>
          )}
          <input
            id="cv"
            name="cv"
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </label>
      </div>

      <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          required
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
        />
        <span>
          I confirm this is synthetic staging test data and consent to storing my
          application and CV for recruitment screening.
        </span>
      </label>

      <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
        {busy ? "Uploading CV & Submitting…" : "Submit Application"}
      </button>
    </form>
  );
}
