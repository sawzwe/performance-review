"use client";

import Link, { useLinkStatus } from "next/link";
import { useState, type ReactNode } from "react";
import { cx } from "./cx";

type Item = { key: string; label: ReactNode; href: string; count?: number };

/**
 * Segmented tabs that navigate with links (the selected tab lives in the URL).
 * The clicked tab highlights at once and shows a small spinner until the new
 * content arrives, so switching never feels stuck.
 */
export function Tabs({ items, current, label, wrap }: { items: Item[]; current: string; label: string; wrap?: boolean }) {
  const [clicked, setClicked] = useState<string | null>(null);
  // When the server confirms the new tab, drop the optimistic choice
  // (React's "adjust state when a prop changes" pattern, no effect needed).
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setClicked(null);
  }
  const active = clicked ?? current;

  return (
    <nav aria-label={label} data-tabs-pending={clicked ? "" : undefined} className={cx("inline-flex max-w-full gap-1 rounded-[16px] bg-surface p-1.5 shadow-[inset_0_0_0_2px_var(--color-line)]", wrap ? "flex-wrap" : "overflow-x-auto [scrollbar-width:none]")}>
      {items.map((it) => {
        const on = it.key === active;
        return (
          <Link
            key={it.key}
            href={it.href}
            scroll={false}
            onClick={() => it.key !== current && setClicked(it.key)}
            aria-current={it.key === current ? "page" : undefined}
            className={cx(
              "inline-flex h-10 items-center gap-2 rounded-[11px] px-4 text-[14px] font-extrabold whitespace-nowrap transition-colors duration-150",
              on ? "bg-ink text-white" : "text-ink-2 hover:bg-sunken",
            )}
          >
            {it.label}
            <TabEnd count={it.count} on={on} />
          </Link>
        );
      })}
    </nav>
  );
}

/** Count bubble, swapped for a spinner while this tab's link is loading. */
function TabEnd({ count, on }: { count?: number; on: boolean }) {
  const { pending } = useLinkStatus();
  if (pending) return <span className="spinner h-3.5! w-3.5! border-2!" aria-hidden />;
  if (count === undefined) return null;
  return <span className={cx("num rounded-full px-2 text-[12px] leading-5", on ? "bg-white/20" : "bg-line text-ink-2")}>{count}</span>;
}
