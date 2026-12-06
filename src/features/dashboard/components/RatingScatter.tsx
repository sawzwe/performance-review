import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { avatarOf } from "@/shared/ui";
import { BOXES, PERF_CUTS, bandsOf, toneOf, type Box } from "../zones";
import type { Placed } from "../service";

/*
 * The 9-box: performance (final score) across, potential (the manager's Low / Medium /
 * High) up. Each box is a link that filters the list beside it; each person is an
 * initials circle inside their box, lowest score first. Box colour: green going well,
 * neutral in the middle, amber for high potential held back, red needs help.
 * A picked person gets a brand ring.
 */

const W = 640, H = 420;
const pad = { l: 74, r: 12, t: 12, b: 46 };
const X0 = 1, X1 = 5; // score
const x = (s: number) => pad.l + ((s - X0) / (X1 - X0)) * (W - pad.l - pad.r);
const y = (d: number) => pad.t + (1 - d) * (H - pad.t - pad.b);
const PERF_EDGES = [X0, PERF_CUTS[0], PERF_CUTS[1], X1];
const ROW_EDGES = [0, 1 / 3, 2 / 3, 1]; // potential rows: Low, Medium, High
const R = 12;
const FILL = { good: "var(--color-success-soft)", neutral: "var(--color-sunken)", check: "var(--color-warning-soft)", bad: "var(--color-danger-soft)" } as const;
const INK = { good: "var(--color-success)", neutral: "var(--color-ink-2)", check: "var(--color-warning)", bad: "var(--color-danger)" } as const;

export async function RatingScatter({ people, box, person, hrefFor }: { people: Placed[]; box: Box | null; person: string | null; hrefFor: (p: { box?: Box | null; person?: string | null }) => string }) {
  const t = await getTranslations("dash.box");
  const count = (b: Box) => people.filter((p) => p.box === b).length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t("aria", { n: people.length })}>
      {/* The nine boxes */}
      {BOXES.map((b) => {
        const { perf, potential } = bandsOf(b);
        const bx = x(PERF_EDGES[perf]), bw = x(PERF_EDGES[perf + 1]) - bx;
        const by = y(ROW_EDGES[potential + 1]), bh = y(ROW_EDGES[potential]) - by;
        const tone = toneOf(b);
        const on = box === b;
        return (
          <Link key={b} href={hrefFor({ box: on ? null : b, person: null })} scroll={false}>
            <title>{on ? t("clickToClear") : t(`${b}.meaning`)}</title>
            <rect x={bx + 2} y={by + 2} width={bw - 4} height={bh - 4} rx={10} fill={FILL[tone]} opacity={box && !on ? 0.4 : 1} stroke={on ? "var(--color-ink)" : "none"} strokeWidth={2} />
            <text x={bx + 12} y={by + 22} fontSize="12.5" fontWeight="900" fill={INK[tone]} opacity={box && !on ? 0.5 : 1}>
              {t(`${b}.name`)} <tspan fill="var(--color-ink-3)" fontWeight="800">{count(b)}</tspan>
            </text>
            {/* The picked box shows an ✕: click it again to show everyone. */}
            {on && (
              <g aria-hidden>
                <circle cx={bx + bw - 18} cy={by + 18} r={9} fill="var(--color-ink)" />
                <text x={bx + bw - 18} y={by + 22} textAnchor="middle" fontSize="11" fontWeight="900" fill="white">✕</text>
              </g>
            )}
          </Link>
        );
      })}
      {/* Axes */}
      {[1, 2.5, 3.5, 5].map((s) => (
        <text key={s} x={x(s)} y={H - pad.b + 17} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--color-ink-3)">{s}</text>
      ))}
      {[1, 2, 3].map((v) => (
        <text key={v} x={pad.l - 8} y={y((v - 0.5) / 3) + 4} textAnchor="end" fontSize="12" fontWeight="700" fill="var(--color-ink-3)">{t(`potential.${v}`)}</text>
      ))}
      <text x={(pad.l + W - pad.r) / 2} y={H - 6} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="var(--color-ink-2)">{t("xAxis")}</text>
      <text transform={`translate(13 ${(pad.t + H - pad.b) / 2}) rotate(-90)`} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="var(--color-ink-2)">{t("yAxis")}</text>
      {/* People: inside their box, lowest score on the left, wrapping to new rows.
          If a box is too full to show everyone, the last spot says "+N". */}
      {BOXES.flatMap((b) => {
        const { perf, potential } = bandsOf(b);
        const inBox = people.filter((p) => p.box === b).sort((p, q) => p.score - q.score || p.name.localeCompare(q.name));
        if (!inBox.length) return [];
        const left = x(PERF_EDGES[perf]) + 12 + R, right = x(PERF_EDGES[perf + 1]) - 12 - R;
        const top = y(ROW_EDGES[potential + 1]) + 34 + R, bottom = y(ROW_EDGES[potential]) - 8 - R;
        const step = 2 * R + 5;
        const perRow = Math.max(1, Math.floor((right - left) / step) + 1);
        const rows = Math.max(1, Math.floor((bottom - top) / step) + 1);
        const room = perRow * rows;
        const shown = inBox.length > room ? inBox.slice(inBox.length - (room - 1)) : inBox; // keep the highest scores
        const hidden = inBox.length - shown.length;
        const at = (i: number) => ({ cx: left + (i % perRow) * step, cy: top + Math.floor(i / perRow) * step });
        const items = shown.map((p, i) => {
          const { cx, cy } = at(i + (hidden ? 1 : 0));
          const dim = box !== null && p.box !== box;
          const picked = person === p.id;
          const av = avatarOf(p.name);
          return (
            <Link key={p.id} href={hrefFor({ box, person: picked ? null : p.id })} scroll={false}>
              <title>{t("dot", { name: p.name, score: p.score.toFixed(2), potential: t(`potential.${p.potential}`) })}</title>
              <g opacity={dim ? 0.18 : 1}>
                <circle cx={cx} cy={cy} r={picked ? 13 : R - 1} fill={av.colour} stroke={picked ? "var(--color-brand)" : "var(--color-surface)"} strokeWidth={picked ? 3.5 : 2} />
                <text x={cx} y={cy + 3.5} textAnchor="middle" fontSize="9.5" fontWeight="900" fill="var(--color-ink)">{av.initials}</text>
              </g>
            </Link>
          );
        });
        if (hidden) {
          const { cx, cy } = at(0);
          items.unshift(
            <Link key={`${b}-more`} href={hrefFor({ box: b, person: null })} scroll={false}>
              <title>{t("more", { n: hidden })}</title>
              <circle cx={cx} cy={cy} r={R - 1} fill="var(--color-surface)" stroke="var(--color-line-strong)" strokeWidth={2} />
              <text x={cx} y={cy + 3.5} textAnchor="middle" fontSize="9.5" fontWeight="900" fill="var(--color-ink-2)">+{hidden}</text>
            </Link>,
          );
        }
        return items;
      })}
    </svg>
  );
}
