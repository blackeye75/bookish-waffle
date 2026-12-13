"use client";

import { useState, useTransition } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Alert } from "@/components/ui";
import { findSimilar } from "./ai-actions";

export function FindSimilarButton({ problemId }: { problemId: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2 rounded-xl border border-accent/20 bg-accent/5 p-4">
      <p className="text-sm font-medium">Want more practice on this pattern?</p>
      <p className="text-xs text-muted">AI picks 3 new problems at your level, writes them and checks their tests, then adds them to “Want to cover”.</p>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await findSimilar(problemId);
            setMsg(
              r.error
                ? { ok: false, text: r.error }
                : r.added?.length
                  ? { ok: true, text: `Added to “Want to cover”: ${r.added.join(", ")}.` }
                  : { ok: false, text: "No new problems this time (all suggestions were ones you already have). Try again." },
            );
          })
        }
        className="btn mt-1"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {pending ? "Finding & checking 3 problems… (a couple of minutes)" : "Find 3 more like this"}
      </button>
      {msg && <Alert tone={msg.ok ? "ok" : "err"}>{msg.text}</Alert>}
    </div>
  );
}
