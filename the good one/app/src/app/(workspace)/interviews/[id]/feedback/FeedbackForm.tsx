"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { callWorkflowJson } from "@/lib/client/workflows";
import { useApp } from "@/components/providers/AppProviders";
import { WorkflowResultAlert } from "@/components/ui/Primitives";
import type { WorkflowExecutionResult } from "@/types/domain";

const CRITERIA = [
  { key: "technical", label: "Technical Skills" },
  { key: "communication", label: "Communication" },
  { key: "problem_solving", label: "Problem Solving" },
  { key: "experience_fit", label: "Experience Fit" },
  { key: "culture_fit", label: "Culture Fit" },
] as const;

export function FeedbackForm({ interviewId }: { interviewId: string }) {
  const router = useRouter();
  const { pushToast } = useApp();
  const [scores, setScores] = useState({
    technical: 4,
    communication: 4,
    problem_solving: 4,
    experience_fit: 4,
    culture_fit: 4,
  });
  const [recommendation, setRecommendation] = useState<
    "strong_hire" | "hire" | "hold" | "no_hire"
  >("hire");
  const [comments, setComments] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkflowExecutionResult | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await callWorkflowJson("wf-06-submit", {
        interview_id: interviewId,
        scores,
        recommendation,
        comments: comments.trim(),
      });
      setResult(res);
      if (res.outcome === "confirmed") {
        pushToast({
          tone: "success",
          title: "Feedback submitted (WF-06)",
          description: "Your evaluation has been recorded.",
        });
        router.refresh();
      } else {
        pushToast({
          tone: "error",
          title: "Feedback submission failed",
          description: res.warning || "Ensure interview is completed and assigned to you.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card-surface p-6">
      <WorkflowResultAlert result={result} onRefresh={() => router.refresh()} />

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {CRITERIA.map((c) => (
            <div key={c.key} className="rounded-lg border border-slate-200 p-3 dark:border-navy-800">
              <div className="flex items-center justify-between">
                <label htmlFor={c.key} className="text-xs font-semibold">
                  {c.label} (1–5)
                </label>
                <span className="font-mono text-sm font-bold text-teal-600">
                  {scores[c.key]} / 5
                </span>
              </div>
              <input
                id={c.key}
                type="range"
                min={1}
                max={5}
                step={1}
                value={scores[c.key]}
                onChange={(e) =>
                  setScores((prev) => ({
                    ...prev,
                    [c.key]: Number(e.target.value),
                  }))
                }
                className="mt-2 w-full accent-teal-600"
              />
            </div>
          ))}
        </div>

        <div>
          <label htmlFor="recommendation" className="mb-1 block text-xs font-semibold">
            Overall Recommendation *
          </label>
          <select
            id="recommendation"
            value={recommendation}
            onChange={(e) =>
              setRecommendation(
                e.target.value as "strong_hire" | "hire" | "hold" | "no_hire"
              )
            }
            className="input-base max-w-xs"
          >
            <option value="strong_hire">Strong Hire</option>
            <option value="hire">Hire</option>
            <option value="hold">Hold</option>
            <option value="no_hire">No Hire</option>
          </select>
        </div>

        <div>
          <label htmlFor="comments" className="mb-1 block text-xs font-semibold">
            Structured Comments (up to 4000 chars)
          </label>
          <textarea
            id="comments"
            rows={4}
            maxLength={4000}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Key strengths, technical depth, risks, and follow-up points…"
            className="input-base"
          />
        </div>

        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? "Submitting Evaluation…" : "Submit Interview Feedback (WF-06)"}
        </button>
      </form>
    </div>
  );
}
