import { Building2, Info, Users, Layers } from "lucide-react";
import { AddMemberForm } from "./AddMemberForm";
import { SetPasswordControl } from "./SetPasswordControl";
import { requirePageSession } from "@/lib/auth/session";
import {
  getCompanyMembers,
  getCompanyProfile,
  getDepartments,
} from "@/lib/db/queries";
import { PageHeader, StatusChip } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requirePageSession();
  const [company, members, departments] = await Promise.all([
    getCompanyProfile(session.activeCompany.id),
    getCompanyMembers(session.activeCompany.id),
    getDepartments(session.activeCompany.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company & Team Settings"
        subtitle={`Active tenant configuration for ${session.activeCompany.name}.`}
      />

      <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-900 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>Departments are read-only:</strong> no approved n8n mutation
          webhook exists for adding or editing departments. Team members can be
          added by a Company Admin below; every other company setting stays
          read-only so RLS and workflow authority are preserved.
        </p>
      </div>

      {/* Company Profile */}
      <section className="card-surface p-6">
        <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
          <Building2 className="h-4 w-4 text-teal-600" />
          Company Profile
        </h2>
        {company ? (
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500">Company Name</dt>
              <dd className="mt-0.5 font-semibold">{company.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Industry</dt>
              <dd className="mt-0.5">{company.industry || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Location</dt>
              <dd className="mt-0.5">
                {[company.city, company.country].filter(Boolean).join(", ") || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Plan</dt>
              <dd className="mt-0.5 capitalize">{company.subscription_plan}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Status</dt>
              <dd className="mt-0.5">
                <StatusChip status={company.status} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Tenant ID</dt>
              <dd className="mt-0.5 font-mono text-xs">{company.id}</dd>
            </div>
          </dl>
        ) : null}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Active Members */}
        <section className="card-surface overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 dark:border-navy-800">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
              <Users className="h-4 w-4 text-teal-600" />
              Active Company Members ({members.length})
            </h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-navy-800 dark:bg-navy-950">
              <tr>
                <th className="px-5 py-2.5 font-semibold">Member</th>
                <th className="px-4 py-2.5 font-semibold">Role</th>
                <th className="px-4 py-2.5 font-semibold">Joined</th>
                <th className="px-4 py-2.5 font-semibold">Password</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="px-5 py-2.5">
                    <p className="font-semibold">
                      {m.full_name || m.user_id.slice(0, 8)}
                    </p>
                    <p className="break-all font-mono text-[10px] text-slate-400">
                      {m.user_id}
                    </p>
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusChip status={m.role} />
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">
                    {formatDate(m.created_at)}
                  </td>
                  <td className="px-4 py-2.5 align-top">
                    {session.activeCompany.role === "company_admin" ? (
                      <SetPasswordControl
                        userId={m.user_id}
                        memberName={m.full_name || m.user_id.slice(0, 8)}
                        isSelf={m.user_id === session.user.id}
                      />
                    ) : (
                      <span className="text-[11px] text-slate-400">Admin only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Active Departments */}
        <section className="card-surface overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 dark:border-navy-800">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
              <Layers className="h-4 w-4 text-teal-600" />
              Active Departments ({departments.length})
            </h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-navy-800 dark:bg-navy-950">
              <tr>
                <th className="px-5 py-2.5 font-semibold">Department</th>
                <th className="px-4 py-2.5 font-semibold">Manager (WF-05 Interviewer)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {departments.map((d) => (
                <tr key={d.id}>
                  <td className="px-5 py-2.5">
                    <p className="font-semibold">{d.name}</p>
                    {d.description && (
                      <p className="text-[11px] text-slate-500">{d.description}</p>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                    {d.manager_name || d.manager_user_id?.slice(0, 8) || "Unassigned"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {session.activeCompany.role === "company_admin" ? (
        <AddMemberForm companyName={session.activeCompany.name} />
      ) : null}
    </div>
  );
}
