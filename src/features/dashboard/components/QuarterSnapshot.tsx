import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { Avatar, Badge, type Tone } from "@/shared/ui";
import type { HrDashboard } from "../service";

type Detail = NonNullable<HrDashboard["quarter"]>;

/**
 * One quarter in detail. Ratings only exist at year end, so a quarter is about
 * delivery (goals due in it) and how people were doing (check-ins held in it).
 */
export async function QuarterSnapshot({ q }: { q: Detail }) {
  const [t, locale] = await Promise.all([getTranslations("dash.quarter"), getLocale()]);
  const g = q.goals;
  // One bar split by outcome. Each part is labelled in the legend with its count.
  const parts: { key: string; n: number; cls: string; tone: Tone }[] = [
    { key: "onTime", n: g.onTime, cls: "bg-success", tone: "success" },
    { key: "lateExplained", n: g.lateExplained, cls: "bg-[#f5a524]", tone: "warning" },
    { key: "lateUnexplained", n: g.lateUnexplained, cls: "bg-[#ef5a43]", tone: "danger" },
    { key: "open", n: g.open, cls: "bg-line-strong", tone: "neutral" },
    { key: "stuck", n: g.stuck, cls: "bg-danger", tone: "danger" },
  ];
  const statusTone: Record<string, Tone> = { blocked: "danger", missed: "danger", at_risk: "warning", on_track: "info", not_started: "neutral", done: "warning" };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <section className="rounded-xl bg-surface p-5 shadow-card">
        <h2 className="t-h3">{t("goalsTitle", { q: q.index })}</h2>
        <p className="t-small mt-0.5 text-ink-3">{t("goalsHint", { total: g.total })}</p>

        {g.total > 0 && (
          <>
            <div className="mt-4 flex h-5 overflow-hidden rounded-full bg-line" role="img" aria-label={parts.map((p) => `${t(`part.${p.key}`)}: ${p.n}`).join(", ")}>
              {parts.filter((p) => p.n).map((p) => (
                <span key={p.key} className={`${p.cls} h-full border-r-2 border-surface last:border-r-0`} style={{ width: `${(p.n / g.total) * 100}%` }} title={`${t(`part.${p.key}`)}: ${p.n}`} />
              ))}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
              {parts.map((p) => (
                <li key={p.key} className="t-small flex items-center gap-1.5 text-ink-2">
                  <span aria-hidden className={`h-3 w-3 rounded-[4px] ${p.cls}`} />
                  {t(`part.${p.key}`)} <span className="num text-ink">{p.n}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        <h3 className="t-small mt-5 mb-2 text-ink-2">{t("unfinished", { n: q.unfinished.length })}</h3>
        {q.unfinished.length === 0 ? (
          <p className="t-body text-ink-3">{t("allDone")}</p>
        ) : (
          <ul className="max-h-[360px] space-y-2 overflow-y-auto">
            {q.unfinished.map((u) => (
              <li key={u.id} className="flex items-start gap-3 rounded-lg px-3.5 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
                <Avatar name={u.person.name} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-extrabold">{u.title}</p>
                  <p className="t-small text-ink-3">
                    {t("who", { name: u.person.name, date: fmtDate(u.due, locale) })}
                  </p>
                  {u.lateReason && <p className="t-small mt-1 text-ink-2">“{u.lateReason}”</p>}
                </div>
                <Badge tone={u.overdueDays !== null && u.status !== "blocked" ? "danger" : (statusTone[u.status] ?? "neutral")}>
                  {u.daysLate !== null
                    ? t("lateNoReason", { days: u.daysLate })
                    : u.overdueDays !== null && u.status !== "blocked"
                      ? t("overdue", { days: u.overdueDays })
                      : t(`status.${u.status}`)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl bg-surface p-5 shadow-card">
        <h2 className="t-h3">{t("checkInsTitle", { q: q.index })}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-sunken px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
            <p className="t-small text-ink-2">{t("held")}</p>
            <p className="num mt-1 text-[24px] leading-none font-black">
              {q.checkIns.held} <span className="text-[16px] text-ink-3">/ {q.checkIns.people}</span>
            </p>
          </div>
          <div className="rounded-lg bg-sunken px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
            <p className="t-small text-ink-2">{t("avgMood")}</p>
            <p className="num mt-1 text-[24px] leading-none font-black">
              {q.checkIns.mood?.toFixed(1) ?? "–"} <span className="text-[16px] text-ink-3">/ 5</span>
            </p>
          </div>
        </div>

        <h3 className="t-small mt-5 mb-2 text-ink-2">{t("lowMood", { n: q.lowMood.length })}</h3>
        {q.lowMood.length === 0 ? (
          <p className="t-body text-ink-3">{t("noLowMood")}</p>
        ) : (
          <ul className="max-h-[360px] space-y-2 overflow-y-auto">
            {q.lowMood.map((m) => (
              <li key={m.id} className="flex items-start gap-3 rounded-lg px-3.5 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
                <Avatar name={m.person.name} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-extrabold">{m.person.name}</p>
                  <p className="t-small text-ink-3">{m.person.department}, {fmtDate(m.heldOn, locale)}</p>
                  {m.blockers && <p className="t-small mt-1 text-ink-2">{t("blocker")}: {m.blockers}</p>}
                </div>
                <Badge tone={m.mood <= 1 ? "danger" : "warning"}>{t("mood", { v: m.mood })}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
