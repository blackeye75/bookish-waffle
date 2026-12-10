// Which AI providers/models a user can use, and who pays for the call.

export const PROVIDERS = {
  anthropic: { label: "Anthropic (Claude)", defaultModel: "claude-opus-5-5" },
} as const;
export type Provider = keyof typeof PROVIDERS;

export function isProvider(p: string): p is Provider {
  return Object.hasOwn(PROVIDERS, p);
}

// Models the app pays for on each plan. With your own key, any model your key can access works.
export const PLAN_MODELS: Record<string, readonly string[]> = {
  free: [],
  pro: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"],
};

// Models that accept server-side refusal fallbacks (`fallbacks: "default"`); others would 400 on it.
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"]);

export function supportsFallback(model: string) {
  return FALLBACK_MODELS.has(model);
}

export type AiChoice =
  | { ok: true; provider: Provider; model: string; billedTo: "user" | "app" }
  | { ok: false; error: string };

export function resolveAi(input: {
  provider?: string | null;
  model?: string | null;
  hasUserKey: boolean;
  plan: string;
}): AiChoice {
  const provider = input.provider && isProvider(input.provider) ? input.provider : "anthropic";
  const model = input.model || PROVIDERS[provider].defaultModel;
  if (input.hasUserKey) return { ok: true, provider, model, billedTo: "user" };

  const covered = PLAN_MODELS[input.plan] ?? [];
  if (covered.includes(model)) return { ok: true, provider, model, billedTo: "app" };
  if (covered.length)
    return { ok: false, error: `Your plan covers ${covered.join(", ")}. Pick one of those or add your own API key.` };
  return { ok: false, error: "On the free plan, add your own API key in Settings to use AI features." };
}
