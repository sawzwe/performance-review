"use client";

import { useTranslations } from "next-intl";
import { cx } from "@/shared/ui";
import type { ReviewFormData } from "../service";


/**
 * Potential (manager only): Low / Medium / High, rated next to the evidence: past
 * results, this year's goals, learning, and what peers see. It doesn't change the score;
 * it places the person on HR's 9-box and is discussed in calibration.
 */
export function PotentialPicker({ evidence, value, disabled }: { evidence: NonNullable<ReviewFormData["evidence"]>; value: number | null; disabled: boolean }) {
  const t = useTranslations("form.potential");
  const short = (cycle: string) => {
    const a = /^Annual Review (\d{4})$/.exec(cycle);
    const m = /^Mid-Year Review (\d{4})$/.exec(cycle);
    return a ? a[1] : m ? t("mid", { year: m[1] }) : cycle;
  };
  const h = evidence.history;
  const change = h.length > 1 ? Math.round((h[h.length - 1].score - h[0].score) * 100) / 100 : null;
  const fact = (label: string, body: React.ReactNode) => (
    <div className="min-w-0">
      <dt className="t-small text-ink-3">{label}</dt>
      <dd className="t-small mt-0.5 font-bold text-ink">{body}</dd>
    </div>
  );
  return (
    <section className="rounded-xl bg-surface p-5 shadow-card" aria-labelledby="potential">
      <h2 id="potential" className="t-h3">{t("title")}</h2>
      <p className="t-small mt-1 text-ink-3">{t("intro")}</p>

      {/* The evidence, so the call is made on facts */}
      <dl className="mt-4 grid gap-4 rounded-lg bg-sunken p-4 shadow-[inset_0_0_0_2px_var(--color-line)] sm:grid-cols-2">
        {fact(
          t("history"),
          h.length ? (
            <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {h.map((r) => (
                <span key={r.cycle} className="num whitespace-nowrap">
                  <span className="font-semibold text-ink-3">{short(r.cycle)}</span> {r.score.toFixed(2)}
                </span>
              ))}
              {change !== null && (
                <span className={cx("num whitespace-nowrap", change > 0.04 ? "text-success" : change < -0.04 ? "text-danger" : "text-ink-3")}>
                  {change > 0.04 ? t("up", { n: change.toFixed(2) }) : change < -0.04 ? t("down", { n: Math.abs(change).toFixed(2) }) : t("flat")}
                </span>
              )}
            </span>
          ) : (
            <span className="font-semibold text-ink-3">{t("noHistory")}</span>
          ),
        )}
        {fact(
          t("goals"),
          <>
            {t("goalsDone", { done: evidence.goals.done, total: evidence.goals.total })}
            {evidence.goals.stretch && <span className="block font-semibold text-ink-2">{t(evidence.goals.stretch === "done" ? "stretchDone" : "stretchTaken")}</span>}
            {evidence.goals.crossTeam > 0 && <span className="block font-semibold text-ink-2">{t("crossTeam", { n: evidence.goals.crossTeam })}</span>}
          </>,
        )}
        {fact(
          t("learning"),
          evidence.learning.self === null && evidence.learning.peers === null ? (
            <span className="font-semibold text-ink-3">{t("noAnswers")}</span>
          ) : (
            <>
              {evidence.learning.self !== null && <span className="block">{t("learningSelf", { n: evidence.learning.self })}</span>}
              {evidence.learning.peers !== null && <span className="block">{t("learningPeers", { n: evidence.learning.peers.toFixed(1) })}</span>}
            </>
          ),
        )}
        {fact(t("peers"), evidence.peers !== null ? t("peersAvg", { n: evidence.peers.toFixed(1) }) : <span className="font-semibold text-ink-3">{t("noPeers")}</span>)}
      </dl>

      <fieldset disabled={disabled} className="mt-4">
        <legend className="sr-only">{t("title")}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {[1, 2, 3].map((v) => (
            <label key={v} className="cursor-pointer">
              <input type="radio" name="potential" value={v} defaultChecked={value === v} className="peer sr-only" />
              <span className="block h-full rounded-lg p-4 shadow-[inset_0_0_0_2px_var(--color-line)] transition-shadow peer-checked:bg-brand-soft peer-checked:shadow-[inset_0_0_0_3px_var(--color-brand)] peer-focus-visible:outline-3 peer-focus-visible:outline-info/50 hover:shadow-[inset_0_0_0_2px_var(--color-line-strong)]">
                <span className="block text-[15px] font-extrabold">{t(`level.${v}.name`)}</span>
                <span className="t-small mt-1 block text-ink-2">{t(`level.${v}.meaning`)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="t-small mt-3 text-ink-3">{t("fair")}</p>
    </section>
  );
}
