"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Avatar, Select, cx } from "@/shared/ui";

type Row = {
  id: string;
  person: { id: string; name: string; title: string; department: string | null };
  self: number | null;
  manager: number | null;
  peer: number | null;
  peers: number;
  total: number | null;
};

/*
 * Colour: one diverging scale centred on 3 (Good). Red below, neutral at 3, green above,
 * three steps each way. Empty (no answer) is plain grey and shows "–", never 0.
 * Text stays ink; the number is always printed, so colour is never the only signal.
 */
function tone(v: number) {
  if (v >= 4.25) return "bg-[#bfe8cf]";
  if (v >= 3.75) return "bg-[#d5f0df]";
  if (v >= 3.25) return "bg-[#e9f7ee]";
  if (v > 2.75) return "bg-sunken";
  if (v > 2.25) return "bg-[#fde9e6]";
  if (v > 1.75) return "bg-[#f9d3cd]";
  return "bg-[#f3b9b0]";
}

function Cell({ v, extra, strong }: { v: number | null; extra?: string; strong?: boolean }) {
  return (
    <td className="p-1">
      <div className={cx("num flex h-10 items-center justify-center rounded-md text-[14px]", v === null ? "text-ink-3" : tone(v), strong ? "font-black shadow-[inset_0_0_0_2px_var(--color-line-strong)]" : "font-bold")}>
        {v === null ? "–" : v.toFixed(2).replace(/\.?0+$/, "")}
        {extra && v !== null && <span className="t-small ml-1 font-bold text-ink-3">{extra}</span>}
      </div>
    </td>
  );
}

/**
 * Heatmap, per reviewee: the average competency score each source gave (reviewee,
 * manager, peers) and the average of the sources that answered. Spot gaps fast, e.g.
 * a 5 from themself and a 2.4 from their manager is a conversation to have.
 */
export function Heatmap({ rows, departments }: { rows: Row[]; departments: string[] }) {
  const t = useTranslations("heatmap");
  const [dept, setDept] = useState("");
  const shown = useMemo(() => rows.filter((r) => !dept || r.person.department === dept), [rows, dept]);
  return (
    <section aria-labelledby="heatmap" className="rounded-xl bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="heatmap" className="t-h3">{t("title")}</h2>
          <p className="t-small mt-0.5 max-w-2xl text-ink-3">{t("intro")}</p>
        </div>
        <Select value={dept} onChange={(e) => setDept(e.target.value)} aria-label={t("department")} className="h-11 min-h-0 w-auto! py-0">
          <option value="">{t("allDepartments")}</option>
          {departments.map((d) => <option key={d} value={d}>{d}</option>)}
        </Select>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-hidden>
        <span className="t-small mr-1 text-ink-3">{t("legend")}</span>
        {[1.5, 2, 2.5, 3, 3.5, 4, 4.5].map((v) => (
          <span key={v} className={cx("num t-small rounded px-1.5 py-0.5 font-bold", tone(v))}>{v}</span>
        ))}
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[620px] text-left">
          <caption className="sr-only">{t("title")}</caption>
          <thead>
            <tr className="t-small text-ink-3">
              <th className="px-1 py-1.5 font-bold">{t("col.reviewee")} <span className="num ml-1 rounded-full bg-sunken px-2 py-0.5">{shown.length}</span></th>
              <th className="w-[17%] px-1 py-1.5 text-center font-bold">{t("col.self")}</th>
              <th className="w-[17%] px-1 py-1.5 text-center font-bold">{t("col.manager")}</th>
              <th className="w-[17%] px-1 py-1.5 text-center font-bold">{t("col.peer")}</th>
              <th className="w-[17%] px-1 py-1.5 text-center font-bold">{t("col.total")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <td className="px-1 py-1">
                  <Link href={`/hr/people/${r.id}`} className="flex items-center gap-2.5 hover:underline">
                    <Avatar name={r.person.name} size={28} />
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-extrabold">{r.person.name}</span>
                      <span className="t-small block truncate text-ink-3">{r.person.department ?? r.person.title}</span>
                    </span>
                  </Link>
                </td>
                <Cell v={r.self} />
                <Cell v={r.manager} />
                <Cell v={r.peer} extra={r.peers ? `×${r.peers}` : undefined} />
                <Cell v={r.total} strong />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
