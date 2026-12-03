"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { cx } from "@/shared/ui";

/** Department filter. Lives in the URL, so a filtered view can be shared or bookmarked. */
export function DeptFilter({ departments, current, allLabel, label }: { departments: string[]; current: string | null; allLabel: string; label: string }) {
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
          if (e.target.value) next.set("dept", e.target.value);
          else next.delete("dept");
          start(() => router.push(`?${next.toString()}`, { scroll: false }));
        }}
        className={cx("input h-11 min-h-0 w-auto min-w-[200px] py-0 text-[15px]", pending && "opacity-60")}
      >
        <option value="">{allLabel}</option>
        {departments.map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
      {pending && <span className="spinner absolute right-10 text-ink-3" aria-hidden />}
    </label>
  );
}
