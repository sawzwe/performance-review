import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

/* ---------------- Surfaces ---------------- */

/** White panel with a soft lift. `sunken` is the quieter inset variant for stats and wells. */
export function Card({ sunken, className, ...rest }: HTMLAttributes<HTMLDivElement> & { sunken?: boolean }) {
  return (
    <div
      className={cx(
        "rounded-xl",
        sunken ? "bg-sunken shadow-[inset_0_0_0_2px_var(--color-line)]" : "bg-surface shadow-card",
        className,
      )}
      {...rest}
    />
  );
}

/**
 * Page title row. The title starts on the same left edge as the content below;
 * actions sit on the right, centred against the title block.
 */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="t-h1">{title}</h1>
        {description && <p className="t-body mt-1.5 max-w-[72ch] text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/* ---------------- Status ---------------- */

export type Tone = "neutral" | "brand" | "info" | "success" | "warning" | "danger";

const toneClass: Record<Tone, string> = {
  neutral: "bg-line text-ink-2",
  brand: "bg-brand-soft text-brand-ink",
  info: "bg-info-soft text-info",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
};

const dotClass: Record<Tone, string> = {
  neutral: "bg-ink-3",
  brand: "bg-brand",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

/** Soft pill for statuses. Always carries text, never colour alone. */
export function Badge({ tone = "neutral", dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[13px] font-extrabold whitespace-nowrap", toneClass[tone], className)}>
      {dot && <span aria-hidden className={cx("h-2 w-2 rounded-full", dotClass[tone])} />}
      {children}
    </span>
  );
}

/** Inline message box for page-level info, warnings and errors. */
export function Notice({ tone = "info", title, children, action }: { tone?: Exclude<Tone, "neutral" | "brand">; title?: ReactNode; children?: ReactNode; action?: ReactNode }) {
  const role = tone === "danger" ? "alert" : "status";
  return (
    <div role={role} className={cx("flex flex-wrap items-start gap-x-4 gap-y-2 rounded-lg px-4 py-3", toneClass[tone])}>
      <div className="min-w-0 flex-1">
        {title && <p className="t-h3">{title}</p>}
        {children && <div className={cx("t-body", Boolean(title) && "mt-0.5")}>{children}</div>}
      </div>
      {action}
    </div>
  );
}

/* ---------------- Numbers ---------------- */

/** One number in a well. `tone` tints the well when the number needs attention. */
export function Stat({ label, value, detail, tone }: { label: ReactNode; value: ReactNode; detail?: ReactNode; tone?: "warning" | "danger" | "success" }) {
  return (
    <div
      className={cx(
        "rounded-lg px-4 py-3.5",
        tone ? toneClass[tone].split(" ")[0] : "bg-sunken shadow-[inset_0_0_0_2px_var(--color-line)]",
      )}
    >
      <p className={cx("t-small", tone ? toneClass[tone].split(" ")[1] : "text-ink-2")}>{label}</p>
      <p className="num mt-1 text-[28px] leading-none font-black">{value}</p>
      {detail && <p className="t-small mt-1.5 text-ink-3">{detail}</p>}
    </div>
  );
}

/** Chunky progress track. `value` is 0–1. */
/** `marker` (0-1): an optional "today" tick, e.g. how much of the time to the deadline has passed. */
export function Progress({ value, label, tone = "brand", marker }: { value: number; label: string; tone?: "brand" | "success" | "warning" | "danger"; marker?: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  // Fills use brighter shades than status text: they are shapes, and the percentage is always shown as text too.
  const fill = { brand: "bg-brand", success: "bg-[#34b46e]", warning: "bg-[#f5a524]", danger: "bg-[#ef5a43]" }[tone];
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="relative h-3 w-full overflow-hidden rounded-full bg-line shadow-[inset_0_2px_0_rgb(28_29_36/0.06)]">
      <div className={cx("h-full rounded-full shadow-[inset_0_-3px_0_rgb(0_0_0/0.14)] transition-[width] duration-500", fill)} style={{ width: `${pct}%` }} />
      {marker !== undefined && (
        <span aria-hidden className="absolute top-0 h-full w-[3px] -translate-x-1/2 rounded-full bg-ink" style={{ left: `${Math.round(Math.max(0, Math.min(1, marker)) * 100)}%` }} />
      )}
    </div>
  );
}

/* ---------------- People ---------------- */

const avatarColours = ["#ffd9bf", "#d6e6ff", "#ffecb3", "#cdeedf", "#f3d9f7", "#ffe0dc"];

/** Initials and a colour that stays the same for a name (also used by charts that draw avatars). */
export function avatarOf(name: string) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { initials, colour: avatarColours[h % avatarColours.length] };
}

/** Round initials avatar with a soft clay shading. Colour is stable per name. */
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const { initials, colour } = avatarOf(name);
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-black text-ink"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.36),
        background: colour,
        boxShadow: "inset -2px -3px 0 rgb(0 0 0 / 0.07), inset 2px 2px 0 rgb(255 255 255 / 0.6)",
      }}
    >
      {initials}
    </span>
  );
}

