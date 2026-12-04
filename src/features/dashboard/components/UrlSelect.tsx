"use client";

import { navStart } from "@/shared/ui/NavProgress";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { cx } from "@/shared/ui";

/**
 * A dropdown filter stored in the URL (e.g. ?dept=Sales or ?q=2), so a filtered
 * view can be shared or bookmarked. Shows a spinner while the page reloads.
 */
export function UrlSelect({ param, options, current, allLabel, label, className }: { param: string; options: { value: string; label: string }[]; current: string | null; allLabel: string; label: string; className?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select
        value={current ?? ""}
        onChange={(e) => {
          const next = new URLSearchParams(params);
          if (e.target.value) next.set(param, e.target.value);
          else next.delete(param);
          navStart();
          start(() => router.push(`?${next.toString()}`, { scroll: false }));
        }}
        className={cx("input h-11 min-h-0 w-auto py-0 text-[15px]", pending && "opacity-60", className)}
      >
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {pending && <span className="spinner absolute right-10 text-ink-3" aria-hidden />}
    </label>
  );
}
