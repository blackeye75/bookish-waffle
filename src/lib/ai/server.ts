// Server-only: builds an Anthropic client from the user's Settings (own key or plan).
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { decrypt } from "@/lib/crypto";
import { spendQuota } from "@/lib/usage";
import { resolveAi, supportsFallback } from "./config";

export type Ai = { client: Anthropic; model: string };

export async function getAi(): Promise<Ai | { error: string }> {
  const supabase = await createClient();
  const [{ data: s }, { data: sub }] = await Promise.all([
    supabase.from("ai_settings").select("provider, model, api_key_enc").maybeSingle(),
    supabase.from("subscriptions").select("plan").maybeSingle(),
  ]);
  const choice = resolveAi({ provider: s?.provider, model: s?.model, hasUserKey: Boolean(s?.api_key_enc), plan: sub?.plan ?? "free" });
  if (!choice.ok) return { error: choice.error };

  const apiKey = choice.billedTo === "user" ? decrypt(s!.api_key_enc) : process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return { error: "AI is not configured on the server. Add your own key in Settings." };
  if (choice.billedTo === "app") {
    const over = await spendQuota(supabase, "ai", 1);
    if (over) return { error: over };
  }
  return { client: new Anthropic({ apiKey }), model: choice.model };
}

/** Server-side refusal fallback where the model supports it. */
export function fallbackParams(model: string) {
  return supportsFallback(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {};
}

export function aiErrorMessage(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "Your API key was rejected. Update it in Settings.";
  if (e instanceof Anthropic.PermissionDeniedError) return "Your key can't use this model. Pick another in Settings.";
  if (e instanceof Anthropic.NotFoundError) return "This model isn't available to your key. Pick another in Settings.";
  if (e instanceof Anthropic.RateLimitError) return "Rate limited by the AI provider. Try again in a minute.";
  if (e instanceof Anthropic.APIError) return `AI error: ${e.message}`;
  return e instanceof Error ? e.message : "AI request failed.";
}
