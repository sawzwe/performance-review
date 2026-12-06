"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Avatar, Checkbox, cx } from "@/shared/ui";
import { PendingContext, SubmitButton, useFormAction } from "@/shared/ui/forms";
import { remindReviewsAction } from "../actions";
import type { Count } from "../insights";

type Row = {
  id: string;
  person: { id: string; name: string; title: string; department: string | null };
  self: Count | null;
  manager: Count | null;
  peer: Count | null;
  upward: Count | null;
  done: number;
  total: number;
  pct: number;
  remindedAt: string | null;
};

/** A small progress ring: the share of a person's reviews that are sent. */
function Ring({ pct }: { pct: number }) {
  const r = 7;
  const c = 2 * Math.PI * r;
  const color = pct === 100 ? "var(--color-success)" : pct >= 50 ? "var(--color-info)" : "var(--color-warning)";
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden className="shrink-0 -rotate-90">
      <circle cx="10" cy="10" r={r} fill="none" stroke="var(--color-line)" strokeWidth="3" />
      <circle cx="10" cy="10" r={r} fill="none" stroke={color} strokeWidth="3" strokeDasharray={`${(pct / 100) * c} ${c}`} strokeLinecap="round" />
    </svg>
  );
}

/**
 * Participation, per reviewer: of the reviews each person owes (their self review, the
 * people they manage, the teammates they peer-review), how many are sent. HR ticks
 * people and sends one reminder; "everyone not done" is one tick away.
 */
export function Participation({ cycleId, open, rows, totals }: { cycleId: string; open: boolean; rows: Row[]; totals: Count & { self: Count; manager: Count; peer: Count; upward: Count; pct: number } }) {
  const t = useTranslations("participation");
  const locale = useLocale();
  const { state, onSubmit, pending } = useFormAction(remindReviewsAction);
  const [onlyOpen, setOnlyOpen] = useState(true);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  // After a reminder goes out, clear the ticks (adjust state when the result changes).
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state?.ok) setPicked(new Set());
  }
  const shown = useMemo(() => rows.filter((r) => !onlyOpen || r.done < r.total), [rows, onlyOpen]);
  const notDone = rows.filter((r) => r.done < r.total);
  const toggle = (id: string) => setPicked((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const cell = (c: Count | null) =>
    c === null ? <span className="text-ink-3">–</span> : <span className={cx("num font-bold", c.done === c.total ? "text-ink-3" : "text-ink")}>{t("of", { done: c.done, total: c.total })}</span>;
  const fmt = (d: string) => new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short" }).format(new Date(d));

  return (
    <section aria-labelledby="participation" className="rounded-xl bg-surface p-5 shadow-card">
      <PendingContext.Provider value={pending}>
        <form onSubmit={onSubmit}>
          <input type="hidden" name="cycleId" value={cycleId} />
          {[...picked].map((id) => <input key={id} type="hidden" name="employeeId" value={id} />)}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="participation" className="t-h3">{t("title")}</h2>
              <p className="t-small mt-0.5 text-ink-3">{t("intro")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Checkbox label={t("onlyOpen", { n: notDone.length })} checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />
              {open && (
                <>
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => setPicked(new Set(notDone.map((r) => r.id)))} disabled={!notDone.length}>
                    {t("pickAll", { n: notDone.length })}
                  </button>
                  <SubmitButton size="sm" disabled={!picked.size}>{t("remind", { n: picked.size })}</SubmitButton>
                </>
              )}
            </div>
          </div>
          {state?.error && <p role="alert" className="t-small mt-3 rounded-lg bg-danger-soft px-4 py-2 text-danger">{state.error}</p>}
          {state?.ok && <p role="status" className="t-small mt-3 rounded-lg bg-success-soft px-4 py-2 text-success">{state.message}</p>}

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <caption className="sr-only">{t("title")}</caption>
              <thead>
                <tr className="t-small text-ink-3">
                  {open && <th className="w-8 py-1.5"><span className="sr-only">{t("pick")}</span></th>}
                  <th className="py-1.5 font-bold">{t("col.reviewer")} <span className="num ml-1 rounded-full bg-sunken px-2 py-0.5">{rows.length}</span></th>
                  <th className="py-1.5 font-bold">{t("col.self")}</th>
                  <th className="py-1.5 font-bold">{t("col.manager")}</th>
                  <th className="py-1.5 font-bold">{t("col.peer")}</th>
                  <th className="py-1.5 font-bold">{t("col.upward")}</th>
                  <th className="py-1.5 font-bold">{t("col.total")}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-t-2 border-line">
                    {open && (
                      <td className="py-2">
                        {r.done < r.total && (
                          <input type="checkbox" aria-label={t("pickOne", { name: r.person.name })} checked={picked.has(r.id)} onChange={() => toggle(r.id)} className="h-4 w-4 accent-[var(--color-brand)]" />
                        )}
                      </td>
                    )}
                    <td className="py-2">
                      <Link href={`/hr/people/${r.id}`} className="flex items-center gap-2.5 hover:underline">
                        <Avatar name={r.person.name} size={28} />
                        <span className="min-w-0">
                          <span className="block text-[14px] font-extrabold">{r.person.name}</span>
                          {r.remindedAt && <span className="t-small block text-ink-3">{t("reminded", { date: fmt(r.remindedAt) })}</span>}
                        </span>
                      </Link>
                    </td>
                    <td className="t-small py-2">{cell(r.self)}</td>
                    <td className="t-small py-2">{cell(r.manager)}</td>
                    <td className="t-small py-2">{cell(r.peer)}</td>
                    <td className="t-small py-2">{cell(r.upward)}</td>
                    <td className="py-2">
                      <span className="flex items-center gap-2">
                        <Ring pct={r.pct} />
                        <span className="num text-[14px] font-black">{r.pct}%</span>
                        <span className="t-small text-ink-3">{t("of", { done: r.done, total: r.total })}</span>
                      </span>
                    </td>
                  </tr>
                ))}
                {!shown.length && (
                  <tr className="border-t-2 border-line">
                    <td colSpan={7} className="t-body py-6 text-center text-ink-3">{t("allDone")}</td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line-strong font-extrabold">
                  {open && <td />}
                  <td className="py-2 text-[14px]">{t("total")}</td>
                  <td className="t-small py-2">{cell(totals.self)}</td>
                  <td className="t-small py-2">{cell(totals.manager)}</td>
                  <td className="t-small py-2">{cell(totals.peer)}</td>
                  <td className="t-small py-2">{cell(totals.upward)}</td>
                  <td className="py-2">
                    <span className="flex items-center gap-2">
                      <Ring pct={totals.pct} />
                      <span className="num text-[14px] font-black">{totals.pct}%</span>
                      <span className="t-small text-ink-3">{t("of", { done: totals.done, total: totals.total })}</span>
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </form>
      </PendingContext.Provider>
    </section>
  );
}
