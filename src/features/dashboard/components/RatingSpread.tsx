import { getTranslations } from "next-intl/server";
import type { Distribution } from "@/features/fairness/engine";

/**
 * Share of people at each rating, with the guide curve as a marker.
 * One series, so one hue; the guide is a labelled tick, never a second colour.
 */
export async function RatingSpread({ distribution }: { distribution: Distribution[] }) {
  const t = await getTranslations("dash.spread");
  const tr = await getTranslations("rating");
  const max = Math.max(0.5, ...distribution.map((d) => Math.max(d.share, d.guideShare)));
  return (
    <div className="space-y-3">
      {distribution.map((d) => {
        const pct = Math.round(d.share * 100);
        const guide = Math.round(d.guideShare * 100);
        return (
          <div key={d.rating} className="grid grid-cols-[minmax(0,9.5rem)_1fr_4.75rem] items-center gap-3" title={t("tooltip", { count: d.count, pct, guide })}>
            <span className="t-small truncate text-ink-2">{tr(String(d.rating))}</span>
            <span className="relative h-5 rounded-[6px] bg-sunken shadow-[inset_0_0_0_2px_var(--color-line)]">
              <span className="absolute inset-y-0 left-0 rounded-[6px] bg-brand" style={{ width: `${(d.share / max) * 100}%` }} />
              <span aria-hidden className="absolute -inset-y-1 w-[3px] rounded-full bg-ink" style={{ left: `calc(${(d.guideShare / max) * 100}% - 1.5px)` }} />
            </span>
            <span className="num t-small text-right whitespace-nowrap text-ink">
              {pct}%<span className="text-ink-3"> ({d.count})</span>
            </span>
          </div>
        );
      })}
      <p className="t-small flex items-center gap-2 pt-1 text-ink-3">
        <span aria-hidden className="inline-block h-3.5 w-[3px] rounded-full bg-ink" />
        {t("legend")}
      </p>
    </div>
  );
}
