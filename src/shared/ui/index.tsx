import type { ReactNode } from "react";

/* Small, dependency-free UI kit. Server-component friendly. */

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export type Tone = "neutral" | "good" | "warn" | "bad" | "accent";
const toneClass: Record<Tone, string> = {
  neutral: "bg-panel text-ink",
  good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  accent: "bg-accent-soft text-accent",
};

export function Badge({ tone = "neutral", children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", toneClass[tone])}>
      {children}
    </span>
  );
}

export function PageHeader({ label, title, description, actions }: { label?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div className="min-w-0">
        {label && <p className="label mb-2">{label}</p>}
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-mute">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ label, title, actions, children, className }: { label?: ReactNode; title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("mb-10", className)}>
      {(label || title || actions) && (
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b border-line pb-2">
          <div>
            {label && <p className="label">{label}</p>}
            {title && <h2 className="text-lg font-semibold tracking-tight">{title}</h2>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tone = "neutral" }: { label: ReactNode; value: ReactNode; hint?: ReactNode; tone?: Tone }) {
  const color = tone === "bad" ? "text-bad" : tone === "warn" ? "text-warn" : tone === "good" ? "text-good" : tone === "accent" ? "text-accent" : "text-ink";
  return (
    <div className="border-t-2 border-ink pt-3">
      <p className="label">{label}</p>
      <p className={cx("num mt-1 text-3xl font-bold tracking-tight", color)}>{value}</p>
      {hint && <p className="mt-1 text-sm text-mute">{hint}</p>}
    </div>
  );
}

export function Progress({ value, tone = "accent" }: { value: number; tone?: Tone }) {
  const bar = tone === "bad" ? "bg-bad" : tone === "warn" ? "bg-warn" : tone === "good" ? "bg-good" : "bg-accent";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cx("h-full rounded-full", bar)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md bg-panel px-4 py-6 text-center text-sm text-mute">{children}</p>;
}

export function Notice({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <div className={cx("rounded-md px-4 py-3 text-sm", toneClass[tone])}>{children}</div>;
}

export const btn = {
  primary: "inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50",
  secondary: "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-medium hover:border-ink disabled:opacity-50",
  ghost: "inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium text-accent hover:bg-accent-soft disabled:opacity-50",
  danger: "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-bad/40 bg-white px-4 text-sm font-medium text-bad hover:bg-bad-soft disabled:opacity-50",
};

export const input =
  "block w-full rounded-md border border-line bg-white px-3 py-2 text-base sm:text-sm focus:border-accent focus:outline-none";

export const table = {
  wrap: "overflow-x-auto",
  table: "w-full border-collapse text-sm",
  th: "border-b border-ink py-2 pr-4 text-left text-xs font-semibold uppercase tracking-wider text-mute whitespace-nowrap",
  td: "border-b border-line py-3 pr-4 align-top",
  num: "num text-right",
};

/** 1–5 rating shown as a number with its tone. */
export function scoreTone(score: number | null | undefined): Tone {
  if (score == null) return "neutral";
  if (score >= 4) return "good";
  if (score < 2.5) return "bad";
  if (score < 3) return "warn";
  return "neutral";
}
