"use client";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded border border-neutral-500/40 px-3 py-1.5 text-sm print:hidden">
      Print
    </button>
  );
}
