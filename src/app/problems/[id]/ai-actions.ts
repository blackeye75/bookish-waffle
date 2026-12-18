"use server";

import { revalidatePath } from "next/cache";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { createClient } from "@/lib/supabase/server";
import { aiErrorMessage, fallbackParams, getAi } from "@/lib/ai/server";
import { DryRunTrace, GeneratedProblem, SimilarProblems } from "@/lib/ai/schemas";
import { clip } from "@/lib/ai/content";
import { execute } from "@/lib/judge";
import { LANGUAGES, isLanguage } from "@/lib/languages";
import { spendQuota } from "@/lib/usage";

const MAX_TESTS = 10;
const MAX_STEPS = 40;

async function loadProblem(problemId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("problems")
    .select("title, difficulty, statement, key_idea, problem_patterns(patterns(name))")
    .eq("id", problemId)
    .maybeSingle<{
      title: string;
      difficulty: string;
      statement: string | null;
      key_idea: string | null;
      problem_patterns: { patterns: { name: string } }[];
    }>();
  return { supabase, problem: data };
}

const patternNames = (p: { problem_patterns: { patterns: { name: string } }[] }) =>
  p.problem_patterns.map((pp) => pp.patterns.name).join(", ") || "unknown";

/** Expected outputs come from running the reference solution; inputs it fails on are dropped. */
async function testsFromReference(problemId: string, reference: string, rawInputs: string[]) {
  const inputs = rawInputs.slice(0, MAX_TESTS).map((s) => clip(s, 20_000));
  const over = await spendQuota(await createClient(), "judge", inputs.length);
  if (over) throw new Error(over); // callers catch and show the message
  const runs = await Promise.all(inputs.map((input) => execute(LANGUAGES.python.judge0Id, reference, input)));
  const tests = runs
    .map((r, i) => ({ input: inputs[i], expected: r.stdout, ok: r.statusId === 3 && r.stdout.trim() !== "" }))
    .filter((t) => t.ok)
    .map((t, i) => ({ problem_id: problemId, input: t.input, expected: t.expected, is_hidden: i >= 2 }));
  return { tests, dropped: inputs.length - tests.length };
}

const SIMILAR_COUNT = 3;

/** Feature 4: new problems on the same pattern(s), at the student's level, saved as "want to cover". */
export async function findSimilar(problemId: string): Promise<{ error?: string; added?: string[]; skipped?: number }> {
  const { supabase, problem } = await loadProblem(problemId);
  if (!problem) return { error: "Problem not found." };
  const ai = await getAi();
  if ("error" in ai) return { error: ai.error };

  const [{ data: level }, { data: mine }, { data: links }] = await Promise.all([
    supabase.from("user_level").select("level, easy, medium, hard").maybeSingle(),
    supabase.from("problems").select("title"),
    supabase.from("problem_patterns").select("pattern_id").eq("problem_id", problemId),
  ]);
  const taken = new Set((mine ?? []).map((p) => p.title.trim().toLowerCase()));

  try {
    const res = await ai.client.beta.messages.parse({
      model: ai.model,
      max_tokens: 32000,
      ...fallbackParams(ai.model),
      messages: [
        {
          role: "user",
          content: `Suggest ${SIMILAR_COUNT} different practice problems that train the same pattern as "${problem.title}" (${problem.difficulty}; patterns: ${patternNames(problem)}).

Student level: ${level ? `${level.level} (solved ${level.easy} easy, ${level.medium} medium, ${level.hard} hard)` : "beginner"}. Pick difficulties that stretch them a little.
Do not suggest any of these, which they already have: ${[...taken].slice(0, 300).join("; ") || "(none)"}.

For each problem:
- title: its common name if it is a well-known problem.
- difficulty: easy, medium or hard.
- statement: in your own words, not copied from LeetCode, GeeksforGeeks or any other site. Include the task, exact stdin input format, exact stdout output format, constraints and 1–2 small worked examples. If several answers could be valid, define one required output.
- key_idea: one line naming the trick.
- reference_solution_python: a correct, simple Python 3 program reading stdin and printing stdout as specified (brute force is fine if it runs in under a second on every test input).
- test_inputs: ${MAX_TESTS - 2} stdin inputs: the worked examples first, then edge cases and two medium-size cases, each under 2,000 characters.`,
        },
      ],
      output_config: { format: betaZodOutputFormat(SimilarProblems) },
    });
    if (res.stop_reason === "refusal") return { error: "The model declined this request." };
    if (!res.parsed_output) return { error: "The model's answer couldn't be read. Try again." };

    const added: string[] = [];
    let skipped = 0;
    for (const g of res.parsed_output.problems.slice(0, SIMILAR_COUNT)) {
      const title = g.title.trim().slice(0, 200);
      if (!title || taken.has(title.toLowerCase())) {
        skipped++;
        continue;
      }
      const { data: row, error } = await supabase
        .from("problems")
        .insert({ title, difficulty: g.difficulty, status: "target", statement: g.statement, key_idea: g.key_idea })
        .select("id")
        .single();
      if (error) {
        skipped++; // most likely a title you already have (unique per user)
        continue;
      }
      taken.add(title.toLowerCase());
      const { tests } = await testsFromReference(row.id, g.reference_solution_python, g.test_inputs);
      await Promise.all([
        tests.length ? supabase.from("test_cases").insert(tests) : null,
        links?.length ? supabase.from("problem_patterns").insert(links.map((l) => ({ problem_id: row.id, pattern_id: l.pattern_id }))) : null,
      ]);
      added.push(title);
    }
    revalidatePath("/", "layout");
    return { added, skipped };
  } catch (e) {
    return { error: aiErrorMessage(e) };
  }
}

