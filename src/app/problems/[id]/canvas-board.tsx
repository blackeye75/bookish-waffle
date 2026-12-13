"use client";

import { Excalidraw, getNonDeletedElements, getSceneVersion } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { useRef, useState } from "react";
import { saveCanvas } from "./solve-actions";

type Elements = Parameters<typeof getSceneVersion>[0];

export default function CanvasBoard({ problemId, initial }: { problemId: string; initial: { elements?: unknown[] } | null }) {
  const [status, setStatus] = useState("");
  const lastVersion = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const onChange = (elements: Elements) => {
    // onChange also fires on selection/scroll; only save when the drawing itself changed.
    const version = getSceneVersion(elements);
    if (lastVersion.current === null) lastVersion.current = version;
    if (version === lastVersion.current) return;
    lastVersion.current = version;
    setStatus("Saving…");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      saveCanvas(problemId, { elements: getNonDeletedElements(elements) }).then(
        (r) => setStatus(r.error ?? "Saved"),
        () => setStatus("Not saved"),
      );
    }, 1500);
  };

  return (
    <div className="relative h-full min-h-[60vh] lg:min-h-0">
      <Excalidraw
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- saved scene JSON from our own DB
        initialData={{ elements: (initial?.elements ?? []) as any, appState: { viewBackgroundColor: "#111116" } }}
        theme="dark"
        onChange={onChange}
        // shortcut: images aren't persisted (only elements are saved), so the image tool is hidden.
        UIOptions={{ tools: { image: false } }}
      />
      <p className="pointer-events-none absolute right-3 bottom-3 rounded-md bg-surface-3/90 px-2 py-1 text-xs text-muted empty:hidden" aria-live="polite">{status}</p>
    </div>
  );
}
