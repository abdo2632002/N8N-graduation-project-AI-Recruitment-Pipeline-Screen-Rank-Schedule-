import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePageSession } from "@/lib/auth/session";
import {
  isRecruitingStaff,
  isHrOrAdmin,
  APPROVER_ROLES,
} from "@/lib/auth/permissions";
import { getCompanyMembers, getDepartments } from "@/lib/db/queries";
import { PageHeader } from "@/components/ui/Primitives";
import { CreateRequisitionForm } from "@/app/(workspace)/jobs/new/CreateRequisitionForm";

export const dynamic = "force-dynamic";

export default async function NewRequisitionPage() {
  const session = await requirePageSession();
  if (!isRecruitingStaff(session.activeCompany.role)) {
    redirect("/jobs");
  }

  const [departments, members] = await Promise.all([
    getDepartments(session.activeCompany.id),
    getCompanyMembers(session.activeCompany.id),
  ]);

  // Exclude creator to prevent SELF_APPROVAL error in fn_create_requisition
  const eligibleApprovers = members.filter(
    (m) => m.user_id !== session.user.id && APPROVER_ROLES.includes(m.role)
  );

  return (
    <div>
      <Link
        href="/jobs"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-600 dark:text-slate-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Jobs
      </Link>
      <PageHeader
        title="Create Job Requisition"
        subtitle={`Submit a new hiring request in ${session.activeCompany.name} via WF-01.`}
      />
      <CreateRequisitionForm
        departments={departments}
        eligibleApprovers={eligibleApprovers}
        teamMembers={members}
        canManageDepartments={isHrOrAdmin(session.activeCompany.role)}
      />
    </div>
  );
}
