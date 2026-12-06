import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/session";
import { isHrOrAdmin } from "@/lib/auth/permissions";
import { getAnalyticsReport } from "@/lib/db/queries";
import { managementReportSchema } from "@/lib/validators/workflows";
import { PageHeader } from "@/components/ui/Primitives";
import { ReportsClient } from "@/app/(workspace)/reports/ReportsClient";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const session = await requirePageSession();
  if (!isHrOrAdmin(session.activeCompany.role)) {
    redirect("/dashboard");
  }

  const sp = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 8) + "01";

  const parsed = managementReportSchema.safeParse({
    from: sp.from || monthStart,
    to: sp.to || today,
  });

  const from = parsed.success ? parsed.data.from : monthStart;
  const to = parsed.success ? parsed.data.to : today;

  const analytics = await getAnalyticsReport(session.activeCompany.id, from, to);

  return (
    <div>
      <PageHeader
        title="Reports & Executive Analytics"
        subtitle={`Company-scoped recruitment KPIs via WF-14, live analytics.* charts, CSV export, and Power BI instructions for ${session.activeCompany.name}.`}
      />
      <ReportsClient
        initialFrom={from}
        initialTo={to}
        analytics={analytics}
        companyId={session.activeCompany.id}
      />
    </div>
  );
}
