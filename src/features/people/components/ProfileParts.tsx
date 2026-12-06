import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { Avatar, Badge, cx, type Tone } from "@/shared/ui";
import type { DirectoryRow } from "../service";
import type { Standout } from "../standout";
import { ThresholdDialog } from "./ThresholdDialog";
import type { Axis } from "@/features/reviews/report";
import { RadarChart, SERIES, SeriesKey } from "@/features/reviews/components/RadarChart";

const statusTone: Record<string, Tone> = { reviewed: "success", missing: "warning", no_reviewer: "danger", excluded: "neutral", not_in_cycle: "neutral" };

/**
 * The first thing HR sees on a profile: this cycle in one card. The score out of 5 and
 * its rating, then three tiles: goals, one-to-ones, and whether the manager has reviewed.
 */
export async function AtAGlance({
  cycleName,
  person,
  goals,
  oneToOnes,
  managerReview,
}: {
  cycleName: string | null;
  person: DirectoryRow;
  goals: { total: number; done: number; onTrack: number; atRisk: number };
  oneToOnes: { met: number; due: number; last: string | null };
  managerReview: { done: boolean; by: string | null };
}) {
  const [t, tr, locale] = await Promise.all([getTranslations("people.glance"), getTranslations("rating"), getLocale()]);
  const c = person.cycle;
  // Stats as plain columns split by thin lines: no boxes inside the card.
  const tile = (label: string, value: React.ReactNode, sub: React.ReactNode, tone?: "good" | "warn") => (
    <div className="min-w-0 border-l-2 border-line pl-3 nth-2:border-l-0 nth-2:pl-0 md:pl-5 md:nth-2:border-l-2 md:nth-2:pl-5">
      <p className="t-small text-ink-3">{label}</p>
      <p className={cx("mt-0.5 text-[15px] leading-tight font-black sm:text-[18px]", tone === "good" ? "text-success" : tone === "warn" ? "text-warning" : "text-ink")}>{value}</p>
      {sub && <p className="t-small mt-0.5 text-ink-3">{sub}</p>}
    </div>
  );
  const goalSub = [goals.onTrack ? t("onTrack", { n: goals.onTrack }) : null, goals.atRisk ? t("atRisk", { n: goals.atRisk }) : null].filter(Boolean).join(", ");
  return (
    <section aria-labelledby="glance" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="glance" className="t-h3">{cycleName ?? t("noCycle")}</h2>
      <div className="mt-4 grid grid-cols-3 gap-x-3 gap-y-4 md:grid-cols-[minmax(0,1.1fr)_repeat(3,minmax(0,1fr))] md:gap-5">
        <div className="col-span-3 md:col-span-1">
          {c.score !== null ? (
            <>
              <p className="flex items-baseline gap-1.5">
                <span className="num text-[40px] leading-none font-black text-ink">{c.score.toFixed(2)}</span>
                <span className="num text-[15px] font-bold text-ink-3">/ 5</span>
              </p>
              <p className="t-body mt-1.5 font-extrabold text-ink-2">{c.newJoiner ? t("newJoiner") : c.rating ? tr(String(c.rating)) : ""}</p>
            </>
          ) : (
            <Badge tone={statusTone[c.status]} dot>{t(`status.${c.status}`)}</Badge>
          )}
        </div>
        {tile(
            t("goals"),
            goals.total ? t("goalsValue", { done: goals.done, total: goals.total }) : "–",
            goalSub,
            goals.total && goals.done === goals.total ? "good" : undefined,
          )}
          {tile(
            t("oneToOnes"),
            t("oneToOnesValue", { met: oneToOnes.met, due: oneToOnes.due }),
            oneToOnes.last ? t("last", { date: fmtDate(oneToOnes.last, locale) }) : t("noneYet"),
            oneToOnes.due - oneToOnes.met >= 3 ? "warn" : undefined,
          )}
          {tile(
            t("managerReview"),
            managerReview.done ? `✓ ${t("done")}` : t("notYet"),
            managerReview.by ? t("by", { name: managerReview.by }) : null,
            managerReview.done ? "good" : "warn",
          )}
      </div>
    </section>
  );
}

