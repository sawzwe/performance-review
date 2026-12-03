import Link from "next/link";
import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cx } from "./cx";

/* ---------------- Table ---------------- */

/** Card-wrapped table that scrolls sideways on small screens instead of squashing. */
export function Table({ caption, children, className }: { caption?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx("overflow-x-auto rounded-xl bg-surface shadow-card", className)}>
      <table className="w-full border-collapse text-left">
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

export function Th({ className, numeric, ...rest }: ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <th scope="col" className={cx("t-small bg-sunken px-4 py-3 whitespace-nowrap text-ink-2 first:rounded-tl-xl last:rounded-tr-xl", numeric && "text-right", className)} {...rest} />;
}

export function Td({ className, numeric, ...rest }: TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <td className={cx("t-body border-t-2 border-line px-4 py-3 align-middle", numeric && "num text-right", className)} {...rest} />;
}

/* ---------------- Tabs ---------------- */

/**
 * Segmented tabs that navigate with links, so the selected tab lives in the URL
 * and works without JavaScript.
 */
export function Tabs({ items, current, label }: { items: { key: string; label: ReactNode; href: string; count?: number }[]; current: string; label: string }) {
  return (
    <nav aria-label={label} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-[16px] bg-surface p-1.5 shadow-[inset_0_0_0_2px_var(--color-line)]">
      {items.map((it) => {
        const active = it.key === current;
        return (
          <Link
            key={it.key}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "inline-flex h-10 items-center gap-2 rounded-[11px] px-4 text-[14px] font-extrabold whitespace-nowrap transition-colors",
              active ? "bg-ink text-white" : "text-ink-2 hover:bg-sunken",
            )}
          >
            {it.label}
            {it.count !== undefined && (
              <span className={cx("num rounded-full px-2 text-[12px] leading-5", active ? "bg-white/20" : "bg-line text-ink-2")}>{it.count}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/* ---------------- Choices ---------------- */

/** Checkbox with a chunky box. A real <input>, so forms and keyboards work. */
export function Checkbox({ label, hint, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: ReactNode }) {
  return (
    <label className={cx("flex cursor-pointer items-start gap-3", rest.disabled && "cursor-not-allowed opacity-60")}>
      <input type="checkbox" className="peer sr-only" {...rest} />
      <span
        aria-hidden
        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] bg-surface text-transparent shadow-[inset_0_0_0_2px_var(--color-line-strong)] transition-colors peer-checked:bg-brand peer-checked:text-ink peer-checked:shadow-[0_2px_0_var(--color-brand-lip)] peer-focus-visible:outline-3 peer-focus-visible:outline-info/50"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2.5 7.5 5.5 10.5 11.5 3.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <span>
        <span className="t-body block">{label}</span>
        {hint && <span className="t-small block text-ink-3">{hint}</span>}
      </span>
    </label>
  );
}

/** Radio options as pressable cards, for choices that need a sentence of explanation. */
export function RadioCards({ name, legend, options, defaultValue }: { name: string; legend: string; options: { value: string; label: ReactNode; description?: ReactNode; disabled?: boolean }[]; defaultValue?: string }) {
  return (
    <fieldset>
      <legend className="t-small mb-2 text-ink">{legend}</legend>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.value} className={cx("block", o.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer")}>
            <input type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} disabled={o.disabled} className="peer sr-only" />
            <span className="block h-full rounded-lg bg-surface px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line),0_3px_0_var(--color-line)] transition-[box-shadow,background-color] peer-checked:bg-brand-soft peer-checked:shadow-[inset_0_0_0_2px_var(--color-brand),0_3px_0_var(--color-brand-lip)] peer-focus-visible:outline-3 peer-focus-visible:outline-info/50">
              <span className="t-h3 block">{o.label}</span>
              {o.description && <span className="t-small mt-0.5 block text-ink-2">{o.description}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* ---------------- Explain ---------------- */

/**
 * "Why?" disclosure that sits next to any number or flag the system produces.
 * Built on <details>, so it needs no JavaScript.
 */
export function Explain({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="group rounded-lg bg-sunken shadow-[inset_0_0_0_2px_var(--color-line)] open:bg-surface">
      <summary className="t-small flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-brand-ink [&::-webkit-details-marker]:hidden">
        <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" className="transition-transform group-open:rotate-90"><path d="M4 2.5 7.5 6 4 9.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        {summary}
      </summary>
      <div className="t-body px-4 pb-4 text-ink-2">{children}</div>
    </details>
  );
}

/* ---------------- Loading ---------------- */

/** Grey placeholder block while data loads. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx("block animate-pulse rounded-[10px] bg-line", className)} />;
}
