"use client";

import React, { useState } from "react";
import { KeyRound } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

/**
 * Set a new password for one member. Rendered per row in the members table on
 * /settings, for Company Admins only. Works on the admin's own row too, since
 * they are a member of their own company.
 */
export function SetPasswordControl({
  userId,
  memberName,
  isSelf,
}: {
  userId: string;
  memberName: string;
  isSelf: boolean;
}) {
  const { pushToast } = useApp();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/company/members/${encodeURIComponent(userId)}/password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        }
      );
      const body = (await res.json().catch(() => null)) as
        | { ok?: boolean; message?: string; error?: string }
        | null;

      if (res.ok && body?.ok) {
        pushToast({
          tone: "success",
          title: isSelf ? "Your password was changed" : `Password changed for ${memberName}`,
          description:
            body.message ||
            "They sign in with the new password from now on.",
        });
        setPassword("");
        setOpen(false);
      } else {
        const message =
          body?.message || `Could not set the password (HTTP ${res.status}).`;
        setError(message);
        pushToast({ tone: "error", title: "Password not changed", description: message });
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-teal-300 hover:text-teal-700 dark:border-navy-700 dark:text-slate-300"
      >
        <KeyRound className="h-3 w-3" />
        Set password
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="flex w-44 flex-col gap-1.5">
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="New password (min 8)"
        minLength={8}
        maxLength={72}
        autoComplete="new-password"
        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] dark:border-navy-700 dark:bg-navy-900"
        autoFocus
      />
      <div className="flex items-center gap-1.5">
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save password"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setPassword("");
            setError(null);
          }}
          className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] text-slate-500 dark:border-navy-700"
        >
          Cancel
        </button>
      </div>
      {error ? <p className="text-[10px] text-rose-600">{error}</p> : null}
    </form>
  );
}
