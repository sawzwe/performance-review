"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { fmtDate } from "@/shared/format";
import { Badge, cx } from "@/shared/ui";
import type { MonthCell } from "../cadence";

type Item = { id: string; heldOn: string; mood: number | null; highlights: string | null; blockers: string | null; nextSteps: string | null; author: string; role?: "me" | "manager" | "previousManager" | "other" };

/**
 * The year as twelve month buttons. Tap a month to read what was said in that month's
 * one-to-one(s); months without one say so. Opens on the latest one.
 */
export function OneToOneBrowser({ months, items, nowKey }: { months: MonthCell[]; items: Item[]; nowKey: string }) {
  const t = useTranslations("oneToOne");
  const locale = useLocale();
  const byMonth = new Map<string, Item[]>();
  for (const c of items) byMonth.set(c.heldOn.slice(0, 7), [...(byMonth.get(c.heldOn.slice(0, 7)) ?? []), c]);
  const latest = items[0]?.heldOn.slice(0, 7) ?? null;
  const [picked, setPicked] = useState<string | null>(latest);
  const name = (m: number, style: "narrow" | "long") => new Date(2026, m - 1, 1).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { month: style });
  const cell = months.find((c) => c.key === picked);
  const shown = picked ? (byMonth.get(picked) ?? []) : [];

  return (
    <div className="space-y-3">
      <div role="group" aria-label={t("pickMonth")} className="flex gap-1 sm:gap-1.5">
        {months.map((c) => {
          const on = c.key === picked;
          const isNow = c.key === nowKey;
          return (
            <button
              key={c.key}
              type="button"
              disabled={c.future}
              aria-pressed={on}
              aria-label={`${name(c.month, "long")}${isNow ? ` (${t("now")})` : ""}: ${c.met ? t("hadOne") : t("noneThatMonth")}`}
              onClick={() => setPicked(c.key)}
              className={cx("group flex flex-1 flex-col items-center gap-1 rounded-md py-1 disabled:cursor-default", !c.future && "cursor-pointer hover:bg-sunken", on && "bg-sunken")}
            >
              {/* A small marker over the current month: "you are here". */}
              <span aria-hidden className={cx("h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent", isNow ? "border-t-ink" : "border-t-transparent")} />
              <span
                aria-hidden
                className={cx(
                  "block h-3 w-full rounded-full",
                  c.met ? "bg-brand" : isNow ? "bg-surface outline-2 outline-dashed outline-brand -outline-offset-2" : c.future ? "bg-line/60" : "bg-line",
                  on && "ring-2 ring-ink ring-offset-2 ring-offset-surface",
                )}
              />
              <span aria-hidden className={cx("text-[11px] font-bold", isNow ? "font-black text-ink" : on ? "text-ink" : "text-ink-3")}>{name(c.month, "narrow")}</span>
            </button>
          );
        })}
      </div>

      {cell && (
        <div aria-live="polite">
          {shown.length === 0 ? (
            <p className="t-small rounded-lg bg-sunken px-3.5 py-3 text-ink-3">{t("noneIn", { month: name(cell.month, "long") })}</p>
          ) : (
            <ul className="space-y-2">
              {shown.map((c) => (
                <li key={c.id} className="rounded-lg p-3.5 shadow-[inset_0_0_0_2px_var(--color-line)]">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold">{fmtDate(c.heldOn, locale)}</span>
                    {c.mood !== null && <Badge tone={c.mood <= 2 ? "warning" : c.mood >= 4 ? "success" : "neutral"}>{t("moodValue", { v: c.mood })}</Badge>}
                    <span className="t-small text-ink-3">
                      {c.role === "me" ? t("byYou") : c.role === "manager" ? t("withName", { name: c.author }) : c.role === "previousManager" ? t("withPrevious", { name: c.author }) : t("loggedBy", { name: c.author })}
                    </span>
                  </p>
                  {c.highlights && <p className="t-small mt-1.5 text-ink-2"><span className="font-bold text-ink">{t("highlights")}:</span> {c.highlights}</p>}
                  {c.blockers && <p className="t-small mt-1 text-ink-2"><span className="font-bold text-ink">{t("blockers")}:</span> {c.blockers}</p>}
                  {c.nextSteps && <p className="t-small mt-1 text-ink-2"><span className="font-bold text-ink">{t("nextSteps")}:</span> {c.nextSteps}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {!cell && items.length === 0 && <p className="t-body text-ink-3">{t("none")}</p>}
    </div>
  );
}
