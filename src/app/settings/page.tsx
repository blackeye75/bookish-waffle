import { createClient } from "@/lib/supabase/server";
import { decrypt } from "@/lib/crypto";
import { PLAN_MODELS, PROVIDERS, isProvider, resolveAi } from "@/lib/ai/config";
import { listModels, type ModelOption } from "@/lib/ai/providers";
import { removeApiKey } from "./actions";
import { SettingsForm } from "./settings-form";
import { DAILY_LIMITS, type UsageKind } from "@/lib/usage";

export default async function SettingsPage() {
  const supabase = await createClient();
  const [{ data: s }, { data: sub }, { data: usage }] = await Promise.all([
    supabase.from("ai_settings").select("provider, model, api_key_enc, api_key_last4").maybeSingle(),
    supabase.from("subscriptions").select("plan").maybeSingle(),
    supabase.from("usage_daily").select("kind, used").eq("day", new Date().toISOString().slice(0, 10)), // caps reset on the UTC day
  ]);
  const used = (k: UsageKind) => usage?.find((u) => u.kind === k)?.used ?? 0;
  const plan = sub?.plan ?? "free";
  const provider = s?.provider && isProvider(s.provider) ? s.provider : "anthropic";
  const model = s?.model ?? PROVIDERS[provider].defaultModel;

  // With a saved key, suggest exactly the models that key can use; otherwise the plan's models.
  let models: ModelOption[] = (PLAN_MODELS.pro).map((id) => ({ id, label: id }));
  let keyProblem: string | null = null;
  if (s?.api_key_enc) {
    try {
      models = await listModels(provider, decrypt(s.api_key_enc));
    } catch (e) {
      keyProblem = e instanceof Error ? e.message : "Could not read your saved key.";
    }
  }
  const choice = resolveAi({ provider, model, hasUserKey: Boolean(s?.api_key_enc), plan });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">AI settings</h1>
      <p className="text-sm">
        Plan: <b>{plan}</b>.{" "}
        {choice.ok
          ? `AI uses ${choice.model}, billed to ${choice.billedTo === "user" ? "your own key" : "your plan"}.`
          : choice.error}
      </p>
      <p className="text-sm text-neutral-500">
        Used today: {used("ai")} / {DAILY_LIMITS.ai} AI requests on the app&apos;s key (your own key isn&apos;t counted) ·{" "}
        {used("judge")} / {DAILY_LIMITS.judge} code runs. Resets at 00:00 UTC.
      </p>
      {keyProblem && <p role="alert" className="text-sm text-red-600">Saved key problem: {keyProblem}</p>}
      <SettingsForm
        providers={Object.entries(PROVIDERS).map(([id, p]) => ({ id, label: p.label }))}
        provider={provider}
        model={model}
        keyLast4={s?.api_key_last4 ?? null}
        models={models}
      />
      {s?.api_key_last4 && (
        <form action={removeApiKey}>
          <button className="text-sm text-red-600 hover:underline">Remove saved key</button>
        </form>
      )}
      <p className="text-xs text-neutral-500">
        Your key is encrypted on the server (AES-256-GCM) and never sent back to the browser.
      </p>
    </div>
  );
}
