import { cx } from "@/shared/ui";

/**
 * A score that explains itself: "3.42 / 5", where it sits on the 1-5 scale, and how it
 * moved since the last result. Like a GPA, a number means nothing without its scale.
 */
export function ScoreOutOf5({
  score,
  label,
  previous,
  previousLabel,
  size = "md",
  track = true,
}: {
  score: number;
  label?: string;
  previous?: number | null;
  /** e.g. "since Mid-Year": shown next to the change. */
  previousLabel?: string;
  size?: "sm" | "md" | "lg";
  track?: boolean;
}) {
  const delta = previous !== null && previous !== undefined ? Math.round((score - previous) * 100) / 100 : null;
  const pos = ((Math.min(5, Math.max(1, score)) - 1) / 4) * 100;
  return (
    <div className="min-w-0">
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        <span className={cx("num font-black text-ink", size === "lg" ? "text-[34px] leading-none" : size === "md" ? "text-[22px] leading-none" : "text-[16px]")}>{score.toFixed(2)}</span>
        <span className={cx("num font-bold text-ink-3", size === "sm" ? "text-[12px]" : "text-[14px]")}>/ 5</span>
        {delta !== null && (
          <span
            className={cx(
              "num ml-1 text-[12px] font-extrabold whitespace-nowrap",
              delta > 0.04 ? "text-success" : delta < -0.04 ? "text-danger" : "text-ink-3",
            )}
          >
            {delta > 0.04 ? "↑" : delta < -0.04 ? "↓" : "→"} {Math.abs(delta).toFixed(2)}
            {previousLabel ? ` ${previousLabel}` : ""}
          </span>
        )}
      </p>
      {label && <p className={cx("font-bold text-ink-2", size === "sm" ? "text-[12px]" : "t-small mt-1")}>{label}</p>}
      {track && (
        <div aria-hidden className={cx("relative h-1.5 rounded-full bg-line", size === "sm" ? "mt-1.5 w-24" : "mt-2.5 w-full max-w-56")}>
          {/* 1 to 5, with a dot where this score sits */}
          <span className="absolute inset-y-0 left-0 rounded-full bg-brand/40" style={{ width: `${pos}%` }} />
          <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand shadow-[0_0_0_2px_var(--color-surface)]" style={{ left: `${pos}%` }} />
        </div>
      )}
    </div>
  );
}
