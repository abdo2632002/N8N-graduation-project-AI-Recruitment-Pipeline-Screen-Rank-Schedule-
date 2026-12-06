import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePageSession } from "@/lib/auth/session";
import { isValidUuid } from "@/lib/config";
import { getInterviewDetail } from "@/lib/db/queries";
import { canSubmitInterviewFeedback } from "@/lib/auth/permissions";
import { PageHeader, StatusChip } from "@/components/ui/Primitives";
import { formatDateTime } from "@/lib/format";
import { FeedbackForm } from "@/app/(workspace)/interviews/[id]/feedback/FeedbackForm";

export const dynamic = "force-dynamic";

export default async function InterviewFeedbackPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isValidUuid(id)) notFound();

  const session = await requirePageSession();
  const detail = await getInterviewDetail(session.activeCompany.id, id);
  if (!detail) notFound();

  const { interview, feedback } = detail;
  const alreadySubmitted = feedback.some(
    (f) => f.interviewer_user_id === session.user.id
  );
  const canSubmit = canSubmitInterviewFeedback(
    session.user.id,
    interview.interviewer_user_id,
    interview.status,
    alreadySubmitted
  );

  return (
    <div className="space-y-6">
      <Link
        href="/interviews"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-600 dark:text-slate-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Interviews
      </Link>

      <PageHeader
        title={`Interview Evaluation — ${interview.candidate_name}`}
        subtitle={`${interview.job_title} · ${formatDateTime(interview.scheduled_at)} · Interviewer: ${interview.interviewer_name || "Unassigned"}`}
        actions={<StatusChip status={interview.status} />}
      />

      {canSubmit ? (
        <FeedbackForm interviewId={interview.id} />
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
          {alreadySubmitted
            ? "You have already submitted feedback for this interview."
            : interview.interviewer_user_id !== session.user.id
            ? "Only the assigned interviewer can submit feedback for this interview (enforced by fn_submit_feedback)."
            : `Interview status must be "completed" before feedback can be submitted (current: ${interview.status}).`}
        </div>
      )}

      {feedback.length > 0 && (
        <div className="card-surface p-6">
          <h2 className="text-sm font-bold text-navy-900 dark:text-white">
            Submitted Feedback ({feedback.length})
          </h2>
          <div className="mt-4 space-y-4">
            {feedback.map((f) => (
              <div
                key={f.id}
                className="rounded-lg border border-slate-200 p-4 text-xs dark:border-navy-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {f.interviewer_name || f.interviewer_user_id.slice(0, 8)}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-teal-600">
                      Overall: {f.overall_score}/5
                    </span>
                    {f.recommendation && <StatusChip status={f.recommendation} />}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <span>Tech: {f.technical_score ?? "—"}/5</span>
                  <span>Comm: {f.communication_score ?? "—"}/5</span>
                  <span>Problem: {f.problem_solving_score ?? "—"}/5</span>
                  <span>Exp: {f.experience_score ?? "—"}/5</span>
                  <span>Culture: {f.culture_score ?? "—"}/5</span>
                </div>
                {f.comments && (
                  <p className="mt-3 whitespace-pre-wrap text-slate-600 dark:text-slate-300">
                    {f.comments}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
