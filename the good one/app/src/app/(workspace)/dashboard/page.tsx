import Link from "next/link";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  FileSignature,
  Plus,
  Users,
  Activity,
} from "lucide-react";
import { requirePageSession } from "@/lib/auth/session";
import { getDashboardSummary } from "@/lib/db/queries";
import { isRecruitingStaff } from "@/lib/auth/permissions";
import { EmptyState, PageHeader, StatusChip } from "@/components/ui/Primitives";
import { formatDate, formatDateTime } from "@/lib/format";
import { DashboardPipelineChart } from "@/app/(workspace)/dashboard/DashboardCharts";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requirePageSession();
  const { activeCompany, user } = session;

  let summary = null;
  let loadError: string | null = null;
  try {
    summary = await getDashboardSummary(activeCompany.id, user.id);
  } catch (err) {
    loadError = err instanceof Error ? err.message : "Unable to load live dashboard data.";
  }

  const kpis = summary?.kpis;

  const statCards = [
    {
      label: "Open Requisitions",
      value: kpis ? String(kpis.open_requisitions) : "—",
      sub: summary?.overview
        ? `${summary.overview.requisition_count} total in tenant`
        : "Snapshot",
      icon: Briefcase,
      href: "/jobs",
    },
    {
      label: "Applications (90d)",
      value: kpis ? String(kpis.total_applications) : "—",
      sub: kpis
        ? `${kpis.shortlisted} shortlisted (${kpis.shortlist_rate ?? "N/A"}%)`
        : "Unavailable",
      icon: Users,
      href: "/applications",
    },
    {
      label: "Interviews Completed",
      value: kpis ? String(kpis.interviews_completed) : "—",
      sub: `${summary?.upcomingInterviews.length ?? 0} scheduled upcoming`,
      icon: Calendar,
      href: "/interviews",
    },
    {
      label: "Offers & Hires (90d)",
      value: kpis ? `${kpis.offers_accepted} / ${kpis.offers_sent}` : "—",
      sub: kpis
        ? `${kpis.hires_completed} hired · Avg ${kpis.time_to_hire_days ?? "N/A"}d`
        : "Unavailable",
      icon: CheckCircle2,
      href: "/offers",
    },
  ];

  return (
    <div>
      <PageHeader
        title={`Welcome back${user.fullName ? `, ${user.fullName}` : ""}`}
        subtitle={`${activeCompany.name} · Live KPIs from reporting.fn_report_kpis & analytics views (${summary?.period.from ?? ""} to ${summary?.period.to ?? ""})`}
        actions={
          isRecruitingStaff(activeCompany.role) ? (
            <Link href="/jobs/new" className="btn-primary text-xs">
              <Plus className="h-4 w-4" />
              New Requisition
            </Link>
          ) : undefined
        }
      />

      {loadError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
          <p className="font-semibold">Live dashboard data unavailable</p>
          <p className="mt-1 text-xs">{loadError}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.label}
                  href={card.href}
                  className="card-surface p-5 transition hover:border-teal-400 dark:hover:border-teal-600"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {card.label}
                    </span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-extrabold text-navy-900 dark:text-white">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {card.sub}
                  </p>
                </Link>
              );
            })}
          </div>

          {/* Pipeline Chart + Pending Approvals */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="card-surface p-5 lg:col-span-8">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-navy-900 dark:text-white">
                    Active Recruitment Pipeline
                  </h2>
                  <p className="text-xs text-slate-500">
                    Real-time counts by stage from <code>analytics.fact_applications</code>
                  </p>
                </div>
                <Link
                  href="/applications"
                  className="text-xs font-medium text-teal-600 hover:underline"
                >
                  Open Pipeline →
                </Link>
              </div>
              <DashboardPipelineChart
                stageBreakdown={summary?.stageBreakdown || []}
              />
            </div>

            <div className="card-surface p-5 lg:col-span-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
                  <Clock className="h-4 w-4 text-amber-500" />
                  Your Pending Approvals
                </h2>
                <Link
                  href="/jobs"
                  className="text-xs font-medium text-teal-600 hover:underline"
                >
                  All →
                </Link>
              </div>
              {summary && summary.pendingApprovals.length > 0 ? (
                <ul className="space-y-2.5">
                  {summary.pendingApprovals.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-slate-200 p-3 dark:border-navy-800"
                    >
                      <Link
                        href={`/jobs/${item.requisition_id}`}
                        className="text-sm font-semibold text-navy-900 hover:text-teal-600 dark:text-slate-100"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">
                        Assigned {formatDate(item.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="No approvals awaiting you"
                  description="Assigned requisition approvals will appear here."
                />
              )}
            </div>
          </div>

          {/* Open Jobs + Upcoming Interviews + Recent Offers */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="card-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy-900 dark:text-white">
                  Active Requisitions
                </h2>
                <Link href="/jobs" className="text-xs text-teal-600 hover:underline">
                  View all
                </Link>
              </div>
              {summary && summary.openJobs.length > 0 ? (
                <ul className="divide-y divide-slate-100 dark:divide-navy-800">
                  {summary.openJobs.map((job) => (
                    <li key={job.requisition_id} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/jobs/${job.requisition_id}`}
                          className="truncate text-sm font-semibold hover:text-teal-600"
                        >
                          {job.title}
                        </Link>
                        <StatusChip status={job.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {job.department_name || "No department"} · {job.hired_count}/
                        {job.headcount} hired · {job.application_count} apps
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-xs text-slate-500">
                  No open requisitions yet.
                </p>
              )}
            </div>

            <div className="card-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy-900 dark:text-white">
                  Upcoming Interviews
                </h2>
                <Link href="/interviews" className="text-xs text-teal-600 hover:underline">
                  Manage
                </Link>
              </div>
              {summary && summary.upcomingInterviews.length > 0 ? (
                <ul className="divide-y divide-slate-100 dark:divide-navy-800">
                  {summary.upcomingInterviews.map((iv) => (
                    <li key={iv.id} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">
                          {iv.candidate_name}
                        </span>
                        <StatusChip status={iv.status} />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {iv.job_title} · {formatDateTime(iv.scheduled_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-xs text-slate-500">
                  No scheduled interviews.
                </p>
              )}
            </div>

            <div className="card-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900 dark:text-white">
                  <FileSignature className="h-4 w-4 text-teal-600" />
                  Recent Offers
                </h2>
                <Link href="/offers" className="text-xs text-teal-600 hover:underline">
                  All offers
                </Link>
              </div>
              {summary && summary.recentOffers.length > 0 ? (
                <ul className="divide-y divide-slate-100 dark:divide-navy-800">
                  {summary.recentOffers.map((o) => (
                    <li key={o.id} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">
                          {o.candidate_name}
                        </span>
                        <StatusChip status={o.offer_status} />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {o.job_title} · {Number(o.salary).toLocaleString()} {o.currency}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-xs text-slate-500">
                  No offers created yet.
                </p>
              )}
            </div>
          </div>

          {/* Recent Workflow Activity */}
          <div className="card-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
                <Activity className="h-4 w-4 text-teal-600" />
                Recent Tenant Workflow Events
              </h2>
              <Link
                href="/notifications"
                className="text-xs font-medium text-teal-600 hover:underline"
              >
                Activity & Delivery →
              </Link>
            </div>
            {summary && summary.recentEvents.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-navy-800">
                      <th className="py-2 pe-3 font-semibold">Event</th>
                      <th className="py-2 pe-3 font-semibold">Entity</th>
                      <th className="py-2 pe-3 font-semibold">Status</th>
                      <th className="py-2 font-semibold">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                    {summary.recentEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td className="py-2 pe-3 font-mono font-medium">
                          {ev.event_type}
                        </td>
                        <td className="py-2 pe-3 text-slate-600 dark:text-slate-400">
                          {ev.entity_type || "—"}
                        </td>
                        <td className="py-2 pe-3">
                          <StatusChip status={ev.status} />
                        </td>
                        <td className="py-2 text-slate-500">
                          {formatDateTime(ev.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-slate-500">
                No workflow events logged yet.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
