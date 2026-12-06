import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { avatarOf } from "@/shared/ui";
import type { Zone } from "../zones";
import type { Placed } from "../service";

/*
 * Rating vs delivery grid. One avatar (initials) per person; the shaded zones carry the
 * meaning. Picking a zone dims the others; a picked person gets a brand ring. Someone
 * with no goals yet has a dashed outline.
 */

// The plot area runs a little past 1–5 and 0–100% so dots on the edges stay inside the frame.
const X0 = 0.85, X1 = 5.15;
const Y0 = -0.07, Y1 = 1.07;
const W = 640, H = 380;
const pad = { l: 48, r: 16, t: 12, b: 40 };
const x = (s: number) => pad.l + ((s - X0) / (X1 - X0)) * (W - pad.l - pad.r);
const y = (d: number) => pad.t + ((Y1 - d) / (Y1 - Y0)) * (H - pad.t - pad.b);
/** Zone edges at 1/5 and 0%/100% extend to the frame. */
const sx = (v: number) => (v <= 1 ? X0 : v >= 5 ? X1 : v);
const sy = (v: number) => (v <= 0 ? Y0 : v >= 1 ? Y1 : v);
const R = 12; // avatar radius incl. ring
const clampX = (v: number) => Math.min(x(X1) - R, Math.max(x(X0) + R, v));
const clampY = (v: number) => Math.min(y(Y0) - R, Math.max(y(Y1) + R, v));

// Shaded regions (score from-to, delivery from-to) for each zone.
const REGIONS: { zone: Zone; s: [number, number]; d: [number, number]; fill: string }[] = [
  { zone: "over", s: [3.5, 5], d: [0.75, 1], fill: "var(--color-success-soft)" },
  { zone: "check", s: [3.5, 5], d: [0, 0.5], fill: "var(--color-warning-soft)" },
  { zone: "check", s: [1, 2.5], d: [0.75, 1], fill: "var(--color-warning-soft)" },
  { zone: "under", s: [1, 2.5], d: [0, 0.75], fill: "var(--color-danger-soft)" },
  { zone: "under", s: [2.5, 3.5], d: [0, 0.5], fill: "var(--color-danger-soft)" },
];

/** Small deterministic offset so people with the same numbers don't hide each other. */
function jitter(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { dx: ((h % 9) - 4) * 2.4, dy: (((h >> 4) % 9) - 4) * 2.4 };
}

export async function RatingScatter({ people, zone, person, hrefFor }: { people: Placed[]; zone: Zone | null; person: string | null; hrefFor: (p: { zone?: Zone | null; person?: string | null }) => string }) {
  const t = await getTranslations("dash.scatter");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t("aria", { n: people.length })}>
      {/* Zones */}
      {REGIONS.map((r, i) => (
        <rect key={i} x={x(sx(r.s[0]))} y={y(sy(r.d[1]))} width={x(sx(r.s[1])) - x(sx(r.s[0]))} height={y(sy(r.d[0])) - y(sy(r.d[1]))} fill={r.fill} opacity={zone && zone !== r.zone ? 0.35 : 1} />
      ))}
      {/* Guide lines at the cut-offs */}
      {[2.5, 3.5].map((s) => <line key={s} x1={x(s)} x2={x(s)} y1={y(Y1)} y2={y(Y0)} stroke="var(--color-line-strong)" strokeDasharray="4 4" />)}
      {[0.5, 0.75].map((d) => <line key={d} x1={x(X0)} x2={x(X1)} y1={y(d)} y2={y(d)} stroke="var(--color-line-strong)" strokeDasharray="4 4" />)}
      {/* Axes */}
      <line x1={x(X0)} x2={x(X1)} y1={y(Y0)} y2={y(Y0)} stroke="var(--color-line-strong)" strokeWidth={2} />
      <line x1={x(X0)} x2={x(X0)} y1={y(Y1)} y2={y(Y0)} stroke="var(--color-line-strong)" strokeWidth={2} />
      {[1, 2, 2.5, 3, 3.5, 4, 5].map((s) => (
        <text key={s} x={x(s)} y={H - pad.b + 18} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--color-ink-3)">{s}</text>
      ))}
      {[0, 0.5, 0.75, 1].map((d) => (
        <text key={d} x={pad.l - 8} y={y(d) + 4} textAnchor="end" fontSize="12" fontWeight="700" fill="var(--color-ink-3)">{Math.round(d * 100)}%</text>
      ))}
      <text x={(pad.l + W - pad.r) / 2} y={H - 4} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--color-ink-2)">{t("xAxis")}</text>
      <text transform={`translate(12 ${(pad.t + H - pad.b) / 2}) rotate(-90)`} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--color-ink-2)">{t("yAxis")}</text>
      {/* Zone labels */}
      <text x={x(X1) - 8} y={y(Y1) + 18} textAnchor="end" fontSize="13" fontWeight="900" fill="var(--color-success)">{t("label.over")}</text>
      <text x={x(X1) - 8} y={y(Y0) - 10} textAnchor="end" fontSize="13" fontWeight="900" fill="var(--color-warning)">{t("label.checkHigh")}</text>
      <text x={x(X0) + 8} y={y(Y1) + 18} fontSize="13" fontWeight="900" fill="var(--color-warning)">{t("label.checkLow")}</text>
      <text x={x(X0) + 8} y={y(Y0) - 10} fontSize="13" fontWeight="900" fill="var(--color-danger)">{t("label.under")}</text>
      {/* People */}
      {people.map((p) => {
        const j = jitter(p.id);
        const cx = clampX(x(Math.min(5, Math.max(1, p.score))) + j.dx);
        const cy = clampY(y(p.goals.share ?? 0) + j.dy);
        const dim = zone !== null && p.zone !== zone;
        const picked = person === p.id;
        const av = avatarOf(p.name);
        return (
          <Link key={p.id} href={hrefFor({ zone: zone ?? null, person: picked ? null : p.id })} scroll={false}>
            <title>{t("dot", { name: p.name, score: p.score.toFixed(2), done: p.goals.done, total: p.goals.total })}</title>
            <g opacity={dim ? 0.18 : 1}>
              <circle cx={cx} cy={cy} r={picked ? 13 : 11} fill={av.colour} stroke={picked ? "var(--color-brand)" : p.goals.share === null ? "var(--color-ink-3)" : "var(--color-surface)"} strokeWidth={picked ? 3.5 : 2} strokeDasharray={p.goals.share === null && !picked ? "3 2" : undefined} />
              <text x={cx} y={cy + 3.5} textAnchor="middle" fontSize="9.5" fontWeight="900" fill="var(--color-ink)">{av.initials}</text>
            </g>
          </Link>
        );
      })}
    </svg>
  );
}
