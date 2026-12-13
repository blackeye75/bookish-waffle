// Small presentational building blocks shared by every page. Server-safe (no hooks).
import type { ReactNode } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Standard page container + header used by every page except the solver. */
export function Page({
  title,
  description,
  actions,
  children,
  wide,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={cx("mx-auto w-full px-4 py-8 sm:px-8 lg:py-10", wide ? "max-w-7xl" : "max-w-6xl")}>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 print:mb-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
          {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div>}
      </header>
      <div className="animate-in">{children}</div>
    </div>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("card", className)}>{children}</div>;
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const DIFF = {
  easy: "bg-easy/10 text-easy ring-easy/25",
  medium: "bg-medium/10 text-medium ring-medium/25",
  hard: "bg-hard/10 text-hard ring-hard/25",
} as Record<string, string>;

export function DifficultyBadge({ value }: { value: string }) {
  return (
    <span className={cx("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset", DIFF[value])}>
      {value}
    </span>
  );
}

export const STATUS_LABEL: Record<string, string> = { solved: "Solved", aware: "Aware of", target: "Want to cover" };
const STATUS_DOT: Record<string, string> = { solved: "bg-ok", aware: "bg-accent", target: "bg-subtle" };

export function StatusBadge({ value }: { value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-3 px-2 py-0.5 text-xs text-muted">
      <span className={cx("size-1.5 rounded-full", STATUS_DOT[value])} />
      {STATUS_LABEL[value] ?? value}
    </span>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center rounded-md bg-surface-3 px-2 py-0.5 text-xs text-muted">{children}</span>;
}

export function Progress({ value, max, className, tone = "bg-accent" }: { value: number; max: number; className?: string; tone?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className={cx("h-1.5 overflow-hidden rounded-full bg-surface-3", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className={cx("h-full rounded-full transition-[width] duration-500", tone)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-4 grid size-12 place-items-center rounded-xl border border-line bg-surface-2 text-muted">{icon}</div>}
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1.5 max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Alert({ tone = "err", children }: { tone?: "err" | "ok"; children: ReactNode }) {
  return (
    <p
      role={tone === "err" ? "alert" : "status"}
      className={cx(
        "rounded-lg border px-3 py-2 text-sm",
        tone === "err" ? "border-err/30 bg-err/10 text-err" : "border-ok/30 bg-ok/10 text-ok",
      )}
    >
      {children}
    </p>
  );
}
