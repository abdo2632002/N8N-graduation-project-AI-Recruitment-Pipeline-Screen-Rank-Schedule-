import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Users, CheckCircle2, AlertTriangle } from "lucide-react";
import { requirePageSession } from "@/lib/auth/session";
import { isValidUuid, getConfigStatus } from "@/lib/config";
import { getRequisitionDetail } from "@/lib/db/queries";
import {
  canApproveRequisition,
  canForceCloseRequisition,
  isHrOrAdmin,
} from "@/lib/auth/permissions";
import { PageHeader, StatusChip } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";
import { RequisitionActions } from "@/app/(workspace)/jobs/[id]/RequisitionActions";

export const dynamic = "force-dynamic";

export default async function RequisitionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isValidUuid(id)) notFound();

  const session = await requirePageSession();
  const detail = await getRequisitionDetail(session.activeCompany.id, id);
  if (!detail) notFound();

  const { requisition, approvals, postings, applications, closureCheck } = detail;
  const cfg = getConfigStatus();
  const canApprove = canApproveRequisition(
    session.user.id,
    requisition.created_by,
    approvals
  );

  const closureObj = closureCheck as {
    can_close?: boolean;
    pending?: boolean;
    filled?: number;
    headcount?: number;
    avg_days_to_hire?: number | null;
  } | null;

  return (
    <div className="space-y-6">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-600 dark:text-slate-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Jobs
      </Link>

      <PageHeader
        title={requisition.title}
        subtitle={`${requisition.department_name || "No Department"} · Code ${requisition.requisition_code.slice(0, 8)} · Created ${formatDate(requisition.created_at)}`}
        actions={<StatusChip status={requisition.status} />}
      />

      {/* Metrics Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-surface p-4">
          <p className="text-xs text-slate-500">Headcount Progress</p>
          <p className="mt-1 text-xl font-bold">
            {requisition.hired_count} / {requisition.headcount} hired
          </p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-slate-500">Budget Cap</p>
          <p className="mt-1 text-xl font-bold">
            {requisition.budget !== null
              ? `${Number(requisition.budget).toLocaleString()} ${requisition.salary_currency || "EGP"}`
              : "—"}
          </p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-slate-500">Applications</p>
          <p className="mt-1 text-xl font-bold">
            {requisition.application_count}{" "}
            <span className="text-xs font-normal text-slate-500">
              ({requisition.active_count} active)
            </span>
          </p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-slate-500">Closure Readiness</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
            {closureObj?.can_close ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Ready to close
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                {closureObj?.pending ? "Pending offers/interviews" : "Headcount open"}
              </>
            )}
          </p>
        </div>
      </div>

      {/* Interactive WF-01 Approval & WF-12 Closure Actions */}
      <RequisitionActions
        requisitionId={requisition.requisition_id}
        requisitionStatus={requisition.status}
        canApprove={canApprove}
        canClose={isHrOrAdmin(session.activeCompany.role)}
        canForceClose={canForceCloseRequisition(session.activeCompany.role)}
        internalEnabled={cfg.internalTestsEnabled}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Description & Postings */}
        <div className="space-y-6 lg:col-span-7">
          <div className="card-surface p-6">
            <h2 className="text-sm font-bold text-navy-900 dark:text-white">
              Job Description
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {requisition.description}
            </p>
          </div>

          <div className="card-surface p-6">
            <h2 className="text-sm font-bold text-navy-900 dark:text-white">
              Job Postings ({postings.length})
            </h2>
            {postings.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No posting published yet. Approving this requisition automatically
                creates a published posting.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {postings.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs dark:border-navy-800"
                  >
                    <div>
                      <p className="font-semibold text-navy-900 dark:text-white">
                        {p.posting_title}
                      </p>
                      <p className="text-slate-500">
                        Channel: {p.channel} · Published {formatDate(p.published_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusChip status={p.status} />
                      {p.status === "published" && (
                        <Link
                          href={`/careers/${p.id}`}
                          className="btn-secondary px-2.5 py-1 text-xs"
                        >
                          Career Portal
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Approval Chain */}
        <div className="card-surface p-6 lg:col-span-5">
          <h2 className="text-sm font-bold text-navy-900 dark:text-white">
            Approval Chain ({approvals.length})
          </h2>
          <ul className="mt-4 space-y-3">
            {approvals.map((a) => (
              <li
                key={a.id}
                className="rounded-lg border border-slate-200 p-3 text-xs dark:border-navy-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-navy-900 dark:text-white">
                    Level {a.approval_level} ·{" "}
                    {a.approver_name || a.approver_user_id?.slice(0, 8) || "Unassigned"}
                  </span>
                  <StatusChip status={a.status} />
                </div>
                {a.comments && (
                  <p className="mt-1.5 text-slate-600 dark:text-slate-300">
                    “{a.comments}”
                  </p>
                )}
                {a.decided_at && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Decided {formatDate(a.decided_at)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Applicants List */}
      <div className="card-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-navy-800">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <Users className="h-4 w-4 text-teal-600" />
            Applicants for this Requisition ({applications.length})
          </h2>
          <Link href="/shortlist" className="text-xs font-medium text-teal-600 hover:underline">
            Open Shortlisting →
          </Link>
        </div>
        {applications.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            No candidates have applied yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-navy-800 dark:bg-navy-950">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Candidate</th>
                  <th className="px-4 py-2.5 font-semibold">Stage</th>
                  <th className="px-4 py-2.5 font-semibold">AI Match</th>
                  <th className="px-4 py-2.5 font-semibold">Applied</th>
                  <th className="px-5 py-2.5 text-end font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {applications.map((a) => (
                  <tr key={a.application_id}>
                    <td className="px-5 py-3 font-semibold">{a.candidate_name}</td>
                    <td className="px-4 py-3">
                      <StatusChip status={a.stage} />
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {a.ai_match_score !== null ? `${a.ai_match_score}%` : "Manual / Pending"}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDate(a.applied_at)}
                    </td>
                    <td className="px-5 py-3 text-end">
                      <Link
                        href={`/applications/${a.application_id}`}
                        className="font-semibold text-teal-600 hover:underline"
                      >
                        Inspect →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
