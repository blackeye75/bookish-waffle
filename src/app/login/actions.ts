"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function sendMagicLink(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) redirect("/login?mode=magic&error=Enter+a+valid+email");

  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  redirect(error ? `/login?mode=magic&error=${encodeURIComponent(error.message)}` : "/login?sent=1");
}

function credentials(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  return { email, password };
}

export async function signInWithPassword(formData: FormData) {
  const { email, password } = credentials(formData);
  if (!email || !password) redirect("/login?error=Enter+your+email+and+password");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect(`/login?error=${encodeURIComponent(error.message)}`);
  redirect("/dashboard");
}

export async function signUp(formData: FormData) {
  const { email, password } = credentials(formData);
  if (!/^\S+@\S+\.\S+$/.test(email)) redirect("/login?mode=signup&error=Enter+a+valid+email");
  if (password.length < 8) redirect("/login?mode=signup&error=Use+at+least+8+characters+for+the+password");
  if (password !== formData.get("confirm")) redirect("/login?mode=signup&error=Passwords+don%27t+match");

  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) redirect(`/login?mode=signup&error=${encodeURIComponent(error.message)}`);
  // No session means "Confirm email" is on in Supabase: the user must click the link first.
  redirect(data.session ? "/dashboard" : "/login?sent=confirm");
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) redirect("/login?mode=forgot&error=Enter+a+valid+email");
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });
  if (error) redirect(`/login?mode=forgot&error=${encodeURIComponent(error.message)}`);
  redirect("/login?sent=reset");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
