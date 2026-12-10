import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Sparkles,
} from "lucide-react";
import { requirePageSession } from "@/lib/auth/session";
import { getConfigStatus, isValidUuid } from "@/lib/config";
import { getApplicationDetail, getCompanyMembers } from "@/lib/db/queries";
import { isHrOrAdmin, isRecruitingStaff } from "@/lib/auth/permissions";
import { PageHeader, StatusChip } from "@/components/ui/Primitives";
import { formatDate, formatDateTime } from "@/lib/format";
import { ApplicationActionBar } from "@/app/(workspace)/applications/[id]/ApplicationActionBar";

export const dynamic = "force-dynamic";

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isValidUuid(id)) notFound();

  const session = await requirePageSession();
  const [detail, members] = await Promise.all([
    getApplicationDetail(session.activeCompany.id, id),
    getCompanyMembers(session.activeCompany.id),
  ]);
  if (!detail) notFound();

  const {
    application,
    stageHistory,
    documents,
    interviews,
    feedback,
    offers,
    backgroundChecks,
    aiDecisionSuggestion,
    readiness,
    feedbackAggregate,
  } = detail;

  const cfg = getConfigStatus();
  const latestResume = documents.find((d) => d.document_type === "resume") || null;
  const aiDetails = (application.ai_match_details || {}) as {
    band?: string;
    recommendation?: string;
    failure_reason?: string | null;
    strengths?: string[];
    concerns?: string[];
    missing_required_skills?: string[];
    criteria?: Record<string, { score?: number; evidence?: string }>;
  };

  return (
    <div className="space-y-6">
      <Link
        href="/applications"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-600 dark:text-slate-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Pipeline
      </Link>

      <PageHeader
        title={`${application.candidate_name} — ${application.job_title}`}
        subtitle={`Application ${application.application_code.slice(0, 8)} · Applied ${formatDate(application.applied_at)}`}
        actions={
          <div className="flex items-center gap-2">
            <StatusChip status={application.stage} />
            <Link
              href={`/candidates/${application.candidate_id}`}
              className="btn-secondary text-xs"
            >
              Candidate 360
            </Link>
          </div>
        }
      />

      <ApplicationActionBar
        applicationId={application.application_id}
        stage={application.stage}
        latestResumeId={latestResume?.id || null}
        canRecruit={isRecruitingStaff(session.activeCompany.role)}
        canHr={isHrOrAdmin(session.activeCompany.role)}
        internalEnabled={cfg.internalTestsEnabled}
        members={members.filter((m) => m.is_active)}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: AI Screening + Stage Timeline */}
        <div className="space-y-6 lg:col-span-7">
          {/* AI Screening Card */}
          <div className="card-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
                <Sparkles className="h-4 w-4 text-teal-600" />
                AI CV Screening Analysis (Advisory — WF-03)
              </h2>
              <div className="flex items-center gap-2">
                {aiDetails.band && <StatusChip status={aiDetails.band} />}
                <span className="rounded-lg bg-navy-900 px-3 py-1 font-mono text-sm font-bold text-teal-300 dark:bg-navy-950">
                  {application.ai_match_score !== null
                    ? `${application.ai_match_score} / 100`
                    : "Manual Review"}
                </span>
              </div>
            </div>

            {aiDetails.failure_reason && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Manual review triggered: <code>{aiDetails.failure_reason}</code>.
                  Never auto-rejected.
                </span>
              </div>
            )}

            {aiDetails.criteria && (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {Object.entries(aiDetails.criteria).map(([key, val]) => (
                  <div
                    key={key}
                    className="rounded-lg border border-slate-200 p-3 text-xs dark:border-navy-800"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold capitalize">
                        {key.replace(/_/g, " ")}
                      </span>
                      <span className="font-mono font-bold text-teal-700 dark:text-teal-300">
                        {val?.score ?? "—"}/100
                      </span>
                    </div>
                    {val?.evidence && (
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                        {val.evidence}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <h3 className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Strengths
                </h3>
                <ul className="mt-1 list-disc space-y-1 ps-4 text-xs text-slate-600 dark:text-slate-300">
                  {(aiDetails.strengths || []).length > 0 ? (
                    aiDetails.strengths!.map((s, i) => <li key={i}>{s}</li>)
                  ) : (
                    <li className="list-none ps-0 text-slate-400">None recorded</li>
                  )}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  Concerns
                </h3>
                <ul className="mt-1 list-disc space-y-1 ps-4 text-xs text-slate-600 dark:text-slate-300">
                  {(aiDetails.concerns || []).length > 0 ? (
                    aiDetails.concerns!.map((s, i) => <li key={i}>{s}</li>)
                  ) : (
                    <li className="list-none ps-0 text-slate-400">None recorded</li>
                  )}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                  Missing Skills
                </h3>
                <ul className="mt-1 list-disc space-y-1 ps-4 text-xs text-slate-600 dark:text-slate-300">
                  {(aiDetails.missing_required_skills || []).length > 0 ? (
                    aiDetails.missing_required_skills!.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))
                  ) : (
                    <li className="list-none ps-0 text-slate-400">None listed</li>
                  )}
                </ul>
              </div>
            </div>
          </div>

          {/* Stage Timeline */}
          <div className="card-surface p-6">
            <h2 className="text-sm font-bold text-navy-900 dark:text-white">
              Stage History Timeline ({stageHistory.length})
            </h2>
            <ol className="mt-4 space-y-3 border-s-2 border-teal-500/40 ps-4">
              {stageHistory.map((h) => (
                <li key={h.id} className="relative text-xs">
                  <span className="absolute -start-[21px] top-1 h-2.5 w-2.5 rounded-full bg-teal-500" />
                  <div className="flex flex-wrap items-center gap-2">
                    {h.from_stage && (
                      <>
                        <StatusChip status={h.from_stage} />
                        <span className="text-slate-400">→</span>
                      </>
                    )}
                    <StatusChip status={h.to_stage} />
                    <span className="text-slate-400">
                      {formatDateTime(h.changed_at)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Actor: {h.changed_by_name || (h.changed_by ? h.changed_by.slice(0, 8) : "System / Workflow")}
                    {h.comments ? ` · ${h.comments}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Right: Documents, Interviews, Decision, Offers, Readiness */}
        <div className="space-y-6 lg:col-span-5">
          {/* Readiness Snapshot */}
          {readiness && (
            <div className="card-surface p-5">
              <h2 className="text-sm font-bold text-navy-900 dark:text-white">
                Ready-to-Hire Checklist (SQL)
              </h2>
              <div className="mt-2 flex items-center gap-2 text-xs">
                {readiness.ok ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                    All SQL hiring conditions met
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                    <AlertTriangle className="h-4 w-4" />
                    Missing: {readiness.missing.join(", ")}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Documents */}
          <div className="card-surface p-5">
            <h2 className="text-sm font-bold text-navy-900 dark:text-white">
              Resumes & Verification Documents ({documents.length})
            </h2>
            {documents.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No documents attached.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {documents.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 text-xs dark:border-navy-800"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate font-semibold">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                        {d.file_name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {d.document_subtype || d.document_type}
                      </p>
                    </div>
                    <a
                      href={`/api/documents/${d.id}/download`}
                      className="btn-secondary px-2 py-1 text-[11px]"
                    >
                      <Download className="h-3 w-3" />
                      Get
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Interviews & Feedback */}
          <div className="card-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-navy-900 dark:text-white">
                Interviews ({interviews.length}) & Feedback ({feedback.length})
              </h2>
              <Link href="/interviews" className="text-xs text-teal-600 hover:underline">
                Manage
              </Link>
            </div>
            {feedbackAggregate && (
              <p className="mt-1 text-xs text-slate-500">
                Aggregate: {feedbackAggregate.count}/{feedbackAggregate.expected} submitted
                {feedbackAggregate.avg_overall
                  ? ` · Avg ${Number(feedbackAggregate.avg_overall).toFixed(2)}/5`
                  : ""}
              </p>
            )}
            {interviews.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No interviews scheduled yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {interviews.map((iv) => (
                  <li
                    key={iv.id}
                    className="rounded-lg border border-slate-200 p-2.5 dark:border-navy-800"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        {formatDateTime(iv.scheduled_at)}
                      </span>
                      <StatusChip status={iv.status} />
                    </div>
                    <p className="mt-0.5 text-slate-500">
                      Interviewer: {iv.interviewer_name || "Unassigned"}
                    </p>
                    {iv.status === "completed" && !iv.feedback_submitted && (
                      <Link
                        href={`/interviews/${iv.id}/feedback`}
                        className="mt-1.5 inline-block font-semibold text-teal-600 hover:underline"
                      >
                        Submit Feedback →
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Decision & Offers & Background */}
          <div className="card-surface p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-navy-900 dark:text-white">
              Decision, Offers & Background
            </h2>
            <div>
              <span className="text-slate-500">Human Decision: </span>
              {application.decision_status ? (
                <StatusChip status={application.decision_status} />
              ) : (
                <span>Not decided</span>
              )}
              {aiDecisionSuggestion && (
                <p className="mt-1 rounded bg-slate-50 p-2 text-[11px] dark:bg-navy-950">
                  AI Advisory Logged (WF-07):{" "}
                  <code>{JSON.stringify(aiDecisionSuggestion).slice(0, 220)}</code>
                </p>
              )}
            </div>
            <div className="border-t border-slate-100 pt-2 dark:border-navy-800">
              <span className="text-slate-500">Offers ({offers.length}): </span>
              {offers[0] ? (
                <span className="font-semibold">
                  v{offers[0].offer_version} · {Number(offers[0].salary).toLocaleString()}{" "}
                  {offers[0].currency} ({offers[0].offer_status})
                </span>
              ) : (
                <span>None</span>
              )}
            </div>
            <div className="border-t border-slate-100 pt-2 dark:border-navy-800">
              <span className="text-slate-500">
                Background Checks ({backgroundChecks.length}):{" "}
              </span>
              {backgroundChecks[0] ? (
                <StatusChip status={backgroundChecks[0].status} />
              ) : (
                <span>Not started</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
