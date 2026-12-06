"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ACTIVE_PIPELINE_STAGES } from "@/types/domain";

export function DashboardPipelineChart({
  stageBreakdown,
}: {
  stageBreakdown: Array<{ stage: string; count: number }>;
}) {
  const map = new Map(stageBreakdown.map((s) => [s.stage, s.count]));
  const data = ACTIVE_PIPELINE_STAGES.map((stage) => ({
    stage: stage.replace(/_/g, " "),
    count: map.get(stage) || 0,
  }));

  const total = data.reduce((sum, item) => sum + item.count, 0);

  if (total === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-500">
        No application pipeline data recorded yet for this company.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 28 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.25} />
          <XAxis
            dataKey="stage"
            tick={{ fontSize: 10 }}
            angle={-25}
            textAnchor="end"
            interval={0}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip
            contentStyle={{
              borderRadius: "0.75rem",
              border: "1px solid #cbd5e1",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="count" fill="#0d9488" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
