"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpenCheck, Code2, LayoutDashboard, ListChecks, LogOut, Menu, Settings, Shuffle, X } from "lucide-react";
import { cx } from "@/components/ui";
import { signOut } from "./login/actions";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/problems", label: "Problems", icon: ListChecks },
  { href: "/practice", label: "Practice", icon: Shuffle },
  { href: "/revise", label: "Revise", icon: BookOpenCheck },
];

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 font-semibold tracking-tight">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-accent to-[#5b4bd6] text-white shadow-[0_6px_20px_-6px_rgb(139_124_255/0.7)]">
        <Code2 className="size-4.5" strokeWidth={2.4} />
      </span>
      {!compact && <span>DSA Tracker</span>}
    </span>
  );
}

export function Sidebar({ email }: { email: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // The solver needs the width: show an icon rail there.
  const compact = /^\/problems\/[^/]+$/.test(path);
  const active = (href: string) => path === href || path.startsWith(`${href}/`);

  const links = (rail: boolean) => (
    <nav className="space-y-1">
      {!rail && <p className="px-3 pb-2 text-[11px] font-medium tracking-wider text-subtle uppercase">Prep</p>}
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={() => setOpen(false)}
          title={rail ? label : undefined}
          aria-current={active(href) ? "page" : undefined}
          className={cx(
            "group flex items-center gap-3 rounded-lg text-sm transition",
            rail ? "size-10 justify-center" : "px-3 py-2",
            active(href) ? "bg-surface-3 text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
          )}
        >
          <Icon className={cx("size-[18px] shrink-0", active(href) ? "text-accent" : "text-subtle group-hover:text-muted")} />
          {!rail && label}
        </Link>
      ))}
    </nav>
  );

  const footer = (rail: boolean) => (
    <div className="space-y-1 border-t border-line pt-3">
      <Link
        href="/settings"
        onClick={() => setOpen(false)}
        title={rail ? "Settings" : undefined}
        aria-current={active("/settings") ? "page" : undefined}
        className={cx(
          "flex items-center gap-3 rounded-lg text-sm transition",
          rail ? "size-10 justify-center" : "px-3 py-2",
          active("/settings") ? "bg-surface-3 text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
        )}
      >
        <Settings className={cx("size-[18px]", active("/settings") ? "text-accent" : "text-subtle")} />
        {!rail && "Settings"}
      </Link>
      <form action={signOut}>
        <button
          title={rail ? `Sign out (${email})` : undefined}
          className={cx(
            "flex w-full cursor-pointer items-center gap-3 rounded-lg text-left text-sm text-muted transition hover:bg-surface-2 hover:text-fg",
            rail ? "size-10 justify-center" : "px-3 py-2",
          )}
        >
          {rail ? (
            <LogOut className="size-[18px] text-subtle" />
          ) : (
            <>
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-3 text-[11px] font-semibold text-fg uppercase">
                {email[0]}
              </span>
              <span className="min-w-0 flex-1 truncate">{email}</span>
              <LogOut className="size-4 shrink-0 text-subtle" />
            </>
          )}
        </button>
      </form>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside
        className={cx(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface/60 py-4 lg:flex print:hidden",
          compact ? "w-16 items-center px-3" : "w-60 px-3",
        )}
      >
        <Link href="/dashboard" className={cx("mb-6", compact ? "" : "px-2")}>
          <Logo compact={compact} />
        </Link>
        <div className="flex-1">{links(compact)}</div>
        {footer(compact)}
      </aside>

      {/* Mobile */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/80 px-4 backdrop-blur lg:hidden print:hidden">
        <Link href="/dashboard"><Logo /></Link>
        <button type="button" className="btn-ghost" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <Menu className="size-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="animate-in absolute inset-y-0 left-0 flex w-72 flex-col border-r border-line bg-surface px-3 py-4">
            <div className="mb-6 flex items-center justify-between px-2">
              <Logo />
              <button type="button" className="btn-ghost" aria-label="Close menu" onClick={() => setOpen(false)}>
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1">{links(false)}</div>
            {footer(false)}
          </aside>
        </div>
      )}
    </>
  );
}
