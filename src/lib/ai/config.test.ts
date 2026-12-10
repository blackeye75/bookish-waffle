import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAi } from "./config.ts";

test("own key: any model, billed to user", () => {
  const r = resolveAi({ model: "claude-haiku-4-5", hasUserKey: true, plan: "free" });
  assert.deepEqual(r, { ok: true, provider: "anthropic", model: "claude-haiku-4-5", billedTo: "user" });
});

test("free plan without key is refused", () => {
  assert.equal(resolveAi({ hasUserKey: false, plan: "free" }).ok, false);
});

test("pro plan: covered model billed to app, other model refused", () => {
  assert.deepEqual(resolveAi({ model: "claude-sonnet-5-5", hasUserKey: false, plan: "pro" }), {
    ok: true, provider: "anthropic", model: "claude-sonnet-5-5", billedTo: "app",
  });
  assert.equal(resolveAi({ model: "claude-fable-5-2", hasUserKey: false, plan: "pro" }).ok, false);
});

test("unknown provider falls back to anthropic default model", () => {
  const r = resolveAi({ provider: "nope", hasUserKey: true, plan: "free" });
  assert.deepEqual(r, { ok: true, provider: "anthropic", model: "claude-opus-5-5", billedTo: "user" });
});

test("fallbacks only for models that accept them", async () => {
  const { supportsFallback } = await import("./config.ts");
  assert.equal(supportsFallback("claude-opus-5-5"), true);
  assert.equal(supportsFallback("claude-haiku-5-5"), false);
  assert.equal(supportsFallback("claude-haiku-4-5"), false);
});
