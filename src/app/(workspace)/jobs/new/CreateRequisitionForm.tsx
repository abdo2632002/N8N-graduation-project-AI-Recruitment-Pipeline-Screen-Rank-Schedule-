"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { WorkflowResultAlert } from "@/components/ui/Primitives";
import type {
  DepartmentRecord,
  MemberRecord,
  WorkflowExecutionResult,
} from "@/types/domain";

export function CreateRequisitionForm({
  departments,
  eligibleApprovers,
  teamMembers = [],
  canManageDepartments = false,
}: {
  departments: DepartmentRecord[];
  eligibleApprovers: MemberRecord[];
  teamMembers?: MemberRecord[];
  canManageDepartments?: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [departmentId, setDepartmentId] = useState(departments[0]?.id || "");
  const [deptList, setDeptList] = useState<DepartmentRecord[]>(departments);
  const [showNewDept, setShowNewDept] = useState(false);
  const [newDeptName, setNewDeptName] = useState("");
  const [newDeptManagerId, setNewDeptManagerId] = useState("");
  const [deptBusy, setDeptBusy] = useState(false);
  const [managerBusy, setManagerBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [headcount, setHeadcount] = useState("1");
  const [budget, setBudget] = useState("25000");
  const [approverIds, setApproverIds] = useState<string[]>(
    eligibleApprovers[0] ? [eligibleApprovers[0].user_id] : []
  );
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  function toggleApprover(uid: string) {
    setApproverIds((prev) =>
      prev.includes(uid)
        ? prev.filter((id) => id !== uid)
        : prev.length < 5
        ? [...prev, uid]
        : prev
    );
  }

  const selectedDept = deptList.find((d) => d.id === departmentId) || null;

  function memberLabel(m: MemberRecord) {
    return m.full_name || `${m.role.replace(/_/g, " ")} ${m.user_id.slice(0, 8)}`;
  }

  async function handleSetManager(managerUserId: string | null) {
    if (!departmentId) return;
    setManagerBusy(true);
    try {
      const res = await fetch("/api/company/departments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ departmentId, managerUserId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        pushToast({
          tone: "error",
          title: "Manager not saved",
          description: data.message || "Try again.",
        });
        return;
      }
      const saved = data.department as {
        id: string;
        manager_user_id: string | null;
        manager_name: string | null;
      };
      setDeptList((prev) =>
        prev.map((x) =>
          x.id === saved.id
            ? {
                ...x,
                manager_user_id: saved.manager_user_id,
                manager_name: saved.manager_name,
              }
            : x
        )
      );
      pushToast({
        tone: saved.manager_user_id ? "success" : "warning",
        title: saved.manager_user_id ? "Manager saved" : "No manager set",
        description: data.message,
      });
    } catch {
      pushToast({
        tone: "error",
        title: "Network error",
        description: "Could not save the manager.",
      });
    } finally {
      setManagerBusy(false);
    }
  }

  async function handleCreateDepartment() {
    const name = newDeptName.trim();
    if (name.length < 2) {
      pushToast({
        tone: "warning",
        title: "Name too short",
        description: "A department name needs at least 2 characters.",
      });
      return;
    }

    setDeptBusy(true);
    try {
      const res = await fetch("/api/company/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, managerUserId: newDeptManagerId || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        pushToast({
          tone: "error",
          title: "Department not created",
          description: data.message || "Try a different name.",
        });
        return;
      }

      const created = data.department as {
        id: string;
        name: string;
        manager_user_id: string | null;
        manager_name: string | null;
      };
      const record: DepartmentRecord = {
        id: created.id,
        company_id: data.companyId as string,
        name: created.name,
        description: null,
        manager_user_id: created.manager_user_id,
        manager_name: created.manager_name,
        is_active: true,
      };
      setDeptList((prev) =>
        [...prev, record].sort((a, b) => a.name.localeCompare(b.name))
      );
      setDepartmentId(created.id);
      setNewDeptName("");
      setNewDeptManagerId("");
      setShowNewDept(false);
      pushToast({
        tone: created.manager_user_id ? "success" : "warning",
        title: created.manager_user_id ? "Department added" : "Department added without a manager",
        description: data.message || `${created.name} is selected for this requisition.`,
      });
    } catch {
      pushToast({
        tone: "error",
        title: "Network error",
        description: "Could not create the department.",
      });
    } finally {
      setDeptBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (approverIds.length === 0) {
      pushToast({
        tone: "warning",
        title: "Approver required",
        description: "Select at least one authorized approver different from yourself.",
      });
      return;
    }

    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-01-create-requisition", {
        department_id: departmentId,
        title: title.trim(),
        description: description.trim(),
        headcount: Number(headcount),
        budget: Number(budget),
        approver_ids: approverIds,
      });
      setResult(res);
      if (res.outcome === "confirmed") {
        const body = (res.body || {}) as { requisition_id?: string };
        pushToast({
          tone: "success",
          title: "Requisition created",
          description: "Submitted for approval via WF-01.",
        });
        if (body.requisition_id) {
          router.push(`/jobs/${body.requisition_id}`);
          router.refresh();
        }
      } else {
        pushToast({
          tone: "error",
          title: "Requisition creation failed",
          description: res.warning || "Check input fields and n8n status.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card-surface max-w-3xl p-6 sm:p-8">
      <WorkflowResultAlert result={result} />

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="department_id" className="text-sm font-medium">
                Department *
              </label>
              {canManageDepartments && (
                <button
                  type="button"
                  onClick={() => setShowNewDept((v) => !v)}
                  className="text-xs font-medium text-teal-600 hover:underline dark:text-teal-400"
                >
                  {showNewDept ? "Cancel" : "+ New department"}
                </button>
              )}
            </div>
            <select
              id="department_id"
              required
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="input-base"
            >
              <option value="">Select department…</option>
              {deptList.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            {canManageDepartments && !showNewDept && (
              <div className="mt-2">
                <label
                  htmlFor="dept_manager"
                  className="mb-1 block text-[11px] font-medium text-slate-500"
                >
                  Manager (used as the interviewer for WF-05)
                </label>
                <select
                  id="dept_manager"
                  value={selectedDept?.manager_user_id || ""}
                  disabled={managerBusy || !departmentId}
                  onChange={(e) => void handleSetManager(e.target.value || null)}
                  className="input-base text-xs"
                >
                  <option value="">No manager — interviews cannot be scheduled</option>
                  {teamMembers.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {memberLabel(m)}
                    </option>
                  ))}
                </select>
                {departmentId && !selectedDept?.manager_user_id && (
                  <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                    Without a manager WF-05 will refuse to schedule interviews for
                    requisitions in this department.
                  </p>
                )}
              </div>
            )}
            {canManageDepartments && showNewDept && (
              <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-navy-800 dark:bg-navy-950">
                <div className="flex items-center gap-2">
                  <input
                    id="new_department_name"
                    type="text"
                    value={newDeptName}
                    maxLength={80}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleCreateDepartment();
                      }
                    }}
                    placeholder="e.g., Marketing"
                    className="input-base"
                    autoFocus
                  />
                  <button
                    type="button"
                    disabled={deptBusy}
                    onClick={() => void handleCreateDepartment()}
                    className="btn-primary whitespace-nowrap px-3 py-2 text-xs"
                  >
                    {deptBusy ? "Adding…" : "Add"}
                  </button>
                </div>
                <label
                  htmlFor="new_department_manager"
                  className="mt-2 block text-[11px] font-medium text-slate-500"
                >
                  Department manager (used as the interviewer for WF-05)
                </label>
                <select
                  id="new_department_manager"
                  value={newDeptManagerId}
                  onChange={(e) => setNewDeptManagerId(e.target.value)}
                  className="input-base text-xs"
                >
                  <option value="">No manager — interviews cannot be scheduled</option>
                  {teamMembers.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {memberLabel(m)}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Optional, but WF-05 needs it to schedule interviews. Created in the active
                  company and selected here.
                </p>
              </div>
            )}
          </div>
          <div>
            <label htmlFor="title" className="mb-1 block text-sm font-medium">
              Job Title * (3–150 chars)
            </label>
            <input
              id="title"
              type="text"
              required
              minLength={3}
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Senior Data Analyst"
              className="input-base"
            />
          </div>
        </div>

        <div>
          <label htmlFor="description" className="mb-1 block text-sm font-medium">
            Job Description & Requirements * (min 30 chars)
          </label>
          <textarea
            id="description"
            required
            minLength={30}
            maxLength={10000}
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe key responsibilities, required technical skills, experience range, and qualifications…"
            className="input-base"
          />
          <p className="mt-1 text-xs text-slate-500">
            Used by WF-03 AI screening rubric to match candidate CVs. ({description.trim().length} chars)
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="headcount" className="mb-1 block text-sm font-medium">
              Headcount * (integer 1–500)
            </label>
            <input
              id="headcount"
              type="number"
              required
              min={1}
              max={500}
              step={1}
              value={headcount}
              onChange={(e) => setHeadcount(e.target.value)}
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="budget" className="mb-1 block text-sm font-medium">
              Salary Budget Cap * (≥ 0)
            </label>
            <input
              id="budget"
              type="number"
              required
              min={0}
              step="0.01"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="input-base"
            />
            <p className="mt-1 text-xs text-slate-500">
              Enforced as upper bound during Offer creation (WF-08).
            </p>
          </div>
        </div>

        <div>
          <span className="mb-2 block text-sm font-medium">
            Assigned Approvers * (1–5 active managers, self-approval blocked)
          </span>
          {eligibleApprovers.length === 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
              No other eligible approvers (`company_admin`, `hr_manager`, or
              `hiring_manager`) exist in this company. You cannot self-approve a
              requisition.
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {eligibleApprovers.map((m) => {
                const checked = approverIds.includes(m.user_id);
                return (
                  <label
                    key={m.user_id}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 text-xs transition ${
                      checked
                        ? "border-teal-500 bg-teal-50/70 dark:bg-teal-950/40"
                        : "border-slate-200 hover:border-slate-300 dark:border-navy-700"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleApprover(m.user_id)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <div>
                        <p className="font-semibold text-navy-900 dark:text-white">
                          {m.full_name || m.user_id.slice(0, 8)}
                        </p>
                        <p className="text-[11px] capitalize text-slate-500">
                          {m.role.replace("_", " ")}
                        </p>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-5 dark:border-navy-800">
          <button
            type="button"
            onClick={() => router.push("/jobs")}
            className="btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || departments.length === 0 || eligibleApprovers.length === 0}
            className="btn-primary"
          >
            {busy ? "Creating Requisition…" : "Submit Requisition (WF-01)"}
          </button>
        </div>
      </form>
    </div>
  );
}
