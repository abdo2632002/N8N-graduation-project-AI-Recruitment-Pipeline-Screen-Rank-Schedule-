import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/session";
import { isHrOrAdmin } from "@/lib/auth/permissions";
import { getDecisionQueue } from "@/lib/db/queries";
import { getConfigStatus } from "@/lib/config";
import { PageHeader } from "@/components/ui/Primitives";
import { DecisionsClient } from "@/app/(workspace)/decisions/DecisionsClient";

export const dynamic = "force-dynamic";

export default async function DecisionsPage() {
  const session = await requirePageSession();
  if (!isHrOrAdmin(session.activeCompany.role)) {
    redirect("/dashboard");
  }

  const queue = await getDecisionQueue(session.activeCompany.id);
  const cfg = getConfigStatus();

  return (
    <div>
      <PageHeader
        title="Hiring Decisions"
        subtitle="Review completed interviewer feedback and AI advisory notes (WF-07). All hiring decisions are strictly human-authorized."
      />
      <DecisionsClient queue={queue} internalEnabled={cfg.internalTestsEnabled} />
    </div>
  );
}
