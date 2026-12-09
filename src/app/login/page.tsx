"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, Building2, Lock, Mail, ShieldCheck } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useApp } from "@/components/providers/AppProviders";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get redirect URL from query params (e.g., from company creation flow)
  const redirectTo = searchParams.get("redirect") || "/dashboard";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, redirect: redirectTo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.message || "Sign-in failed.");
        return;
      }
      
      if (data.onboardingRequired) {
        pushToast({
          tone: "info",
          title: "Welcome!",
          description: "Let's create your company to get started.",
        });
        router.push("/company/new");
        router.refresh();
        return;
      }
      
      pushToast({
        tone: "success",
        title: "Signed in",
        description: `Active company: ${data.activeCompany?.name || "Workspace"}`,
      });
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in. Verify local server is running.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
      <PublicHeader />
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
        <div className="lg:col-span-6">
          <div className="card-surface p-8">
            <div className="mb-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Supabase Auth · Cookie Session
              </span>
              <h1 className="mt-3 text-2xl font-bold text-navy-900 dark:text-white">
                Sign in to SmartHire AI
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Your company memberships and role permissions are verified directly
                from <code className="text-xs">operational.company_members</code>.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
                >
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@example.test"
                    className="input-base ps-9"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-sm font-medium text-navy-800 dark:text-slate-200"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="input-base ps-9"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="btn-primary w-full py-2.5"
              >
                {busy ? "Signing in…" : "Sign In"}
                {!busy && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-navy-800">
              <Link href="/careers" className="font-medium text-teal-600 hover:underline">
                Looking for open jobs? Career Portal →
              </Link>
              <Link href="/health" className="hover:underline">
                System Health
              </Link>
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-6">
          <div className="card-surface p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-navy-900 dark:text-white">
              <Building2 className="h-4 w-4 text-teal-600" />
              Staging Test Accounts & Tenants
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Use the staging test accounts provisioned in Supabase Auth (passwords
              are distributed privately to the team and never stored in source code):
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {["admin@example.test", "hr@example.test", "recruiter@example.test"].map(
                (acct) => (
                  <button
                    key={acct}
                    type="button"
                    onClick={() => setEmail(acct)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-mono text-navy-800 transition hover:border-teal-500 hover:bg-teal-50 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-200"
                  >
                    {acct}
                  </button>
                )
              )}
            </div>
            <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-navy-800 dark:text-slate-400">
              <p>
                <strong>NovaTech Egypt:</strong> 3 active members · Primary staging
                tenant.
              </p>
              <p>
                <strong>Nile Solutions:</strong> 3 active members · Secondary staging
                tenant.
              </p>
              <p>
                <strong>Delta Analytics:</strong> 0 active members in the latest
                snapshot (requires owner-authorized membership before sign-in).
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
            <p className="font-semibold">Automatic Session Refresh</p>
            <p className="mt-1 leading-relaxed">
              Sessions are managed via HttpOnly cookies and refreshed automatically
              by Next.js middleware. You never need to copy or paste JWT tokens.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function LoadingFallback() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
      <PublicHeader />
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
        <div className="lg:col-span-6">
          <div className="card-surface p-8 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
            <p className="mt-4 text-slate-600 dark:text-slate-400">Loading…</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <LoginFormContent />
    </Suspense>
  );
}