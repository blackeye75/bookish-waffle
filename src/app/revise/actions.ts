"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Rate recall 0–5; SM-2 (record_review in SQL) sets the next review date. */
export async function reviewProblem(problemId: string, quality: number): Promise<{ error?: string; nextReview?: string }> {
  if (!Number.isInteger(quality) || quality < 0 || quality > 5) return { error: "Rating must be 0–5." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_review", { pid: problemId, quality });
  if (error) return { error: error.message };
  revalidatePath("/", "layout"); // dashboard, problem page and revision sheet all show it
  return { nextReview: data.next_review };
}
