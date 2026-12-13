"use client";

import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import { ArrowUp, Bug, Lightbulb, Loader2, PlayCircle, Sparkles, Wand2 } from "lucide-react";
import type { DryRunTrace } from "@/lib/ai/schemas";
import { dryRun } from "./ai-actions";
import { DryRun } from "./dry-run";

export type TutorMessage = { role: "user" | "assistant"; mode: string; content: string };

const ACTIONS = [
  ["hint", "Give me a hint", Lightbulb],
  ["analogy", "Explain with an analogy", Wand2],
  ["review", "Review my code", Bug],
  ["dry_run", "Animated dry run", PlayCircle],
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
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, busy]);

  const setLast = (content: string) =>
    setMessages((ms) => [...ms.slice(0, -1), { ...ms[ms.length - 1], content }]);

  async function ask(mode: string, message: string) {
    setBusy(true);
    setError(null);
    try {
      if (mode === "dry_run") {
        setMessages((ms) => [...ms, { role: "user", mode, content: "Animated dry run" }]);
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

  const send = () => {
    if (question.trim() && !busy) ask("chat", question.trim());
  };

  return (
    <div className="flex h-full min-h-[60vh] flex-col lg:min-h-0">
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-accent/30 to-accent/5 text-accent ring-1 ring-accent/30">
              <Sparkles className="size-5" />
            </div>
            <p className="font-medium">Stuck? Ask your AI tutor</p>
            <p className="mt-1 max-w-xs text-sm text-muted">It sees the problem, your code and your last run, and guides you without spoiling the answer.</p>
            <div className="mt-6 grid w-full max-w-sm gap-2">
              {ACTIONS.map(([mode, label, Icon]) => (
                <button key={mode} type="button" disabled={busy} onClick={() => ask(mode, "")} className="btn-secondary justify-start font-normal">
                  <Icon className="size-4 text-accent" /> {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ol className="space-y-5">
            {messages.map((m, k) => (
              <li key={k} className={m.role === "user" ? "flex justify-end" : "flex gap-3"}>
                {m.role === "user" ? (
                  <span className="max-w-[85%] rounded-2xl rounded-br-md bg-accent/15 px-3.5 py-2 text-sm whitespace-pre-wrap text-fg ring-1 ring-accent/20">{m.content}</span>
                ) : (
                  <>
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent"><Sparkles className="size-3.5" /></span>
                    <div className="min-w-0 flex-1">
                      {m.mode === "dry_run" ? (
                        <SafeDryRun json={m.content} />
                      ) : m.content ? (
                        <Prose text={m.content} />
                      ) : (
                        <Typing />
                      )}
                    </div>
                  </>
                )}
              </li>
            ))}
            {busy && messages.at(-1)?.mode === "dry_run" && (
              <li className="flex items-center gap-2 pl-10 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Building the dry run… (up to a minute)</li>
            )}
          </ol>
        )}
        {error && <p role="alert" className="mt-4 rounded-lg border border-err/30 bg-err/10 px-3 py-2 text-sm text-err">{error}</p>}
        <div ref={end} />
      </div>

      <div className="shrink-0 border-t border-line p-3">
        {messages.length > 0 && (
          <div className="mb-2 flex gap-1.5 overflow-x-auto">
            {ACTIONS.map(([mode, label, Icon]) => (
              <button key={mode} type="button" disabled={busy} onClick={() => ask(mode, "")} className="chip shrink-0 px-2.5 py-1 text-xs">
                <Icon className="size-3.5 text-accent" /> {label}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-end gap-2 rounded-xl border border-line bg-surface-2 p-1.5 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20"
        >
          <textarea
            aria-label="Ask the tutor"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder="Ask a doubt… (Enter to send)"
            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-subtle [field-sizing:content]"
          />
          <button className="btn size-9 shrink-0 p-0" disabled={busy || !question.trim()} aria-label="Send">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}

function Typing() {
  return (
    <span className="flex h-6 items-center gap-1" aria-label="Thinking">
      {[0, 150, 300].map((d) => (
        <span key={d} className="size-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  );
}

function Prose({ text }: { text: string }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-fg/90 [&_a]:text-accent [&_a]:underline [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_strong]:text-fg [&_ul]:list-disc [&_ul]:pl-5 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold">
      <Markdown
        components={{
          pre: ({ children }) => <pre className="overflow-x-auto rounded-lg border border-line bg-bg p-3 font-mono text-[13px] leading-relaxed">{children}</pre>,
          code: ({ className, children }) =>
            className ? <code className={className}>{children}</code> : <code className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[12.5px] text-accent-strong">{children}</code>,
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}

function SafeDryRun({ json }: { json: string }) {
  let trace: DryRunTrace;
  try {
    trace = JSON.parse(json);
  } catch {
    return <p className="text-sm text-muted">This dry run couldn&apos;t be loaded.</p>;
  }
  return <DryRun trace={trace} />;
}
