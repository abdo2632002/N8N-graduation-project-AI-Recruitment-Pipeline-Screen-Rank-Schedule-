import { requirePageSession } from "@/lib/auth/session";
import { getApplications, getCompanyMembers, getInterviews } from "@/lib/db/queries";
import { isHrOrAdmin, isRecruitingStaff } from "@/lib/auth/permissions";
import { getConfigStatus } from "@/lib/config";
import { PageHeader } from "@/components/ui/Primitives";
import { InterviewsClient } from "@/app/(workspace)/interviews/InterviewsClient";

export const dynamic = "force-dynamic";

export default async function InterviewsPage() {
  const session = await requirePageSession();
  const [interviews, allApps, members] = await Promise.all([
    getInterviews(session.activeCompany.id),
    getApplications(session.activeCompany.id),
    getCompanyMembers(session.activeCompany.id),
  ]);

  const shortlistedApps = allApps.filter((a) =>
    ["shortlisted", "interview"].includes(a.stage)
  );
  const cfg = getConfigStatus();

  return (
    <div>
      <PageHeader
        title="Interviews & Evaluations"
        subtitle="Manage scheduled interviews (WF-05) and collect structured interviewer feedback (WF-06)."
      />
      <InterviewsClient
        interviews={interviews}
        shortlistedApps={shortlistedApps}
        currentUserId={session.user.id}
        canRecruit={isRecruitingStaff(session.activeCompany.role)}
        canHr={isHrOrAdmin(session.activeCompany.role)}
        internalEnabled={cfg.internalTestsEnabled}
        members={members.filter((m) => m.is_active)}
      />
    </div>
  );
}