/**
 * Writes an original statement + test inputs, then gets expected outputs by running
 * the model's reference solution on Judge0 (never trusting hand-written outputs).
 */
export async function generateProblem(
  problemId: string,
  { auto = false } = {},
): Promise<{ error?: string; added?: number; dropped?: number; skipped?: boolean }> {
  const { supabase, problem } = await loadProblem(problemId);
  if (!problem) return { error: "Problem not found." };
  if (auto) {
    // Auto-runs only fill an empty problem, so a refresh or second tab doesn't pile up duplicates.
    // shortcut: two tabs opened in the same second can both pass this check; add a lock column if that shows up.
    const { count } = await supabase.from("test_cases").select("id", { count: "exact", head: true }).eq("problem_id", problemId);
    if (problem.statement?.trim() || count) return { skipped: true };
  }
  const ai = await getAi();
  if ("error" in ai) return { error: ai.error };

  try {
    const res = await ai.client.beta.messages.parse({
      model: ai.model,
      max_tokens: 16000,
      ...fallbackParams(ai.model),
      messages: [
        {
          role: "user",
          content: `Write a practice version of this DSA problem for a stdin/stdout judge.

Title: ${problem.title}
Difficulty: ${problem.difficulty}
Patterns: ${patternNames(problem)}
Student's notes (may be empty): ${clip(problem.statement, 4000)}

Return:
- statement: the problem in your own words. Do not copy text from LeetCode, GeeksforGeeks or any other site. Include the task, the exact stdin input format, the exact stdout output format, constraints, and 1–2 small worked examples. If several answers could be valid, define one required output (for example sorted, or the smallest index).
- key_idea: one line naming the trick an expert uses.
- reference_solution_python: a correct, simple Python 3 program that reads stdin and prints stdout exactly as specified. Brute force is fine if it runs in under a second on every test input.
- test_inputs: ${MAX_TESTS - 2} stdin inputs in that format: the worked examples first, then edge cases (smallest sizes, duplicates, negatives where allowed, all-equal values) and two medium-size cases. Keep each under 2,000 characters.`,
        },
      ],
      output_config: { format: betaZodOutputFormat(GeneratedProblem) },
    });
    if (res.stop_reason === "refusal") return { error: "The model declined this request." };
    const g = res.parsed_output;
    if (!g) return { error: "The model's answer couldn't be read. Try again." };

    const { tests, dropped } = await testsFromReference(problemId, g.reference_solution_python, g.test_inputs);
    if (!tests.length) return { error: "The reference solution failed on every generated input. Try again." };

    // Never overwrite what you wrote yourself.
    const fill: Record<string, string> = {};
    if (!problem.statement?.trim()) fill.statement = g.statement;
    if (!problem.key_idea?.trim()) fill.key_idea = g.key_idea;
    if (Object.keys(fill).length) {
      const { error } = await supabase.from("problems").update(fill).eq("id", problemId);
      if (error) return { error: error.message };
    }
    const { error } = await supabase.from("test_cases").insert(tests);
    if (error) return { error: error.message };
    revalidatePath(`/problems/${problemId}`);
    return { added: tests.length, dropped };
  } catch (e) {
    return { error: aiErrorMessage(e) };
  }
}

/** Step-by-step trace of the student's code (or a model solution) for the animated dry run. */
export async function dryRun(problemId: string, language: string, code: string): Promise<{ error?: string; trace?: DryRunTrace }> {
  if (!isLanguage(language)) return { error: "Unknown language." };
  const { supabase, problem } = await loadProblem(problemId);
  if (!problem) return { error: "Problem not found." };
  const ai = await getAi();
  if ("error" in ai) return { error: ai.error };

  const isTemplate = code.trim() === LANGUAGES[language].starter.trim() || !code.trim();
  try {
    const res = await ai.client.beta.messages.parse({
      model: ai.model,
      max_tokens: 16000,
      ...fallbackParams(ai.model),
      messages: [
        {
          role: "user",
          content: `Make a step-by-step dry run of a solution to this problem, for an animated visualizer.

Problem: ${problem.title} (${problem.difficulty}; patterns: ${patternNames(problem)})
Statement: ${clip(problem.statement, 6000) || "(none; use the standard version of this problem)"}

${isTemplate
  ? `The student has no attempt yet. Write a short, correct ${LANGUAGES[language].label} solution and trace that.`
  : `Trace the student's ${LANGUAGES[language].label} code exactly as written, bugs included, and say in the notes where it goes wrong:\n${clip(code, 20_000)}`}

Rules:
- code: the code being traced. line numbers in steps are 1-based lines of this code.
- input: one small input (like the statement's example).
- 8 to 25 steps, each a meaningful moment (pointer moves, window grows or shrinks, a dp cell is filled, a stack push/pop). note says what happens and why, in one sentence.
- vars: the variables that matter at that step, values as short strings.
- array: the main array or string being processed (one element per value), or null if there is none.
- pointers: indices into that array (i, j, left, right, mid…). Use only indices inside the array.
- result: the final output and one line on why it is correct (or why it is wrong).`,
        },
      ],
      output_config: { format: betaZodOutputFormat(DryRunTrace) },
    });
    if (res.stop_reason === "refusal") return { error: "The model declined this request." };
    const trace = res.parsed_output;
    if (!trace) return { error: "The model's answer couldn't be read. Try again." };
    trace.steps = trace.steps.slice(0, MAX_STEPS);

    await supabase.from("ai_messages").insert([
      { problem_id: problemId, role: "user", mode: "dry_run", content: "Dry run" },
      { problem_id: problemId, role: "assistant", mode: "dry_run", content: JSON.stringify(trace) },
    ]);
    return { trace };
  } catch (e) {
    return { error: aiErrorMessage(e) };
  }
}
