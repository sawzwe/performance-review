"use client";

import { navStart } from "@/shared/ui/NavProgress";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ScoreOutOf5 } from "./ScoreOutOf5";
import { Avatar, Badge, Checkbox, Input, Select, Table, Td, Th, cx, type Tone } from "@/shared/ui";
import { SENIORITIES } from "@/types/database";
import type { CycleStatus, DirectoryRow } from "../service";

type SortKey = "name" | "tenure" | "score";

/** Months between two YYYY-MM-DD dates. */
function monthsBetween(from: string, to: string) {
  const a = new Date(`${from}T00:00:00Z`);
  const b = new Date(`${to}T00:00:00Z`);
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) - (b.getUTCDate() < a.getUTCDate() ? 1 : 0);
}

const statusTone: Record<CycleStatus, Tone> = { reviewed: "success", missing: "warning", no_reviewer: "danger", excluded: "neutral", not_in_cycle: "neutral" };

/** Column header that sorts the table; announces its sort direction to screen readers. */
function SortHead({ k, sort, onSort, children, numeric }: { k: SortKey; sort: { key: SortKey; dir: 1 | -1 }; onSort: (k: SortKey) => void; children: React.ReactNode; numeric?: boolean }) {
  return (
    <Th numeric={numeric} aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => onSort(k)} className="inline-flex items-center gap-1 font-[inherit] hover:text-ink">
        {children}
        <span aria-hidden className={cx("text-[10px]", sort.key === k ? "text-ink" : "text-ink-3/50")}>{sort.key === k && sort.dir === -1 ? "▼" : "▲"}</span>
      </button>
    </Th>
  );
}

/**
 * Everyone in the company with instant filters. Clicking a row opens the person's profile.
 */
