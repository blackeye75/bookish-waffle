import Link from "next/link";
import { Activity, KeyRound, Lock, Sparkles, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { decrypt } from "@/lib/crypto";
import { PLAN_MODELS, PROVIDERS, isProvider, resolveAi } from "@/lib/ai/config";
import { listModels, type ModelOption } from "@/lib/ai/providers";
import { DAILY_LIMITS, type UsageKind } from "@/lib/usage";
import { Alert, Card, CardHeader, Page, Progress, cx } from "@/components/ui";
import { removeApiKey } from "./actions";
import { SettingsForm } from "./settings-form";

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
  let models: ModelOption[] = PLAN_MODELS.pro.map((id) => ({ id, label: id }));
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
    <Page
      title="Settings"
      description="Choose the AI model behind the tutor and generators, and see today's usage."
      actions={<Link href="/reset-password" className="btn-secondary"><Lock className="size-4" /> Change password</Link>}
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader
            title={<span className="flex items-center gap-2"><Sparkles className="size-4 text-accent" /> AI model</span>}
            description="Use your own Anthropic key to pick any model it can access."
          />
          <div className="space-y-5 p-5">
            <div className={cx("flex items-start gap-3 rounded-xl border p-4 text-sm", choice.ok ? "border-ok/25 bg-ok/5" : "border-medium/25 bg-medium/5")}>
              <span className={cx("mt-1 size-2 shrink-0 rounded-full", choice.ok ? "bg-ok" : "bg-medium")} />
              <p>
                {choice.ok ? (
                  <>AI is on: <code className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-xs">{choice.model}</code>, billed to {choice.billedTo === "user" ? "your own key" : "your plan"}.</>
                ) : (
                  choice.error
                )}
              </p>
            </div>
            {keyProblem && <Alert>Saved key problem: {keyProblem}</Alert>}
            <SettingsForm
              providers={Object.entries(PROVIDERS).map(([id, p]) => ({ id, label: p.label }))}
              provider={provider}
              model={model}
              keyLast4={s?.api_key_last4 ?? null}
              models={models}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4">
            <p className="flex items-center gap-2 text-xs text-muted"><Lock className="size-3.5" /> Your key is encrypted on the server (AES-256-GCM) and never sent back to the browser.</p>
            {s?.api_key_last4 && (
              <form action={removeApiKey}>
                <button className="btn-ghost text-err hover:bg-err/10 hover:text-err"><Trash2 className="size-4" /> Remove saved key</button>
              </form>
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted uppercase"><KeyRound className="size-4 text-subtle" /> Plan</p>
            <p className="mt-2 text-2xl font-semibold capitalize">{plan}</p>
            <p className="mt-1 text-xs text-muted">{plan === "pro" ? "App-paid AI models included." : "Bring your own key to use AI."}</p>
          </Card>
          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><Activity className="size-4 text-subtle" /> Usage today</span>} description="Resets at 00:00 UTC." />
            <div className="space-y-5 p-5">
              <UsageRow label="AI requests" hint="on the app's key; your own key isn't counted" used={used("ai")} max={DAILY_LIMITS.ai} />
              <UsageRow label="Code runs" hint="one per test case" used={used("judge")} max={DAILY_LIMITS.judge} />
            </div>
          </Card>
        </div>
      </div>
    </Page>
  );
}

function UsageRow({ label, hint, used, max }: { label: string; hint: string; used: number; max: number }) {
  const ratio = used / max;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-xs text-muted tabular-nums">{used} / {max}</span>
      </div>
      <Progress value={used} max={max} className="mt-2" tone={ratio > 0.9 ? "bg-err" : ratio > 0.7 ? "bg-medium" : "bg-accent"} />
      <p className="mt-1 text-xs text-subtle">{hint}</p>
    </div>
  );
}
