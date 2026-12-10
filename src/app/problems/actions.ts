"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: boolean } | null;

const DIFFICULTIES = ["easy", "medium", "hard"];
const STATUSES = ["aware", "solved", "target"];

function parse(fd: FormData) {
  const text = (k: string) => String(fd.get(k) ?? "").trim();
  const row = {
    title: text("title"),
    difficulty: text("difficulty"),
    status: text("status"),
    source_url: text("source_url") || null,
    key_idea: text("key_idea") || null,
    statement: text("statement") || null,
  };
  const patternIds = fd.getAll("patterns").map(Number).filter(Number.isInteger);

  if (!row.title || row.title.length > 200) return { error: "Title is required (max 200 characters)." };
  if (!DIFFICULTIES.includes(row.difficulty)) return { error: "Pick a difficulty." };
  if (!STATUSES.includes(row.status)) return { error: "Pick a status." };
  if (row.source_url && !/^https?:\/\//i.test(row.source_url)) return { error: "Link must start with http(s)://" };
  return { row, patternIds };
}

function dbError(e: { code?: string; message: string }) {
  return e.code === "23505" ? "You already have a problem with this title." : e.message;
}

export async function addProblem(_prev: FormState, fd: FormData): Promise<FormState> {
  const p = parse(fd);
  if ("error" in p) return { error: p.error };
  const supabase = await createClient();
  const { data, error } = await supabase.from("problems").insert(p.row).select("id").single();
  if (error) return { error: dbError(error) };
  if (p.patternIds.length) {
    const { error: e2 } = await supabase
      .from("problem_patterns")
      .insert(p.patternIds.map((pattern_id) => ({ problem_id: data.id, pattern_id })));
    if (e2) return { error: e2.message };
  }
  revalidatePath("/problems", "layout");
  return { ok: true };
}

export async function updateProblem(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const p = parse(fd);
  if ("error" in p) return { error: p.error };
  const supabase = await createClient();
  const { error } = await supabase.from("problems").update(p.row).eq("id", id);
  if (error) return { error: dbError(error) };
  // shortcut: delete-then-insert isn't atomic; move into an RPC if a failure here ever loses tags.
  const { error: e1 } = await supabase.from("problem_patterns").delete().eq("problem_id", id);
  if (e1) return { error: e1.message };
  if (p.patternIds.length) {
    const { error: e2 } = await supabase
      .from("problem_patterns")
      .insert(p.patternIds.map((pattern_id) => ({ problem_id: id, pattern_id })));
    if (e2) return { error: e2.message };
  }
  revalidatePath("/problems", "layout");
  return { ok: true };
}

export async function setStatus(id: string, status: string) {
  if (!STATUSES.includes(status)) throw new Error("bad status");
  const supabase = await createClient();
  const { error } = await supabase.from("problems").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/problems", "layout");
}

export async function deleteProblem(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("problems").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/problems", "layout");
  redirect("/problems");
}
