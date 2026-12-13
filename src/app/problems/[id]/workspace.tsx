"use client";

import Editor, { type BeforeMount, type OnMount } from "@monaco-editor/react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import {
  Check, ChevronDown, ChevronUp, CloudCheck, CloudOff, FileText, FlaskConical, History, Loader2, Network, PenTool,
  Play, RotateCcw, Send, Sparkles, Terminal, X,
} from "lucide-react";
import { cx } from "@/components/ui";
import { LANGUAGES, type Language } from "@/lib/languages";
import { runCode, saveDraft, submitCode, type RunResponse } from "./solve-actions";
import { Tutor, type TutorMessage } from "./tutor";

// Excalidraw is large and browser-only: load it when the whiteboard tab is first opened.
const CanvasBoard = dynamic(() => import("./canvas-board"), {
  ssr: false,
  loading: () => <p className="p-5 text-sm text-muted">Loading whiteboard…</p>,
});

export type Sample = { input: string; expected: string };

const VERDICT_LABEL: Record<string, string> = {
  accepted: "Accepted",
  wrong_answer: "Wrong Answer",
  runtime_error: "Runtime Error",
  time_limit: "Time Limit Exceeded",
  compile_error: "Compilation Error",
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

const defineTheme: BeforeMount = (monaco) => {
  monaco.editor.defineTheme("app-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "6c6c78", fontStyle: "italic" },
      { token: "keyword", foreground: "a397ff" },
      { token: "string", foreground: "7ee2b8" },
      { token: "number", foreground: "fbbf24" },
    ],
    colors: {
      "editor.background": "#111116",
      "editor.lineHighlightBackground": "#17171d",
      "editor.lineHighlightBorder": "#00000000",
      "editorLineNumber.foreground": "#3f3f4a",
      "editorLineNumber.activeForeground": "#a0a0ad",
      "editor.selectionBackground": "#8b7cff40",
      "editorCursor.foreground": "#a397ff",
      "editorIndentGuide.background1": "#24242d",
      "editorGutter.background": "#111116",
      "scrollbarSlider.background": "#33333f80",
    },
  });
};

type LeftTab = "description" | "tests" | "submissions" | "similar" | "whiteboard" | "tutor";

