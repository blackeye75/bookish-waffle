"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type TestFormState = { error?: string; ok?: boolean } | null;
const MAX = 100_000;

export async function addTestCase(problemId: string, _prev: TestFormState, fd: FormData): Promise<TestFormState> {
  const input = String(fd.get("input") ?? "");
  const expected = String(fd.get("expected") ?? "");
  if (!expected.trim()) return { error: "Expected output is required." };
  if (input.length > MAX || expected.length > MAX) return { error: "Test is too large (100 KB max each)." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("test_cases")
    .insert({ problem_id: problemId, input, expected, is_hidden: fd.get("is_hidden") === "on" });
  if (error) return { error: error.message };
  revalidatePath(`/problems/${problemId}`);
  return { ok: true };
}

export async function deleteTestCase(problemId: string, testId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("test_cases").delete().eq("id", testId);
  if (error) throw new Error(error.message);
  revalidatePath(`/problems/${problemId}`);
}