/**
 * What stands out, over the company's fixed competencies, from the manager's scores.
 * Strengths: scored 4 or 5. To work on: scored below the cycle's threshold, which HR
 * sets (default 3.5). Each row: name, score, gap to the department, the manager's note.
 */
export async function Standouts({
  reviewed,
  strengths,
  improve,
  department,
  threshold,
}: {
  reviewed: boolean;
  strengths: Standout[];
  improve: Standout[];
  department: string | null;
  threshold: { cycleId: string; cycleName: string; value: number } | null;
}) {
  const [t, tc] = await Promise.all([getTranslations("people.standout"), getTranslations("competency")]);
  const below = threshold?.value ?? 3.5;
  const item = (s: Standout) => (
    <li key={s.code} className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-extrabold text-ink">{tc(s.code)}</p>
        <p className="t-small shrink-0 text-ink-3">
          <span className="num text-[15px] font-black text-ink">{s.manager}</span> / 5
          {s.vsTeam !== null && (
            <span className={cx("num ml-2 font-extrabold", s.vsTeam >= 0.5 ? "text-success" : s.vsTeam <= -0.5 ? "text-warning" : "text-ink-3")} title={t("vsTeam", { dept: department ?? t("theTeam") })}>
              {s.vsTeam > 0 ? "+" : s.vsTeam < 0 ? "−" : "±"}
              {Math.abs(s.vsTeam).toFixed(1)}
            </span>
          )}
        </p>
      </div>
      {s.note && <p className="t-small mt-0.5 text-ink-2">“{s.note}”</p>}
    </li>
  );
  const column = (title: string, rule: React.ReactNode, tone: string, list: Standout[], empty: string) => (
    <div className="rounded-lg p-4 shadow-[inset_0_0_0_2px_var(--color-line)]">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className={cx("t-small font-extrabold", tone)}>{title}</h3>
        <div className="t-small flex items-center gap-1 text-ink-3">{rule}</div>
      </div>
      {list.length ? <ul className="divide-y-2 divide-line">{list.map(item)}</ul> : <p className="t-small text-ink-3">{empty}</p>}
    </div>
  );
  return (
    <section aria-labelledby="standout" className="rounded-xl bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="standout" className="t-h3">{t("title")}</h2>
        {reviewed && <p className="t-small text-ink-3">{t("legend", { dept: department ?? t("theTeam") })}</p>}
      </div>
      {!reviewed ? (
        <p className="t-body mt-3 text-ink-3">{t("waiting")}</p>
      ) : (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {column(t("strengths"), t("strengthRule"), "text-success", strengths, t("noStrengths"))}
          {column(
            t("improve"),
            <>
              {t("improveRule", { value: below.toFixed(1) })}
              {threshold && <ThresholdDialog cycleId={threshold.cycleId} cycleName={threshold.cycleName} value={below} />}
            </>,
            "text-warning",
            improve,
            t("noImprove", { value: below.toFixed(1) }),
          )}
        </div>
      )}
    </section>
  );
}

/**
 * The competency picture for the side column: the radar (manager's score vs the
 * department average) and the five scores underneath.
 */
