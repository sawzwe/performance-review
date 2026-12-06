import { getTranslations } from "next-intl/server";
import { InfoTip, cx } from "@/shared/ui";
import { UPWARD_ITEMS, UPWARD_MIN_ANSWERS } from "@/features/reviews/upward";

type Leadership = { answers: number; total: number; items: { item: string; avg: number }[]; enough: boolean; cycleName: string };

/**
 * How a manager's own team sees them (upward reviews): average per question, only once
 * enough reports answered to keep it anonymous. Never part of anyone's score.
 */
export async function LeadershipCard({ data, mine, idSuffix = "" }: { data: Leadership; mine?: boolean; idSuffix?: string }) {
  const t = await getTranslations("upward");
  const tone = (v: number) => (v >= 3.5 ? "bg-success" : v >= 2.5 ? "bg-warning" : "bg-danger");
  return (
    <section aria-labelledby={`leadership${idSuffix}`} className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id={`leadership${idSuffix}`} className="t-h3 flex items-center gap-2">
        {t(mine ? "leadershipMine" : "leadership")}
        <InfoTip label={t("leadership")}>{t("leadershipTip", { min: UPWARD_MIN_ANSWERS })}</InfoTip>
      </h2>
      <p className="t-small mt-1 text-ink-3">{t("answered", { cycle: data.cycleName, n: data.answers, total: data.total })}</p>
      {!data.enough ? (
        <p className="t-body mt-3 text-ink-3">{t("notEnough", { min: UPWARD_MIN_ANSWERS })}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {UPWARD_ITEMS.map((item) => {
            const v = data.items.find((x) => x.item === item)?.avg ?? null;
            return (
              <li key={item}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="t-small font-bold text-ink-2">{t(`q.${item}.short`)}</span>
                  <span className="num text-[14px] font-black">{v === null ? "–" : v.toFixed(1)}</span>
                </div>
                <div aria-hidden className="mt-1 h-2 rounded-full bg-line">
                  {v !== null && <div className={cx("h-2 rounded-full", tone(v))} style={{ width: `${((v - 1) / 4) * 100}%` }} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
