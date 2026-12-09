import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileSignature,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { getOptionalSession } from "@/lib/auth/session";
import { PublicHeader } from "@/components/layout/PublicHeader";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getOptionalSession();
  if (session) {
    redirect("/dashboard");
  }

  const features = [
    {
      icon: Briefcase,
      title: "Requisitions & Multi-Level Approvals",
      desc: "Structured job requests with assigned approvers, self-approval protection, and automated posting.",
    },
    {
      icon: Sparkles,
      title: "AI CV Parsing & Advisory Screening",
      desc: "Structured rubric scoring, missing skill detection, and manual-review fallback with human-in-the-loop decisions.",
    },
    {
      icon: Users,
      title: "Shortlisting, Interviews & Rubrics",
      desc: "Ranked candidate shortlists, calendar slot proposals, rescheduling, and structured 5-criterion interviewer feedback.",
    },
    {
      icon: FileSignature,
      title: "Offers, Verification & Hiring",
      desc: "Budget-enforced offers, secure tokenized candidate response, background document checks, and closure analytics.",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
      <PublicHeader />

      <section className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-teal-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Multi-Tenant Staging Platform · Synthetic Data Only
            </span>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl">
              SmartHire AI — End-to-End Recruitment SaaS
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
              Complete hiring lifecycle orchestration backed by PostgreSQL/Supabase
              and 16 automated n8n workflows — from job requisition approvals and
              AI-assisted CV screening to structured interviews, offers,
              background verification, and executive analytics.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/login" className="btn-primary px-6 py-3 text-sm">
                Sign In to Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/careers"
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-6 py-3 text-sm font-medium text-white backdrop-blur transition hover:bg-white/20"
              >
                <Briefcase className="h-4 w-4 text-teal-300" />
                Browse Open Positions
              </Link>
              <Link
                href="/health"
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-3 text-sm font-medium text-slate-200 transition hover:bg-white/10"
              >
                <Activity className="h-4 w-4 text-teal-300" />
                System Health
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="card-surface p-6">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold text-navy-900 dark:text-white">
                  {f.title}
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="card-surface mt-10 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
            <div>
              <h3 className="text-sm font-semibold text-navy-900 dark:text-white">
                Staging Environment Notice
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Use synthetic test accounts and test candidate records only. All
                workflow mutations run against your configured n8n instance and
                shared staging Supabase database.
              </p>
            </div>
          </div>
          <Link href="/health" className="btn-secondary shrink-0 text-xs">
            Verify Configuration
          </Link>
        </div>
      </section>
    </div>
  );
}
