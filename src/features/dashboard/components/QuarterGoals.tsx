import { getTranslations } from "next-intl/server";
import { cx } from "@/shared/ui";
import type { Quarter } from "../service";

/**
 * Goals due vs goals done, per quarter. Two series: "done" is the brand fill,
 * "due" is a hollow outline, so they differ by shape as well as colour.
 */
export async function QuarterGoals({ quarters, current, selected }: { quarters: Quarter[]; current: number; selected?: number | null }) {
  const t = await getTranslations("dash.goals");
  const max = Math.max(1, ...quarters.flatMap((q) => [q.goalsDue, q.goalsDone]));
  const H = 140;
  return (
    <section className="rounded-xl bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="t-h3">{t("title")}</h2>
        <div className="t-small flex gap-4 text-ink-2" aria-hidden>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[4px] bg-sunken shadow-[inset_0_0_0_2px_var(--color-line-strong)]" />{t("due")}</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[4px] bg-brand" />{t("done")}</span>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-4 gap-3" role="img" aria-label={quarters.map((q) => t("aria", { q: q.index, due: q.goalsDue, done: q.goalsDone })).join(". ")}>
        {quarters.map((q) => (
          <div key={q.index} className={cx("flex flex-col items-center transition-opacity", !!selected && selected !== q.index && "opacity-35")} title={t("aria", { q: q.index, due: q.goalsDue, done: q.goalsDone })}>
            <div className="flex w-full items-end justify-center gap-[2px] border-b-2 border-line" style={{ height: H }}>
              {[
                { v: q.goalsDue, cls: "bg-sunken shadow-[inset_0_0_0_2px_var(--color-line-strong)]" },
                { v: q.goalsDone, cls: "bg-brand" },
              ].map((b, i) => (
                <div key={i} className="flex w-[38%] max-w-9 flex-col items-center justify-end" style={{ height: "100%" }}>
                  <span className="num t-small mb-1 text-ink">{b.v}</span>
                  <span className={cx("w-full rounded-t-[4px]", b.cls)} style={{ height: `${(b.v / max) * (H - 24)}px`, minHeight: b.v ? 4 : 0 }} />
                </div>
              ))}
            </div>
            <span className={cx("mt-2 text-[14px] font-black", q.index === current ? "text-brand-ink" : "text-ink-2")}>Q{q.index}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
