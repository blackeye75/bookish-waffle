"use client";

import { useState, useTransition } from "react";
import { Brain } from "lucide-react";
import { cx } from "@/components/ui";
import { reviewProblem } from "@/app/revise/actions";

const LABELS = ["Forgot", "Barely", "Hard", "OK", "Good", "Perfect"];
const TONE = ["hover:border-hard/50", "hover:border-hard/50", "hover:border-medium/50", "hover:border-medium/50", "hover:border-easy/50", "hover:border-easy/50"];
const ACTIVE = ["border-hard bg-hard/15 text-hard", "border-hard bg-hard/15 text-hard", "border-medium bg-medium/15 text-medium", "border-medium bg-medium/15 text-medium", "border-easy bg-easy/15 text-easy", "border-easy bg-easy/15 text-easy"];

export function RecallRating({ problemId, confidence, nextReview }: { problemId: string; confidence: number | null; nextReview: string | null }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [current, setCurrent] = useState(confidence);
  const [pending, start] = useTransition();

  const rate = (q: number) =>
    start(async () => {
      const r = await reviewProblem(problemId, q);
      if (!r.error) setCurrent(q);
      setMsg(r.error ?? `Saved. Next review on ${r.nextReview}.`);
    });

  return (
    <section className="rounded-xl border border-line bg-surface-2 p-4">
      <h2 className="flex items-center gap-2 text-sm font-medium"><Brain className="size-4 text-accent" /> How well did you recall it?</h2>
      <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-6" role="group" aria-label="Recall rating">
        {LABELS.map((label, q) => (
          <button
            key={q}
            type="button"
            disabled={pending}
            onClick={() => rate(q)}
            aria-pressed={current === q}
            className={cx(
              "cursor-pointer rounded-lg border px-2 py-1.5 text-xs transition disabled:opacity-50",
              current === q ? ACTIVE[q] : cx("border-line bg-surface text-muted hover:text-fg", TONE[q]),
            )}
          >
            <span className="block text-sm font-semibold tabular-nums">{q}</span>
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2.5 text-xs text-muted" aria-live="polite">
        {msg ?? (nextReview ? `Next review: ${nextReview}` : "Not reviewed yet. Rating below 3 brings it back tomorrow.")}
      </p>
    </section>
  );
}
