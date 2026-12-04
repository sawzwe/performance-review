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

/**
 * One-to-ones with the manager. The target is one a month, so the current month is the
 * call to action: has it happened yet, and how many days are left? Tap any month to
 * read what was said.
 */
export async function OneToOnes({
  strip,
  items,
  today,
  manager,
  action,
  idSuffix = "",
}: {
  strip: Strip;
  items: Item[];
  today: string;
  manager: string;
  /** The "Log a one-to-one" button (the page decides its size and colour). */
  action?: ReactNode;
  /** The section can appear twice (phone and PC layouts): keep ids unique. */
  idSuffix?: string;
}) {
  const [t, locale] = await Promise.all([getTranslations("oneToOne"), getLocale()]);
  const behind = strip.due - strip.met;
  const nowKey = today.slice(0, 7);
  const now = strip.months.find((c) => c.key === nowKey);
  const monthName = new Date(`${nowKey}-15T12:00:00Z`).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { month: "long", timeZone: "UTC" });
  const [y, m] = nowKey.split("-").map(Number);
  const daysLeft = new Date(Date.UTC(y, m, 0)).getUTCDate() - Number(today.slice(8, 10));
  const id = `one-to-ones${idSuffix}`;
  return (
    <section aria-labelledby={id} className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id={id} className="t-h3">{t("title")}</h2>
      <p className="t-small mt-0.5 text-ink-3">
        {t("summary", { met: strip.met, due: strip.due })}
        {strip.daysSinceLast !== null ? `, ${t("lastAgo", { days: strip.daysSinceLast })}` : ""}
      </p>

      {/* This month is what you can still do something about. */}
      {now && (
        <div className={cx("mt-4 rounded-lg p-4", now.met ? "bg-success-soft" : "bg-brand-soft")}>
          <p className={cx("font-extrabold", now.met ? "text-success" : "text-brand-ink")}>
            {now.met ? t("thisMonthDone", { month: monthName }) : t("thisMonthOpen", { month: monthName, manager })}
          </p>
          <p className="t-small mt-0.5 text-ink-2">{now.met ? t("thisMonthDoneHint") : t("daysLeft", { n: daysLeft })}</p>
          {action && <div className="mt-3">{action}</div>}
        </div>
      )}
      {!now && action && <div className="mt-3">{action}</div>}

      {behind >= 2 && <p className="t-small mt-3 text-warning">{t("behind", { n: behind })}</p>}
      <div className="mt-4">
        <OneToOneBrowser months={strip.months} items={items} nowKey={nowKey} />
      </div>
      {items.length > 0 && <p className="t-small mt-3 text-ink-3">{t("tapHint")}</p>}
    </section>
  );
}
