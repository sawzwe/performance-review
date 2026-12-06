import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { avatarOf } from "@/shared/ui";
import { BOXES, GOAL_CUTS, PERF_CUTS, bandsOf, goalBand, perfBand, toneOf, type Box } from "../zones";
import type { Placed } from "../service";

/*
 * The 9-box: performance (final score) across, goals done up. Each box is a link that
 * filters the list beside it; each person is an initials circle placed by their actual
 * score and share of goals done. Box colour: green where score and goals agree it's
 * going well, red where both say it isn't, amber where they disagree (check), and
 * neutral in the middle. A picked person gets a brand ring; someone with no goals yet
 * has a dashed outline.
 */

const W = 640, H = 420;
const pad = { l: 52, r: 12, t: 12, b: 46 };
const X0 = 1, X1 = 5; // score
const x = (s: number) => pad.l + ((s - X0) / (X1 - X0)) * (W - pad.l - pad.r);
const y = (d: number) => pad.t + (1 - d) * (H - pad.t - pad.b);
const PERF_EDGES = [X0, PERF_CUTS[0], PERF_CUTS[1], X1];
const GOAL_EDGES = [0, GOAL_CUTS[0], GOAL_CUTS[1], 1];
const R = 12;
const FILL = { good: "var(--color-success-soft)", neutral: "var(--color-sunken)", check: "var(--color-warning-soft)", bad: "var(--color-danger-soft)" } as const;
const INK = { good: "var(--color-success)", neutral: "var(--color-ink-2)", check: "var(--color-warning)", bad: "var(--color-danger)" } as const;

/** Small deterministic offset so people with the same numbers don't hide each other. */
function jitter(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { dx: ((h % 9) - 4) * 2.4, dy: (((h >> 4) % 9) - 4) * 2.4 };
}

export async function RatingScatter({ people, box, person, hrefFor }: { people: Placed[]; box: Box | null; person: string | null; hrefFor: (p: { box?: Box | null; person?: string | null }) => string }) {
  const t = await getTranslations("dash.box");
  const count = (b: Box) => people.filter((p) => p.box === b).length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t("aria", { n: people.length })}>
      {/* The nine boxes */}
      {BOXES.map((b) => {
        const { perf, goals } = bandsOf(b);
        const bx = x(PERF_EDGES[perf]), bw = x(PERF_EDGES[perf + 1]) - bx;
        const by = y(GOAL_EDGES[goals + 1]), bh = y(GOAL_EDGES[goals]) - by;
        const tone = toneOf(b);
        const on = box === b;
        return (
          <Link key={b} href={hrefFor({ box: on ? null : b, person: null })} scroll={false}>
            <title>{t(`${b}.meaning`)}</title>
            <rect x={bx + 2} y={by + 2} width={bw - 4} height={bh - 4} rx={10} fill={FILL[tone]} opacity={box && !on ? 0.4 : 1} stroke={on ? "var(--color-ink)" : "none"} strokeWidth={2} />
            <text x={bx + 12} y={by + 22} fontSize="12.5" fontWeight="900" fill={INK[tone]} opacity={box && !on ? 0.5 : 1}>
              {t(`${b}.name`)} <tspan fill="var(--color-ink-3)" fontWeight="800">{count(b)}</tspan>
            </text>
          </Link>
        );
      })}
      {/* Axes */}
      {[1, 2.5, 3.5, 5].map((s) => (
        <text key={s} x={x(s)} y={H - pad.b + 17} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--color-ink-3)">{s}</text>
      ))}
      {[0, 1 / 3, 2 / 3, 1].map((d) => (
        <text key={d} x={pad.l - 8} y={y(d) + 4} textAnchor="end" fontSize="12" fontWeight="700" fill="var(--color-ink-3)">{Math.round(d * 100)}%</text>
      ))}
      <text x={(pad.l + W - pad.r) / 2} y={H - 6} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="var(--color-ink-2)">{t("xAxis")}</text>
      <text transform={`translate(13 ${(pad.t + H - pad.b) / 2}) rotate(-90)`} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="var(--color-ink-2)">{t("yAxis")}</text>
      {/* People */}
      {people.map((p) => {
        const j = jitter(p.id);
        // Place each person inside their box, keeping clear of the box's label at the top:
        // across by score within the band, up by share of goals within the band.
        const share = p.goals.share ?? 0.5; // no goals: middle row
        const score = Math.min(5, Math.max(1, p.score));
        const pb = perfBand(score), gb = goalBand(p.goals.share);
        const left = x(PERF_EDGES[pb]) + R + 6, right = x(PERF_EDGES[pb + 1]) - R - 6;
        const top = y(GOAL_EDGES[gb + 1]) + 34, bottom = y(GOAL_EDGES[gb]) - R - 6;
        const tx = (score - PERF_EDGES[pb]) / (PERF_EDGES[pb + 1] - PERF_EDGES[pb]);
        const ty = Math.min(1, Math.max(0, (share - GOAL_EDGES[gb]) / (GOAL_EDGES[gb + 1] - GOAL_EDGES[gb])));
        const cx = Math.min(right, Math.max(left, left + tx * (right - left) + j.dx));
        const cy = Math.min(bottom, Math.max(top, bottom - ty * (bottom - top) + j.dy));
        const dim = box !== null && p.box !== box;
        const picked = person === p.id;
        const av = avatarOf(p.name);
        return (
          <Link key={p.id} href={hrefFor({ box, person: picked ? null : p.id })} scroll={false}>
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
