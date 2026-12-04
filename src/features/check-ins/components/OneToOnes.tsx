import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { cx } from "@/shared/ui";
import { OneToOneBrowser } from "./OneToOneBrowser";
import type { monthStrip } from "../cadence";

type Strip = ReturnType<typeof monthStrip>;
type Item = { id: string; heldOn: string; mood: number | null; highlights: string | null; blockers: string | null; nextSteps: string | null; author: string };

/** The monthly strip on its own (also used in compact places like a manager's team list). */
export async function MonthStrip({ strip, size = "md" }: { strip: Strip; size?: "sm" | "md" }) {
  const [t, locale] = await Promise.all([getTranslations("oneToOne"), getLocale()]);
  const name = (m: number) => new Date(2026, m - 1, 1).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { month: "narrow" });
  return (
    <ol className={cx("flex", size === "sm" ? "gap-1" : "gap-1.5")} aria-label={t("stripLabel", { met: strip.met, due: strip.due })}>
      {strip.months.map((c) => (
        <li key={c.key} className="flex flex-1 flex-col items-center gap-1" title={c.key}>
          <span
            aria-hidden
            className={cx(
              "block w-full rounded-full",
              size === "sm" ? "h-2" : "h-3",
              c.met ? "bg-brand" : c.future ? "bg-line/60" : "bg-line",
            )}
          />
          {size === "md" && <span aria-hidden className="text-[11px] font-bold text-ink-3">{name(c.month)}</span>}
        </li>
      ))}
    </ol>
  );
}

/** One-to-ones with the manager: the monthly target at a glance; tap a month to read its notes. */
export async function OneToOnes({ strip, items, action }: { strip: Strip; items: Item[]; action?: ReactNode }) {
  const t = await getTranslations("oneToOne");
  const behind = strip.due - strip.met;
  return (
    <section aria-labelledby="one-to-ones" className="rounded-xl bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="one-to-ones" className="t-h3">{t("title")}</h2>
          <p className="t-small mt-0.5 text-ink-3">
            {t("summary", { met: strip.met, due: strip.due })}
            {strip.daysSinceLast !== null ? `, ${t("lastAgo", { days: strip.daysSinceLast })}` : ""}
          </p>
        </div>
        {action}
      </div>
      {behind >= 2 && <p className="t-small mt-2 text-warning">{t("behind", { n: behind })}</p>}
      <div className="mt-4">
        <OneToOneBrowser months={strip.months} items={items} />
      </div>
      {items.length > 0 && <p className="t-small mt-3 text-ink-3">{t("tapHint")}</p>}
    </section>
  );
}
