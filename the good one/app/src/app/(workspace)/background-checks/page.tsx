import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/session";
import { isHrOrAdmin, isRecruitingStaff } from "@/lib/auth/permissions";
import { getBackgroundChecks } from "@/lib/db/queries";
import { getConfigStatus } from "@/lib/config";
import { PageHeader } from "@/components/ui/Primitives";
import { BackgroundChecksClient } from "@/app/(workspace)/background-checks/BackgroundChecksClient";

export const dynamic = "force-dynamic";

export default async function BackgroundChecksPage() {
  const session = await requirePageSession();
  if (!isRecruitingStaff(session.activeCompany.role)) {
    redirect("/dashboard");
  }

  const data = await getBackgroundChecks(session.activeCompany.id);
  const cfg = getConfigStatus();

  return (
    <div>
      <PageHeader
        title="Background Verification"
        subtitle="Upload verification documents and record HR review outcomes (WF-10)."
      />
      <BackgroundChecksClient
        checks={data.checks}
        eligibleApps={data.eligibleApps}
        documents={data.documents}
        canHr={isHrOrAdmin(session.activeCompany.role)}
        internalEnabled={cfg.internalTestsEnabled}
      />
    </div>
  );
}
