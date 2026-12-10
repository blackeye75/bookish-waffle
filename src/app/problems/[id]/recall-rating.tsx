"use client";

import { useState, useTransition } from "react";
import { reviewProblem } from "@/app/revise/actions";

const LABELS = ["Forgot", "Barely", "Hard", "OK", "Good", "Perfect"];

export function RecallRating({ problemId, confidence, nextReview }: { problemId: string; confidence: number | null; nextReview: string | null }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const rate = (q: number) =>
    start(async () => {
      const r = await reviewProblem(problemId, q);
      setMsg(r.error ?? `Saved. Next review on ${r.nextReview}.`);
    });

  return (
    <section className="space-y-2">
      <h2 className="font-semibold">How well did you recall it?</h2>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Recall rating">
        {LABELS.map((label, q) => (
          <button
            key={q}
            type="button"
            disabled={pending}
            onClick={() => rate(q)}
            aria-pressed={confidence === q}
            className={`rounded border px-2 py-1 text-xs disabled:opacity-50 ${confidence === q ? "border-foreground font-semibold" : "border-neutral-500/40"}`}
          >
            {q} · {label}
          </button>
        ))}
      </div>
      <p className="text-xs text-neutral-500" aria-live="polite">
        {msg ?? (nextReview ? `Next review: ${nextReview}` : "Not reviewed yet. Below 3 brings it back tomorrow.")}
      </p>
    </section>
  );
}
