import { getTranslations } from "next-intl/server";
import type { Quarter } from "../service";

/** Average check-in mood (1–5) per quarter. One series, so no legend; each point is labelled. */
export async function MoodTrend({ quarters, current, selected }: { quarters: Quarter[]; current: number; selected?: number | null }) {
  const t = await getTranslations("dash.mood");
  const W = 320;
  const H = 150;
  const pad = { l: 24, r: 16, t: 20, b: 26 };
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / 3;
  const y = (v: number) => pad.t + ((5 - v) * (H - pad.t - pad.b)) / 4;
  const pts = quarters.map((q, i) => ({ q, i, v: q.mood })).filter((p) => p.v !== null) as { q: Quarter; i: number; v: number }[];
  const path = pts.map((p, k) => `${k ? "L" : "M"}${x(p.i)},${y(p.v)}`).join(" ");
  return (
    <section className="rounded-xl bg-surface p-5 shadow-card">
      <h2 className="t-h3">{t("title")}</h2>
      <p className="t-small mt-0.5 text-ink-3">{t("hint")}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label={pts.map((p) => t("aria", { q: p.q.index, v: p.v.toFixed(1), n: p.q.checkIns })).join(". ")}>
        {[1, 3, 5].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth={v === 3 ? 1.5 : 1} strokeDasharray={v === 3 ? "4 4" : undefined} />
            <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fontWeight="700" fill="var(--color-ink-3)">{v}</text>
          </g>
        ))}
        <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p) => (
          <g key={p.i}>
            <title>{t("aria", { q: p.q.index, v: p.v.toFixed(1), n: p.q.checkIns })}</title>
            <circle cx={x(p.i)} cy={y(p.v)} r={9} fill="transparent" />
            <circle cx={x(p.i)} cy={y(p.v)} r={selected === p.q.index ? 7 : 5} fill={selected && selected !== p.q.index ? "var(--color-line-strong)" : "var(--color-brand)"} stroke="var(--color-surface)" strokeWidth={2} />
            <text x={x(p.i)} y={y(p.v) - 10} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--color-ink)">{p.v.toFixed(1)}</text>
          </g>
        ))}
        {quarters.map((q, i) => (
          <text key={q.index} x={x(i)} y={H - 6} textAnchor="middle" fontSize="13" fontWeight="900" fill={q.index === current ? "var(--color-brand-ink)" : "var(--color-ink-2)"}>Q{q.index}</text>
        ))}
      </svg>
    </section>
  );
}
