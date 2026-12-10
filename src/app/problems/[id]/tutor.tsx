"use client";

import { useState } from "react";
import type { DryRunTrace } from "@/lib/ai/schemas";
import { dryRun } from "./ai-actions";
import { DryRun } from "./dry-run";

export type TutorMessage = { role: "user" | "assistant"; mode: string; content: string };

const ACTIONS = [
  ["hint", "Hint"],
  ["analogy", "Analogy"],
  ["review", "Review my code"],
  ["dry_run", "Dry run"],
] as const;

export function Tutor({
  problemId,
  language,
  code,
  lastRun,
  initial,
}: {
  problemId: string;
  language: string;
  code: string;
  lastRun: string | null;
  initial: TutorMessage[];
}) {
  const [messages, setMessages] = useState(initial);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setLast = (content: string) =>
    setMessages((ms) => [...ms.slice(0, -1), { ...ms[ms.length - 1], content }]);

  async function ask(mode: string, message: string) {
    setBusy(true);
    setError(null);
    try {
      if (mode === "dry_run") {
        setMessages((ms) => [...ms, { role: "user", mode, content: "Dry run" }]);
        const r = await dryRun(problemId, language, code);
        if (r.error || !r.trace) setError(r.error ?? "Dry run failed.");
        else setMessages((ms) => [...ms, { role: "assistant", mode, content: JSON.stringify(r.trace) }]);
        return;
      }

      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ problemId, mode, message, code, language, lastRun }),
      });
      if (!res.ok || !res.body) {
        setError((await res.json().catch(() => null))?.error ?? "Tutor request failed.");
        return;
      }
      setMessages((ms) => [...ms, { role: "user", mode, content: message || ACTIONS.find((a) => a[0] === mode)?.[1] || mode }, { role: "assistant", mode, content: "" }]);
      setQuestion("");

      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line) continue;
          const ev = JSON.parse(line) as { t: string; v?: string };
          if (ev.t === "text") text += ev.v;
          else if (ev.t === "reset") text = "";
          else if (ev.t === "error") setError(ev.v ?? "Tutor error.");
          setLast(text);
        }
      }
    } catch {
      setError("Connection lost. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 border-t border-neutral-500/30 pt-4">
      <h2 className="font-semibold">AI tutor</h2>
      <div className="flex flex-wrap gap-2">
        {ACTIONS.map(([mode, label]) => (
          <button key={mode} type="button" disabled={busy} onClick={() => ask(mode, "")} className="rounded border border-neutral-500/40 px-2 py-1 text-sm disabled:opacity-50">
            {label}
          </button>
        ))}
      </div>

      <ol className="max-h-[32rem] space-y-3 overflow-y-auto" aria-live="polite">
        {messages.map((m, k) => (
          <li key={k} className={m.role === "user" ? "text-right" : ""}>
            {m.role === "user" ? (
              <span className="inline-block rounded bg-neutral-500/15 px-2 py-1 text-sm">{m.content}</span>
            ) : m.mode === "dry_run" ? (
              <SafeDryRun json={m.content} />
            ) : (
              <p className="whitespace-pre-wrap text-sm">{m.content || (busy && k === messages.length - 1 ? "Thinking…" : "")}</p>
            )}
          </li>
        ))}
        {busy && messages.at(-1)?.mode === "dry_run" && <li className="text-sm text-neutral-500">Building the dry run…</li>}
      </ol>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) ask("chat", question.trim());
        }}
        className="flex gap-2"
      >
        <input
          aria-label="Ask the tutor"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={4000}
          placeholder="Ask a doubt about this problem…"
          className="input"
        />
        <button className="btn" disabled={busy || !question.trim()}>Ask</button>
      </form>
    </section>
  );
}

function SafeDryRun({ json }: { json: string }) {
  let trace: DryRunTrace;
  try {
    trace = JSON.parse(json);
  } catch {
    return <p className="text-sm text-neutral-500">This dry run couldn&apos;t be loaded.</p>;
  }
  return <DryRun trace={trace} />;
}