/** A person/item row: avatar or icon, two lines of text, and something on the right. */
export function ListRow({ leading, title, subtitle, trailing, className }: { leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex items-center gap-3 rounded-lg bg-surface px-3.5 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]", className)}>
      {leading}
      <div className="min-w-0 flex-1">
        <p className="t-body truncate font-extrabold">{title}</p>
        {subtitle && <p className="t-small truncate text-ink-3">{subtitle}</p>}
      </div>
      {trailing}
    </div>
  );
}

/* ---------------- Personality ---------------- */

type Sphere = { size: number; colour: string; x: number; y: number };

const clusters: Record<"hero" | "small" | "empty", Sphere[]> = {
  hero: [
    { size: 150, colour: "var(--color-clay-orange)", x: 40, y: 50 },
    { size: 96, colour: "var(--color-clay-blue)", x: 170, y: 10 },
    { size: 64, colour: "var(--color-clay-yellow)", x: 175, y: 140 },
    { size: 38, colour: "var(--color-clay-mint)", x: 10, y: 10 },
  ],
  small: [
    { size: 60, colour: "var(--color-clay-orange)", x: 0, y: 14 },
    { size: 40, colour: "var(--color-clay-blue)", x: 46, y: 0 },
    { size: 26, colour: "var(--color-clay-yellow)", x: 54, y: 46 },
  ],
  empty: [
    { size: 72, colour: "var(--color-clay-blue)", x: 20, y: 18 },
    { size: 40, colour: "var(--color-clay-yellow)", x: 84, y: 0 },
    { size: 28, colour: "var(--color-clay-mint)", x: 0, y: 4 },
  ],
};

/** Decorative clay spheres (pure CSS). Purely visual, hidden from screen readers. */
export function ClayArt({ variant = "small", className }: { variant?: keyof typeof clusters; className?: string }) {
  const spheres = clusters[variant];
  const w = Math.max(...spheres.map((s) => s.x + s.size));
  const h = Math.max(...spheres.map((s) => s.y + s.size));
  return (
    <div aria-hidden className={cx("relative shrink-0", className)} style={{ width: w, height: h }}>
      {spheres.map((s, i) => (
        <span key={i} className="clay" style={{ width: s.size, height: s.size, left: s.x, top: s.y, background: s.colour, fontSize: s.size } as CSSProperties} />
      ))}
    </div>
  );
}

/** What an empty list says: what this place is for and the next step. */
export function EmptyState({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl bg-sunken px-6 py-10 text-center shadow-[inset_0_0_0_2px_var(--color-line)]">
      <ClayArt variant="empty" />
      <p className="t-h3 mt-5">{title}</p>
      {children && <p className="t-body mt-1 max-w-[44ch] text-ink-2">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
