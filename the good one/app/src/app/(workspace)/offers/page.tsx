import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/session";
import { isHrOrAdmin } from "@/lib/auth/permissions";
import { getOfferEligibleApplications, getOffers } from "@/lib/db/queries";
import { getConfigStatus } from "@/lib/config";
import { PageHeader } from "@/components/ui/Primitives";
import { OffersClient } from "@/app/(workspace)/offers/OffersClient";

export const dynamic = "force-dynamic";

export default async function OffersPage() {
  const session = await requirePageSession();
  if (!isHrOrAdmin(session.activeCompany.role)) {
    redirect("/dashboard");
  }

  const [offers, eligibleApps] = await Promise.all([
    getOffers(session.activeCompany.id),
    getOfferEligibleApplications(session.activeCompany.id),
  ]);
  const cfg = getConfigStatus();

  return (
    <div>
      <PageHeader
        title="Offers Management & Delivery"
        subtitle="Create budget-checked offers, enforce non-self admin approval (WF-08), and track real PDF/SMTP delivery status (WF-09). Response tokens are never shown in staff UI."
      />
      <OffersClient
        offers={offers}
        eligibleApps={eligibleApps}
        currentUserId={session.user.id}
        currentRole={session.activeCompany.role}
        internalEnabled={cfg.internalTestsEnabled}
      />
    </div>
  );
}
