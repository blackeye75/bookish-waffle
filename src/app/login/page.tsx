import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Alert, cx } from "@/components/ui";
import { Logo } from "../sidebar";
import { PasswordInput } from "@/components/password-input";
import { requestPasswordReset, sendMagicLink, signInWithPassword, signUp } from "./actions";
import { SubmitButton } from "./submit-button";

const MODES = [
  ["password", "Sign in"],
  ["signup", "Sign up"],
  ["magic", "Magic link"],
] as const;
type Mode = (typeof MODES)[number][0] | "forgot";

const COPY: Record<Mode, { title: string; sub: string }> = {
  password: { title: "Welcome back", sub: "Sign in with your email and password." },
  signup: { title: "Create your account", sub: "Start tracking your DSA prep in a minute." },
  magic: { title: "Sign in with a link", sub: "We'll email you a one-time sign-in link." },
  forgot: { title: "Reset your password", sub: "Enter your email and we'll send you a link to set a new password." },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { sent, error, mode: m } = await searchParams;
  const mode: Mode = m === "forgot" || MODES.some(([v]) => v === m) ? (m as Mode) : "password";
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
              <p className="mt-2 text-sm text-muted">
                {sent === "confirm"
                  ? "We sent you a link to confirm your account. Open it, then sign in with your password."
                  : sent === "reset"
                    ? "If that email has an account, we sent a link to set a new password. Open it on this device."
                    : "We sent you a sign-in link. Open it on this device to continue."}
              </p>
              <Link href="/login" className="btn-secondary mt-5 w-full">Back to sign in</Link>
            </div>
          ) : (
            <>
              <nav className="mb-6 grid grid-cols-3 gap-1 rounded-lg bg-surface-2 p-1 text-sm" aria-label="Sign-in method">
                {MODES.map(([value, label]) => (
                  <Link
                    key={value}
                    href={`/login?mode=${value}`}
                    aria-current={mode === value ? "page" : undefined}
                    className={cx(
                      "rounded-md px-2 py-1.5 text-center whitespace-nowrap transition",
                      mode === value ? "bg-surface-3 text-fg shadow-sm" : "text-muted hover:text-fg",
                    )}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
              <h1 className="text-xl font-semibold tracking-tight">{COPY[mode].title}</h1>
              <p className="mt-1.5 text-sm text-muted">{COPY[mode].sub}</p>
              <form
                action={{ password: signInWithPassword, signup: signUp, magic: sendMagicLink, forgot: requestPasswordReset }[mode]}
                className="mt-6 space-y-4"
              >
                <label className="block">
                  <span className="label">Email</span>
                  <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="input" />
                </label>
                {(mode === "password" || mode === "signup") && (
                  <label className="block">
                    <span className="flex items-baseline justify-between">
                      <span className="label">Password</span>
                      {mode === "password" && (
                        <Link href="/login?mode=forgot" className="text-xs text-accent-strong hover:underline">Forgot password?</Link>
                      )}
                    </span>
                    <PasswordInput
                      name="password"
                      required
                      minLength={mode === "signup" ? 8 : undefined}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      placeholder={mode === "signup" ? "At least 8 characters" : "••••••••"}
                    />
                  </label>
                )}
                {mode === "signup" && (
                  <label className="block">
                    <span className="label">Confirm password</span>
                    <PasswordInput name="confirm" required minLength={8} autoComplete="new-password" />
                  </label>
                )}
                {mode === "password" && <SubmitButton label="Sign in" pendingLabel="Signing in…" />}
                {mode === "signup" && <SubmitButton label="Create account" pendingLabel="Creating account…" />}
                {mode === "magic" && <SubmitButton label="Send magic link" pendingLabel="Sending link…" />}
                {mode === "forgot" && <SubmitButton label="Send reset link" pendingLabel="Sending link…" />}
              </form>
              <p className="mt-5 text-center text-xs text-subtle">
                {mode === "signup" || mode === "forgot" ? (
                  <>{mode === "forgot" ? "Remembered it?" : "Already have an account?"} <Link href="/login" className="text-accent-strong hover:underline">Sign in</Link></>
                ) : (
                  <>New here? <Link href="/login?mode=signup" className="text-accent-strong hover:underline">Create an account</Link></>
                )}
              </p>
            </>
          )}
          {typeof error === "string" && <div className="mt-4"><Alert>{error}</Alert></div>}
        </div>
        <p className="mt-6 text-center text-xs text-subtle">Track · Solve · Practise · Revise</p>
      </div>
    </div>
  );
}
