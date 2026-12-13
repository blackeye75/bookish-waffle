import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./login/actions";
import { TimezoneSync } from "./timezone-sync";

export const metadata: Metadata = {
  title: "DSA Tracker",
  description: "Track, solve, practise and revise DSA problems",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Suspense fallback={<div className="h-11 border-b border-neutral-500/30" />}>
          <Nav />
        </Suspense>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      </body>
    </html>
  );
}

async function Nav() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: prefs } = await supabase.from("user_prefs").select("timezone").maybeSingle();
  return (
    <nav className="print:hidden flex items-center gap-5 border-b border-neutral-500/30 px-6 py-3 text-sm">
      <TimezoneSync saved={prefs?.timezone ?? null} />
      <Link href="/dashboard" className="font-semibold">DSA Tracker</Link>
      <Link href="/problems">Problems</Link>
      <Link href="/practice">Practice</Link>
      <Link href="/revise">Revise</Link>
      <Link href="/settings">Settings</Link>
      <form action={signOut} className="ml-auto">
        <button className="text-neutral-500 hover:underline">Sign out</button>
      </form>
    </nav>
  );
}
