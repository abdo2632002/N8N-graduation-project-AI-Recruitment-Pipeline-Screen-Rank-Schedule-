import Link from "next/link";
import { Kanban, List } from "lucide-react";
import { requirePageSession } from "@/lib/auth/session";
import { getApplications, getRequisitions } from "@/lib/db/queries";
import { ACTIVE_PIPELINE_STAGES, type ApplicationStage } from "@/types/domain";
import { EmptyState, PageHeader, StatusChip } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; requisition?: string; stage?: string }>;
}) {
  const session = await requirePageSession();
  const { view = "board", requisition, stage } = await searchParams;

  const [applications, requisitions] = await Promise.all([
    getApplications(session.activeCompany.id, {
      requisitionId: requisition,
      stage,
    }),
    getRequisitions(session.activeCompany.id),
  ]);

  const stagesToDisplay: ApplicationStage[] = [
    ...ACTIVE_PIPELINE_STAGES,
    "rejected",
    "withdrawn",
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Application Pipeline"
        subtitle="Stage transitions are enforced strictly by PostgreSQL state-machine rules and n8n workflows — no arbitrary drag-and-drop overrides."
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={`/applications?view=board${requisition ? `&requisition=${requisition}` : ""}`}
              className={
                view !== "table" ? "btn-primary px-3 py-1.5 text-xs" : "btn-secondary px-3 py-1.5 text-xs"
              }
            >
              <Kanban className="h-3.5 w-3.5" />
              Board
            </Link>
            <Link
              href={`/applications?view=table${requisition ? `&requisition=${requisition}` : ""}`}
              className={
                view === "table" ? "btn-primary px-3 py-1.5 text-xs" : "btn-secondary px-3 py-1.5 text-xs"
              }
            >
              <List className="h-3.5 w-3.5" />
              Table
            </Link>
          </div>
        }
      />

      {/* Filter bar */}
      <form method="GET" className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="view" value={view} />
        <select
          name="requisition"
          defaultValue={requisition || ""}
          className="input-base w-64"
        >
          <option value="">All requisitions</option>
          {requisitions.map((r) => (
            <option key={r.requisition_id} value={r.requisition_id}>
              {r.title} ({r.status})
            </option>
          ))}
        </select>
        <select
          name="stage"
          defaultValue={stage || ""}
          className="input-base w-48"
        >
          <option value="">All stages</option>
          {stagesToDisplay.map((st) => (
            <option key={st} value={st}>
              {st.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-secondary text-xs">
          Apply Filters
        </button>
      </form>

      {applications.length === 0 ? (
        <EmptyState
          title="No applications match the filter"
          description="Submit an application through the Career Portal (WF-02) to populate the pipeline."
        />
      ) : view === "table" ? (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-navy-800 dark:bg-navy-950">
                <tr>
                  <th className="px-5 py-3 font-semibold">Candidate</th>
                  <th className="px-4 py-3 font-semibold">Job</th>
                  <th className="px-4 py-3 font-semibold">Stage</th>
                  <th className="px-4 py-3 font-semibold">AI Score</th>
                  <th className="px-4 py-3 font-semibold">Applied</th>
                  <th className="px-5 py-3 text-end font-semibold">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {applications.map((a) => (
                  <tr key={a.application_id} className="hover:bg-slate-50/70 dark:hover:bg-navy-800/40">
                    <td className="px-5 py-3 font-semibold">{a.candidate_name}</td>
                    <td className="px-4 py-3 text-xs">{a.job_title}</td>
                    <td className="px-4 py-3">
                      <StatusChip status={a.stage} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {a.ai_match_score !== null ? `${a.ai_match_score}%` : "Manual / Pending"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(a.applied_at)}
                    </td>
                    <td className="px-5 py-3 text-end">
                      <Link
                        href={`/applications/${a.application_id}`}
                        className="btn-secondary px-3 py-1 text-xs"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stagesToDisplay.map((st) => {
            const colApps = applications.filter((a) => a.stage === st);
            return (
              <div
                key={st}
                className="flex w-72 shrink-0 flex-col rounded-xl border border-slate-200 bg-slate-100/70 p-3 dark:border-navy-800 dark:bg-navy-900/50"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <StatusChip status={st} />
                  <span className="text-xs font-bold text-slate-500">
                    {colApps.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colApps.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-300 py-6 text-center text-[11px] text-slate-400 dark:border-navy-700">
                      Empty
                    </p>
                  ) : (
                    colApps.map((a) => (
                      <Link
                        key={a.application_id}
                        href={`/applications/${a.application_id}`}
                        className="card-surface block p-3.5 transition hover:border-teal-500"
                      >
                        <p className="text-sm font-bold text-navy-900 dark:text-white">
                          {a.candidate_name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {a.job_title}
                        </p>
                        <div className="mt-2.5 flex items-center justify-between text-[11px]">
                          <span className="font-mono font-semibold text-teal-700 dark:text-teal-300">
                            AI:{" "}
                            {a.ai_match_score !== null
                              ? `${a.ai_match_score}%`
                              : "Manual"}
                          </span>
                          <span className="text-slate-400">
                            {formatDate(a.applied_at)}
                          </span>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
