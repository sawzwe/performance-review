import { useId } from "react";
import { cx } from "./cx";

/** The Ridge mark: an ink tile with a solid lip (like the buttons) and two orange ridges. */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  const clipId = useId();
  const ridge = { strokeWidth: 5, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 64 68" width={size} height={(size * 68) / 64} aria-hidden className={cx("shrink-0", className)}>
      <rect x="0" y="4" width="64" height="64" rx="18" fill="#000" />
      <rect x="0" y="0" width="64" height="64" rx="18" fill="var(--color-ink)" />
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y="0" width="64" height="64" rx="18" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <path d="M4 50 L21 31 L30 40 L44 22 L60 40 L64 64 L0 64 Z" fill="var(--color-brand-lip)" stroke="var(--color-brand-lip)" {...ridge} />
        <path d="M0 55 L19 42 L29 50 L42 35 L64 52 L64 64 L0 64 Z" fill="var(--color-brand)" stroke="var(--color-brand)" {...ridge} />
      </g>
    </svg>
  );
}

/** Mark + wordmark. The word is live text in Nunito, so it stays sharp at any size. */
/** `compact`: on very narrow screens show only the mark (the name stays for screen readers). */
export function Logo({ product, size = "md", compact, className }: { product?: string; size?: "sm" | "md"; compact?: boolean; className?: string }) {
  return (
    <div className={cx("flex min-w-0 items-center gap-2.5", className)}>
      <LogoMark size={size === "sm" ? 26 : 34} />
      <div className={cx("min-w-0", compact && "sr-only min-[420px]:not-sr-only")}>
        <p className={cx("leading-none font-extrabold tracking-[-0.02em] text-ink", size === "sm" ? "text-lg" : "text-[22px]")}>Ridge</p>
        {product && <p className="t-small mt-1 truncate leading-none text-ink-3">{product}</p>}
      </div>
    </div>
  );
}
