"use client";

import { useEffect, useState } from "react";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import type { DryRunTrace } from "@/lib/ai/schemas";
import { cx } from "@/components/ui";

const CELL = 2.75; // rem, width of one array cell
const POINTER_TONES = ["text-accent-strong", "text-easy", "text-medium", "text-hard"];

/** Animated dry run: code line highlight, array cells, moving pointer arrows, variable panel. */
export function DryRun({ trace }: { trace: DryRunTrace }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = trace.steps.length - 1;
  const running = playing && i < last;

  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setI((x) => Math.min(x + 1, last)), 1400);
    return () => clearTimeout(t);
  }, [running, i, last]);

  if (!trace.steps.length) return <p className="text-sm">The trace came back empty. Try again.</p>;
  const step = trace.steps[i];
  const prev = trace.steps[i - 1];
  const prevVars = new Map(prev?.vars.map((v) => [v.name, v.value]));
  const lines = trace.code.split("\n");

  return (
    <div className="space-y-4 overflow-hidden rounded-xl border border-line bg-surface-2 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-accent-strong uppercase">Dry run</p>
        <p className="text-xs text-muted">Input: <code className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-fg">{trace.input}</code></p>
      </div>

      <div className="flex items-center gap-2">
        <button type="button" aria-label="Previous step" className="btn-ghost p-1.5" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>
          <SkipBack className="size-4" />
        </button>
        <button
          type="button"
          aria-label={running ? "Pause" : "Play"}
          className="btn size-8 p-0"
          onClick={() => {
            if (running) setPlaying(false);
            else {
              if (i >= last) setI(0);
              setPlaying(true);
            }
          }}
        >
          {running ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
        </button>
        <button type="button" aria-label="Next step" className="btn-ghost p-1.5" onClick={() => setI(Math.min(last, i + 1))} disabled={i === last}>
          <SkipForward className="size-4" />
        </button>
        <input type="range" aria-label="Step" min={0} max={last} value={i} onChange={(e) => setI(Number(e.target.value))} className="flex-1 accent-[var(--color-accent)]" />
        <span className="text-xs text-muted tabular-nums">{i + 1}/{last + 1}</span>
      </div>

      <p className="min-h-10 rounded-lg bg-surface-3/60 px-3 py-2 font-medium" aria-live="polite">{step.note}</p>

      {step.array && (
        <div className="overflow-x-auto pb-1">
          <p className="mb-1.5 font-mono text-xs text-muted">{step.array.name}</p>
          <div className="relative" style={{ width: `${step.array.values.length * CELL}rem` }}>
            <div className="flex">
              {step.array.values.map((v, k) => {
                const changed = prev?.array && prev.array.values[k] !== v;
                const pointed = step.pointers.some((p) => p.index === k);
                return (
                  <div key={k} className="text-center" style={{ width: `${CELL}rem` }}>
                    <div
                      className={cx(
                        "mx-0.5 rounded-md border py-1.5 font-mono transition-all duration-500",
                        changed ? "border-medium bg-medium/20 text-medium" : pointed ? "border-accent/60 bg-accent/10" : "border-line-strong bg-surface",
                      )}
                    >
                      {v}
                    </div>
                    <div className="mt-0.5 text-[10px] text-subtle">{k}</div>
                  </div>
                );
              })}
            </div>
            <div className="relative" style={{ height: `${1.25 * Math.max(1, step.pointers.length)}rem` }}>
              {step.pointers.map((p, k) => (
                <div
                  key={p.name}
                  className={cx("absolute text-center font-mono text-xs font-semibold transition-all duration-500 ease-out", POINTER_TONES[k % POINTER_TONES.length])}
                  style={{ left: `${p.index * CELL}rem`, top: `${k * 1.1}rem`, width: `${CELL}rem` }}
                >
                  ↑ {p.name}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
        <pre className="max-h-72 overflow-auto rounded-lg border border-line bg-bg py-2 font-mono text-xs leading-relaxed">
          {lines.map((l, k) => (
            <div key={k} className={cx("px-2 transition-colors duration-300", step.line === k + 1 && "bg-accent/20 shadow-[inset_2px_0_0_var(--color-accent)]")}>
              <span className="mr-3 inline-block w-5 text-right text-subtle select-none">{k + 1}</span>
              {l}
            </div>
          ))}
        </pre>
        {step.vars.length > 0 && (
          <div className="h-fit min-w-36 overflow-hidden rounded-lg border border-line">
            <p className="border-b border-line bg-surface-3/60 px-3 py-1.5 text-[11px] tracking-wide text-subtle uppercase">Variables</p>
            <table className="w-full font-mono text-xs">
              <tbody className="divide-y divide-line">
                {step.vars.map((v) => {
                  const changed = prevVars.has(v.name) && prevVars.get(v.name) !== v.value;
                  return (
                    <tr key={v.name} className={cx("transition-colors duration-500", changed && "bg-medium/10 text-medium")}>
                      <td className="px-3 py-1 text-muted">{v.name}</td>
                      <td className="px-3 py-1 text-right">{v.value}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {i === last && <p className="rounded-lg border border-ok/25 bg-ok/10 px-3 py-2 text-ok"><b>Result:</b> {trace.result}</p>}
    </div>
  );
}
