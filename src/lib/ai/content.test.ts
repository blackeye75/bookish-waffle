import { test } from "node:test";
import assert from "node:assert/strict";
import { clip, textAfterFallback } from "./content.ts";

test("textAfterFallback keeps only text after the last fallback block", () => {
  assert.equal(textAfterFallback([{ type: "thinking" }, { type: "text", text: "a" }, { type: "text", text: "b" }]), "ab");
  assert.equal(
    textAfterFallback([{ type: "text", text: "partial from declining model" }, { type: "fallback" }, { type: "text", text: "final" }]),
    "final",
  );
});

test("clip truncates long strings and tolerates non-strings", () => {
  assert.equal(clip("abcdef", 3), "abc\n…(truncated)");
  assert.equal(clip("ab", 3), "ab");
  assert.equal(clip(undefined, 3), "");
});
