import { getTranslations } from "next-intl/server";
import type { Distribution } from "@/features/fairness/engine";

/*
 * Rating spread as a bell: one column per rating, Poor on the left to Excellent on the
 * right, height = share of ranked people. The guide curve (10/20/40/20/10) is a dashed
 * smooth line over the columns: a reference, never enforced. One series, one hue; the
 * guide is ink and dashed so it reads as context, not a second group.
 */
const W = 440, H = 250;
const pad = { l: 34, r: 10, t: 26, b: 40 };

export async function RatingSpread({ distribution }: { distribution: Distribution[] }) {
  const t = await getTranslations("dash.spread");
  const tr = await getTranslations("rating");
  const cols = [...distribution].sort((a, b) => a.rating - b.rating); // 1 (Poor) .. 5 (Excellent)
  const top = Math.max(0.5, ...cols.map((d) => Math.max(d.share, d.guideShare)));
  const yMax = Math.ceil(top * 10) / 10;
  const band = (W - pad.l - pad.r) / cols.length;
  const cx = (i: number) => pad.l + band * i + band / 2;
  const y = (v: number) => pad.t + (1 - v / yMax) * (H - pad.t - pad.b);
  const barW = Math.min(56, band * 0.62);
  const ticks = Array.from({ length: Math.round(yMax / 0.1) + 1 }, (_, i) => Math.round(i * 10) / 100).filter((v, i) => i % 2 === 0);

  // Smooth guide line through the guide shares (Catmull-Rom to Bezier).
  const pts = cols.map((d, i) => [cx(i), y(d.guideShare)] as const);
  const curve = pts
    .map((p, i) => {
      if (i === 0) return `M${p[0]},${p[1]}`;
      const p0 = pts[i - 2] ?? pts[i - 1], p1 = pts[i - 1], p2 = p, p3 = pts[i + 1] ?? p;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      return `C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
    })
    .join(" ");

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={cols.map((d) => t("tooltip", { count: d.count, pct: Math.round(d.share * 100), guide: Math.round(d.guideShare * 100) })).join(". ")}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-line)" />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fontWeight="700" fill="var(--color-ink-3)">{Math.round(v * 100)}%</text>
          </g>
        ))}
        {cols.map((d, i) => {
          return (
            <g key={d.rating}>
              <title>{`${tr(String(d.rating))}: ${t("tooltip", { count: d.count, pct: Math.round(d.share * 100), guide: Math.round(d.guideShare * 100) })}`}</title>
              <rect x={cx(i) - band / 2} y={pad.t} width={band} height={H - pad.t - pad.b} fill="transparent" />
              {d.share > 0 && <path d={`M${cx(i) - barW / 2},${y(0)} V${y(d.share) + 4} Q${cx(i) - barW / 2},${y(d.share)} ${cx(i) - barW / 2 + 4},${y(d.share)} H${cx(i) + barW / 2 - 4} Q${cx(i) + barW / 2},${y(d.share)} ${cx(i) + barW / 2},${y(d.share) + 4} V${y(0)} Z`} fill="var(--color-brand)" />}
              <text x={cx(i)} y={y(d.share) - 7} textAnchor="middle" fontSize="12.5" fontWeight="900" fill="var(--color-ink)">
                {Math.round(d.share * 100)}%<tspan fontSize="11" fontWeight="700" fill="var(--color-ink-3)"> ({d.count})</tspan>
              </text>
              <text x={cx(i)} y={H - pad.b + 18} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--color-ink-2)">{tr(String(d.rating))}</text>
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="var(--color-line-strong)" strokeWidth={2} />
        <path d={curve} fill="none" stroke="var(--color-ink)" strokeWidth={2} strokeDasharray="6 5" strokeLinecap="round" />
        {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={3} fill="var(--color-ink)" />)}
      </svg>
      <figcaption className="t-small mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-3">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block h-3 w-3 rounded-[3px] bg-brand" />{t("share")}</span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="20" height="6" aria-hidden><line x1="0" y1="3" x2="20" y2="3" stroke="var(--color-ink)" strokeWidth="2" strokeDasharray="5 4" /></svg>
          {t("guideShort")}
        </span>
      </figcaption>
    </figure>
  );
}
