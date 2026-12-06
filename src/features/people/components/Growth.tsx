"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cx } from "@/shared/ui";
import type { GrowthPoint } from "../service";

/*
 * How one person's result has moved over the years: a line of their published results
 * (time on x, so a mid-year sits between two annual reviews), the company average as a
 * dashed neutral line for context, and this cycle's score so far as a hollow point.
 * Rating bands (Meets / Exceeds / Outstanding) are faint reference lines so a move from
 * one band to the next is visible. The table below holds the same numbers.
 * Colours: the person in #3b6fd8 (4.6:1 on white), the average in ink-3, dashed.
 */
const PERSON = "#3b6fd8";
const AVG = "var(--color-ink-3)";
const PAD = { l: 40, r: 44, t: 18, b: 34 };

function shortName(cycle: string, mid: (y: string) => string) {
  const annual = cycle.match(/^Annual Review (\d{4})$/);
  if (annual) return annual[1];
  const m = cycle.match(/^Mid-Year Review (\d{4})$/);
  if (m) return mid(m[1]);
  return cycle;
}

const day = (d: string) => new Date(`${d}T00:00:00Z`).getTime();

export function Growth({ points, firstName }: { points: GrowthPoint[]; firstName: string }) {
  const t = useTranslations("people.growth");
  const tr = useTranslations("rating");
  const locale = useLocale();
  const [hover, setHover] = useState<number | null>(null);
  // Draw at the real width so text stays readable on a phone (no viewBox shrinking).
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = W < 480 ? 210 : 250;
  const fmt = (n: number) => n.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const published = points.filter((p) => !p.current);
  if (points.length === 0) {
    return (
      <section aria-labelledby="growth" className="rounded-xl bg-surface p-5 shadow-card">
        <h2 id="growth" className="t-h3">{t("title")}</h2>
        <p className="t-body mt-3 text-ink-3">{t("none", { name: firstName })}</p>
      </section>
    );
  }

  // Scales. y is zoomed to the data (in half-point steps) so a 0.2 move is visible;
  // the axis is labelled, and the bands say what each level means.
  const all = points.flatMap((p) => [p.score, p.company ?? p.score]);
  const lo = Math.max(1, Math.floor((Math.min(...all) - 0.25) * 2) / 2);
  const hi = Math.min(5, Math.ceil((Math.max(...all) + 0.25) * 2) / 2);
  const t0 = day(points[0].end);
  const t1 = day(points[points.length - 1].end);
  const x = (p: GrowthPoint, i: number) =>
    points.length === 1 ? (PAD.l + W - PAD.r) / 2 : t1 === t0 ? PAD.l + (i / (points.length - 1)) * (W - PAD.l - PAD.r) : PAD.l + ((day(p.end) - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + ((hi - v) / (hi - lo)) * (H - PAD.t - PAD.b);
  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += 0.5) ticks.push(Math.round(v * 10) / 10);
  const bands = [2.5, 3.5, 4.5].filter((b) => b > lo && b < hi);

  const line = (pts: GrowthPoint[], key: "score" | "company") =>
    pts
      .filter((p) => p[key] !== null)
      .map((p) => `${x(p, points.indexOf(p)).toFixed(1)},${y(p[key] as number).toFixed(1)}`)
      .join(" ");
  const current = points.find((p) => p.current);
  const lastPublished = published[published.length - 1];

  // Headline: first published result to the latest score.
  const first = points[0];
  const last = points[points.length - 1];
  const change = Math.round((last.score - first.score) * 100) / 100;

  // x labels: skip one that would collide with its right-hand neighbour (the newest always shows).
  const showLabel = new Set<number>();
  {
    let lastX = Infinity;
    for (let i = points.length - 1; i >= 0; i--) {
      const px = x(points[i], i);
      if (lastX - px >= 52 || hover === i) {
        showLabel.add(i);
        lastX = px;
      }
    }
  }

  const hp = hover !== null ? points[hover] : null;
  const name = (p: GrowthPoint) => shortName(p.cycle, (yr) => t("mid", { year: yr }));

  return (
    <section aria-labelledby="growth" className="rounded-xl bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="growth" className="t-h3">{t("title")}</h2>
        {points.length > 1 && (
          <p className="t-small text-ink-2">
            {t("headline", { from: name(first), a: fmt(first.score), b: fmt(last.score) })}{" "}
            <span className={cx("num font-extrabold", change > 0.04 ? "text-success" : change < -0.04 ? "text-danger" : "text-ink-3")}>
              ({change > 0 ? "+" : change < 0 ? "−" : "±"}{fmt(Math.abs(change))})
            </span>
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1" aria-hidden>
        <span className="t-small inline-flex items-center gap-1.5 text-ink-2">
          <svg width="18" height="10"><line x1="0" y1="5" x2="18" y2="5" stroke={PERSON} strokeWidth="2" /><circle cx="9" cy="5" r="3.5" fill={PERSON} /></svg>
          {firstName}
        </span>
        <span className="t-small inline-flex items-center gap-1.5 text-ink-2">
          <svg width="18" height="4"><line x1="0" y1="2" x2="18" y2="2" stroke={AVG} strokeWidth="2" strokeDasharray="4 3" /></svg>
          {t("company")}
        </span>
        {current && (
          <span className="t-small inline-flex items-center gap-1.5 text-ink-2">
            <svg width="12" height="12"><circle cx="6" cy="6" r="4" fill="var(--color-surface)" stroke={PERSON} strokeWidth="2" /></svg>
            {t("soFar")}
          </span>
        )}
      </div>

      <div ref={box} className="relative mt-2">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block w-full" role="img" aria-label={t("aria", { name: firstName })} onMouseLeave={() => setHover(null)}>
          {/* grid + y labels */}
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth={1} />
              <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fontWeight="700" fill="var(--color-ink-3)" className="num">{v.toFixed(1)}</text>
            </g>
          ))}
          {/* rating bands: where the next level starts */}
          {bands.map((b) => {
            // Put the band's name where no point sits: try right/left, above/below the line.
            const label = tr(String(b + 0.5));
            const w = label.length * 5.6;
            const marks = points.flatMap((p, i) => [[x(p, i), y(p.score)], ...(p.company !== null ? [[x(p, i), y(p.company)]] : [])]);
            const spots = [
              { x: W - PAD.r - 4, y: y(b) - 5, anchor: "end" as const },
              { x: W - PAD.r - 4, y: y(b) + 13, anchor: "end" as const },
              { x: PAD.l + 4, y: y(b) - 5, anchor: "start" as const },
              { x: PAD.l + 4, y: y(b) + 13, anchor: "start" as const },
            ];
            const clear = (sp: (typeof spots)[number]) => {
              const x0 = sp.anchor === "end" ? sp.x - w : sp.x;
              return !marks.some(([mx, my]) => mx > x0 - 8 && mx < x0 + w + 8 && my > sp.y - 16 && my < sp.y + 8);
            };
            const sp = spots.find(clear);
            return (
              <g key={b}>
                <line x1={PAD.l} x2={W - PAD.r} y1={y(b)} y2={y(b)} stroke="var(--color-line-strong)" strokeWidth={1} strokeDasharray="2 4" />
                {sp && (
                  <text x={sp.x} y={sp.y} textAnchor={sp.anchor} fontSize="10" fontWeight="700" fill="var(--color-ink-3)" stroke="var(--color-surface)" strokeWidth={4} paintOrder="stroke">{label}</text>
                )}
              </g>
            );
          })}
          {/* x labels */}
          {points.map((p, i) => showLabel.has(i) && (
            <text key={p.cycle} x={x(p, i)} y={H - 10} textAnchor="middle" fontSize="11" fontWeight={hover === i ? 800 : 700} fill={hover === i ? "var(--color-ink)" : "var(--color-ink-3)"}>
              {name(p)}
            </text>
          ))}
          {/* crosshair */}
          {hp && <line x1={x(hp, hover!)} x2={x(hp, hover!)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-line-strong)" strokeWidth={1} />}
          {/* company average */}
          <polyline points={line(published, "company")} fill="none" stroke={AVG} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" />
          {/* the person: solid through published results, dashed to this cycle's score so far */}
          <polyline points={line(published, "score")} fill="none" stroke={PERSON} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {current && lastPublished && (
            <line x1={x(lastPublished, points.indexOf(lastPublished))} y1={y(lastPublished.score)} x2={x(current, points.indexOf(current))} y2={y(current.score)} stroke={PERSON} strokeWidth={2} strokeDasharray="4 4" />
          )}
          {points.map((p, i) => (
            <circle key={p.cycle} cx={x(p, i)} cy={y(p.score)} r={hover === i ? 6 : 4.5} fill={p.current ? "var(--color-surface)" : PERSON} stroke={p.current ? PERSON : "var(--color-surface)"} strokeWidth={2} />
          ))}
          {/* direct label on the latest point only */}
          <text x={x(last, points.length - 1) + 9} y={y(last.score) + 4} fontSize="12" fontWeight="900" fill="var(--color-ink)" className="num">{fmt(last.score)}</text>
          {/* hit areas, wider than the marks */}
          {points.map((p, i) => {
            const prev = i === 0 ? PAD.l : (x(points[i - 1], i - 1) + x(p, i)) / 2;
            const next = i === points.length - 1 ? W - PAD.r : (x(p, i) + x(points[i + 1], i + 1)) / 2;
            return <rect key={p.cycle} x={prev} y={0} width={Math.max(1, next - prev)} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />;
          })}
        </svg>
        {hp && (
          <div
            className="pointer-events-none absolute top-1 z-10 w-max max-w-64 -translate-x-1/2 rounded-lg bg-surface px-3 py-2 shadow-pop"
            style={{ left: `${Math.min(85, Math.max(15, (x(hp, hover!) / W) * 100))}%` }}
          >
            <p className="t-small font-extrabold text-ink">{hp.cycle}{hp.current ? ` (${t("soFarShort")})` : ""}</p>
            <p className="t-small text-ink-2">
              <span className="num font-black text-ink">{fmt(hp.score)}</span> / 5{hp.rating ? `, ${tr(String(hp.rating))}` : ""}
            </p>
            {hp.company !== null && <p className="t-small text-ink-3">{t("companyValue", { v: fmt(hp.company) })}</p>}
          </div>
        )}
      </div>

      {/* The same numbers as a table, newest first */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left">
          <caption className="sr-only">{t("tableCaption", { name: firstName })}</caption>
          <thead>
            <tr className="t-small text-ink-3">
              <th className="py-1.5 font-bold">{t("col.cycle")}</th>
              <th className="py-1.5 text-right font-bold whitespace-nowrap">{t("col.score")}</th>
              <th className="py-1.5 pl-4 font-bold">{t("col.rating")}</th>
              <th className="py-1.5 pl-2 text-right font-bold">{t("col.change")}</th>
              <th className="hidden py-1.5 text-right font-bold sm:table-cell">{t("col.company")}</th>
            </tr>
          </thead>
          <tbody>
            {[...points].reverse().map((p) => {
              const i = points.indexOf(p);
              const before = i > 0 ? points[i - 1] : null;
              const d = before ? Math.round((p.score - before.score) * 100) / 100 : null;
              return (
                <tr key={p.cycle} className={cx("border-t-2 border-line", hover === i && "bg-sunken")} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  <td className="py-2 text-[14px] font-extrabold">
                    {p.cycle}
                    {p.current && <span className="t-small ml-2 font-bold text-ink-3">{t("soFarShort")}</span>}
                  </td>
                  <td className="num py-2 text-right text-[15px] font-black">{fmt(p.score)}</td>
                  <td className="t-small py-2 pl-4 text-ink-2">{p.rating ? tr(String(p.rating)) : "–"}</td>
                  <td className={cx("num py-2 text-right text-[13px] font-extrabold", d === null ? "text-ink-3" : d > 0.04 ? "text-success" : d < -0.04 ? "text-danger" : "text-ink-3")}>
                    {d === null ? "–" : `${d > 0.04 ? "↑" : d < -0.04 ? "↓" : "→"} ${fmt(Math.abs(d))}`}
                  </td>
                  <td className="num hidden py-2 text-right text-[13px] font-bold text-ink-3 sm:table-cell">{p.company !== null ? fmt(p.company) : "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
