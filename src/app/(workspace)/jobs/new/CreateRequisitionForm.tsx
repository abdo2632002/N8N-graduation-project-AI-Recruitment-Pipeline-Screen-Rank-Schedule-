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
}: {
  departments: DepartmentRecord[];
  eligibleApprovers: MemberRecord[];
}) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [departmentId, setDepartmentId] = useState(departments[0]?.id || "");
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
            <label htmlFor="department_id" className="mb-1 block text-sm font-medium">
              Department *
            </label>
            <select
              id="department_id"
              required
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="input-base"
            >
              <option value="">Select department…</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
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
