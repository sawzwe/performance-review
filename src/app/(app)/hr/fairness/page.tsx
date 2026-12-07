import { cache, Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { Avatar, Badge, Card, EmptyState, Explain, InfoTip, ListRow, Notice, Skeleton, Table, Tabs, Td, Th } from "@/shared/ui";
import { loadFairnessBoard, type FairnessBoard } from "@/features/fairness/service";
import { loadLeadership } from "@/features/reviews/service";
import { ratingFor } from "@/features/fairness/engine";
import { CycleHeader } from "@/features/cycles/components/CycleHeader";
import type { Line } from "@/features/fairness/explain";
import { DecisionForm } from "@/features/fairness/components/DecisionForm";
import { TeamDecision } from "@/features/fairness/components/TeamDecision";
import { ManagerLink } from "@/features/fairness/components/ManagerLink";
import { RatingSpread } from "@/features/dashboard/components/RatingSpread";
import { CardSkeleton, LoadingRegion, TableSkeleton, TabsSkeleton } from "@/shared/ui/skeletons";
import { NoCycleYet } from "@/features/cycles/components/NoCycleYet";

const TABS = ["managers", "everyone", "curve"] as const;
type Tab = (typeof TABS)[number];
type Emp = FairnessBoard["employees"][number];
type Mgr = FairnessBoard["managers"][number];
type Labels = { accept: string; keep: string; override: string; overrideLabel: string; reason: string; reasonHint: string; save: string };

// One load per request, shared by the tabs and the tab content.
const getBoard = cache(async () => loadFairnessBoard(await createClient()));

/**
 * Fairness check (step 2). Manager first: pick a manager on the left, see how they rate
 * against the company, whether their team delivered, how their own reports rate them,
 * and decide once for their team. The people are the detail underneath.
 */
export default async function FairnessPage({ searchParams }: PageProps<"/hr/fairness">) {
  const user = await requireRole("hr");
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "managers";
  const m = typeof sp.m === "string" ? sp.m : null;

  return (
    <div className="space-y-6">
      <CycleHeader variant="hr" active="fairness" viewerId={user.employeeId} />
      <Suspense fallback={<TabsSkeleton />}>
        <FairTabs tab={tab} />
      </Suspense>
      <Suspense key={tab} fallback={<TabFallback tab={tab} />}>
        <TabContent tab={tab} m={m} />
      </Suspense>
    </div>
  );
}

async function FairTabs({ tab }: { tab: Tab }) {
  const t = await getTranslations("fair");
  const b = await getBoard();
  if (!b) return <NoCycleYet hr />;
  return (
    <Tabs
      label={t("tabsLabel")}
      current={tab}
      items={[
        { key: "managers", label: t("tab.managers"), href: "/hr/fairness", count: b.pending.length || undefined },
        { key: "everyone", label: t("tab.everyone"), href: "/hr/fairness?tab=everyone" },
        { key: "curve", label: t("tab.curve"), href: "/hr/fairness?tab=curve" },
      ]}
    />
  );
}

async function TabContent({ tab, m }: { tab: Tab; m: string | null }) {
  const b = await getBoard();
  if (!b) return null;
  return (
    <div className="tab-panel fade-in">
      {tab === "managers" && <Managers b={b} m={m} />}
      {tab === "everyone" && <Everyone b={b} />}
      {tab === "curve" && <Curve b={b} />}
    </div>
  );
}

async function TabFallback({ tab }: { tab: Tab }) {
  const t = await getTranslations("common");
  return (
    <LoadingRegion label={t("loading")} className="space-y-4">
      {tab === "everyone" ? (
        <TableSkeleton rows={10} />
      ) : tab === "curve" ? (
        <CardSkeleton bars={5} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <CardSkeleton rows={5} />
          <CardSkeleton rows={6} />
        </div>
      )}
    </LoadingRegion>
  );
}

/* ---------- shared bits ---------- */

async function Why({ lines, summary }: { lines: Line[]; summary: string }) {
  const t = await getTranslations("why");
  return (
    <Explain summary={summary}>
      <ul className="space-y-1.5">
        {lines.map((l, i) => (
          <li key={i}>{t(l.key, l.values ?? {})}</li>
        ))}
      </ul>
    </Explain>
  );
}

function Score({ from, to }: { from: number | null; to: number | null }) {
  if (from === null) return <span className="text-ink-3">–</span>;
  const moved = to !== null && Math.abs(to - from) >= 0.01;
  return (
    <span className="num inline-flex items-center gap-2 text-[15px] font-black whitespace-nowrap">
      <span className={moved ? "text-ink-3 line-through decoration-2" : ""}>{from.toFixed(2)}</span>
      {moved && (
        <>
          <svg aria-hidden width="14" height="10" viewBox="0 0 14 10" className="text-ink-3"><path d="M1 5h11M8.5 1.5 12 5l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>{to!.toFixed(2)}</span>
        </>
      )}
    </span>
  );
}

async function StatusBadges({ e }: { e: Emp }) {
  const t = await getTranslations("fair.badge");
  return (
    <div className="flex flex-wrap gap-1.5">
      {e.status === "excluded" && <Badge>{t("excluded")}</Badge>}
      {e.status === "needs_reviewer" && <Badge tone="danger" dot>{t("needsReviewer")}</Badge>}
      {e.status === "missing_review" && <Badge tone="warning" dot>{t("missing")}</Badge>}
      {e.needsDecision && <Badge tone="warning" dot>{t("pending")}</Badge>}
      {e.decision && <Badge tone="success" dot>{t("decided")}</Badge>}
      {e.evidenceFlag && <Badge tone="danger">{t("evidence")}</Badge>}
      {e.previousReviewer && <Badge tone="info">{t("transfer")}</Badge>}
      {e.status !== "excluded" && !e.rankable && <Badge>{t("notRanked")}</Badge>}
      {e.tied && <Badge>{t("tied")}</Badge>}
    </div>
  );
}

/** The rating word, and the change when the decision moves it (Great → Good). */
async function RatingCell({ e }: { e: Emp }) {
  const tr = await getTranslations("rating");
  if (e.rawScore === null) return <span className="text-ink-3">–</span>;
  const from = ratingFor(e.rawScore);
  const to = e.decision ? ratingFor(e.finalScore!) : e.needsDecision ? ratingFor(e.suggestedScore!) : from;
  if (from === to) return <span className="text-ink-2">{tr(String(from))}</span>;
  return <Badge tone="info">{tr(String(from))} → {tr(String(to))}</Badge>;
}

/** "Change" for one person: closed by default, opens the decision form under the row. */
async function ChangeOne({ e, b, labels }: { e: Emp; b: FairnessBoard; labels: Labels }) {
  const t = await getTranslations("fair");
  return (
    <details className="group">
      <summary className="t-small cursor-pointer list-none text-ink-3 hover:text-brand-ink group-open:text-brand-ink [&::-webkit-details-marker]:hidden">{t("detail.change")}</summary>
      <div className="mt-3">
        <DecisionForm
          cycleId={b.cycle.id}
          employeeId={e.employeeId}
          raw={e.rawScore!.toFixed(2)}
          suggested={e.suggestedScore!.toFixed(2)}
          initial={e.decision ? { decision: e.decision.decision, final: e.decision.finalScore, reason: e.decision.reason } : undefined}
          labels={labels}
        />
      </div>
    </details>
  );
}

async function decisionLabels(): Promise<Labels> {
  const t = await getTranslations("fair");
  return {
    accept: t("decide.accept", { score: "{score}" }),
    keep: t("decide.keep", { score: "{score}" }),
    override: t("decide.override"),
    overrideLabel: t("decide.overrideLabel"),
    reason: t("decide.reason"),
    reasonHint: t("decide.reasonHint"),
    save: t("decide.save"),
  };
}

/* ---------- managers: list + detail ---------- */

async function Managers({ b, m }: { b: FairnessBoard; m: string | null }) {
  const t = await getTranslations("fair");
  if (!b.managers.length && !b.others.length) return <EmptyState title={t("decisions.emptyTitle")}>{t("decisions.empty")}</EmptyState>;
  const selected = m === "others" && b.others.length ? "others" : (b.managers.find((x) => x.reviewer.reviewerId === m) ?? b.managers[0]);
  const selectedKey = selected === "others" ? "others" : selected.reviewer.reviewerId;

  // Right side of each row, short so names fit; the group heading says what it means.
  const pill = (n: number) => <span aria-label={t("list.toDecide", { n })} title={t("list.toDecide", { n })} className="num inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-warning-soft px-2 text-[13px] font-black text-warning">{n}</span>;
  const tick = (
    <span role="img" aria-label={t("list.decided")} title={t("list.decided")} className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-success-soft text-success">
      <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2.5 7.5 5.5 10.5 11.5 3.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  );
  const quiet = (k: "inLine" | "tooFew") => <span className="t-small text-ink-3" title={t(`list.${k}Tip`)}>{t(`list.${k}`)}</span>;
  const gap = (x: Mgr) => `${x.reviewer.bias > 0 ? "+" : x.reviewer.bias < 0 ? "−" : ""}${Math.abs(x.reviewer.bias).toFixed(2)}`;
  const row = (key: string, href: string, avatar: React.ReactNode, name: string, sub: React.ReactNode, right: React.ReactNode, demo?: string) => (
    <li key={key}>
      <ManagerLink href={href} active={selectedKey === key} demo={demo}>
        {avatar}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-extrabold">{name}</span>
          <span className="t-small block truncate text-ink-3">{sub}</span>
        </span>
        <span className="shrink-0">{right}</span>
      </ManagerLink>
    </li>
  );
  const mgrRow = (x: Mgr) =>
    row(x.reviewer.reviewerId, `/hr/fairness?m=${x.reviewer.reviewerId}`, <Avatar name={x.reviewer.person.name} size={34} />, x.reviewer.person.name, t("list.gap", { gap: gap(x) }),
      x.pending > 0 ? pill(x.pending) : x.flagged ? tick : quiet(x.reviewer.flags.includes("small_team") ? "tooFew" : "inLine"),
      // The demo guide points here when the open manager is already decided.
      x.pending > 0 && selectedKey !== x.reviewer.reviewerId ? "manager-pending" : undefined);
  const othersPending = b.others.filter((e) => e.needsDecision).length;
  const othersRow = b.others.length
    ? row("others", "/hr/fairness?m=others", <span aria-hidden className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-sunken font-black text-ink-3">+</span>, t("list.others"), t("list.othersHint"), othersPending ? pill(othersPending) : tick)
    : null;
  const groups = [
    { key: "toDecide", items: b.managers.filter((x) => x.pending > 0), extra: othersPending ? othersRow : null },
    { key: "decided", items: b.managers.filter((x) => x.flagged && x.pending === 0), extra: b.others.length && !othersPending ? othersRow : null },
    { key: "noAction", items: b.managers.filter((x) => !x.flagged), extra: null },
  ].filter((g) => g.items.length || g.extra);

  // Everything decided: say so, and point at what comes next.
  const allDone = b.pending.length === 0 && b.managers.some((x) => x.flagged);
  return (
    <div className="space-y-5">
      {/* Confirms this step is finished; the Next bar above already points at what's next. */}
      {allDone && (
        <Notice tone="success" title={t("done.title")}>
          {t("done.body")}
        </Notice>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <nav aria-label={t("list.title")} className="space-y-3 rounded-xl bg-surface p-2 shadow-card lg:sticky lg:top-4">
          {groups.map((g) => (
            <div key={g.key}>
              <p className="t-small flex items-center gap-1.5 px-3 pt-2 pb-1 font-bold text-ink-2">
                {t(`list.group.${g.key}`)}
                <InfoTip label={t(`list.group.${g.key}`)}>{t(`list.groupTip.${g.key}`, { org: b.orgMean?.toFixed(2) ?? "–" })}</InfoTip>
              </p>
              <ul className="space-y-0.5">
                {g.items.map(mgrRow)}
                {g.extra}
              </ul>
            </div>
          ))}
        </nav>
        <div className="min-w-0">
          {/* Only the detail reloads when you pick another manager; the list stays. */}
          <Suspense key={selectedKey} fallback={<DetailSkeleton />}>
            {selected === "others" ? <Others b={b} /> : <ManagerDetail x={selected} b={b} />}
          </Suspense>
        </div>
      </div>
    </div>
  );
}

/** Same shape as the manager detail: header, three facts, the people. */
function DetailSkeleton() {
  return (
    <div aria-hidden className="space-y-6 rounded-xl bg-surface p-5 shadow-card sm:p-6">
      <div className="flex items-center gap-4">
        <Skeleton className="h-[52px] w-[52px] shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-5 w-48 max-w-[70%]" />
          <Skeleton className="h-3.5 w-80 max-w-[90%]" />
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2 rounded-lg px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
            <Skeleton className="h-3 w-24 max-w-[80%]" />
            <Skeleton className="h-6 w-14" />
            <Skeleton className="h-3 w-20 max-w-[70%]" />
          </div>
        ))}
      </div>
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            <Skeleton className="h-3.5 min-w-0 flex-1" />
            <Skeleton className="h-3.5 w-20 shrink-0" />
            <Skeleton className="h-6 w-24 shrink-0 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Score ranges behind each rating word (same cut-offs as the engine's ratingFor). */
const RANGES: [number, string][] = [[5, "4.5–5"], [4, "3.5–4.49"], [3, "2.5–3.49"], [2, "1.5–2.49"], [1, "1–1.49"]];

async function ManagerDetail({ x, b }: { x: Mgr; b: FairnessBoard }) {
  const t = await getTranslations("fair");
  const tr = await getTranslations("rating");
  const labels = await decisionLabels();
  const r = x.reviewer;
  const first = r.person.name.split(" ")[0];
  const up = await loadLeadership(await createClient(), b.cycle.id, r.reviewerId);
  const upAvg = up?.enough && up.items.length ? up.items.reduce((a, i) => a + i.avg, 0) / up.items.length : null;
  const pct = (g: { done: number; total: number }) => (g.total ? `${Math.round((g.done / g.total) * 100)}%` : "–");
  const exceptionIds = new Set(x.exceptions.map((e) => e.employeeId));
  const people = x.team.filter((e) => !exceptionIds.has(e.employeeId));
  const dir = r.flags.includes("lenient") ? "high" : r.flags.includes("harsh") ? "low" : "inLine";
  const formLabels = {
    legend: t("team.legend", { n: x.followers.size }),
    correct: t("team.correct"),
    keep: t("team.keep", { name: first }),
    reason: t("decide.reason"),
    reasonHint: t(`team.reasonHint.${r.bias < 0 ? "low" : "high"}`, { name: first }),
    save: t("team.save", { n: x.followers.size }),
  };
  const initial = x.state === "corrected" || x.state === "kept" ? { decision: x.state === "corrected" ? ("accept_suggested" as const) : ("keep_raw" as const), reason: x.reason ?? "" } : undefined;
  const facts = [
    { k: t("team.goalsDone"), v: pct(x.goals.team), sub: t("team.company", { v: pct(x.goals.company) }), tip: t("detail.goalsTip") },
    { k: t("team.peers"), v: x.peers.team?.toFixed(1) ?? "–", sub: t("team.company", { v: x.peers.company?.toFixed(1) ?? "–" }), tip: t("detail.peersTip") },
    {
      k: t("detail.reports", { name: first }),
      v: upAvg !== null ? upAvg.toFixed(1) : "–",
      sub: !up || up.total === 0 ? t("detail.reportsNone") : up.enough ? t("detail.reportsAnswered", { n: up.answers, total: up.total }) : t("detail.reportsFew", { n: up.answers, total: up.total }),
      tip: t("detail.reportsTip"),
    },
  ];
  return (
    <Card className="space-y-6 p-5 sm:p-6">
      <header className="flex flex-wrap items-center gap-4">
        <Avatar name={r.person.name} size={52} />
        <div className="min-w-0 flex-1">
          <h2 className="t-h2">{r.person.name}</h2>
          <p className="t-body text-ink-2">{t(`detail.rates.${dir}`, { gap: Math.abs(r.bias).toFixed(2), org: b.orgMean?.toFixed(2) ?? "–", n: r.n })}</p>
        </div>
        {x.pending > 0 && <Badge tone="warning" dot>{t("list.toDecide", { n: x.pending })}</Badge>}
      </header>

      <div className="space-y-3">
        <dl className="grid gap-2 sm:grid-cols-3">
          {facts.map((f) => (
            <div key={f.k} className="rounded-lg bg-sunken px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
              <dt className="t-small flex items-center gap-1.5 text-ink-3">{f.k}<InfoTip label={f.k}>{f.tip}</InfoTip></dt>
              <dd className="num mt-0.5 text-[22px] font-black">{f.v}</dd>
              <dd className="t-small text-ink-3">{f.sub}</dd>
            </div>
          ))}
        </dl>
        {x.flagged && <p className="t-body font-bold text-ink">{x.read ? t(`team.read.${x.read.dir}.${x.read.goals}`) : t("team.read.unclear")}</p>}
        <Why lines={r.why} summary={t("managers.why")} />
      </div>

      {x.flagged && x.followers.size > 0 && !b.locked && (
        <section className="space-y-3 border-t-2 border-line pt-5">
          {initial ? (
            <div className="space-y-2 rounded-lg bg-success-soft px-4 py-3">
              <p className="t-body text-success"><b>{t(`team.decided.${x.state}`, { name: first })}</b> {x.reason}{x.differ > 0 && <span className="text-ink-2"> {t("team.differ", { n: x.differ })}</span>}</p>
              <details>
                <summary className="t-small cursor-pointer list-none text-brand-ink [&::-webkit-details-marker]:hidden">{t("team.change")}</summary>
                <div className="mt-3"><TeamDecision cycleId={b.cycle.id} reviewerId={r.reviewerId} initial={initial} labels={formLabels} /></div>
              </details>
            </div>
          ) : x.state === "mixed" ? (
            <div className="space-y-2 rounded-lg bg-sunken px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
              <p className="t-body text-ink-2">{t("team.mixedNote")}</p>
              <details>
                <summary className="t-small cursor-pointer list-none text-brand-ink [&::-webkit-details-marker]:hidden">{t("team.change")}</summary>
                <div className="mt-3"><TeamDecision cycleId={b.cycle.id} reviewerId={r.reviewerId} labels={formLabels} /></div>
              </details>
            </div>
          ) : (
            <TeamDecision cycleId={b.cycle.id} reviewerId={r.reviewerId} labels={formLabels} />
          )}
        </section>
      )}

      <section className="space-y-2 border-t-2 border-line pt-5">
        <h3 className="t-h3">{t("detail.people", { n: people.length })}</h3>
        {people.length === 0 ? (
          <p className="t-body text-ink-3">{t("detail.noPeople")}</p>
        ) : (
          <div role="table" aria-label={t("detail.people", { n: people.length })}>
            <div role="row" className="t-small hidden grid-cols-[minmax(0,1fr)_130px_150px] gap-3 border-b-2 border-line pb-2 font-bold text-ink-3 sm:grid">
              <span role="columnheader">{t("detail.colPerson")}</span>
              <span role="columnheader" className="flex items-center gap-1.5">{t("detail.colScore")}<InfoTip label={t("detail.colScore")}>{t("detail.scoreTip")}</InfoTip></span>
              <span role="columnheader" className="flex items-center gap-1.5">{t("detail.colRating")}<InfoTip label={t("detail.colRating")}>
                <span className="block">{t("detail.ratingTipIntro")}</span>
                {RANGES.map(([n, range]) => (
                  <span key={n} className="mt-1 block"><b>{tr(String(n))}</b>: {range}</span>
                ))}
                <span className="mt-1.5 block">{t("detail.ratingTipArrow")}</span>
              </InfoTip></span>
            </div>
            {people.map((e) => (
              <div key={e.employeeId} role="row" className="border-b-2 border-line py-2.5 last:border-0">
                <div className="grid grid-cols-2 items-center gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_130px_150px]">
                  <span role="cell" className="col-span-2 flex min-w-0 items-center gap-3 sm:col-span-1">
                    <Avatar name={e.person.name} size={30} />
                    <span className="min-w-0">
                      <Link href={`/hr/people/${e.employeeId}`} className="block truncate font-extrabold hover:underline">{e.person.name}</Link>
                      <span className="t-small block truncate text-ink-3">
                        {e.person.title}
                        {e.decision?.decision === "override" ? ` (${t("team.ownScore")})` : ""}
                      </span>
                    </span>
                  </span>
                  <span role="cell"><Score from={e.rawScore} to={e.decision ? e.finalScore : e.needsDecision ? e.suggestedScore : e.rawScore} /></span>
                  <span role="cell"><RatingCell e={e} /></span>
                </div>
                {x.followers.has(e.employeeId) && !b.locked && <div className="mt-1 pl-[42px]"><ChangeOne e={e} b={b} labels={labels} /></div>}
              </div>
            ))}
          </div>
        )}
      </section>

      {x.exceptions.length > 0 && (
        <section className="space-y-3 border-t-2 border-line pt-5">
          <div>
            <h3 className="t-h3">{t("team.exceptionsTitle", { n: x.exceptions.length })}</h3>
            <p className="t-small text-ink-3">{t("team.exceptionsHint")}</p>
          </div>
          {x.exceptions.map((e) => (
            <div key={e.employeeId} className="space-y-3 rounded-lg bg-sunken p-4 shadow-[inset_0_0_0_2px_var(--color-line)]">
              <div className="flex flex-wrap items-center gap-3">
                <Avatar name={e.person.name} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold">{e.person.name}</p>
                  <p className="t-small text-ink-3">{t("team.moved", { now: e.reviewer?.name ?? "–", before: e.previousReviewer?.name ?? "–" })}</p>
                </div>
                <Score from={e.rawScore} to={e.decision ? e.finalScore : e.suggestedScore} />
                <RatingCell e={e} />
              </div>
              <Why lines={e.why} summary={t("decisions.why")} />
              {!b.locked &&
                (e.decision ? <ChangeOne e={e} b={b} labels={labels} /> : <DecisionForm cycleId={b.cycle.id} employeeId={e.employeeId} raw={e.rawScore!.toFixed(2)} suggested={e.suggestedScore!.toFixed(2)} labels={labels} />)}
            </div>
          ))}
        </section>
      )}
    </Card>
  );
}

/** Suggestions that don't belong to a flagged manager's team (rare). One by one. */
async function Others({ b }: { b: FairnessBoard }) {
  const t = await getTranslations("fair");
  const labels = await decisionLabels();
  return (
    <div className="space-y-3">
      {b.others.map((e) => (
        <Card key={e.employeeId} className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <Avatar name={e.person.name} size={44} />
            <div className="min-w-0 flex-1">
              <p className="t-h3">{e.person.name}</p>
              <p className="t-small text-ink-3">{t("decisions.reviewedBy", { title: e.person.title, reviewer: e.reviewer?.name ?? "–" })}</p>
            </div>
            <Score from={e.rawScore} to={e.decision ? e.finalScore : e.suggestedScore} />
            <RatingCell e={e} />
          </div>
          <StatusBadges e={e} />
          <Why lines={e.why} summary={t("decisions.why")} />
          {!b.locked &&
            (e.decision ? <ChangeOne e={e} b={b} labels={labels} /> : <DecisionForm cycleId={b.cycle.id} employeeId={e.employeeId} raw={e.rawScore!.toFixed(2)} suggested={e.suggestedScore!.toFixed(2)} labels={labels} />)}
        </Card>
      ))}
    </div>
  );
}

async function Everyone({ b }: { b: FairnessBoard }) {
  const t = await getTranslations("fair");
  const tr = await getTranslations("rating");
  const rows = [...b.employees].sort((x, y) => (x.rank ?? 999) - (y.rank ?? 999) || x.person.name.localeCompare(y.person.name));
  return (
    <Table caption={t("everyone.caption")}>
      <thead>
        <tr>
          <Th numeric>{t("everyone.rank")}</Th>
          <Th>{t("everyone.person")}</Th>
          <Th numeric>{t("everyone.goals")}</Th>
          <Th numeric>{t("everyone.score")}</Th>
          <Th>{t("everyone.rating")}</Th>
          <Th>{t("everyone.notes")}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((e) => (
          <tr key={e.employeeId}>
            <Td numeric className="text-ink-3">{e.rank ?? "–"}</Td>
            <Td>
              <span className="flex items-center gap-3">
                <Avatar name={e.person.name} size={32} />
                <span className="min-w-0">
                  <span className="block font-extrabold whitespace-nowrap">{e.person.name}</span>
                  <span className="t-small block whitespace-nowrap text-ink-3">{e.person.department}</span>
                </span>
              </span>
            </Td>
            <Td numeric>{e.evidence.goalsTotal ? `${e.evidence.goalsDone}/${e.evidence.goalsTotal}` : "–"}</Td>
            <Td numeric>
              <Score from={e.rawScore} to={e.finalScore} />
            </Td>
            <Td className="whitespace-nowrap">{e.rating ? tr(String(e.rating)) : "–"}</Td>
            <Td>
              <StatusBadges e={e} />
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

async function Curve({ b }: { b: FairnessBoard }) {
  const t = await getTranslations("fair");
  return (
    <div className="space-y-6">
      <Card className="p-5">
        <h2 className="t-h3">{t("curve.title")}</h2>
        <p className="t-small mt-1 mb-4 max-w-[70ch] text-ink-3">{t("curve.intro")}</p>
        <RatingSpread distribution={b.distribution} />
      </Card>
      <div className="grid gap-6 md:grid-cols-2">
        <PerformerList title={t("curve.high")} intro={t("curve.highRule")} rows={b.high} empty={t("curve.emptyHigh")} />
        <PerformerList title={t("curve.low")} intro={t("curve.lowRule")} rows={b.low} empty={t("curve.emptyLow")} />
      </div>
    </div>
  );
}

async function PerformerList({ title, intro, rows, empty }: { title: string; intro: string; rows: Emp[]; empty: string }) {
  const t = await getTranslations("fair");
  return (
    <Card className="p-5">
      <h2 className="t-h3">{title}</h2>
      <p className="t-small mt-1 text-ink-3">{intro}</p>
      {rows.length === 0 ? (
        <p className="t-body mt-3 text-ink-2">{empty}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((e) => (
            <li key={e.employeeId} className="space-y-2">
              <ListRow
                leading={<Avatar name={e.person.name} size={36} />}
                title={e.person.name}
                subtitle={e.person.department}
                trailing={<span className="num text-[15px] font-black">{e.finalScore?.toFixed(2)}</span>}
              />
              <Why lines={e.why} summary={t("curve.why")} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
