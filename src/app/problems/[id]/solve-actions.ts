"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { LANGUAGES, isLanguage } from "@/lib/languages";
import { execute, judge, overall, type TestResult, type Verdict } from "@/lib/judge";
import { spendQuota } from "@/lib/usage";

const MAX_CODE = 64_000;
const MAX_INPUT = 100_000;
const MAX_TESTS = 30;

export type RunResponse = {
  error?: string;
  results?: TestResult[];
  summary?: { verdict: Verdict; passed: number; total: number };
  custom?: { status: string; stdout: string; stderr: string; time: number | null };
};

function check(language: string, code: string): string | null {
  if (!isLanguage(language)) return "Unknown language.";
  if (!code.trim()) return "Write some code first.";
  if (code.length > MAX_CODE) return "Code is too long (64 KB max).";
  return null;
}

async function loadTests(problemId: string, includeHidden: boolean) {
  const supabase = await createClient();
  let q = supabase.from("test_cases").select("input, expected, is_hidden").eq("problem_id", problemId);
  if (!includeHidden) q = q.eq("is_hidden", false);
  const { data, error } = await q.order("created_at").limit(MAX_TESTS);
  if (error) throw new Error(error.message);
  return data as { input: string; expected: string; is_hidden: boolean }[];
}

/** Run against visible tests, or once on custom input when customInput is not null. */
export async function runCode(problemId: string, language: string, code: string, customInput: string | null): Promise<RunResponse> {
  const bad = check(language, code);
  if (bad) return { error: bad };
  if (customInput !== null && customInput.length > MAX_INPUT) return { error: "Custom input is too long." };
  const langId = LANGUAGES[language as keyof typeof LANGUAGES].judge0Id;
  try {
    if (customInput !== null) {
      const over = await spendQuota(await createClient(), "judge", 1);
      if (over) return { error: over };
      const r = await execute(langId, code, customInput);
      return { custom: { status: r.status, stdout: r.stdout, stderr: r.compileOutput || r.stderr, time: r.time } };
    }
    const tests = await loadTests(problemId, false);
    if (!tests.length) return { error: "No sample tests yet. Add one below, or run on custom input." };
    const over = await spendQuota(await createClient(), "judge", tests.length);
    if (over) return { error: over };
    const results = await judge(langId, code, tests);
    return { results, summary: overall(results) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Run failed." };
  }
}

/** Run against every test (hidden too), save the submission, mark the problem solved on accept. */
export async function submitCode(problemId: string, language: string, code: string): Promise<RunResponse> {
  const bad = check(language, code);
  if (bad) return { error: bad };
  try {
    const tests = await loadTests(problemId, true);
    if (!tests.length) return { error: "Add at least one test case before submitting." };
    const supabase = await createClient();
    const over = await spendQuota(supabase, "judge", tests.length);
    if (over) return { error: over };
    const results = await judge(LANGUAGES[language as keyof typeof LANGUAGES].judge0Id, code, tests);
    const summary = overall(results);

    const { error } = await supabase.from("submissions").insert({ problem_id: problemId, language, code, ...summary });
    if (error) return { error: error.message };
    if (summary.verdict === "accepted") {
      await supabase.from("problems").update({ status: "solved" }).eq("id", problemId).neq("status", "solved");
      await supabase.rpc("mark_practice_solved", { pid: problemId });
      revalidatePath("/practice", "layout");
    }
    revalidatePath(`/problems/${problemId}`);
    return { results, summary };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Submit failed." };
  }
}

export async function saveDraft(problemId: string, code: Record<string, string>): Promise<{ error?: string }> {
  const entries = Object.entries(code);
  if (entries.some(([lang, src]) => !isLanguage(lang) || typeof src !== "string" || src.length > MAX_CODE)) {
    return { error: "Draft rejected." };
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Signed out." };
  const { error } = await supabase
    .from("workspaces")
    .upsert({ user_id: auth.user.id, problem_id: problemId, code, updated_at: new Date().toISOString() });
  return error ? { error: error.message } : {};
}

const MAX_CANVAS = 1_000_000;

export async function saveCanvas(problemId: string, canvas: { elements: readonly unknown[] }): Promise<{ error?: string }> {
  if (!Array.isArray(canvas?.elements)) return { error: "Not saved" };
  if (JSON.stringify(canvas).length > MAX_CANVAS) return { error: "Drawing too large to save (1 MB max)" };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Signed out" };
  // Upsert only sends `canvas`, so code drafts in the same row are left alone.
  const { error } = await supabase
    .from("workspaces")
    .upsert({ user_id: auth.user.id, problem_id: problemId, canvas, updated_at: new Date().toISOString() });
  return error ? { error: "Not saved" } : {};
}