export function Workspace({
  problemId,
  initialDrafts,
  tutorHistory,
  canvas,
  samples,
  counts,
  panels,
}: {
  problemId: string;
  initialDrafts: Record<string, string>;
  tutorHistory: TutorMessage[];
  canvas: { elements?: unknown[] } | null;
  samples: Sample[];
  counts: { tests: number; submissions: number; similar: number };
  panels: { description: ReactNode; tests: ReactNode; submissions: ReactNode; similar: ReactNode };
}) {
  const [tab, setTab] = useState<LeftTab>("description");
  const [opened, setOpened] = useState<Set<LeftTab>>(new Set(["description"]));
  const [language, setLanguage] = useState<Language>((Object.keys(initialDrafts)[0] as Language) ?? "python");
  const [drafts, setDrafts] = useState(initialDrafts);
  const [saveState, setSaveState] = useState<"" | "saving" | "saved" | "error">("");
  const [result, setResult] = useState<RunResponse | null>(null);
  const [runId, setRunId] = useState(0);
  const [lastAction, setLastAction] = useState<"run" | "submit">("run");
  const [consoleTab, setConsoleTab] = useState<"cases" | "result">("cases");
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [caseIdx, setCaseIdx] = useState<number | "custom">(samples.length ? 0 : "custom");
  const [custom, setCustom] = useState(samples[0]?.input ?? "");
  const [pending, start] = useTransition();
  const code = drafts[language] ?? LANGUAGES[language].starter;

  const open = (t: LeftTab) => {
    setTab(t);
    setOpened((s) => new Set(s).add(t));
  };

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
      setLastAction(submit ? "submit" : "run");
      setConsoleOpen(true);
      setConsoleTab("result");
      setResult(null);
      setRunId((n) => n + 1);
      setResult(
        submit
          ? await submitCode(problemId, language, code)
          : await runCode(problemId, language, code, caseIdx === "custom" ? custom : null),
      );
    });

  // Ctrl/Cmd+Enter runs, +Shift submits. Refs keep the latest closures for Monaco's command.
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  const onMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current(false));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => runRef.current(true));
  };

  const TABS: { id: LeftTab; label: string; icon: typeof FileText; count?: number }[] = [
    { id: "description", label: "Description", icon: FileText },
    { id: "tests", label: "Tests", icon: FlaskConical, count: counts.tests },
    { id: "submissions", label: "Submissions", icon: History, count: counts.submissions },
    { id: "similar", label: "Similar", icon: Network, count: counts.similar },
    { id: "whiteboard", label: "Whiteboard", icon: PenTool },
    { id: "tutor", label: "AI Tutor", icon: Sparkles },
  ];

  return (
    <div className="grid min-h-0 flex-1 gap-2 p-2 lg:grid-cols-2">
      {/* Left: problem panels */}
      <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-line bg-surface-2/50 px-1.5 pt-1.5" role="tablist">
          {TABS.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => open(id)}
              className={cx(
                "relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-t-lg px-3 py-2 text-[13px] transition",
                tab === id ? "bg-surface text-fg" : "text-muted hover:text-fg",
              )}
            >
              <Icon className={cx("size-3.5", tab === id ? (id === "tutor" ? "text-accent" : "text-fg") : id === "tutor" ? "text-accent" : "text-subtle")} />
              {label}
              {count ? <span className="rounded bg-surface-3 px-1.5 text-[11px] text-muted tabular-nums">{count}</span> : null}
              {tab === id && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent" />}
            </button>
          ))}
        </div>
        <div className="relative min-h-[50vh] flex-1 overflow-y-auto lg:min-h-0">
          <div hidden={tab !== "description"}>{panels.description}</div>
          <div hidden={tab !== "tests"}>{panels.tests}</div>
          <div hidden={tab !== "submissions"}>{panels.submissions}</div>
          <div hidden={tab !== "similar"}>{panels.similar}</div>
          {opened.has("whiteboard") && (
            <div hidden={tab !== "whiteboard"} className="absolute inset-0">
              <CanvasBoard problemId={problemId} initial={canvas} />
            </div>
          )}
          <div hidden={tab !== "tutor"} className="h-full">
            <Tutor problemId={problemId} language={language} code={code} lastRun={summarize(result)} initial={tutorHistory} />
          </div>
        </div>
      </section>

      {/* Right: editor + console */}
      <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface-2/50 px-2 py-1.5">
          <select
            aria-label="Language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
            className="input w-auto cursor-pointer border-transparent bg-transparent py-1 font-medium hover:bg-surface-3"
          >
            {Object.entries(LANGUAGES).map(([id, l]) => (
              <option key={id} value={id}>{l.label}</option>
            ))}
          </select>
          <span className="flex items-center gap-1 text-xs text-subtle" aria-live="polite">
            {saveState === "saving" && <><Loader2 className="size-3 animate-spin" /> Saving</>}
            {saveState === "saved" && <><CloudCheck className="size-3.5" /> Saved</>}
            {saveState === "error" && <span className="flex items-center gap-1 text-err"><CloudOff className="size-3.5" /> Not saved</span>}
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <button type="button" className="btn-ghost" title="Reset to template" onClick={() => updateDraft(LANGUAGES[language].starter)}>
              <RotateCcw className="size-3.5" />
            </button>
            <button type="button" className="btn-ghost text-accent-strong" onClick={() => open("tutor")}>
              <Sparkles className="size-3.5" /> <span className="hidden sm:inline">Ask AI</span>
            </button>
            <button type="button" className="btn-secondary py-1.5" disabled={pending} onClick={() => run(false)} title="Run (Ctrl+Enter)">
              {pending && lastAction === "run" ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5 fill-current" />} Run
            </button>
            <button type="button" className="btn bg-ok py-1.5 text-black shadow-none hover:bg-ok/90" disabled={pending} onClick={() => run(true)} title="Submit (Ctrl+Shift+Enter)">
              {pending && lastAction === "submit" ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />} Submit
            </button>
          </span>
        </div>

        <div className="h-[60vh] min-h-0 lg:h-auto lg:flex-1">
          <Editor
            height="100%"
            language={LANGUAGES[language].monaco}
            value={code}
            theme="app-dark"
            beforeMount={defineTheme}
            onMount={onMount}
            onChange={(v) => updateDraft(v ?? "")}
            loading={<Loader2 className="size-5 animate-spin text-subtle" />}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
              fontLigatures: true,
              tabSize: 4,
              scrollBeyondLastLine: false,
              padding: { top: 14 },
              renderLineHighlight: "all",
              smoothScrolling: true,
              cursorSmoothCaretAnimation: "on",
              automaticLayout: true,
              overviewRulerBorder: false,
              overviewRulerLanes: 0,
              hideCursorInOverviewRuler: true,
              scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
            }}
          />
        </div>

        {/* Console */}
        <div className={cx("flex shrink-0 flex-col border-t border-line", consoleOpen ? "h-[40%] min-h-56" : "")}>
          <div className="flex shrink-0 items-center gap-1 bg-surface-2/50 px-1.5 py-1">
            <ConsoleTab active={consoleOpen && consoleTab === "cases"} onClick={() => { setConsoleTab("cases"); setConsoleOpen(true); }}>
              <Terminal className="size-3.5" /> Testcase
            </ConsoleTab>
            <ConsoleTab active={consoleOpen && consoleTab === "result"} onClick={() => { setConsoleTab("result"); setConsoleOpen(true); }}>
              <Check className="size-3.5" /> Result
            </ConsoleTab>
            <button type="button" className="btn-ghost ml-auto px-1.5" aria-label={consoleOpen ? "Collapse console" : "Expand console"} onClick={() => setConsoleOpen(!consoleOpen)}>
              {consoleOpen ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
            </button>
          </div>
          {consoleOpen && (
            <div className="min-h-0 flex-1 overflow-y-auto p-3" aria-live="polite">
              {consoleTab === "cases" ? (
                <Cases samples={samples} idx={caseIdx} setIdx={setCaseIdx} custom={custom} setCustom={setCustom} />
              ) : pending ? (
                <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> {lastAction === "submit" ? "Judging all tests…" : "Running…"}</p>
              ) : result ? (
                <Result key={runId} r={result} />
              ) : (
                <p className="text-sm text-subtle">Run your code to see results here. <kbd className="rounded border border-line px-1 text-xs">Ctrl</kbd> + <kbd className="rounded border border-line px-1 text-xs">Enter</kbd></p>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ConsoleTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx("flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] transition", active ? "bg-surface-3 text-fg" : "text-muted hover:text-fg")}
    >
      {children}
    </button>
  );
}

function CaseChip({ active, onClick, tone, children }: { active: boolean; onClick: () => void; tone?: "ok" | "err"; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition",
        active ? "bg-surface-3 text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
      )}
    >
      {tone && <span className={cx("size-1.5 rounded-full", tone === "ok" ? "bg-ok" : "bg-err")} />}
      {children}
    </button>
  );
}

