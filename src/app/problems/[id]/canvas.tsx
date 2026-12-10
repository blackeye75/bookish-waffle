"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

// Excalidraw is large and browser-only: load it when the canvas is opened.
const CanvasBoard = dynamic(() => import("./canvas-board"), {
  ssr: false,
  loading: () => <p className="text-sm text-neutral-500">Loading canvas…</p>,
});

export function Canvas({ problemId, initial }: { problemId: string; initial: { elements?: unknown[] } | null }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="space-y-2">
      <div className="flex items-center gap-3">
        <h2 className="font-semibold">Canvas</h2>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="rounded border border-neutral-500/40 px-2 py-0.5 text-sm">
          {open ? "Hide" : initial?.elements?.length ? "Open your drawing" : "Open canvas"}
        </button>
      </div>
      {open && <CanvasBoard problemId={problemId} initial={initial} />}
    </section>
  );
}
