"use client";

import Editor from "@monaco-editor/react";
import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { LANGUAGES, type Language } from "@/lib/languages";
import { runCode, saveDraft, submitCode, type RunResponse } from "./solve-actions";
import { Tutor, type TutorMessage } from "./tutor";

const DARK = "(prefers-color-scheme: dark)";
function subscribeDark(onChange: () => void) {
  const m = matchMedia(DARK);
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
}

const VERDICT_LABEL: Record<string, string> = {
  accepted: "Accepted",
  wrong_answer: "Wrong answer",
  runtime_error: "Runtime error",
  time_limit: "Time limit exceeded",
  compile_error: "Compile error",
};

/** Last run as plain text, so the tutor can see what went wrong. */
function summarize(r: RunResponse | null): string | null {
  if (!r) return null;
  if (r.error) return `Error: ${r.error}`;
  if (r.custom) return `Custom input run: ${r.custom.status}\nOutput:\n${r.custom.stdout}\nErrors:\n${r.custom.stderr}`;
  if (!r.summary) return null;
  const f = r.results?.find((t) => t.verdict !== "accepted" && !t.hidden);
  return `${VERDICT_LABEL[r.summary.verdict]} (${r.summary.passed}/${r.summary.total} tests)${
    f ? `\nFailing test input:\n${f.input}\nExpected:\n${f.expected}\nGot:\n${f.stdout}\n${f.stderr ?? ""}` : ""
  }`;
}

export function Solver({
  problemId,
  initialDrafts,
  tutorHistory,
}: {
  problemId: string;
  initialDrafts: Record<string, string>;
  tutorHistory: TutorMessage[];
}) {
  const [language, setLanguage] = useState<Language>((Object.keys(initialDrafts)[0] as Language) ?? "python");
  const [drafts, setDrafts] = useState(initialDrafts);
  const [custom, setCustom] = useState<string | null>(null);
  const [result, setResult] = useState<RunResponse | null>(null);
  const [saveState, setSaveState] = useState<"" | "saving" | "saved" | "error">("");
  const [pending, start] = useTransition();
  const code = drafts[language] ?? LANGUAGES[language].starter;
  const dark = useSyncExternalStore(subscribeDark, () => matchMedia(DARK).matches, () => false);

  // Autosave drafts 1s after the last keystroke.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const updateDraft = (src: string) => {
    const next = { ...drafts, [language]: src };
    setDrafts(next);
    setSaveState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      saveDraft(problemId, next).then((r) => setSaveState(r.error ? "error" : "saved"), () => setSaveState("error"));
    }, 1000);
  };

  const run = (submit: boolean) =>
    start(async () => {
      setResult(null);
      setResult(submit ? await submitCode(problemId, language, code) : await runCode(problemId, language, code, custom));
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Language"
          value={language}
          onChange={(e) => setLanguage(e.target.value as Language)}
          className="input w-auto py-1 text-sm"
        >
          {Object.entries(LANGUAGES).map(([id, l]) => (
            <option key={id} value={id}>{l.label}</option>
          ))}
        </select>
        <span className="text-xs text-neutral-500">
          {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Draft saved" : saveState === "error" ? "Draft not saved" : ""}
        </span>
        <button
          type="button"
          className="ml-auto text-xs text-neutral-500 hover:underline"
          onClick={() => updateDraft(LANGUAGES[language].starter)}
        >
          Reset to template
        </button>
      </div>

      <div className="overflow-hidden rounded border border-neutral-500/30">
        <Editor
          height="420px"
          language={LANGUAGES[language].monaco}
          value={code}
          theme={dark ? "vs-dark" : "light"}
          onChange={(v) => updateDraft(v ?? "")}
          options={{ minimap: { enabled: false }, fontSize: 14, tabSize: 4, scrollBeyondLastLine: false }}
        />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={custom !== null} onChange={(e) => setCustom(e.target.checked ? "" : null)} />
        Run on custom input
      </label>
      {custom !== null && (
        <textarea
          aria-label="Custom input"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          rows={3}
          className="input font-mono text-sm"
        />
      )}

      <div className="flex gap-2">
        <button type="button" className="rounded border border-neutral-500/40 px-3 py-1.5 text-sm disabled:opacity-50" disabled={pending} onClick={() => run(false)}>
          {pending ? "Running…" : "Run"}
        </button>
        <button type="button" className="btn" disabled={pending} onClick={() => run(true)}>
          Submit
        </button>
      </div>

      <div aria-live="polite">{result && <Result r={result} />}</div>

      <Tutor problemId={problemId} language={language} code={code} lastRun={summarize(result)} initial={tutorHistory} />
    </div>
  );
}

function Result({ r }: { r: RunResponse }) {
  if (r.error) return <p role="alert" className="text-sm text-red-600">{r.error}</p>;
  if (r.custom)
    return (
      <div className="space-y-1 text-sm">
        <p>{r.custom.status}{r.custom.time !== null && ` · ${r.custom.time}s`}</p>
        <Block label="Output" text={r.custom.stdout} />
        {r.custom.stderr && <Block label="Errors" text={r.custom.stderr} />}
      </div>
    );
  if (!r.summary || !r.results) return null;
  return (
    <div className="space-y-2 text-sm">
      <p className={`font-semibold ${r.summary.verdict === "accepted" ? "text-green-600" : "text-red-600"}`}>
        {VERDICT_LABEL[r.summary.verdict]} · {r.summary.passed}/{r.summary.total} tests passed
      </p>
      <ol className="space-y-2">
        {r.results.map((t, i) => (
          <li key={i} className="rounded border border-neutral-500/20 p-2">
            <p>
              {t.verdict === "accepted" ? "✓" : "✗"} Test {i + 1}
              {t.hidden && " (hidden)"} · {VERDICT_LABEL[t.verdict]}
              {t.time !== null && ` · ${t.time}s`}
            </p>
            {!t.hidden && t.verdict !== "accepted" && (
              <div className="mt-1 grid gap-1 sm:grid-cols-3">
                <Block label="Input" text={t.input ?? ""} />
                <Block label="Expected" text={t.expected ?? ""} />
                <Block label="Your output" text={t.stdout ?? ""} />
                {t.stderr && <div className="sm:col-span-3"><Block label="Errors" text={t.stderr} /></div>}
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Block({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="text-xs text-neutral-500">{label}</p>
      <pre className="max-h-40 overflow-auto rounded bg-neutral-500/10 p-2 text-xs whitespace-pre-wrap">{text || "(empty)"}</pre>
    </div>
  );
}
