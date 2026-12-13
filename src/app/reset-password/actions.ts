"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) redirect("/reset-password?error=Use+at+least+8+characters+for+the+password");
  if (password !== formData.get("confirm")) redirect("/reset-password?error=Passwords+don%27t+match");

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  redirect(error ? `/reset-password?error=${encodeURIComponent(error.message)}` : "/reset-password?done=1");
}
