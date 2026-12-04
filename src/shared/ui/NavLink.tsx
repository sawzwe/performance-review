"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "./cx";

/**
 * Sidebar link that highlights itself when its section is open.
 * `match`: extra paths that also count as this section (one item can cover several pages).
 * `badge`: a count of what's left to do there, with a label for screen readers.
 */
export function NavLink({
  href,
  children,
  exact,
  match,
  badge,
}: {
  href: string;
  children: ReactNode;
  exact?: boolean;
  match?: string[];
  badge?: { count: number; label: string };
}) {
  const path = usePathname();
  const under = (p: string) => path === p || path.startsWith(`${p}/`);
  const active = exact ? path === href : under(href) || (match ?? []).some(under);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex min-h-10 items-center gap-2 rounded-[12px] px-3 text-[14px] font-extrabold transition-colors",
        active ? "bg-brand-soft text-brand-ink" : "text-ink-2 hover:bg-sunken hover:text-ink",
      )}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {badge && badge.count > 0 && (
        <span className="num ml-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-[12px] font-black text-ink shadow-[0_2px_0_var(--color-brand-lip)]">
          <span aria-hidden>{badge.count}</span>
          <span className="sr-only">{badge.label}</span>
        </span>
      )}
    </Link>
  );
}
