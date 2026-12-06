import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/session";
import { isHrOrAdmin } from "@/lib/auth/permissions";
import { getReadyToHireQueue } from "@/lib/db/queries";
import { getConfigStatus } from "@/lib/config";
import { PageHeader } from "@/components/ui/Primitives";
import { ReadyToHireClient } from "@/app/(workspace)/ready-to-hire/ReadyToHireClient";

export const dynamic = "force-dynamic";

export default async function ReadyToHirePage() {
  const session = await requirePageSession();
  if (!isHrOrAdmin(session.activeCompany.role)) {
    redirect("/dashboard");
  }

  const items = await getReadyToHireQueue(session.activeCompany.id);
  const cfg = getConfigStatus();

  return (
    <div>
      <PageHeader
        title="Ready to Hire & Final Onboarding"
        subtitle="Verify SQL hiring prerequisites (accepted offer, passed background check, identity & education documents) and record explicit human hire confirmation (WF-11)."
      />
      <ReadyToHireClient
        items={items}
        internalEnabled={cfg.internalTestsEnabled}
      />
    </div>
  );
}
