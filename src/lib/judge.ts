// Judge0 CE client and verdict logic. Server-only: reads JUDGE0_KEY.

export type Verdict = "accepted" | "wrong_answer" | "runtime_error" | "time_limit" | "compile_error";

export type Execution = {
  statusId: number;
  status: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  time: number | null;
};

export type TestResult = {
  verdict: Verdict;
  time: number | null;
  hidden: boolean;
  // Only for visible tests: hidden tests never reveal their data.
  input?: string;
  expected?: string;
  stdout?: string;
  stderr?: string;
};

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
const unb64 = (s: string | null | undefined) => (s ? Buffer.from(s, "base64").toString("utf8") : "");

/** Compare outputs ignoring trailing spaces on each line and trailing blank lines. */
export function normalize(s: string): string {
  return s.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").trimEnd();
}

// Judge0 status ids: 3 ran ok, 5 time limit, 6 compile error, 7–12 runtime errors, 13–14 judge errors.
export function verdictOf(statusId: number, stdout: string, expected: string): Verdict {
  if (statusId === 6) return "compile_error";
  if (statusId === 5) return "time_limit";
  if (statusId >= 7 && statusId <= 12) return "runtime_error";
  if (statusId === 3 || statusId === 4) return normalize(stdout) === normalize(expected) ? "accepted" : "wrong_answer";
  throw new Error(`Judge0 could not run the code (status ${statusId}). Try again.`);
}

export async function execute(languageId: number, code: string, stdin: string): Promise<Execution> {
  const url = process.env.JUDGE0_URL;
  if (!url) throw new Error("Code runner is not configured (JUDGE0_URL).");
  const headers: Record<string, string> = { "content-type": "application/json" };
  const key = process.env.JUDGE0_KEY;
  if (key) {
    const host = new URL(url).host;
    if (host.endsWith("rapidapi.com")) {
      headers["x-rapidapi-key"] = key;
      headers["x-rapidapi-host"] = host;
    } else {
      headers["x-auth-token"] = key; // self-hosted Judge0 AUTHN_TOKEN
    }
  }

  const res = await fetch(`${url.replace(/\/$/, "")}/submissions?base64_encoded=true&wait=true`, {
    method: "POST",
    headers,
    body: JSON.stringify({ language_id: languageId, source_code: b64(code), stdin: b64(stdin), cpu_time_limit: 2 }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Code runner error (HTTP ${res.status}).`);
  const j = await res.json();
  return {
    statusId: j.status.id,
    status: j.status.description,
    stdout: unb64(j.stdout),
    stderr: unb64(j.stderr),
    compileOutput: unb64(j.compile_output),
    time: j.time ? Number(j.time) : null,
  };
}

export async function judge(
  languageId: number,
  code: string,
  tests: { input: string; expected: string; is_hidden: boolean }[],
): Promise<TestResult[]> {
  // shortcut: one Judge0 call per test, in parallel; switch to /submissions/batch if Judge0 rate-limits you.
  const runs = await Promise.all(tests.map((t) => execute(languageId, code, t.input)));
  return runs.map((r, i) => {
    const t = tests[i];
    const base = { verdict: verdictOf(r.statusId, r.stdout, t.expected), time: r.time, hidden: t.is_hidden };
    if (t.is_hidden) return base;
    return { ...base, input: t.input, expected: t.expected, stdout: r.stdout, stderr: r.compileOutput || r.stderr };
  });
}

export function overall(results: TestResult[]): { verdict: Verdict; passed: number; total: number } {
  const failed = results.find((r) => r.verdict !== "accepted");
  return {
    verdict: failed?.verdict ?? "accepted",
    passed: results.filter((r) => r.verdict === "accepted").length,
    total: results.length,
  };
}
