import Link from "next/link";
import { Plus, CheckCircle2, Briefcase } from "lucide-react";
import { requirePageSession } from "@/lib/auth/session";
import { getApprovalsInbox, getRequisitions } from "@/lib/db/queries";
import { isRecruitingStaff } from "@/lib/auth/permissions";
import { EmptyState, PageHeader, StatusChip } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const session = await requirePageSession();
  const { activeCompany, user } = session;

  const [requisitions, approvals] = await Promise.all([
    getRequisitions(activeCompany.id),
    getApprovalsInbox(activeCompany.id),
  ]);

  const myPendingApprovals = approvals.filter(
    (a) =>
      a.status === "pending" &&
      a.approver_user_id === user.id &&
      a.created_by !== user.id &&
      a.requisition_status === "pending_approval"
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jobs & Requisition Approvals"
        subtitle={`Manage job requisitions, assigned approver decisions (WF-01), postings, and job closure (WF-12) for ${activeCompany.name}.`}
        actions={
          isRecruitingStaff(activeCompany.role) ? (
            <Link href="/jobs/new" className="btn-primary text-xs">
              <Plus className="h-4 w-4" />
              Create Requisition
            </Link>
          ) : undefined
        }
      />

      {/* Approvals Inbox */}
      {myPendingApprovals.length > 0 && (
        <section className="rounded-xl border border-amber-300 bg-amber-50/80 p-5 dark:border-amber-800 dark:bg-amber-950/40">
          <div className="mb-3 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-bold text-amber-950 dark:text-amber-100">
              Approvals Inbox ({myPendingApprovals.length} awaiting your decision)
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {myPendingApprovals.map((item) => (
              <Link
                key={item.id}
                href={`/jobs/${item.requisition_id}`}
                className="flex flex-col justify-between rounded-lg border border-amber-200 bg-white p-3.5 shadow-sm transition hover:border-teal-500 dark:border-navy-700 dark:bg-navy-900"
              >
                <div>
                  <span className="text-sm font-bold text-navy-900 dark:text-white">
                    {item.requisition_title}
                  </span>
                  <p className="mt-1 text-xs text-slate-500">
                    Level {item.approval_level} · Requested{" "}
                    {formatDate(item.created_at)}
                  </p>
                </div>
                <span className="mt-3 text-xs font-semibold text-teal-600">
                  Review & Decide →
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Requisitions Table */}
      <section className="card-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-navy-800">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <Briefcase className="h-4 w-4 text-teal-600" />
            Job Requisitions ({requisitions.length})
          </h2>
        </div>

        {requisitions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No job requisitions yet"
              description="Create your first job requisition to trigger the WF-01 approval workflow."
              action={
                isRecruitingStaff(activeCompany.role) ? (
                  <Link href="/jobs/new" className="btn-primary text-xs">
                    <Plus className="h-4 w-4" />
                    Create Requisition
                  </Link>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-navy-800 dark:bg-navy-950">
                <tr>
                  <th className="px-5 py-3 font-semibold">Title & Department</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Headcount</th>
                  <th className="px-4 py-3 font-semibold">Budget</th>
                  <th className="px-4 py-3 font-semibold">Applications</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-5 py-3 text-end font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {requisitions.map((r) => (
                  <tr
                    key={r.requisition_id}
                    className="hover:bg-slate-50/70 dark:hover:bg-navy-800/40"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/jobs/${r.requisition_id}`}
                        className="font-semibold text-navy-900 hover:text-teal-600 dark:text-white"
                      >
                        {r.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {r.department_name || "Unassigned"} ·{" "}
                        {r.published_posting_count > 0
                          ? `${r.published_posting_count} published`
                          : "Not published"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusChip status={r.status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span className="font-semibold">{r.hired_count}</span> /{" "}
                      {r.headcount} hired
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {r.budget !== null
                        ? `${Number(r.budget).toLocaleString()} ${r.salary_currency || "EGP"}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {r.application_count} ({r.active_count} active)
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {formatDate(r.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-end">
                      <Link
                        href={`/jobs/${r.requisition_id}`}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
