import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/session";
import { isHrOrAdmin, isRecruitingStaff } from "@/lib/auth/permissions";
import { getRequisitions } from "@/lib/db/queries";
import { getConfigStatus } from "@/lib/config";
import { PageHeader } from "@/components/ui/Primitives";
import { ShortlistClient } from "@/app/(workspace)/shortlist/ShortlistClient";

export const dynamic = "force-dynamic";

export default async function ShortlistPage() {
  const session = await requirePageSession();
  if (!isRecruitingStaff(session.activeCompany.role)) {
    redirect("/dashboard");
  }

  const requisitions = await getRequisitions(session.activeCompany.id);
  const cfg = getConfigStatus();

  return (
    <div>
      <PageHeader
        title="Candidate Shortlisting"
        subtitle="Review AI-ranked candidates per requisition (WF-04) and make human shortlist or exclusion decisions."
      />
      <ShortlistClient
        requisitions={requisitions}
        canHr={isHrOrAdmin(session.activeCompany.role)}
        internalEnabled={cfg.internalTestsEnabled}
      />
    </div>
  );
}
