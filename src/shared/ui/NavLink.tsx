"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "./index";

export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const path = usePathname();
  const active = href === "/hr" ? path === "/hr" : path === href || path.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={cx("rounded px-3 py-1.5 text-sm font-medium", active ? "bg-panel text-ink" : "text-mute hover:text-ink")}>
      {children}
    </Link>
  );
}
