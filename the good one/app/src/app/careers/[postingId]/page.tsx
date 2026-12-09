import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Clock, MapPin, Users } from "lucide-react";
import { isValidUuid } from "@/lib/config";
import { getPublishedJobPostingById } from "@/lib/db/queries";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { ApplyForm } from "@/app/careers/[postingId]/ApplyForm";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CareerPostingDetailPage({
  params,
}: {
  params: Promise<{ postingId: string }>;
}) {
  const { postingId } = await params;
  if (!isValidUuid(postingId)) {
    notFound();
  }

  let posting = null;
  let loadError: string | null = null;
  try {
    posting = await getPublishedJobPostingById(postingId);
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : "Database unavailable.";
  }

  if (!loadError && !posting) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
      <PublicHeader />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Link
          href="/careers"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-600 dark:text-slate-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Open Positions
        </Link>

        {loadError || !posting ? (
          <div className="card-surface p-6 text-sm text-amber-800 dark:text-amber-200">
            {loadError || "Posting unavailable."}
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="card-surface p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2 text-xs text-teal-700 dark:text-teal-300">
                  <Building2 className="h-4 w-4" />
                  <span className="font-semibold">{posting.company_name}</span>
                  {posting.department_name && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700 dark:bg-navy-800 dark:text-slate-300">
                      {posting.department_name}
                    </span>
                  )}
                </div>

                <h1 className="mt-3 text-2xl font-extrabold text-navy-900 dark:text-white sm:text-3xl">
                  {posting.posting_title}
                </h1>

                <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
                  {posting.work_mode && (
                    <span className="inline-flex items-center gap-1 capitalize">
                      <MapPin className="h-3.5 w-3.5" />
                      {posting.work_mode}
                      {posting.location ? ` · ${posting.location}` : ""}
                    </span>
                  )}
                  {posting.headcount && (
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {posting.headcount} position{posting.headcount > 1 ? "s" : ""}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Published {formatDate(posting.published_at || posting.created_at)}
                  </span>
                </div>

                <div className="mt-6 border-t border-slate-200 pt-6 dark:border-navy-800">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                    Role Description
                  </h2>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {posting.posting_description}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="card-surface p-6">
                <h2 className="text-lg font-bold text-navy-900 dark:text-white">
                  Apply for this Role
                </h2>
                <p className="mt-1 mb-5 text-xs text-slate-500 dark:text-slate-400">
                  Submitted securely via server-side Portal gateway (WF-02).
                </p>
                <ApplyForm
                  postingId={posting.id}
                  jobTitle={posting.posting_title}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
