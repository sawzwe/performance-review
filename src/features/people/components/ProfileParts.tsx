import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { Avatar, Badge, cx, type Tone } from "@/shared/ui";
import type { DirectoryRow } from "../service";
import type { Standout } from "../standout";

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
  const tile = (label: string, value: React.ReactNode, sub: React.ReactNode, tone?: "good" | "warn") => (
    <div className="rounded-lg bg-sunken px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
      <p className="t-small text-ink-3">{label}</p>
      <p className={cx("mt-0.5 text-[18px] leading-tight font-black", tone === "good" ? "text-success" : tone === "warn" ? "text-warning" : "text-ink")}>{value}</p>
      {sub && <p className="t-small mt-0.5 text-ink-3">{sub}</p>}
    </div>
  );
  const goalSub = [goals.onTrack ? t("onTrack", { n: goals.onTrack }) : null, goals.atRisk ? t("atRisk", { n: goals.atRisk }) : null].filter(Boolean).join(", ");
  return (
    <section aria-labelledby="glance" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="glance" className="t-h3">{cycleName ?? t("noCycle")}</h2>
      <div className="mt-4 grid items-center gap-5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)]">
        <div>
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
        <div className="grid gap-2 sm:grid-cols-3">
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
      </div>
    </section>
  );
}

/** The manager's words behind the number. Only the manager's review counts, so only it is shown. */
export async function ManagerSaid({ comment, managerName }: { comment: string | null; managerName: string | null }) {
  const t = await getTranslations("people.said");
  return (
    <section aria-labelledby="said" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="said" className="t-h3">{managerName ? t("titleNamed", { name: managerName }) : t("title")}</h2>
      {comment ? (
        <blockquote className="t-body mt-3 border-l-4 border-brand pl-4 text-[17px] leading-relaxed text-ink">“{comment}”</blockquote>
      ) : (
        <p className="t-body mt-3 text-ink-3">{t("noManager")}</p>
      )}
    </section>
  );
}

/**
 * What stands out, over the company's fixed competencies: strengths on one side and what
 * to work on on the other, each with the manager's note and the department average.
 * Things to work on carry learning suggestions from the company's catalogue.
 */
export async function Standouts({
  reviewed,
  strengths,
  improve,
  nextStep,
  department,
}: {
  reviewed: boolean;
  strengths: Standout[];
  improve: Standout[];
  nextStep: boolean;
  department: string | null;
}) {
  const [t, tc] = await Promise.all([getTranslations("people.standout"), getTranslations("competency")]);
  const vs = (s: Standout) =>
    s.vsTeam === null ? null : (
      <span className={cx("num font-extrabold", s.vsTeam >= 0.5 ? "text-success" : s.vsTeam <= -0.5 ? "text-warning" : "text-ink-3")}>
        {t(s.vsTeam > 0 ? "above" : s.vsTeam < 0 ? "below" : "level", { diff: Math.abs(s.vsTeam).toFixed(1), dept: department ?? t("theTeam") })}
      </span>
    );
  const item = (s: Standout, learn: boolean) => (
    <li key={s.code} className="rounded-lg bg-sunken p-4 shadow-[inset_0_0_0_2px_var(--color-line)]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="text-[15px] font-extrabold text-ink">{tc(s.code)}</p>
        <p className="t-small text-ink-2">
          <span className="num text-[15px] font-black text-ink">{s.manager}</span> / 5
        </p>
      </div>
      <p className="t-small mt-0.5">{vs(s)}</p>
      {s.note && <p className="t-body mt-2 text-ink-2">“{s.note}”</p>}
      {learn && s.learning.length > 0 && (
        <div className="mt-3">
          <p className="t-small font-bold text-ink-3">{t("learn")}</p>
          <ul className="mt-1 space-y-1">
            {s.learning.map((l) => (
              <li key={l.title} className="t-small flex items-baseline gap-2 text-ink-2">
                <span aria-hidden className="text-brand-ink">▸</span>
                <span>
                  <span className="font-bold text-ink">{l.title}</span> {t("format", { format: l.format, minutes: l.minutes })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
  return (
    <section aria-labelledby="standout" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="standout" className="t-h3">{t("title")}</h2>
      <p className="t-small mt-1 text-ink-3">{t("intro")}</p>
      {!reviewed ? (
        <p className="t-body mt-4 text-ink-3">{t("waiting")}</p>
      ) : (
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <div>
            <h3 className="t-small mb-2 flex items-center gap-2 font-extrabold text-success">
              <span aria-hidden>↑</span>
              {t("strengths")}
            </h3>
            {strengths.length ? <ul className="space-y-2">{strengths.map((s) => item(s, false))}</ul> : <p className="t-body text-ink-3">{t("noStrengths")}</p>}
          </div>
          <div>
            <h3 className="t-small mb-2 flex items-center gap-2 font-extrabold text-warning">
              <span aria-hidden>→</span>
              {nextStep ? t("nextStep") : t("improve")}
            </h3>
            {improve.length ? <ul className="space-y-2">{improve.map((s) => item(s, true))}</ul> : <p className="t-body text-ink-3">{t("noImprove")}</p>}
          </div>
        </div>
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
