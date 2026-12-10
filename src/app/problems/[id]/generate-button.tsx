"use client";

import { useState, useTransition } from "react";
import { generateProblem } from "./ai-actions";

export function GenerateButton({ problemId }: { problemId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await generateProblem(problemId);
            setMsg(r.error ?? `Added ${r.added} test cases${r.dropped ? ` (${r.dropped} dropped: the reference solution failed on them)` : ""}.`);
          })
        }
        className="rounded border border-neutral-500/40 px-2 py-1 text-sm disabled:opacity-50"
      >
        {pending ? "Generating… (up to a minute)" : "Generate statement & tests with AI"}
      </button>
      {msg && <p className="text-xs" role="status">{msg}</p>}
      <p className="text-xs text-neutral-500">Writes an original statement (only if yours is empty) and test cases whose expected outputs come from running a reference solution.</p>
    </div>
  );
}
