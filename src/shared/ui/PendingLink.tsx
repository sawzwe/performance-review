"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";

/** Inside a link: a spinner while the page it opens is loading, so a tap never feels ignored. */
function Spinner() {
  const { pending } = useLinkStatus();
  return pending ? <span className="spinner" aria-hidden /> : null;
}

/** A Link styled by the caller (e.g. buttonClass) that shows it's working the moment you tap it. */
export function PendingLink({ children, className, ...props }: ComponentProps<typeof Link> & { children: ReactNode }) {
  return (
    <Link {...props} className={cx(className)}>
      <Spinner />
      {children}
    </Link>
  );
}