function Cases({
  samples, idx, setIdx, custom, setCustom,
}: {
  samples: Sample[];
  idx: number | "custom";
  setIdx: (i: number | "custom") => void;
  custom: string;
  setCustom: (s: string) => void;
}) {
  const s = idx === "custom" ? null : samples[idx];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1">
        {samples.map((_, i) => (
          <CaseChip key={i} active={idx === i} onClick={() => setIdx(i)}>Case {i + 1}</CaseChip>
        ))}
        <CaseChip active={idx === "custom"} onClick={() => setIdx("custom")}>+ Custom</CaseChip>
      </div>
      {s ? (
        <>
          <Field label="Input" text={s.input} />
          <Field label="Expected output" text={s.expected} />
          <p className="text-xs text-subtle">Run checks your code against all {samples.length} visible case{samples.length > 1 ? "s" : ""}.</p>
        </>
      ) : (
        <label className="block">
          <span className="mb-1 block text-xs text-muted">Custom input (stdin). Run executes only this input.</span>
          <textarea value={custom} onChange={(e) => setCustom(e.target.value)} rows={4} className="input font-mono text-[13px]" aria-label="Custom input" />
        </label>
      )}
    </div>
  );
}

function Field({ label, text, tone }: { label: string; text: string; tone?: "err" }) {
  return (
    <div>
      <p className="mb-1 text-xs text-muted">{label}</p>
      <pre className={cx("max-h-40 overflow-auto rounded-lg bg-surface-2 px-3 py-2 font-mono text-[13px] whitespace-pre-wrap", tone === "err" ? "text-err" : "text-fg/90")}>
        {text || <span className="text-subtle">(empty)</span>}
      </pre>
    </div>
  );
}

function Result({ r }: { r: RunResponse }) {
  const [sel, setSel] = useState(() => Math.max(0, r.results?.findIndex((t) => t.verdict !== "accepted" && !t.hidden) ?? 0));
  if (r.error) return <p role="alert" className="rounded-lg border border-err/30 bg-err/10 px-3 py-2 text-sm text-err">{r.error}</p>;
  if (r.custom)
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-3 text-sm">
          <span className="font-semibold">{r.custom.status}</span>
          {r.custom.time !== null && <span className="text-xs text-muted">Runtime {r.custom.time}s</span>}
        </p>
        <Field label="Output" text={r.custom.stdout} />
        {r.custom.stderr && <Field label="Errors" text={r.custom.stderr} tone="err" />}
      </div>
    );
  if (!r.summary || !r.results) return null;
  const ok = r.summary.verdict === "accepted";
  const t = r.results[sel];
  const maxTime = Math.max(...r.results.map((x) => x.time ?? 0));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-3">
        <span className={cx("text-lg font-semibold", ok ? "text-ok" : "text-err")}>{VERDICT_LABEL[r.summary.verdict]}</span>
        <span className="text-xs text-muted">{r.summary.passed}/{r.summary.total} testcases passed{maxTime ? ` · Runtime ${maxTime}s` : ""}</span>
      </div>
      <div className="flex flex-wrap gap-1">
        {r.results.map((x, i) => (
          <CaseChip key={i} active={sel === i} onClick={() => setSel(i)} tone={x.verdict === "accepted" ? "ok" : "err"}>
            {x.hidden ? `Hidden ${i + 1}` : `Case ${i + 1}`}
          </CaseChip>
        ))}
      </div>
      {t &&
        (t.hidden ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            {t.verdict === "accepted" ? <Check className="size-4 text-ok" /> : <X className="size-4 text-err" />}
            Hidden test · {VERDICT_LABEL[t.verdict]}. Its data stays hidden.
          </p>
        ) : (
          <>
            <Field label="Input" text={t.input ?? ""} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Your output" text={t.stdout ?? ""} tone={t.verdict === "accepted" ? undefined : "err"} />
              <Field label="Expected" text={t.expected ?? ""} />
            </div>
            {t.stderr && <Field label="Errors" text={t.stderr} tone="err" />}
          </>
        ))}
    </div>
  );
}