export function PeopleTable({ rows, today, cycleName }: { rows: DirectoryRow[]; today: string; cycleName: string | null }) {
  const t = useTranslations("people");
  const tr = useTranslations("rating");
  const router = useRouter();
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("");
  const [showLeft, setShowLeft] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });

  const departments = useMemo(() => [...new Set(rows.map((r) => r.department).filter(Boolean) as string[])].sort(), [rows]);
  const tenure = (r: DirectoryRow) => monthsBetween(r.hireDate, r.active ? today : (r.endDate ?? today));

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .filter((r) => showLeft || r.active)
      .filter((r) => !needle || [r.name, r.email, r.title, r.department ?? "", r.managerName ?? ""].some((v) => v.toLowerCase().includes(needle)))
      .filter((r) => !dept || r.department === dept)
      .filter((r) => !level || r.seniority === level)
      .filter((r) => !status || r.cycle.status === status)
      .sort((a, b) => {
        const v = sort.key === "name" ? a.name.localeCompare(b.name) : sort.key === "tenure" ? tenure(a) - tenure(b) : (a.cycle.score ?? -1) - (b.cycle.score ?? -1);
        return v * sort.dir || a.name.localeCompare(b.name);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, dept, level, status, showLeft, sort]);

  const fmtTenure = (m: number) => (m < 1 ? t("tenure.new") : m < 12 ? t("tenure.months", { m }) : t("tenure.years", { y: Math.floor(m / 12), m: m % 12 }));
  const sortBy = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key ? ((-s.dir) as 1 | -1) : key === "name" ? 1 : -1 }));
  const clear = () => {
    setQ("");
    setDept("");
    setLevel("");
    setStatus("");
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("filter.search")} aria-label={t("filter.search")} className="h-11 min-h-0 w-[min(100%,280px)]! py-0" />
        <Select value={dept} onChange={(e) => setDept(e.target.value)} aria-label={t("filter.department")} className="h-11 min-h-0 w-auto! py-0">
          <option value="">{t("filter.allDepartments")}</option>
          {departments.map((d) => <option key={d} value={d}>{d}</option>)}
        </Select>
        <Select value={level} onChange={(e) => setLevel(e.target.value)} aria-label={t("filter.level")} className="h-11 min-h-0 w-auto! py-0">
          <option value="">{t("filter.allLevels")}</option>
          {SENIORITIES.map((s) => <option key={s} value={s}>{t(`level.${s}`)}</option>)}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("filter.status")} className="h-11 min-h-0 w-auto! py-0">
          <option value="">{t("filter.anyStatus")}</option>
          {(["reviewed", "missing", "no_reviewer", "excluded", "not_in_cycle"] as const).map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
        </Select>
        <Checkbox label={t("filter.showLeft")} checked={showLeft} onChange={(e) => setShowLeft(e.target.checked)} />
        <p className="t-small ml-auto text-ink-3" aria-live="polite">{t("filter.count", { shown: shown.length, total: rows.filter((r) => showLeft || r.active).length })}</p>
      </div>

      <p className="t-small -mt-1 text-ink-3">{t("scaleNote")}</p>

      {shown.length === 0 ? (
        <div className="rounded-xl bg-surface p-10 text-center shadow-card">
          <p className="t-h3">{t("empty.title")}</p>
          <button type="button" onClick={clear} className="btn btn-soft btn-sm mt-4">{t("empty.clear")}</button>
        </div>
      ) : (
        <Table caption={t("caption")}>
          <thead>
            <tr>
              <SortHead k="name" sort={sort} onSort={sortBy}>{t("col.person")}</SortHead>
              <Th>{t("col.roleLevel")}</Th>
              <Th>{t("col.department")}</Th>
              <SortHead k="tenure" sort={sort} onSort={sortBy}>{t("col.tenure")}</SortHead>
              <Th>{t("col.manager")}</Th>
              <SortHead k="score" sort={sort} onSort={sortBy}>{t("col.result")}</SortHead>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr
                key={r.id}
                tabIndex={0}
                onClick={() => { navStart(); router.push(`/hr/people/${r.id}`); }}
                onKeyDown={(e) => { if (e.key === "Enter") { navStart(); router.push(`/hr/people/${r.id}`); } }}
                className={cx("cursor-pointer transition-colors hover:bg-sunken focus-visible:bg-sunken", !r.active && "opacity-60")}
              >
                <Td>
                  <span className="flex items-center gap-3">
                    <Avatar name={r.name} size={36} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-extrabold whitespace-nowrap">
                        {r.name}
                        {r.appRole === "hr" && <Badge tone="brand">HR</Badge>}
                        {!r.active && <Badge>{t("left")}</Badge>}
                      </span>
                      <span className="t-small block whitespace-nowrap text-ink-3">{r.email}</span>
                    </span>
                  </span>
                </Td>
                <Td className="whitespace-nowrap">
                  {r.title}
                  <span className="t-small block text-ink-3">{t(`level.${r.seniority}`)}</span>
                </Td>
                <Td className="whitespace-nowrap text-ink-2">{r.department ?? "–"}</Td>
                <Td className="whitespace-nowrap text-ink-2" title={r.hireDate}>{fmtTenure(tenure(r))}</Td>
                <Td className="whitespace-nowrap text-ink-2">{r.managerName ?? "–"}{r.reports > 0 && <span className="t-small block text-ink-3">{t("reports", { n: r.reports })}</span>}</Td>
                {/* One result column: this cycle's score out of 5, its label, and the change since last time. */}
                <Td className="whitespace-nowrap">
                  {(() => {
                    const prev = r.past.find((p) => p.cycle !== cycleName && p.score !== null) ?? null;
                    if (r.cycle.score !== null)
                      return (
                        <ScoreOutOf5
                          size="sm"
                          score={r.cycle.score}
                          label={r.cycle.newJoiner ? t("newJoiner") : r.cycle.rating ? tr(String(r.cycle.rating)) : undefined}
                          previous={prev?.score ?? null}
                        />
                      );
                    return (
                      <span className="inline-flex flex-col items-start gap-1">
                        <Badge tone={statusTone[r.cycle.status]} dot>{t(`status.${r.cycle.status}`)}</Badge>
                        {prev?.score != null && <span className="t-small text-ink-3">{t("lastResult", { score: prev.score.toFixed(2) })}</span>}
                      </span>
                    );
                  })()}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
