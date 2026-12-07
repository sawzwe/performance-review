"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Avatar, cx } from "@/shared/ui";
import { SERIES_COLORS } from "../colors";
import { perception, type CompareRow, type Source } from "../compare";

/** Score chip: green from 3.5 (Great), amber from 2.5 (Good), red below. Empty = not answered. */
function Chip({ v }: { v: number | null }) {
  if (v === null) return <span className="t-small text-ink-3">–</span>;
  const tone = v >= 3.5 ? "bg-success-soft text-success" : v >= 2.5 ? "bg-warning-soft text-warning" : "bg-danger-soft text-danger";
  return <span className={cx("num inline-block min-w-12 rounded-md px-2 py-0.5 text-center text-[14px] font-black", tone)}>{Number.isInteger(v) ? v : v.toFixed(2)}</span>;
}

const ORDER: Source[] = ["manager", "peer", "self"];

/**
 * Scores comparison (one row per competency: average, reviewee, manager, peers) and
 * responses comparison (each answer as a plain word, with who gave it). HR can hide
 * names, e.g. when sharing the screen. Self and peer scores are context: only the
 * manager's count in the final score.
 */
export function ScoresComparison({ rows, peers, showNames }: { rows: CompareRow[]; peers: { answered: number; assigned: number }; showNames: boolean }) {
  const t = useTranslations("compare");
  const tc = useTranslations("competency");
  const tr = useTranslations("rating");
  const [hide, setHide] = useState(!showNames);
  const p = perception(rows);
  const any = rows.some((r) => r.answers.length);
  const head = (key: Source | "average", color?: string) => (
    <th className="py-1.5 text-center font-bold" style={color ? { color } : undefined}>
      {t(`col.${key}`)}
    </th>
  );

  return (
    <section aria-labelledby="compare" className="rounded-xl bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="compare" className="t-h3">{t("title")}</h2>
        {showNames && any && (
          <label className="t-small flex cursor-pointer items-center gap-2 font-bold text-ink-2">
            <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
            {t("hideNames")}
          </label>
        )}
      </div>
      <p className="t-small mt-1 text-ink-3">{t("note", { answered: peers.answered, assigned: peers.assigned })}</p>

      {!any ? (
        <p className="t-body mt-4 text-ink-3">{t("none")}</p>
      ) : (
        <>
          {p && (
            <p className={cx("t-body mt-3 rounded-lg px-4 py-2.5 font-bold", p.kind === "match" ? "bg-sunken text-ink-2" : "bg-info-soft text-info")}>
              {t(`perception.${p.kind}`, { self: p.self.toFixed(2), others: p.others.toFixed(2) })}
            </p>
          )}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[460px] text-left">
              <caption className="sr-only">{t("title")}</caption>
              <thead>
                <tr className="t-small text-ink-3">
                  <th className="py-1.5 font-bold">{t("col.topic")}</th>
                  {head("average")}
                  {head("self", SERIES_COLORS.self)}
                  {head("manager", SERIES_COLORS.manager)}
                  {head("peer", SERIES_COLORS.peer)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.code} className="border-t-2 border-line">
                    <td className="py-2 text-[14px] font-extrabold">{tc(r.code)}</td>
                    <td className="py-2 text-center"><Chip v={r.average} /></td>
                    <td className="py-2 text-center"><Chip v={r.self} /></td>
                    <td className="py-2 text-center"><Chip v={r.manager} /></td>
                    <td className="py-2 text-center">
                      <Chip v={r.peer} />
                      {r.peers > 0 && <span className="t-small ml-1 text-ink-3">×{r.peers}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="t-small mt-6 mb-2 font-extrabold text-ink-2">{t("responses")}</h3>
          <div className="divide-y-2 divide-line">
            {rows.map((r) => {
              // Group the answers by score, highest first: "Great: Daniel, Mali".
              const scores = [...new Set(r.answers.map((a) => a.score))].sort((a, b) => b - a);
              return (
                <div key={r.code} className="grid gap-2 py-3 sm:grid-cols-[180px_minmax(0,1fr)]">
                  <p className="text-[14px] font-extrabold">{tc(r.code)}</p>
                  <ul className="space-y-1.5">
                    {scores.map((s) => (
                      <li key={s} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="t-small inline-block w-24 shrink-0 rounded-md px-2 py-0.5 text-center font-extrabold shadow-[inset_0_0_0_2px_var(--color-line)]">{tr(String(s))}</span>
                        {r.answers
                          .filter((a) => a.score === s)
                          .sort((a, b) => ORDER.indexOf(a.source) - ORDER.indexOf(b.source))
                          .map((a, i) => (
                            <span key={i} className="t-small inline-flex items-center gap-1.5 text-ink-2">
                              {hide ? (
                                <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: SERIES_COLORS[a.source] }} />
                              ) : (
                                <Avatar name={a.name} size={22} />
                              )}
                              <span className="font-bold text-ink">{hide ? t(`who.${a.source}`) : a.name.split(" ")[0]}</span>
                              {!hide && <span className="text-ink-3">({t(`who.${a.source}`)})</span>}
                            </span>
                          ))}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
