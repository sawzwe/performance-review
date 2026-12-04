import Link from "next/link";
import type { ReactNode } from "react";

/**
 * "Back to …": a chevron in a circle plus where it goes, so it reads as a button,
 * not a sentence. At least 44px tall so it's easy to hit on a phone.
 */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group -ml-1.5 inline-flex min-h-11 items-center gap-2.5 rounded-full py-1 pr-4 pl-1.5 text-[15px] font-extrabold text-ink-2 transition-colors hover:bg-surface hover:text-ink hover:shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-ink shadow-[inset_0_0_0_2px_var(--color-line-strong)] transition-transform group-hover:-translate-x-0.5 group-active:translate-y-px">
        <svg viewBox="0 0 16 16" className="h-4 w-4">
          <path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {children}
    </Link>
  );
}
