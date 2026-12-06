"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="card-surface mx-auto max-w-xl p-8 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-bold text-navy-900 dark:text-white">
        Unable to load live workspace data
      </h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        {error.message ||
          "Check your database connection, CA certificate, or active session."}
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <button type="button" onClick={reset} className="btn-primary text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
        <Link href="/health" className="btn-secondary text-xs">
          System Health
        </Link>
      </div>
    </div>
  );
}
