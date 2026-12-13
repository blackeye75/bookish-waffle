"use client";

import { useState, useTransition } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Alert } from "@/components/ui";
import { generateProblem } from "./ai-actions";

export function GenerateButton({ problemId }: { problemId: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await generateProblem(problemId);
            setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: `Added ${r.added} test cases${r.dropped ? ` (${r.dropped} dropped: the reference solution failed on them)` : ""}.` });
          })
        }
        className="btn-secondary"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4 text-accent" />}
        {pending ? "Generating… (up to a minute)" : "Generate statement & tests with AI"}
      </button>
      {msg && <Alert tone={msg.ok ? "ok" : "err"}>{msg.text}</Alert>}
      <p className="text-xs text-subtle">Writes an original statement (only if yours is empty) and tests whose expected outputs come from running a reference solution.</p>
    </div>
  );
}
