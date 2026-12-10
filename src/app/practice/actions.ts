"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const DIFFICULTIES = ["easy", "medium", "hard"];
const STATUSES = ["aware", "solved", "target"];

export async function startPractice(fd: FormData) {
  const n = Number(fd.get("count"));
  if (![1, 2, 3, 4].includes(n)) redirect("/practice?error=Pick+1+to+4+problems");
  const pick = (k: string, allowed?: string[]) => {
    const v = fd.getAll(k).map(String).filter((x) => !allowed || allowed.includes(x));
    return v.length ? v : null; // null = no filter
  };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_practice", {
    n,
    pattern_slugs: pick("patterns"),
    diffs: pick("difficulty", DIFFICULTIES),
    statuses: pick("status", STATUSES),
  });
  if (error) {
    const msg = error.code === "P0002" ? "No problems match these filters. Loosen them or add problems." : error.message;
    redirect(`/practice?error=${encodeURIComponent(msg)}`);
  }
  redirect(`/practice/${data}`);
}

export async function finishPractice(sessionId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("practice_sessions")
    .update({ finished_at: new Date().toISOString() })
    .eq("id", sessionId)
    .is("finished_at", null);
  if (error) throw new Error(error.message);
  revalidatePath("/practice", "layout");
}
