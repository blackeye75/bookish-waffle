import { sendMagicLink } from "./actions";
import { SubmitButton } from "./submit-button";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { sent, error } = await searchParams;
  return (
    <div className="mx-auto mt-16 max-w-sm space-y-4">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      {sent ? (
        <p>Check your email for a sign-in link.</p>
      ) : (
        <form action={sendMagicLink} className="space-y-3">
          <label className="block text-sm">
            Email
            <input name="email" type="email" required autoComplete="email" className="input mt-1" />
          </label>
          <SubmitButton />
        </form>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