export async function CompetencyCard({ axes, department }: { axes: Axis[]; department: string | null }) {
  const [t, tc] = await Promise.all([getTranslations("report"), getTranslations("competency")]);
  const shown = axes.map((a) => ({ ...a, self: null }));
  const any = shown.some((a) => a.manager !== null);
  return (
    <section aria-labelledby="comp" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="comp" className="t-h3">{t("titleHr")}</h2>
      {!any ? (
        <p className="t-body mt-3 text-ink-3">{t("nothingYet")}</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <SeriesKey k="manager" label={t("series.managerHr")} />
            <SeriesKey k="team" label={t("series.teamOf", { dept: department ?? "" })} />
          </div>
          <RadarChart axes={shown} compact />
          <table className="w-full text-left">
            <caption className="sr-only">{t("tableCaption")}</caption>
            <thead>
              <tr className="t-small text-ink-3">
                <th className="py-1 font-bold">{t("competency")}</th>
                <th className="py-1 text-right font-bold" style={{ color: SERIES.manager }}>{t("series.managerShort")}</th>
                <th className="py-1 text-right font-bold">{t("series.team")}</th>
              </tr>
            </thead>
            <tbody className="num">
              {axes.map((a) => (
                <tr key={a.code} className="border-t-2 border-line">
                  <td className="py-1.5 text-[13px] font-extrabold">{tc(a.code)}</td>
                  <td className="py-1.5 text-right text-[14px] font-black">{a.manager ?? "–"}</td>
                  <td className="py-1.5 text-right text-[13px] font-bold text-ink-3">{a.team?.toFixed(1) ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

type Node = { id: string; name: string; title: string; active?: boolean };

/** How many report avatars to show before folding the rest behind "+N". */
const SHOW = 12;

/**
 * Who they report to, them, and the people they manage, drawn as a small tree of
 * avatars. Scales to big teams: the first dozen show, the rest fold behind "+N".
 * Every avatar opens that person.
 */
export async function TeamTree({ manager, person, reports }: { manager: Node | null; person: Node; reports: Node[] }) {
  const t = await getTranslations("people.tree");
  const first = (n: string) => n.split(" ")[0];
  const node = (n: Node, size: number, me = false) => {
    const inner = (
      <span className="flex flex-col items-center gap-1 text-center">
        <span className={cx("rounded-full", me ? "shadow-[0_0_0_3px_var(--color-surface),0_0_0_5px_var(--color-brand)]" : "")}>
          <Avatar name={n.name} size={size} />
        </span>
        <span className={cx("block max-w-full truncate leading-tight", me ? "text-[14px] font-black" : "text-[12px] font-bold text-ink-2")}>{me ? n.name : first(n.name)}</span>
        {me && <span className="t-small block text-ink-3">{n.title}</span>}
      </span>
    );
    return me ? (
      <div aria-current="true">{inner}</div>
    ) : (
      <Link href={`/hr/people/${n.id}`} title={`${n.name}, ${n.active === false ? t("left") : n.title}`} className="block rounded-lg p-1 hover:bg-sunken">
        {inner}
      </Link>
    );
  };
  const stem = <span aria-hidden className="mx-auto block h-5 w-0.5 bg-line-strong" />;
  const grid = (list: Node[]) => (
    <ul className="grid grid-cols-4 gap-1">
      {list.map((r) => (
        <li key={r.id} className="min-w-0">{node(r, 36)}</li>
      ))}
    </ul>
  );
  const shown = reports.slice(0, SHOW);
  const rest = reports.slice(SHOW);
  return (
    <section aria-labelledby="tree" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="tree" className="t-h3">{t("title")}</h2>
      <div className="mt-4">
        {manager ? (
          <>
            <div className="mx-auto w-24">{node(manager, 40)}</div>
            {stem}
          </>
        ) : (
          <p className="t-small mb-2 text-center text-ink-3">{t("top")}</p>
        )}
        {node(person, 56, true)}
        {reports.length > 0 && (
          <>
            {stem}
            {/* The branch: one line out to the whole group they manage. */}
            <div className="rounded-xl p-2 shadow-[inset_0_0_0_2px_var(--color-line-strong)]">
              <p className="t-small mb-1.5 text-center text-ink-3">{t("manages", { n: reports.length })}</p>
              {grid(shown)}
              {rest.length > 0 && (
                <details className="group mt-1">
                  <summary className="t-small cursor-pointer list-none rounded-lg py-1.5 text-center font-extrabold text-brand-ink hover:bg-sunken">
                    <span className="group-open:hidden">{t("more", { n: rest.length })}</span>
                    <span className="hidden group-open:inline">{t("less")}</span>
                  </summary>
                  <div className="mt-1">{grid(rest)}</div>
                </details>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
