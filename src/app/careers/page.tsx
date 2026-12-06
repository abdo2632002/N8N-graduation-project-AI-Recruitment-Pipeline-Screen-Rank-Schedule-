import Link from "next/link";
import { Briefcase, Building2, Clock, MapPin, Users, ArrowRight } from "lucide-react";
import { getPublishedJobPostings } from "@/lib/db/queries";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { EmptyState } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";
import type { JobPostingRecord } from "@/types/domain";

export const dynamic = "force-dynamic";

export default async function CareersPage() {
  let postings: JobPostingRecord[] = [];
  let loadError: string | null = null;

  try {
    postings = await getPublishedJobPostings();
  } catch (err) {
    loadError =
      err instanceof Error
        ? err.message
        : "Unable to load published job postings. Check database configuration in /health.";
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
      <PublicHeader />

      <section className="bg-gradient-to-r from-navy-900 to-teal-900 py-12 text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-teal-200">
            <Briefcase className="h-3.5 w-3.5" />
            SmartHire AI Career Portal
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight">
            Open Positions
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-200">
            Showing published openings only. Submit your synthetic test CV
            (PDF or DOCX, up to 5 MB) directly through our automated screening
            pipeline.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {loadError ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
            <p className="font-semibold">Live job postings currently unavailable</p>
            <p className="mt-1 text-xs">{loadError}</p>
            <Link href="/health" className="btn-secondary mt-4 text-xs">
              Inspect System Health
            </Link>
          </div>
        ) : postings.length === 0 ? (
          <EmptyState
            title="No published jobs right now"
            description="Once a job requisition is approved by assigned approvers in WF-01, its published posting appears here automatically."
            action={
              <Link href="/login" className="btn-primary text-xs">
                Staff Sign In
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {postings.map((job) => (
              <article
                key={job.id}
                className="card-surface flex flex-col justify-between p-6 transition hover:border-teal-400 dark:hover:border-teal-600"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-300">
                      <Building2 className="h-3.5 w-3.5" />
                      {job.company_name}
                    </span>
                    {job.department_name && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 dark:bg-navy-800">
                        {job.department_name}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-navy-900 dark:text-white">
                    {job.posting_title}
                  </h2>

                  <p className="mt-2 line-clamp-3 text-sm text-slate-600 dark:text-slate-300">
                    {job.posting_description || "View full role details to apply."}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                    {job.work_mode && (
                      <span className="inline-flex items-center gap-1 capitalize">
                        <MapPin className="h-3.5 w-3.5" />
                        {job.work_mode}
                        {job.location ? ` · ${job.location}` : ""}
                      </span>
                    )}
                    {job.headcount && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {job.headcount} opening{job.headcount > 1 ? "s" : ""}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Published {formatDate(job.published_at || job.created_at)}
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-navy-800">
                  <span className="text-xs capitalize text-slate-500">
                    {(job.employment_type || "full_time").replace("_", " ")}
                  </span>
                  <Link
                    href={`/careers/${job.id}`}
                    className="btn-primary px-4 py-2 text-xs"
                  >
                    View & Apply
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
