import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { Badge, cx } from "@/shared/ui";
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

/** One-to-ones with the manager: the monthly target at a glance, then what was said. */
export async function OneToOnes({ strip, items, action }: { strip: Strip; items: Item[]; action?: ReactNode }) {
  const [t, locale] = await Promise.all([getTranslations("oneToOne"), getLocale()]);
  const [recent, older] = [items.slice(0, 2), items.slice(2)];
  const entry = (c: Item) => (
    <li key={c.id} className="rounded-lg p-3.5 shadow-[inset_0_0_0_2px_var(--color-line)]">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-extrabold">{fmtDate(c.heldOn, locale)}</span>
        {c.mood !== null && <Badge tone={c.mood <= 2 ? "warning" : c.mood >= 4 ? "success" : "neutral"}>{t("moodValue", { v: c.mood })}</Badge>}
        <span className="t-small text-ink-3">{t("loggedBy", { name: c.author })}</span>
      </p>
      {c.highlights && <p className="t-small mt-1.5 text-ink-2"><span className="font-bold text-ink">{t("highlights")}:</span> {c.highlights}</p>}
      {c.blockers && <p className="t-small mt-1 text-ink-2"><span className="font-bold text-ink">{t("blockers")}:</span> {c.blockers}</p>}
      {c.nextSteps && <p className="t-small mt-1 text-ink-2"><span className="font-bold text-ink">{t("nextSteps")}:</span> {c.nextSteps}</p>}
    </li>
  );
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
      <div className="mt-4">
        <MonthStrip strip={strip} />
      </div>
      {behind >= 2 && <p className="t-small mt-3 text-warning">{t("behind", { n: behind })}</p>}
      {items.length === 0 ? (
        <p className="t-body mt-4 text-ink-3">{t("none")}</p>
      ) : (
        <>
          <ul className="mt-4 space-y-2">{recent.map(entry)}</ul>
          {older.length > 0 && (
            <details className="group mt-2">
              <summary className="t-small cursor-pointer list-none py-2 font-bold text-brand-ink [&::-webkit-details-marker]:hidden">
                {t("older", { n: older.length })}
              </summary>
              <ul className="space-y-2">{older.map(entry)}</ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
