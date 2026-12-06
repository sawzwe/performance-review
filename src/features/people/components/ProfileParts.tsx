import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { Avatar, Badge, cx, type Tone } from "@/shared/ui";
import { ScoreOutOf5 } from "./ScoreOutOf5";
import type { DirectoryRow } from "../service";

const statusTone: Record<string, Tone> = { reviewed: "success", missing: "warning", no_reviewer: "danger", excluded: "neutral", not_in_cycle: "neutral" };

/**
 * The first thing HR sees on a profile: this cycle in one card. The score out of 5 with
 * its change since the last result, then the three things that explain it.
 */
export async function AtAGlance({
  cycle,
  person,
  previous,
  oneToOnes,
  selfStatus,
  managerStatus,
}: {
  cycle: { name: string; status: string } | null;
  person: DirectoryRow;
  previous: { cycle: string; score: number | null } | null;
  oneToOnes: { met: number; due: number };
  selfStatus: string | null;
  managerStatus: string | null;
}) {
  const [t, tr] = await Promise.all([getTranslations("people.glance"), getTranslations("rating")]);
  const c = person.cycle;
  const reviewState = (s: string | null) => (s === "submitted" ? "in" : s === "draft" ? "draft" : "none");
  const tile = (label: string, value: React.ReactNode, tone?: "good" | "warn") => (
    <div className="rounded-lg bg-sunken px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
      <p className="t-small text-ink-3">{label}</p>
      <div className={cx("mt-0.5 text-[17px] leading-tight font-black", tone === "good" ? "text-success" : tone === "warn" ? "text-warning" : "text-ink")}>{value}</div>
    </div>
  );
  // Reviews: two short lines (manager first: it's the one that counts).
  const reviewLine = (who: "manager" | "self", s: string | null) => (
    <span className={cx("t-small block font-bold", reviewState(s) === "in" ? "text-success" : "text-ink-3")}>
      {reviewState(s) === "in" ? "✓" : "–"} {t(`review.${who}`)}
    </span>
  );
  return (
    <section aria-labelledby="glance" className="rounded-xl bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="glance" className="t-h3">{cycle?.name ?? t("noCycle")}</h2>
        {cycle && <Badge tone={cycle.status === "published" ? "success" : "neutral"} dot>{t(cycle.status === "published" ? "published" : "provisional")}</Badge>}
      </div>
      <div className="mt-4 grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div>
          {c.score !== null ? (
            <ScoreOutOf5
              size="lg"
              score={c.score}
              label={c.newJoiner ? t("newJoiner") : c.rating ? tr(String(c.rating)) : undefined}
              previous={previous?.score ?? null}
              previousLabel={previous ? t("since", { cycle: previous.cycle }) : undefined}
            />
          ) : (
            <Badge tone={statusTone[c.status]} dot>{t(`status.${c.status}`)}</Badge>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {tile(t("goals"), c.goalsTotal ? t("goalsValue", { done: c.goalsDone, total: c.goalsTotal }) : "–", c.goalsTotal && c.goalsDone === c.goalsTotal ? "good" : undefined)}
          {tile(t("oneToOnes"), t("oneToOnesValue", { met: oneToOnes.met, due: oneToOnes.due }), oneToOnes.due - oneToOnes.met >= 3 ? "warn" : undefined)}
          {tile(t("reviews"), <>{reviewLine("manager", managerStatus)}{reviewLine("self", selfStatus)}</>)}
        </div>
      </div>
    </section>
  );
}

/** The words behind the number: what the manager wrote and what the person wrote. */
export async function WhatWasSaid({ manager, managerName, self, name }: { manager: string | null; managerName: string | null; self: string | null; name: string }) {
  const t = await getTranslations("people.said");
  const first = name.split(" ")[0];
  const quote = (who: string, text: string | null, empty: string, counts: boolean) => (
    <figure className="m-0 rounded-lg bg-sunken p-4 shadow-[inset_0_0_0_2px_var(--color-line)]">
      <figcaption className="t-small flex flex-wrap items-center gap-2 font-bold text-ink-2">
        {who}
        <Badge tone={counts ? "info" : "neutral"}>{t(counts ? "counts" : "context")}</Badge>
      </figcaption>
      {text ? <blockquote className="t-body mt-2 text-ink">“{text}”</blockquote> : <p className="t-body mt-2 text-ink-3">{empty}</p>}
    </figure>
  );
  return (
    <section aria-labelledby="said" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="said" className="t-h3">{t("title")}</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {quote(managerName ?? t("theManager"), manager, t("noManager"), true)}
        {quote(first, self, t("noSelf", { name: first }), false)}
      </div>
    </section>
  );
}

type Node = { id: string; name: string; title: string; active?: boolean };

/** Who they report to, them, and who reports to them: a small org tree. Every box opens that person. */
export async function TeamTree({ manager, person, reports }: { manager: Node | null; person: Node; reports: Node[] }) {
  const t = await getTranslations("people.tree");
  const box = (n: Node, me = false) => {
    const inner = (
      <span className={cx("flex items-center gap-2.5 rounded-lg px-3 py-2.5", me ? "bg-brand-soft shadow-[inset_0_0_0_2px_var(--color-brand)]" : "bg-surface shadow-[inset_0_0_0_2px_var(--color-line)] hover:shadow-[inset_0_0_0_2px_var(--color-line-strong)]")}>
        <Avatar name={n.name} size={30} />
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-extrabold">{n.name}</span>
          <span className="t-small block truncate text-ink-3">{n.active === false ? t("left") : n.title}</span>
        </span>
      </span>
    );
    return me ? <div aria-current="true">{inner}</div> : <Link href={`/hr/people/${n.id}`} className="block">{inner}</Link>;
  };
  const line = <span aria-hidden className="mx-auto block h-4 w-0.5 bg-line-strong" />;
  return (
    <section aria-labelledby="tree" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="tree" className="t-h3">{t("title")}</h2>
      <div className="mt-4">
        {manager ? (
          <>
            <p className="t-small mb-1.5 text-ink-3">{t("reportsTo")}</p>
            {box(manager)}
            {line}
          </>
        ) : (
          <p className="t-small mb-2 text-ink-3">{t("top")}</p>
        )}
        {box(person, true)}
        {reports.length > 0 && (
          <>
            {line}
            <p className="t-small mb-1.5 text-ink-3">{t("manages", { n: reports.length })}</p>
            {/* The branch: a rail on the left with a tick to each report. */}
            <ul className="space-y-2 border-l-2 border-line-strong pl-3">
              {reports.map((r) => (
                <li key={r.id} className="relative before:absolute before:top-1/2 before:-left-3 before:h-0.5 before:w-3 before:bg-line-strong">
                  {box(r)}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

/** Published results, newest first, each with its change from the one before. */
export async function PastResults({ past }: { past: { cycle: string; score: number | null; rating: number | null; publishedAt?: string | null }[] }) {
  const [t, tr, locale] = await Promise.all([getTranslations("people.history"), getTranslations("rating"), getLocale()]);
  return (
    <section aria-labelledby="history" className="rounded-xl bg-surface p-5 shadow-card">
      <h2 id="history" className="t-h3">{t("title")}</h2>
      {past.length === 0 ? (
        <p className="t-body mt-3 text-ink-3">{t("none")}</p>
      ) : (
        <ol className="mt-3 space-y-3">
          {past.map((r, i) => (
            <li key={r.cycle} className="rounded-lg p-3.5 shadow-[inset_0_0_0_2px_var(--color-line)]">
              <p className="font-extrabold">{r.cycle}</p>
              {r.publishedAt && <p className="t-small text-ink-3">{t("published", { date: fmtDate(r.publishedAt, locale) })}</p>}
              <div className="mt-2">
                {r.score !== null ? <ScoreOutOf5 size="sm" score={r.score} label={r.rating ? tr(String(r.rating)) : undefined} previous={past[i + 1]?.score ?? null} /> : <p className="t-small text-ink-3">–</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
