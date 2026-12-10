"use client";

import { useEffect, useState } from "react";
import type { DryRunTrace } from "@/lib/ai/schemas";

const CELL = 2.75; // rem, width of one array cell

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
    <div className="space-y-3 rounded border border-neutral-500/30 p-3 text-sm">
      <p className="text-xs text-neutral-500">Dry run on input: <code>{trace.input}</code></p>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Previous step" className="rounded border border-neutral-500/40 px-2" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>⏮</button>
        <button
          type="button"
          aria-label={running ? "Pause" : "Play"}
          className="rounded border border-neutral-500/40 px-2"
          onClick={() => {
            if (running) setPlaying(false);
            else {
              if (i >= last) setI(0);
              setPlaying(true);
            }
          }}
        >
          {running ? "⏸" : "▶"}
        </button>
        <button type="button" aria-label="Next step" className="rounded border border-neutral-500/40 px-2" onClick={() => setI(Math.min(last, i + 1))} disabled={i === last}>⏭</button>
        <input type="range" aria-label="Step" min={0} max={last} value={i} onChange={(e) => setI(Number(e.target.value))} className="flex-1" />
        <span className="tabular-nums text-xs">{i + 1}/{last + 1}</span>
      </div>

      <p className="min-h-10 font-medium" aria-live="polite">{step.note}</p>

      {step.array && (
        <div className="overflow-x-auto pb-1">
          <p className="text-xs text-neutral-500">{step.array.name}</p>
          <div className="relative" style={{ width: `${step.array.values.length * CELL}rem` }}>
            <div className="flex">
              {step.array.values.map((v, k) => {
                const changed = prev?.array && prev.array.values[k] !== v;
                return (
                  <div key={k} className="text-center" style={{ width: `${CELL}rem` }}>
                    <div className={`mx-0.5 rounded border py-1 font-mono transition-colors duration-500 ${changed ? "border-amber-500 bg-amber-500/20" : "border-neutral-500/40"}`}>{v}</div>
                    <div className="text-[10px] text-neutral-500">{k}</div>
                  </div>
                );
              })}
            </div>
            <div className="relative" style={{ height: `${1.25 * Math.max(1, step.pointers.length)}rem` }}>
              {step.pointers.map((p, k) => (
                <div
                  key={p.name}
                  className="absolute text-center text-xs font-semibold text-blue-600 transition-all duration-500 ease-out"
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
        <pre className="max-h-72 overflow-auto rounded bg-neutral-500/10 py-1 text-xs">
          {lines.map((l, k) => (
            <div key={k} className={`px-2 transition-colors duration-300 ${step.line === k + 1 ? "bg-yellow-400/30" : ""}`}>
              <span className="mr-3 inline-block w-5 select-none text-right text-neutral-500">{k + 1}</span>
              {l}
            </div>
          ))}
        </pre>
        {step.vars.length > 0 && (
          <table className="h-fit text-xs">
            <tbody>
              {step.vars.map((v) => (
                <tr key={v.name} className={prevVars.has(v.name) && prevVars.get(v.name) !== v.value ? "text-amber-600" : ""}>
                  <td className="pr-2 font-mono">{v.name}</td>
                  <td className="font-mono">{v.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {i === last && <p className="border-t border-neutral-500/20 pt-2"><b>Result:</b> {trace.result}</p>}
    </div>
  );
}
