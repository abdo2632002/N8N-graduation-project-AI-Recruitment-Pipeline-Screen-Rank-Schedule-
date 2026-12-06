import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileText, Mail, Phone } from "lucide-react";
import { requirePageSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/config";
import { getCandidateDetail } from "@/lib/db/queries";
import { PageHeader, StatusChip } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isValidUuid(id)) notFound();

  const session = await requirePageSession();
  const detail = await getCandidateDetail(session.activeCompany.id, id);
  if (!detail) notFound();

  const { candidate, documents } = detail;

  return (
    <div className="space-y-6">
      <Link
        href="/candidates"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-600 dark:text-slate-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Candidates
      </Link>

      <PageHeader
        title={candidate.full_name}
        subtitle={`${candidate.current_job_title || "Candidate Profile"}${candidate.current_company ? ` at ${candidate.current_company}` : ""}`}
        actions={<StatusChip status={candidate.source || "direct"} />}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="card-surface p-6">
            <h2 className="text-sm font-bold text-navy-900 dark:text-white">
              Contact & Overview
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Mail className="h-4 w-4 text-teal-600" />
                <span>{candidate.email || "—"}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Phone className="h-4 w-4 text-teal-600" />
                <span>{candidate.phone || "—"}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-xs dark:border-navy-800">
                <span className="text-slate-500">Location</span>
                <span>
                  {[candidate.city, candidate.country].filter(Boolean).join(", ") || "—"}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Experience</span>
                <span>
                  {candidate.total_experience !== null
                    ? `${candidate.total_experience} years`
                    : "—"}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Created</span>
                <span>{formatDate(candidate.created_at)}</span>
              </div>
            </dl>
          </div>

          <div className="card-surface p-6">
            <h2 className="text-sm font-bold text-navy-900 dark:text-white">
              Documents ({documents.length})
            </h2>
            {documents.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No documents uploaded.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs dark:border-navy-800"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate font-semibold">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                        {doc.file_name}
                      </p>
                      <p className="mt-0.5 text-slate-500">
                        {doc.document_subtype || doc.document_type} ·{" "}
                        {formatDate(doc.created_at)}
                      </p>
                    </div>
                    <a
                      href={`/api/documents/${doc.id}/download`}
                      className="btn-secondary shrink-0 px-2.5 py-1 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="space-y-6 lg:col-span-7">
          <div className="card-surface p-6">
            <h2 className="text-sm font-bold text-navy-900 dark:text-white">
              Applications ({candidate.application_count})
            </h2>
            {candidate.applications.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No applications yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {candidate.applications.map((app) => (
                  <li
                    key={app.application_id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4 text-xs dark:border-navy-800"
                  >
                    <div>
                      <Link
                        href={`/applications/${app.application_id}`}
                        className="text-sm font-bold text-navy-900 hover:text-teal-600 dark:text-white"
                      >
                        {app.title}
                      </Link>
                      <p className="mt-1 text-slate-500">
                        Applied {formatDate(app.applied_at)} · AI Score:{" "}
                        <strong>
                          {app.ai_match_score !== null
                            ? `${app.ai_match_score}%`
                            : "Pending / Manual"}
                        </strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusChip status={app.stage} />
                      <Link
                        href={`/applications/${app.application_id}`}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        Open →
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
