"use client";

import { useState, useTransition } from "react";
import { findSimilar } from "./ai-actions";

export function FindSimilarButton({ problemId }: { problemId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await findSimilar(problemId);
            setMsg(
              r.error ??
                (r.added?.length
                  ? `Added to "want to cover": ${r.added.join(", ")}.`
                  : "No new problems this time (all suggestions were ones you already have). Try again."),
            );
          })
        }
        className="rounded border border-neutral-500/40 px-2 py-1 text-sm disabled:opacity-50"
      >
        {pending ? "Finding and checking 3 problems… (can take a couple of minutes)" : "Find 3 more like this with AI"}
      </button>
      {msg && <p className="text-xs" role="status">{msg}</p>}
    </div>
  );
}
