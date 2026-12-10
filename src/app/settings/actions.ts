"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { encrypt, decrypt } from "@/lib/crypto";
import { isProvider } from "@/lib/ai/config";
import { checkModel } from "@/lib/ai/providers";

export type SettingsState = { error?: string; ok?: string } | null;

export async function saveAiSettings(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const provider = String(fd.get("provider") ?? "");
  const model = String(fd.get("model") ?? "").trim();
  const apiKey = String(fd.get("api_key") ?? "").trim();

  if (!isProvider(provider)) return { error: "Unknown provider." };
  if (!/^[\w.\-:@/]{1,100}$/.test(model)) return { error: "Enter a model id, e.g. claude-sonnet-5-5." };
  if (apiKey.length > 500) return { error: "That doesn't look like an API key." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Signed out. Sign in again." };

  const { data: current } = await supabase.from("ai_settings").select("api_key_enc").maybeSingle();
  // Verify the new key (or the saved one) can actually use the chosen model before saving.
  const key = apiKey || (current?.api_key_enc ? decrypt(current.api_key_enc) : null);
  if (key) {
    const err = await checkModel(provider, key, model);
    if (err) return { error: err };
  }

  const row: Record<string, string> = { user_id: auth.user.id, provider, model, updated_at: new Date().toISOString() };
  if (apiKey) {
    row.api_key_enc = encrypt(apiKey);
    row.api_key_last4 = apiKey.slice(-4);
  }
  const { error } = await supabase.from("ai_settings").upsert(row);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: key ? "Saved. Key and model verified." : "Saved." };
}

export async function removeApiKey() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Signed out");
  const { error } = await supabase.from("ai_settings").update({ api_key_enc: null, api_key_last4: null }).eq("user_id", auth.user.id);
  if (error) throw new Error(error.message);
  revalidatePath("/settings");
}

/** Saves the browser's IANA timezone so "today" (due reviews, next review dates) is your local date. */
export async function saveTimezone(timezone: string): Promise<{ error?: string }> {
  if (typeof timezone !== "string" || timezone.length > 64) return { error: "Bad timezone." };
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone }); // throws RangeError on unknown zones
  } catch {
    return { error: "Bad timezone." };
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Signed out." };
  const { error } = await supabase
    .from("user_prefs")
    .upsert({ user_id: auth.user.id, timezone, updated_at: new Date().toISOString() });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}
