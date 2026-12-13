import Link from "next/link";
import { KeyRound } from "lucide-react";
import { Alert, Card, CardHeader, Page } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "../login/submit-button";
import { updatePassword } from "./actions";

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { done, error } = await searchParams;
  return (
    <Page title="Password" description="Set a new password for signing in with your email.">
      <Card className="max-w-md">
        <CardHeader title={<span className="flex items-center gap-2"><KeyRound className="size-4 text-accent" /> Set a new password</span>} description="At least 8 characters." />
        <div className="p-5">
          {done ? (
            <div className="space-y-4">
              <Alert tone="ok">Password updated. Use it next time you sign in.</Alert>
              <Link href="/dashboard" className="btn">Go to dashboard</Link>
            </div>
          ) : (
            <form action={updatePassword} className="space-y-4">
              <label className="block">
                <span className="label">New password</span>
                <PasswordInput name="password" required minLength={8} autoComplete="new-password" />
              </label>
              <label className="block">
                <span className="label">Confirm new password</span>
                <PasswordInput name="confirm" required minLength={8} autoComplete="new-password" />
              </label>
              <SubmitButton label="Update password" pendingLabel="Updating…" />
              {typeof error === "string" && <Alert>{error}</Alert>}
            </form>
          )}
        </div>
      </Card>
    </Page>
  );
}
