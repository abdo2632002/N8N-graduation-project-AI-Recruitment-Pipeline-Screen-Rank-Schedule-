import { requirePageSession } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/permissions";
import { getNotificationsAndTasks, getRequisitions } from "@/lib/db/queries";
import { getConfigStatus } from "@/lib/config";
import { PageHeader } from "@/components/ui/Primitives";
import { NotificationsClient } from "@/app/(workspace)/notifications/NotificationsClient";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const session = await requirePageSession();
  const [data, requisitions] = await Promise.all([
    getNotificationsAndTasks(session.activeCompany.id, session.user.id),
    getRequisitions(session.activeCompany.id),
  ]);
  const cfg = getConfigStatus();

  return (
    <div>
      <PageHeader
        title="Tasks & Notifications"
        subtitle="Operational tasks derived from live records plus true SMTP delivery bookkeeping from automation.notification_delivery (WF-13)."
      />
      <NotificationsClient
        deliveries={data.deliveries}
        pendingApprovals={data.pendingApprovals}
        pendingFeedback={data.pendingFeedback}
        pendingOffers={data.pendingOffers}
        events={data.events}
        requisitions={requisitions}
        isAdminUser={isAdmin(session.activeCompany.role)}
        internalEnabled={cfg.internalTestsEnabled}
      />
    </div>
  );
}
