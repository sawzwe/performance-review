import { getTranslations } from "next-intl/server";
import { Badge, type Tone } from "@/shared/ui";
import type { Axis, ReportLine } from "../report";
import { RadarChart, SERIES, SeriesKey } from "./RadarChart";

type Review = {
  selfStatus: string | null;
  managerStatus: string | null;
  reviewerName: string | null;
  selfComment: string | null;
  managerComment: string | null;
  axes: Axis[];
  lines: ReportLine[];
};

const lineTone = (key: string): Tone =>
  key === "strengths" || key === "aboveTeam" ? "success" : key === "develop" || key === "belowTeam" ? "warning" : key.startsWith("goal") || key.startsWith("self") ? "info" : "neutral";

/**
 * One person's review report: who has responded, the radar (self vs manager vs team),
 * the scores as a table, and plain-language takeaways built from the scores.
 */
export async function ReviewReport({ review, department, hideQuotes, hrView }: { review: Review; department: string | null; hideQuotes?: boolean; /** HR: manager vs team only, no self review, no takeaways (shown as strengths instead). */ hrView?: boolean }) {
  const t = await getTranslations("report");
  const tc = await getTranslations("competency");
  const status = (s: string | null) => (s === "submitted" ? "submitted" : s === "draft" ? "draft" : "none");
  const statusTone: Record<string, Tone> = { submitted: "success", draft: "warning", none: "neutral" };
  const axes = hrView ? review.axes.map((a) => ({ ...a, self: null })) : review.axes;
  const hasAny = axes.some((a) => a.self !== null || a.manager !== null);

  // Lines list competency codes ("OWN,COL"); translate them for display.
  const values = (l: ReportLine) => {
    const v = { ...(l.values ?? {}) };
    if (typeof v.code === "string") v.code = tc(v.code);
    if (typeof v.list === "string") v.list = v.list.split(",").map((c) => tc(c)).join(t("and"));
    return v;
  };

  return (
    <section className="rounded-xl bg-surface p-5 shadow-card" aria-labelledby="report-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="report-title" className="t-h3">{t(hrView ? "titleHr" : "title")}</h2>
        {!hrView && <div className="flex flex-wrap gap-1.5">
          <Badge tone={statusTone[status(review.selfStatus)]} dot>{t(`self.${status(review.selfStatus)}`)}</Badge>
          <Badge tone={statusTone[status(review.managerStatus)]} dot>{t(`manager.${status(review.managerStatus)}`, { name: review.reviewerName ?? t("theManager") })}</Badge>
        </div>}
      </div>

      {!hasAny ? (
        <p className="t-body mt-4 text-ink-3">{t("nothingYet")}</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
            {!hrView && <SeriesKey k="self" label={t("series.self")} />}
            <SeriesKey k="manager" label={t(hrView ? "series.managerHr" : "series.manager")} />
            <SeriesKey k="team" label={t("series.teamOf", { dept: department ?? "" })} />
          </div>
          {!hrView && <p className="t-small mt-1 text-ink-3">{t("countsNote")}</p>}
          <div className="mt-2 grid items-center gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <RadarChart axes={axes} />
            <table className="w-full text-left">
              <caption className="sr-only">{t("tableCaption")}</caption>
              <thead>
                <tr className="t-small text-ink-3">
                  <th className="py-1.5 font-bold">{t("competency")}</th>
                  {!hrView && <th className="py-1.5 text-right font-bold" style={{ color: SERIES.self }}>{t("series.self")}</th>}
                  <th className="py-1.5 text-right font-bold" style={{ color: SERIES.manager }}>{t(hrView ? "series.managerHr" : "series.manager")}</th>
                  <th className="py-1.5 text-right font-bold">{t("series.team")}</th>
                </tr>
              </thead>
              <tbody className="num">
                {review.axes.map((a) => (
                  <tr key={a.code} className="border-t-2 border-line">
                    <td className="py-2 text-[14px] font-extrabold">{tc(a.code)}</td>
                    {!hrView && <td className="py-2 text-right text-[15px] font-black">{a.self ?? "–"}</td>}
                    <td className="py-2 text-right text-[15px] font-black">{a.manager ?? "–"}</td>
                    <td className="py-2 text-right text-[14px] font-bold text-ink-3">{a.team?.toFixed(1) ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!hrView && review.lines.length > 0 && (
        <>
          <h3 className="t-small mt-5 mb-2 text-ink-2">{t("takeaways")}</h3>
          <ul className="space-y-1.5">
            {review.lines.map((l, i) => (
              <li key={i} className="flex items-start gap-2">
                <Badge tone={lineTone(l.key)} className="mt-0.5 shrink-0">{t(`tag.${l.key}`)}</Badge>
                <span className="t-body text-ink-2">{t(`line.${l.key}`, values(l))}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {!hideQuotes && !hrView && (review.managerComment || review.selfComment) && (
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {review.managerComment && (
            <blockquote className="m-0 rounded-lg bg-sunken p-4 shadow-[inset_0_0_0_2px_var(--color-line)]">
              <p className="t-small" style={{ color: SERIES.manager }}>{t("managerSays", { name: review.reviewerName ?? t("theManager") })}</p>
              <p className="t-body mt-1 text-ink">{review.managerComment}</p>
            </blockquote>
          )}
          {review.selfComment && (
            <blockquote className="m-0 rounded-lg bg-sunken p-4 shadow-[inset_0_0_0_2px_var(--color-line)]">
              <p className="t-small" style={{ color: SERIES.self }}>{t("selfSays")}</p>
              <p className="t-body mt-1 text-ink">{review.selfComment}</p>
            </blockquote>
          )}
        </div>
      )}
    </section>
  );
}
