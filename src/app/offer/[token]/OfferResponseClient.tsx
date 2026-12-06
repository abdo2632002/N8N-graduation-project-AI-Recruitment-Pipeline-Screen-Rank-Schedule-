"use client";

import React, { useState } from "react";
import { CheckCircle2, XCircle, AlertCircle } from "lucide-react";

export function OfferResponseClient({
  token,
  jobTitle,
  companyName,
}: {
  token: string;
  jobTitle: string;
  companyName: string;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"idle" | "accepted" | "rejected" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function submitDecision(response: "accepted" | "rejected") {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/public/offer/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, response }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setStatus("error");
        setErrorMsg(data.message || "Unable to record your offer response.");
        return;
      }
      setStatus(response);
    } catch {
      setStatus("error");
      setErrorMsg("Network error while sending your response.");
    } finally {
      setBusy(false);
    }
  }

  if (status === "accepted") {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
          <div>
            <h3 className="text-base font-bold">Offer Accepted</h3>
            <p className="mt-1 text-sm">
              Thank you for accepting the offer for <strong>{jobTitle}</strong> at{" "}
              <strong>{companyName}</strong>. Background verification will now be
              initiated by the HR team.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === "rejected") {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-100 p-6 text-navy-900 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
        <div className="flex items-start gap-3">
          <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-slate-600" />
          <div>
            <h3 className="text-base font-bold">Offer Declined</h3>
            <p className="mt-1 text-sm">
              Your response has been recorded. The recruiting team at{" "}
              <strong>{companyName}</strong> has been notified.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <p className="text-xs text-slate-600 dark:text-slate-400">
        This response is final and consumes your one-time offer response token.
      </p>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => submitDecision("accepted")}
          className="btn-primary flex-1 py-2.5"
        >
          <CheckCircle2 className="h-4 w-4" />
          {busy ? "Recording…" : "Accept Offer"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => submitDecision("rejected")}
          className="btn-danger flex-1 py-2.5"
        >
          <XCircle className="h-4 w-4" />
          {busy ? "Recording…" : "Decline Offer"}
        </button>
      </div>
    </div>
  );
}
