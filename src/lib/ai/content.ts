// Pure helpers for model output (no SDK import, so they're unit-testable).

/**
 * Final text of a response. When a server-side fallback happened, text before the last
 * `fallback` block came from a model that declined midway and is discarded.
 */
export function textAfterFallback(content: ReadonlyArray<{ type: string; text?: string }>): string {
  let out = "";
  for (const b of content) {
    if (b.type === "fallback") out = "";
    else if (b.type === "text" && b.text) out += b.text;
  }
  return out;
}

export function clip(s: unknown, max: number): string {
  const str = typeof s === "string" ? s : "";
  return str.length > max ? `${str.slice(0, max)}\n…(truncated)` : str;
}
