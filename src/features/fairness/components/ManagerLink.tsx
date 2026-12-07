"use client";

import Link, { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/shared/ui";

/** Highlights the clicked row at once, while its detail loads. */
function PendingHighlight() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="absolute inset-0 -z-10 animate-pulse rounded-lg bg-brand-soft" /> : null;
}

/** A row in the managers list: picks that manager without scrolling the page. */
export function ManagerLink({ href, active, children, demo }: { href: string; active: boolean; children: ReactNode; demo?: string }) {
  return (
    <Link href={href} scroll={false} data-demo={demo} aria-current={active ? "true" : undefined} className={cx("relative isolate flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors", active ? "bg-brand-soft" : "hover:bg-sunken")}>
      <PendingHighlight />
      {children}
    </Link>
  );
}
