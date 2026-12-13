import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "./sidebar";
import { TimezoneSync } from "./timezone-sync";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "DSA Tracker",
  description: "Track, solve, practise and revise DSA problems",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full`}>
      <body className="min-h-full lg:flex">
        <Suspense fallback={<div className="hidden w-60 shrink-0 border-r border-line lg:block" />}>
          <Nav />
        </Suspense>
        <main className="min-w-0 flex-1">{children}</main>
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
    <>
      <TimezoneSync saved={prefs?.timezone ?? null} />
      <Sidebar email={data.user.email ?? "you"} />
    </>
  );
}
