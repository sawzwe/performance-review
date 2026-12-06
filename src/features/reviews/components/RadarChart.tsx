import { getTranslations } from "next-intl/server";
import type { Axis } from "../report";
import { SERIES_COLORS } from "../colors";

/*
 * Self vs manager on each competency, with the department average as a dashed line.
 * Colours: self #3b6fd8, manager #e8681f (validated for colour-blind separation);
 * the team line is neutral and dashed so it reads as context, not a third person.
 */
export const SERIES = SERIES_COLORS;

const SIZE = 340;
const C = SIZE / 2;

/**
 * `compact`: for a narrow side column (~300px). Same picture, drawn with a smaller web
 * and bigger type (in viewBox units) so labels stay ~11px once scaled down; long
 * competency names wrap onto two lines.
 */
export async function RadarChart({ axes, compact }: { axes: Axis[]; compact?: boolean }) {
  const R = compact ? 118 : 112;
  const font = compact ? 22 : 14;
  const t = await getTranslations("report");
  const tc = await getTranslations("competency");
  const n = axes.length;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, v: number) => [C + Math.cos(angle(i)) * (R * v) / 5, C + Math.sin(angle(i)) * (R * v) / 5] as const;
  const poly = (key: "self" | "manager" | "team" | "peer") => {
    if (axes.some((a) => a[key] === null || a[key] === undefined)) return null;
    return axes.map((a, i) => pt(i, a[key]!).join(",")).join(" ");
  };
  const series = (["team", "peer", "self", "manager"] as const).map((k) => ({ k, points: poly(k) })).filter((s) => s.points);

  return (
    <figure className="m-0">
      <svg viewBox={compact ? "-100 -6 575 336" : `-100 -14 ${SIZE + 200} ${SIZE + 28}`} className="mx-auto w-full max-w-[520px]" role="img" aria-label={t("radarAria")}>
        {/* Rings at 1-5 */}
        {[1, 2, 3, 4, 5].map((v) => (
          <polygon key={v} points={axes.map((_, i) => pt(i, v).join(",")).join(" ")} fill="none" stroke="var(--color-line)" strokeWidth={v === 5 ? 1.5 : 1} />
        ))}
        {axes.map((_, i) => {
          const [x, y] = pt(i, 5);
          return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="var(--color-line)" />;
        })}
        {[1, 3, 5].map((v) => (
          <text key={v} x={C + 4} y={C - (R * v) / 5 + 4} fontSize={compact ? 17 : 10} fontWeight="700" fill="var(--color-ink-3)">{v}</text>
        ))}
        {/* Series */}
        {series.map(({ k, points }) => (
          <polygon
            key={k}
            points={points!}
            fill={k === "team" ? "none" : SERIES[k]}
            fillOpacity={k === "team" ? 0 : 0.12}
            stroke={SERIES[k]}
            strokeWidth={compact ? 3 : 2}
            strokeDasharray={k === "team" ? (compact ? "8 6" : "5 4") : undefined}
            strokeLinejoin="round"
          />
        ))}
        {series.filter((s) => s.k !== "team").map(({ k }) =>
          axes.map((a, i) => {
            const [x, y] = pt(i, a[k]!);
            return (
              <circle key={`${k}${i}`} cx={x} cy={y} r={compact ? 7 : 4.5} fill={SERIES[k]} stroke="var(--color-surface)" strokeWidth={compact ? 3 : 2}>
                <title>{`${tc(a.code)}: ${t(`series.${k}`)} ${a[k]}`}</title>
              </circle>
            );
          }),
        )}
        {/* Axis labels (compact: wrap two-word names onto two lines) */}
        {axes.map((a, i) => {
          const [x, y] = pt(i, compact ? 6.3 : 6.1);
          const anchor = Math.abs(x - C) < 8 ? "middle" : x > C ? "start" : "end";
          const name = tc(a.code);
          const words = name.split(" ");
          const lines = compact && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [name];
          const top = y + font * 0.3 - (y < C - 8 ? (lines.length - 1) * font : 0);
          return (
            <text key={a.code} x={x} y={top} textAnchor={anchor} fontSize={font} fontWeight="800" fill="var(--color-ink-2)">
              {lines.map((l, j) => (
                <tspan key={j} x={x} dy={j === 0 ? 0 : font * 1.1}>{l}</tspan>
              ))}
            </text>
          );
        })}
      </svg>
    </figure>
  );
}

/** Legend swatch: the dashed team line is drawn as a dashed line, not a colour block. */
export function SeriesKey({ k, label }: { k: "self" | "manager" | "team" | "peer"; label: string }) {
  return (
    <span className="t-small inline-flex items-center gap-1.5 text-ink-2">
      {k === "team" ? (
        <svg width="18" height="4" aria-hidden><line x1="0" y1="2" x2="18" y2="2" stroke={SERIES.team} strokeWidth="2" strokeDasharray="4 3" /></svg>
      ) : (
        <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: SERIES[k] }} />
      )}
      {label}
    </span>
  );
}
