import type { ReactNode } from "react";
import { Skeleton } from "./data";
import { cx } from "./cx";

/*
 * Placeholders shaped like the real page parts, so the layout doesn't jump when data arrives.
 * The wrapper announces "Loading" once to screen readers; the shapes themselves are hidden.
 */

export function LoadingRegion({ label = "Loading", children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function HeaderSkeleton({ action = true }: { action?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <Skeleton className="h-8 w-72 rounded-[12px]" />
      {action && <Skeleton className="h-11 w-48 rounded-[14px]" />}
    </div>
  );
}

export function StatsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="space-y-3 rounded-lg bg-sunken px-4 py-3.5 shadow-[inset_0_0_0_2px_var(--color-line)]">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

export function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg px-3.5 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          {/* min-w-0: the lines shrink with a narrow card instead of running past its edge. */}
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40 max-w-[60%]" />
            <Skeleton className="h-3 w-64 max-w-[80%]" />
          </div>
          <Skeleton className="h-8 w-28 max-w-[25%] shrink-0 rounded-[12px]" />
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ rows = 3, bars, className }: { rows?: number; bars?: number; className?: string }) {
  return (
    <div className={cx("space-y-4 rounded-xl bg-surface p-5 shadow-card", className)}>
      <Skeleton className="h-5 w-44" />
      {bars ? (
        <div className="space-y-4">
          {Array.from({ length: bars }, (_, i) => (
            <div key={i} className="space-y-2">
              <div className="flex justify-between">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3.5 w-12" />
              </div>
              <Skeleton className="h-3 w-full rounded-full" />
            </div>
          ))}
        </div>
      ) : (
        <RowsSkeleton rows={rows} />
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-xl bg-surface shadow-card">
      <div className="flex gap-6 bg-sunken px-4 py-3.5">
        {[6, 24, 10, 10, 18].map((w, i) => (
          <span key={i} style={{ width: `${w}%` }}>
            <Skeleton className="h-3.5" />
          </span>
        ))}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-6 border-t-2 border-line px-4 py-3.5">
          <Skeleton className="h-4 w-6" />
          <span className="flex w-[24%] items-center gap-3">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            <Skeleton className="h-3.5 flex-1" />
          </span>
          <Skeleton className="h-3.5 w-[10%]" />
          <Skeleton className="h-3.5 w-[10%]" />
          <Skeleton className="h-6 w-[18%] rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function TabsSkeleton({ tabs = 4 }: { tabs?: number }) {
  return (
    <div className="inline-flex gap-1 rounded-[16px] bg-surface p-1.5 shadow-[inset_0_0_0_2px_var(--color-line)]">
      {Array.from({ length: tabs }, (_, i) => (
        <Skeleton key={i} className="h-10 w-24 rounded-[11px]" />
      ))}
    </div>
  );
}

/** The numbered step boxes at the top of the review cycle pages. */
export function StepsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg bg-surface p-3.5 shadow-[inset_0_0_0_2px_var(--color-line)]">
          <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3 w-36 max-w-[80%]" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** A "back" button placeholder (chevron circle + label). */
export function BackSkeleton() {
  return (
    <div className="flex items-center gap-2.5">
      <Skeleton className="h-8 w-8 rounded-full" />
      <Skeleton className="h-4 w-32" />
    </div>
  );
}
