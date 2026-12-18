"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Alert } from "@/components/ui";
import { generateProblem } from "./ai-actions";

/** With `auto`, starts by itself once when the page opens (used for brand-new, empty problems). */
export function GenerateButton({ problemId, auto = false }: { problemId: string; auto?: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const started = useRef(false);

  const run = (isAuto: boolean) =>
    start(async () => {
      const r = await generateProblem(problemId, { auto: isAuto });
      if (r.skipped) return;
      setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: `Added ${r.added} test cases${r.dropped ? ` (${r.dropped} dropped: the reference solution failed on them)` : ""}.` });
    });

  useEffect(() => {
    if (!auto || started.current) return;
    started.current = true;
    run(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, [auto]);

  return (
    <div className="space-y-2">
      <button type="button" disabled={pending} onClick={() => run(false)} className="btn-secondary">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4 text-accent" />}
        {pending ? "Writing statement & tests… (up to a minute)" : msg && !msg.ok ? "Try again" : "Generate statement & tests with AI"}
      </button>
      {msg && (
        <Alert tone={msg.ok ? "ok" : "err"}>
          {msg.text}
          {!msg.ok && /key|Settings/i.test(msg.text) && (
            <> <Link href="/settings" className="font-medium underline">Open Settings</Link></>
          )}
        </Alert>
      )}
      <p className="text-xs text-subtle">Writes an original statement (only if yours is empty) and tests whose expected outputs come from running a reference solution.</p>
    </div>
  );
}
