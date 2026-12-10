import { test } from "node:test";
import assert from "node:assert/strict";
import { execute, judge, normalize, overall, verdictOf } from "./judge.ts";

const b64 = (s: string) => Buffer.from(s).toString("base64");

test("normalize ignores CRLF, trailing spaces and trailing blank lines", () => {
  assert.equal(normalize("1 2 \r\n3\n\n"), "1 2\n3");
  assert.notEqual(normalize("1\n2"), normalize("1 2"));
});

test("verdictOf maps Judge0 statuses", () => {
  assert.equal(verdictOf(3, "5\n", "5"), "accepted");
  assert.equal(verdictOf(3, "4", "5"), "wrong_answer");
  assert.equal(verdictOf(5, "", "5"), "time_limit");
  assert.equal(verdictOf(6, "", "5"), "compile_error");
  assert.equal(verdictOf(11, "", "5"), "runtime_error");
  assert.throws(() => verdictOf(13, "", "5"));
});

test("overall reports first failing verdict and pass count", () => {
  const r = (verdict: "accepted" | "wrong_answer" | "time_limit") => ({ verdict, time: 0, hidden: false });
  assert.deepEqual(overall([r("accepted"), r("wrong_answer"), r("time_limit")]), { verdict: "wrong_answer", passed: 1, total: 3 });
  assert.deepEqual(overall([r("accepted")]), { verdict: "accepted", passed: 1, total: 1 });
});

test("execute sends base64 + auth header and decodes the response", async () => {
  process.env.JUDGE0_URL = "https://judge.example.com/";
  process.env.JUDGE0_KEY = "secret";
  const calls: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ status: { id: 3, description: "Accepted" }, stdout: b64("42\n"), stderr: null, compile_output: null, time: "0.01" }));
  }) as typeof fetch;

  const r = await execute(71, "print(42)", "");
  assert.equal(calls[0].url, "https://judge.example.com/submissions?base64_encoded=true&wait=true");
  assert.equal((calls[0].init.headers as Record<string, string>)["x-auth-token"], "secret");
  assert.equal(JSON.parse(calls[0].init.body as string).source_code, b64("print(42)"));
  assert.deepEqual(r, { statusId: 3, status: "Accepted", stdout: "42\n", stderr: "", compileOutput: "", time: 0.01 });
});

test("judge hides data of hidden tests", async () => {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ status: { id: 3, description: "Accepted" }, stdout: b64("1"), time: "0" }))) as typeof fetch;
  const [visible, hidden] = await judge(71, "x", [
    { input: "a", expected: "1", is_hidden: false },
    { input: "secret-in", expected: "2", is_hidden: true },
  ]);
  assert.equal(visible.verdict, "accepted");
  assert.equal(visible.input, "a");
  assert.deepEqual(hidden, { verdict: "wrong_answer", time: 0, hidden: true });
});
