import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { cx } from "@/shared/ui";
import type { HrDashboard } from "../service";

/**
 * The review year as four quarters with today's position and the key dates:
 * a check-in each quarter, the review deadline and year end.
 */
export async function YearTimeline({ d, hrefFor }: { d: HrDashboard; hrefFor: (q: number | null) => string }) {
  const [t, locale] = await Promise.all([getTranslations("dash.timeline"), getLocale()]);
  const start = new Date(`${d.timeline.start}T00:00:00Z`).getTime();
  const end = new Date(`${d.timeline.end}T23:59:59Z`).getTime();
  const pos = (date: string) => Math.min(100, Math.max(0, ((new Date(`${date}T12:00:00Z`).getTime() - start) / (end - start)) * 100));
  const todayPos = pos(d.today);
  const short = (date: string) => new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

  const milestones = [
    ...d.quarters.filter((q) => q.checkInDate).map((q) => ({ date: q.checkInDate!, label: t("checkIn", { q: q.index }), kind: "checkin" as const })),
    { date: d.timeline.reviewDeadline, label: t("reviewsDue"), kind: "deadline" as const },
    { date: d.timeline.end, label: t("yearEnd"), kind: "end" as const },
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <section className="rounded-xl bg-surface p-5 shadow-card" aria-labelledby="timeline-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="timeline-title" className="t-h3">
          {d.quarter ? t("viewing", { q: d.quarter.index }) : t("title", { q: d.currentQuarter })}
        </h2>
        <p className="t-small text-ink-3">{t("today", { date: fmtDate(d.today, locale) })}</p>
      </div>

      <div className="relative mt-5 pb-14">
        {/* Quarters: click one to see that quarter, click it again for the full year. */}
        <div className="grid grid-cols-4 gap-1.5">
          {d.quarters.map((q) => {
            const past = q.index < d.currentQuarter;
            const now = q.index === d.currentQuarter;
            const picked = d.quarter?.index === q.index;
            return (
              <Link
                key={q.index}
                href={hrefFor(picked ? null : q.index)}
                scroll={false}
                aria-current={picked ? "true" : undefined}
                title={picked ? t("showYear") : t("showQuarter", { q: q.index })}
                className={cx(
                  "flex h-11 items-center justify-between rounded-[12px] px-3 transition-[box-shadow,background-color] duration-150",
                  now ? "bg-brand-soft" : past ? "bg-sunken hover:bg-line" : "bg-surface shadow-[inset_0_0_0_2px_var(--color-line)] hover:bg-sunken",
                  picked && "shadow-[inset_0_0_0_3px_var(--color-ink)]",
                )}
              >
                <span className={cx("text-[15px] font-black", now ? "text-brand-ink" : past ? "text-ink-2" : "text-ink-3")}>Q{q.index}</span>
                {now && <span className="t-small rounded-full bg-surface px-2 text-brand-ink">{t("now")}</span>}
              </Link>
            );
          })}
        </div>

        {/* Today */}
        <div className="pointer-events-none absolute -top-2 bottom-12 flex flex-col items-center" style={{ left: `${todayPos}%`, transform: "translateX(-50%)" }} aria-hidden>
          <span className="h-full w-[3px] rounded-full bg-ink" />
        </div>

        {/* Milestones */}
        <ol className="absolute inset-x-0 bottom-0 h-12">
          {milestones.map((m, i) => {
            const p = pos(m.date);
            // Keep labels at the edges inside the card.
            const edge = p > 94 ? "-translate-x-full items-end text-right" : p < 6 ? "items-start text-left" : "-translate-x-1/2 items-center text-center";
            return (
            <li
              key={`${m.kind}-${i}`}
              className={cx("absolute top-0 flex flex-col", edge)}
              style={{ left: `${p}%` }}
              title={`${m.label}: ${fmtDate(m.date, locale)}`}
            >
              <span className={cx("h-3 w-3 rounded-full", m.kind === "deadline" ? "bg-danger" : m.kind === "end" ? "bg-ink" : "bg-brand")} />
              <span className="t-small mt-1 whitespace-nowrap text-ink-2 max-lg:hidden">{m.label}</span>
              <span className="text-[12px] font-bold whitespace-nowrap text-ink-3 max-lg:hidden">{short(m.date)}</span>
            </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
