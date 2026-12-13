import { MailCheck } from "lucide-react";
import { Alert } from "@/components/ui";
import { Logo } from "../sidebar";
import { sendMagicLink } from "./actions";
import { SubmitButton } from "./submit-button";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { sent, error } = await searchParams;
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4">
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-accent/20 blur-[120px]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--color-line)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-line)_1px,transparent_1px)] bg-[size:48px_48px] opacity-30 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />

      <div className="animate-in relative w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="card p-7 shadow-2xl shadow-black/40">
          {sent ? (
            <div className="text-center">
              <div className="mx-auto mb-4 grid size-12 place-items-center rounded-xl bg-accent/15 text-accent">
                <MailCheck className="size-6" />
              </div>
              <h1 className="text-xl font-semibold">Check your email</h1>
              <p className="mt-2 text-sm text-muted">We sent you a sign-in link. Open it on this device to continue.</p>
            </div>
          ) : (
            <>
              <h1 className="text-xl font-semibold tracking-tight">Welcome back</h1>
              <p className="mt-1.5 text-sm text-muted">Sign in with a magic link. No password needed.</p>
              <form action={sendMagicLink} className="mt-6 space-y-4">
                <label className="block">
                  <span className="label">Email</span>
                  <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="input" />
                </label>
                <SubmitButton />
              </form>
            </>
          )}
          {typeof error === "string" && <div className="mt-4"><Alert>{error}</Alert></div>}
        </div>
        <p className="mt-6 text-center text-xs text-subtle">Track · Solve · Practise · Revise</p>
      </div>
    </div>
  );
}
