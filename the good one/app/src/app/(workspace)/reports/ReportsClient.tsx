"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, Download, RefreshCw, Database } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { WorkflowResultAlert } from "@/components/ui/Primitives";
import type { ReportKPIs, WorkflowExecutionResult } from "@/types/domain";

const PIE_COLORS = ["#0d9488", "#1e3a5f", "#f59e0b", "#6366f1", "#e11d48", "#64748b"];

export function ReportsClient({
  initialFrom,
  initialTo,
  analytics,
  companyId,
}: {
  initialFrom: string;
  initialTo: string;
  analytics: {
    stageDistribution: Array<{ stage: string; count: number }>;
    byDepartment: Array<{ department_name: string; applications: number; hires: number }>;
    offerBreakdown: Array<{ offer_status: string; count: number }>;
    interviewBreakdown: Array<{ status: string; count: number }>;
  };
  companyId: string;
}) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [kpis, setKpis] = useState<ReportKPIs | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  async function fetchLiveReport(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-14-report", { from, to });
      setResult(res);
      if (res.outcome === "confirmed") {
        const body = (res.body || {}) as { kpis?: ReportKPIs };
        setKpis(body.kpis || null);
        pushToast({
          tone: "success",
          title: "Management KPIs loaded (WF-14)",
          description: `Period ${from} to ${to}`,
        });
      } else {
        pushToast({
          tone: "error",
          title: "WF-14 report failed",
          description: res.warning || "Ensure period ≤ 366 days and WF-14 is active.",
        });
      }
      router.push(`/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <WorkflowResultAlert result={result} onRefresh={() => fetchLiveReport()} />

      {/* Date Range & Actions */}
      <form
        onSubmit={fetchLiveReport}
        className="card-surface flex flex-wrap items-end gap-4 p-5"
      >
        <div>
          <label htmlFor="from" className="mb-1 block text-xs font-semibold">
            From (UTC Date)
          </label>
          <input
            id="from"
            type="date"
            required
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="input-base"
          />
        </div>
        <div>
          <label htmlFor="to" className="mb-1 block text-xs font-semibold">
            To (UTC Date, ≤ 366 days)
          </label>
          <input
            id="to"
            type="date"
            required
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="input-base"
          />
        </div>
        <button type="submit" disabled={busy} className="btn-primary text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          {busy ? "Loading WF-14…" : "Run Live Report (WF-14)"}
        </button>
        <a
          href={`/api/reports/export?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
          className="btn-secondary text-xs"
        >
          <Download className="h-3.5 w-3.5" />
          Export Authorized CSV
        </a>
      </form>

      {/* Live WF-14 KPIs */}
      {kpis ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Requisitions Created", kpis.total_requisitions],
            ["Open Requisitions", kpis.open_requisitions],
            ["Candidates Added", kpis.total_candidates],
            ["Applications", kpis.total_applications],
            ["Shortlisted", kpis.shortlisted],
            ["Interviews Completed", kpis.interviews_completed],
            ["Offers Sent / Accepted", `${kpis.offers_sent} / ${kpis.offers_accepted}`],
            ["Hires Completed", kpis.hires_completed],
            [
              "Avg Time to Hire",
              kpis.time_to_hire_days !== null ? `${kpis.time_to_hire_days} days` : "N/A",
            ],
            [
              "Offer Acceptance Rate",
              kpis.offer_acceptance_rate !== null
                ? `${kpis.offer_acceptance_rate}%`
                : "N/A",
            ],
            [
              "Shortlist Rate",
              kpis.shortlist_rate !== null ? `${kpis.shortlist_rate}%` : "N/A",
            ],
            [
              "Screening Conversion",
              kpis.screening_conversion_rate !== null
                ? `${kpis.screening_conversion_rate}%`
                : "N/A",
            ],
          ].map(([label, val]) => (
            <div key={String(label)} className="card-surface p-4">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-1 text-xl font-extrabold text-navy-900 dark:text-white">
                {val}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-5 text-xs text-slate-600 dark:border-navy-700 dark:bg-navy-900/40 dark:text-slate-400">
          Click <strong>Run Live Report (WF-14)</strong> to invoke{" "}
          <code>POST /webhook/wf-14-report</code> and display period KPIs directly
          from n8n. Analytics charts below reflect live PostgreSQL{" "}
          <code>analytics.*</code> views for {initialFrom} to {initialTo}.
        </div>
      )}

      {/* Real Analytics Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <BarChart3 className="h-4 w-4 text-teal-600" />
            Applications by Stage (<code>analytics.fact_applications</code>)
          </h2>
          {analytics.stageDistribution.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">
              No applications in selected date range.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.stageDistribution}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="stage" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0d9488" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card-surface p-5">
          <h2 className="mb-3 text-sm font-bold text-navy-900 dark:text-white">
            Offers Breakdown (<code>analytics.fact_offers</code>)
          </h2>
          {analytics.offerBreakdown.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">
              No offers recorded in selected date range.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.offerBreakdown}
                    dataKey="count"
                    nameKey="offer_status"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {analytics.offerBreakdown.map((entry, index) => (
                      <Cell
                        key={entry.offer_status}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Power BI Integration Guide (No fake embed token) */}
      <section className="card-surface p-6">
        <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
          <Database className="h-4 w-4 text-teal-600" />
          Power BI Desktop Integration Guide (Direct Analytics Star Schema)
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          SmartHire AI exposes a dedicated read-only <code>analytics</code> star
          schema in PostgreSQL. No fabricated embed token is used here — connect
          Power BI Desktop directly using your authorized read-only credentials:
        </p>
        <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 p-3.5 dark:border-navy-800">
            <p className="font-semibold text-navy-900 dark:text-white">
              Dimensions (5 Views)
            </p>
            <ul className="mt-1.5 list-disc space-y-1 ps-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">
              <li>analytics.dim_company</li>
              <li>analytics.dim_department</li>
              <li>analytics.dim_requisition</li>
              <li>analytics.dim_candidate</li>
              <li>analytics.dim_date</li>
            </ul>
          </div>
          <div className="rounded-lg border border-slate-200 p-3.5 dark:border-navy-800">
            <p className="font-semibold text-navy-900 dark:text-white">
              Facts (5 Views)
            </p>
            <ul className="mt-1.5 list-disc space-y-1 ps-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">
              <li>analytics.fact_applications</li>
              <li>analytics.fact_stage_transitions</li>
              <li>analytics.fact_interviews</li>
              <li>analytics.fact_offers</li>
              <li>analytics.fact_job_postings</li>
            </ul>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">
          Filter all Power BI visuals by{" "}
          <code>company_id = &apos;{companyId}&apos;</code> and require SSL with the
          official Supabase CA certificate.
        </p>
      </section>
    </div>
  );
}
