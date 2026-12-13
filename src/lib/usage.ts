// Daily caps on calls the app pays for. Calls on your own AI key are not counted.
import type { createClient } from "@/lib/supabase/server";

export const DAILY_LIMITS = {
  ai: 100, // AI requests billed to the app (tutor message, generate, similar, dry run)
  judge: 500, // Judge0 executions: one per test case run
} as const;
export type UsageKind = keyof typeof DAILY_LIMITS;

const LABEL: Record<UsageKind, string> = { ai: "AI requests", judge: "code runs" };

/** Spends `amount` of today's quota; returns an error message if it would go over. */
export async function spendQuota(supabase: Awaited<ReturnType<typeof createClient>>, kind: UsageKind, amount: number): Promise<string | null> {
  const { data, error } = await supabase.rpc("consume_quota", { kind, amount, lim: DAILY_LIMITS[kind] });
  if (error) return `Couldn't check your usage: ${error.message}`;
  if (data) return null;
  const extra = kind === "ai" ? " Add your own API key in Settings to keep going." : "";
  return `Daily limit reached (${DAILY_LIMITS[kind]} ${LABEL[kind]}). It resets at 00:00 UTC.${extra}`;
}
