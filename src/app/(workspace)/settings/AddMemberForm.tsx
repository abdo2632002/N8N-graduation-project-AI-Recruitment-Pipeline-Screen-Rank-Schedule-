"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

const ROLE_OPTIONS = [
  { value: "hr_manager", label: "HR Manager" },
  { value: "recruiter", label: "Recruiter" },
  { value: "hiring_manager", label: "Hiring Manager" },
  { value: "interviewer", label: "Interviewer" },
  { value: "company_admin", label: "Company Admin" },
] as const;

export function AddMemberForm({ companyName }: { companyName: string }) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<string>("hr_manager");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/company/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          role,
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | { ok?: boolean; message?: string; error?: string }
        | null;

      if (res.ok && body?.ok) {
        const msg = body.message || `${email} was added to ${companyName}.`;
        setSuccess(msg);
        pushToast({
          tone: "success",
          title: "Team member added",
          description: msg,
        });
        setFullName("");
        setEmail("");
        setPassword("");
        router.refresh();
      } else {
        const msg =
          body?.message ||
          `Could not add the member (HTTP ${res.status}).`;
        setError(msg);
        pushToast({ tone: "error", title: "Member not added", description: msg });
      }
    } catch {
      const msg = "Network error while adding the member.";
      setError(msg);
      pushToast({ tone: "error", title: "Member not added", description: msg });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card-surface p-6">
      <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
        <UserPlus className="h-4 w-4 text-teal-600" />
        Add a Team Member
      </h2>
      <p className="mt-1 text-xs text-slate-500">
        Creates the account and the membership for {companyName}. The member can
        sign in immediately with the password you set here.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="member_full_name" className="mb-1 block text-sm font-medium">
              Full Name *
            </label>
            <input
              id="member_full_name"
              type="text"
              required
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Mona Adel"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="member_email" className="mb-1 block text-sm font-medium">
              Work Email *
            </label>
            <input
              id="member_email"
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.test"
              className="input-base"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="member_password" className="mb-1 block text-sm font-medium">
              Initial Password * (min 8 characters)
            </label>
            <input
              id="member_password"
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Set a password to share with them privately"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="member_role" className="mb-1 block text-sm font-medium">
              Role *
            </label>
            <select
              id="member_role"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="input-base"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
          >
            {error}
          </p>
        )}
        {success && (
          <p
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
          >
            {success}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-primary disabled:opacity-60">
          {busy ? "Adding…" : "Add Member"}
        </button>
      </form>
    </section>
  );
}
