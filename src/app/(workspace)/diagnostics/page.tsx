import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/permissions";
import { getDiagnosticsSnapshot } from "@/lib/db/queries";
import { getConfigStatus } from "@/lib/config";
import { PageHeader } from "@/components/ui/Primitives";
import { DiagnosticsClient } from "@/app/(workspace)/diagnostics/DiagnosticsClient";

export const dynamic = "force-dynamic";

export default async function DiagnosticsPage() {
  const session = await requirePageSession();
  if (!isAdmin(session.activeCompany.role)) {
    redirect("/dashboard");
  }

  const snapshot = await getDiagnosticsSnapshot(session.activeCompany.id);
  const cfg = getConfigStatus();

  return (
    <div>
      <PageHeader
        title="Staging Diagnostics (Admin Only)"
        subtitle={`Inspect sanitized n8n gateway responses, live workflow_events, notification_delivery, and internal services for ${session.activeCompany.name}.`}
      />
      <DiagnosticsClient
        events={snapshot.events}
        notifications={snapshot.notifications}
        applications={snapshot.applications}
        auditLogsNote={snapshot.auditLogsNote}
        internalEnabled={cfg.internalTestsEnabled}
        testWebhooksEnabled={cfg.testWebhooksEnabled}
        n8nEditorUrl={cfg.n8nEditorUrl}
      />
    </div>
  );
}
