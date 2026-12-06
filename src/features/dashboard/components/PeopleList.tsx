"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Avatar, Badge, Input, cx, type Tone } from "@/shared/ui";

export type PersonItem = {
  id: string;
  name: string;
  department: string | null;
  score: string;
  rating: string;
  why: string;
  href: string;
  picked: boolean;
  badges: { tone: Tone; label: string }[];
};

/**
 * The dashboard's people list with a search box (name or department). Beside the chart
 * (xl) it fills the card's height and scrolls inside it; stacked, it's a capped list.
 */
export function PeopleList({ items, labels }: { items: PersonItem[]; labels: { search: string; empty: string; noMatch: string } }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = useMemo(() => (needle ? items.filter((p) => p.name.toLowerCase().includes(needle) || (p.department ?? "").toLowerCase().includes(needle)) : items), [items, needle]);
  return (
    <>
      {items.length > 0 && (
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.search} aria-label={labels.search} className="mt-3 h-11 min-h-0 py-0" />
      )}
      {shown.length === 0 ? (
        <p className="t-body mt-6 text-ink-3">{items.length ? labels.noMatch.replace("{q}", q.trim()) : labels.empty}</p>
      ) : (
        <div className="relative mt-3 max-h-[460px] min-h-0 flex-1 overflow-y-auto xl:max-h-none xl:overflow-visible">
          <ul className="space-y-2 pr-1 xl:absolute xl:inset-0 xl:overflow-y-auto">
            {shown.map((p) => (
              <li key={p.id}>
                <Link
                  href={p.href}
                  scroll={false}
                  className={cx("block rounded-lg px-3.5 py-3 transition-shadow", p.picked ? "shadow-[inset_0_0_0_3px_var(--color-brand)]" : "shadow-[inset_0_0_0_2px_var(--color-line)] hover:shadow-[inset_0_0_0_2px_var(--color-line-strong)]")}
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={p.name} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-extrabold">{p.name}</p>
                      <p className="t-small truncate text-ink-3">{p.department}</p>
                    </div>
                    <span className="num text-[16px] font-black" title={p.rating}>{p.score}</span>
                  </div>
                  <p className="t-small mt-2 text-ink-2">{p.why}</p>
                  {p.badges.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {p.badges.map((b) => (
                        <Badge key={b.label} tone={b.tone}>{b.label}</Badge>
                      ))}
                    </div>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
