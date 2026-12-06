import Link from "next/link";
import { Search, Users } from "lucide-react";
import { requirePageSession } from "@/lib/auth/session";
import { getCandidates } from "@/lib/db/queries";
import { EmptyState, PageHeader, StatusChip } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CandidatesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await requirePageSession();
  const { q } = await searchParams;
  const candidates = await getCandidates(session.activeCompany.id, q);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Candidates"
        subtitle={`Company-scoped candidate directory for ${session.activeCompany.name} (from reporting.vw_candidate_360).`}
      />

      <form method="GET" className="flex max-w-md items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            name="q"
            defaultValue={q || ""}
            placeholder="Filter by candidate name, email, or title…"
            className="input-base ps-9"
          />
        </div>
        <button type="submit" className="btn-secondary text-xs">
          Filter
        </button>
      </form>

      <div className="card-surface overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-navy-800">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <Users className="h-4 w-4 text-teal-600" />
            Candidates ({candidates.length})
          </h2>
        </div>

        {candidates.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No candidates found"
              description="Candidates appear here automatically once they apply through the Career Portal (WF-02)."
              action={
                <Link href="/careers" className="btn-primary text-xs">
                  Open Career Portal
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-navy-800 dark:bg-navy-950">
                <tr>
                  <th className="px-5 py-3 font-semibold">Candidate</th>
                  <th className="px-4 py-3 font-semibold">Source</th>
                  <th className="px-4 py-3 font-semibold">Applications</th>
                  <th className="px-4 py-3 font-semibold">Documents</th>
                  <th className="px-4 py-3 font-semibold">Added</th>
                  <th className="px-5 py-3 text-end font-semibold">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                {candidates.map((c) => (
                  <tr
                    key={c.candidate_id}
                    className="hover:bg-slate-50/70 dark:hover:bg-navy-800/40"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/candidates/${c.candidate_id}`}
                        className="font-semibold text-navy-900 hover:text-teal-600 dark:text-white"
                      >
                        {c.full_name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {c.email || "No email"} {c.phone ? `· ${c.phone}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusChip status={c.source || "direct"} />
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {c.application_count} total ({c.active_application_count} active)
                    </td>
                    <td className="px-4 py-3.5 text-xs">{c.document_count}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {formatDate(c.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-end">
                      <Link
                        href={`/candidates/${c.candidate_id}`}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        View 360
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
