import { cache, Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { Avatar, Badge, buttonClass, Card, EmptyState, Explain, ListRow, Notice, Stat, Table, Tabs, Td, Th } from "@/shared/ui";
import { loadFairnessBoard, type FairnessBoard } from "@/features/fairness/service";
import { CycleHeader } from "@/features/cycles/components/CycleHeader";
import type { Line } from "@/features/fairness/explain";
import { DecisionForm } from "@/features/fairness/components/DecisionForm";
import { TeamDecision } from "@/features/fairness/components/TeamDecision";
import { RatingSpread } from "@/features/dashboard/components/RatingSpread";
import { CardSkeleton, LoadingRegion, StatsSkeleton, TableSkeleton, TabsSkeleton } from "@/shared/ui/skeletons";

const TABS = ["decisions", "managers", "everyone", "curve"] as const;
type Tab = (typeof TABS)[number];
type Emp = FairnessBoard["employees"][number];

// One load per request, shared by the summary and the tab content.
const getBoard = cache(async () => loadFairnessBoard(await createClient()));

export default async function FairnessPage({ searchParams }: PageProps<"/hr/fairness">) {
  const user = await requireRole("hr");
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "decisions";

  return (
    <div className="space-y-6">
      <CycleHeader variant="hr" active="fairness" viewerId={user.employeeId} />
      <Suspense fallback={<><StatsSkeleton /><TabsSkeleton /></>}>
        <Summary tab={tab} />
      </Suspense>
      {/* Keyed by tab: switching tabs shows this skeleton at once while the new tab loads. */}
      <Suspense key={tab} fallback={<TabFallback tab={tab} />}>
        <TabContent tab={tab} />
      </Suspense>
    </div>
  );
}

async function Summary({ tab }: { tab: Tab }) {
  const t = await getTranslations("fair");
  const b = await getBoard();
  if (!b) return <EmptyState title={t("noCycle")} />;
  const flagged = b.reviewers.filter((r) => r.flags.includes("lenient") || r.flags.includes("harsh"));
  const ranked = b.employees.filter((e) => e.rank !== null).length;
  return (
    <div className="fade-in space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t("stat.orgMean")} value={b.orgMean?.toFixed(2) ?? "–"} detail={t("stat.orgMeanDetail")} />
        <Stat label={t("stat.flagged")} value={flagged.length} detail={t("stat.flaggedDetail", { total: b.reviewers.length })} tone={flagged.length ? "warning" : undefined} />
        <Stat label={t("stat.pending")} value={b.pending.length} detail={t("stat.pendingDetail", { decided: b.decided.length })} tone={b.pending.length ? "warning" : "success"} />
        <Stat label={t("stat.ranked")} value={ranked} detail={t("stat.rankedDetail")} />
      </div>

      {(b.blockers.missingReviews > 0 || b.blockers.needsReviewer > 0) && (
        <Notice tone="info" title={t("provisional.title")}>
          {t("provisional.body", { missing: b.blockers.missingReviews, noReviewer: b.blockers.needsReviewer })}
        </Notice>
      )}

      <Tabs
        label={t("tabsLabel")}
        current={tab}
        items={[
          { key: "decisions", label: t("tab.decisions"), href: "/hr/fairness?tab=decisions", count: b.pending.length },
          { key: "managers", label: t("tab.managers"), href: "/hr/fairness?tab=managers", count: flagged.length },
          { key: "everyone", label: t("tab.everyone"), href: "/hr/fairness?tab=everyone" },
          { key: "curve", label: t("tab.curve"), href: "/hr/fairness?tab=curve" },
        ]}
      />
    </div>
  );
}

async function TabContent({ tab }: { tab: Tab }) {
  const b = await getBoard();
  if (!b) return null;
  return (
    <div className="tab-panel fade-in">
      {tab === "decisions" && <Decisions b={b} />}
      {tab === "managers" && <Managers b={b} />}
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
        <>
          <CardSkeleton bars={5} />
          <div className="grid gap-6 md:grid-cols-2">
            <CardSkeleton rows={4} />
            <CardSkeleton rows={2} />
          </div>
        </>
      ) : tab === "managers" ? (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {Array.from({ length: 4 }, (_, i) => (
            <CardSkeleton key={i} rows={1} />
          ))}
        </div>
      ) : (
        <>
          <CardSkeleton rows={2} />
          <CardSkeleton rows={2} />
        </>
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

/* ---------- tabs ---------- */

type Team = FairnessBoard["teams"][number];
type Labels = { accept: string; keep: string; override: string; overrideLabel: string; reason: string; reasonHint: string; save: string };

/** "Good → Great" when the decision changes the rating word; otherwise a quiet "same rating". */
async function ChangeTag({ e }: { e: Emp }) {
  const t = await getTranslations("fair.team");
  const tr = await getTranslations("rating");
  return e.change ? <Badge tone="info">{t("ratingChange", { from: tr(String(e.change.from)), to: tr(String(e.change.to)) })}</Badge> : <span className="t-small whitespace-nowrap text-ink-3">{t("sameRating")}</span>;
}

async function Decisions({ b }: { b: FairnessBoard }) {
  const t = await getTranslations("fair");
  const labels: Labels = {
    accept: t("decide.accept", { score: "{score}" }),
    keep: t("decide.keep", { score: "{score}" }),
    override: t("decide.override"),
    overrideLabel: t("decide.overrideLabel"),
    reason: t("decide.reason"),
    reasonHint: t("decide.reasonHint"),
    save: t("decide.save"),
  };
  const othersPending = b.others.filter((e) => e.needsDecision);
  const othersDecided = b.others.filter((e) => e.decision);
  if (!b.teams.length && !b.others.length) return <EmptyState title={t("decisions.emptyTitle")}>{t("decisions.empty")}</EmptyState>;
  return (
    <div className="space-y-6">
      {b.pending.length === 0 ? (
        <Notice tone="success" title={t("decisions.emptyTitle")}>{t("decisions.empty")}</Notice>
      ) : (
        <p className="t-body max-w-[70ch] text-ink-2">{t("team.intro")}</p>
      )}

      {b.teams.map((team) => (
        <TeamCard key={team.reviewer.reviewerId} team={team} b={b} labels={labels} />
      ))}

      {othersPending.length > 0 && (
        <section className="space-y-3">
          <h2 className="t-h2">{t("team.othersTitle", { n: othersPending.length })}</h2>
          {othersPending.map((e) => (
            <Card key={e.employeeId} className="space-y-4 p-5">
              <div className="flex flex-wrap items-center gap-3">
                <Avatar name={e.person.name} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="t-h3">{e.person.name}</p>
                  <p className="t-small text-ink-3">{t("decisions.reviewedBy", { title: e.person.title, reviewer: e.reviewer?.name ?? "–" })}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Score from={e.rawScore} to={e.suggestedScore} />
                  <ChangeTag e={e} />
                </div>
              </div>
              <StatusBadges e={e} />
              <Why lines={e.why} summary={t("decisions.why")} />
              {!b.locked && <DecisionForm cycleId={b.cycle.id} employeeId={e.employeeId} raw={e.rawScore!.toFixed(2)} suggested={e.suggestedScore!.toFixed(2)} labels={labels} />}
            </Card>
          ))}
        </section>
      )}

      {othersDecided.length > 0 && (
        <section className="space-y-3">
          <h2 className="t-h2">{t("decisions.decidedTitle", { n: othersDecided.length })}</h2>
          {othersDecided.map((e) => (
            <Card key={e.employeeId} className="space-y-3 p-5">
              <ListRow
                className="p-0! shadow-none!"
                leading={<Avatar name={e.person.name} size={40} />}
                title={e.person.name}
                subtitle={t("decisions.reviewedBy", { title: e.person.title, reviewer: e.reviewer?.name ?? "–" })}
                trailing={<Score from={e.rawScore} to={e.finalScore} />}
              />
              <Why lines={e.why} summary={t("decisions.whyDecided")} />
              {!b.locked && <ChangeOne e={e} b={b} labels={labels} />}
            </Card>
          ))}
        </section>
      )}
    </div>
  );
}

/** "Change decision" for one person: closed by default. */
async function ChangeOne({ e, b, labels }: { e: Emp; b: FairnessBoard; labels: Labels }) {
  const t = await getTranslations("fair");
  return (
    <details className="group">
      <summary className="t-small cursor-pointer list-none text-ink-3 hover:text-brand-ink group-open:text-brand-ink [&::-webkit-details-marker]:hidden">{e.decision ? t("decisions.edit") : t("team.changeOne")}</summary>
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

/**
 * One flagged manager: how far they rate from the company, whether their team delivered
 * (goals done, peers' view: neither scored by the manager), who it affects and whose
 * rating word changes. HR decides once for the team; people who moved teams one by one.
 */
async function TeamCard({ team, b, labels }: { team: Team; b: FairnessBoard; labels: Labels }) {
  const t = await getTranslations("fair");
  const r = team.reviewer;
  const first = r.person.name.split(" ")[0];
  const pct = (g: { done: number; total: number }) => (g.total ? `${Math.round((g.done / g.total) * 100)}%` : "–");
  const stateBadge =
    team.state === "open" ? <Badge tone="warning" dot>{t("team.state.open", { n: team.pending })}</Badge>
    : team.state === "corrected" ? <Badge tone="success" dot>{t("team.state.corrected")}</Badge>
    : team.state === "kept" ? <Badge tone="success" dot>{t("team.state.kept")}</Badge>
    : team.state === "mixed" ? <Badge dot>{t("team.state.mixed")}</Badge>
    : team.pending ? <Badge tone="warning" dot>{t("team.state.open", { n: team.pending })}</Badge> : null;
  const formLabels = {
    legend: t("team.legend", { n: team.followers.length }),
    correct: t("team.correct"),
    keep: t("team.keep", { name: first }),
    reason: t("decide.reason"),
    reasonHint: t(`team.reasonHint.${r.bias < 0 ? "low" : "high"}`, { name: first }),
    save: t("team.save", { n: team.followers.length }),
  };
  const initial = team.state === "corrected" || team.state === "kept" ? { decision: team.state === "corrected" ? ("accept_suggested" as const) : ("keep_raw" as const), reason: team.reason ?? "" } : undefined;
  return (
    <Card id={`team-${r.reviewerId}`} className="scroll-mt-4 space-y-5 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={r.person.name} size={44} />
        <div className="min-w-0 flex-1">
          <p className="t-h3">{t("team.title", { name: r.person.name })}</p>
          <p className="t-small text-ink-3">{t(r.bias < 0 ? "team.ratesLow" : "team.ratesHigh", { gap: Math.abs(r.bias).toFixed(2), org: b.orgMean?.toFixed(2) ?? "–" })}</p>
        </div>
        {stateBadge}
      </div>

      {/* Is it the manager or the team? Two facts the manager didn't score. */}
      <div className="space-y-2">
        <dl className="grid gap-2 sm:grid-cols-2">
          {[
            { k: t("team.goalsDone"), team: pct(team.goals.team), company: pct(team.goals.company) },
            { k: t("team.peers"), team: team.peers.team?.toFixed(1) ?? "–", company: team.peers.company?.toFixed(1) ?? "–" },
          ].map((x) => (
            <div key={x.k} className="rounded-lg bg-sunken px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
              <dt className="t-small text-ink-3">{x.k}</dt>
              <dd className="mt-0.5 flex items-baseline gap-3">
                <span className="num text-[20px] font-black">{x.team}</span>
                <span className="t-small text-ink-3">{t("team.company", { v: x.company })}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="t-body text-ink-2">{team.read ? t(`team.read.${team.read.dir}.${team.read.goals}`) : t("team.read.unclear")}</p>
      </div>

      {team.followers.length > 0 && (
        <div className="space-y-3">
          <h3 className="t-small font-bold text-ink-2">{t("team.peopleTitle", { n: team.followers.length })}</h3>
          <ul className="divide-y-2 divide-line">
            {team.followers.map((e) => (
              <li key={e.employeeId} className="py-2.5 first:pt-0">
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar name={e.person.name} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold">{e.person.name}</span>
                    <span className="t-small block text-ink-3">{e.person.title}</span>
                  </span>
                  {e.decision?.decision === "override" && <Badge>{t("team.ownScore")}</Badge>}
                  <ChangeTag e={e} />
                  <span className="min-w-[120px] text-right"><Score from={e.rawScore} to={e.decision ? e.finalScore : e.suggestedScore} /></span>
                </div>
                {!b.locked && (
                  <div className="mt-1 pl-11">
                    <ChangeOne e={e} b={b} labels={labels} />
                  </div>
                )}
              </li>
            ))}
          </ul>
          {!b.locked &&
            (initial ? (
              <div className="space-y-2 rounded-lg bg-success-soft px-4 py-3">
                <p className="t-body text-success">
                  <b>{t(`team.decided.${team.state}`, { name: first })}</b> {team.reason}
                </p>
                <details>
                  <summary className="t-small cursor-pointer list-none text-brand-ink [&::-webkit-details-marker]:hidden">{t("team.change")}</summary>
                  <div className="mt-3">
                    <TeamDecision cycleId={b.cycle.id} reviewerId={r.reviewerId} initial={initial} labels={formLabels} />
                  </div>
                </details>
              </div>
            ) : (
              <TeamDecision cycleId={b.cycle.id} reviewerId={r.reviewerId} labels={formLabels} />
            ))}
        </div>
      )}

      {team.exceptions.length > 0 && (
        <div className="space-y-3 border-t-2 border-line pt-4">
          <div>
            <h3 className="t-h3">{t("team.exceptionsTitle", { n: team.exceptions.length })}</h3>
            <p className="t-small text-ink-3">{t("team.exceptionsHint")}</p>
          </div>
          {team.exceptions.map((e) => (
            <div key={e.employeeId} className="space-y-3 rounded-lg bg-sunken p-4 shadow-[inset_0_0_0_2px_var(--color-line)]">
              <div className="flex flex-wrap items-center gap-3">
                <Avatar name={e.person.name} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold">{e.person.name}</p>
                  <p className="t-small text-ink-3">{t("team.moved", { now: e.reviewer?.name ?? "–", before: e.previousReviewer?.name ?? "–" })}</p>
                </div>
                <ChangeTag e={e} />
                <Score from={e.rawScore} to={e.decision ? e.finalScore : e.suggestedScore} />
              </div>
              <StatusBadges e={e} />
              <Why lines={e.why} summary={t("decisions.why")} />
              {!b.locked &&
                (e.decision ? (
                  <ChangeOne e={e} b={b} labels={labels} />
                ) : (
                  <DecisionForm cycleId={b.cycle.id} employeeId={e.employeeId} raw={e.rawScore!.toFixed(2)} suggested={e.suggestedScore!.toFixed(2)} labels={labels} />
                ))}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

async function Managers({ b }: { b: FairnessBoard }) {
  const t = await getTranslations("fair");
  return (
    <div className="space-y-4">
      <p className="t-body max-w-[70ch] text-ink-2">{t("managers.intro", { org: b.orgMean?.toFixed(2) ?? "–" })}</p>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {b.reviewers.map((r) => {
          const flag = r.flags.includes("lenient") ? "lenient" : r.flags.includes("harsh") ? "harsh" : r.flags.includes("small_team") ? "small_team" : r.flags.includes("low_spread") ? "low_spread" : null;
          return (
            <Card key={r.reviewerId} className="space-y-4 p-5">
              <div className="flex items-center gap-3">
                <Avatar name={r.person.name} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="t-h3 truncate">{r.person.name}</p>
                  <p className="t-small truncate text-ink-3">{r.person.department}</p>
                </div>
                {flag ? <Badge tone={flag === "lenient" || flag === "harsh" ? "warning" : "neutral"} dot>{t(`managers.flag.${flag}`)}</Badge> : <Badge tone="success" dot>{t("managers.flag.ok")}</Badge>}
              </div>
              <dl className="grid grid-cols-3 gap-2">
                {[
                  [t("managers.avg"), r.mean.toFixed(2)],
                  [t("managers.vs"), `${r.bias > 0 ? "+" : ""}${r.bias.toFixed(2)}`],
                  [t("managers.people"), r.n],
                ].map(([k, v]) => (
                  <div key={String(k)} className="rounded-lg bg-sunken px-3 py-2 shadow-[inset_0_0_0_2px_var(--color-line)]">
                    <dt className="t-small text-ink-3">{k}</dt>
                    <dd className="num text-[20px] font-black">{v}</dd>
                  </div>
                ))}
              </dl>
              <Why lines={r.why} summary={t("managers.why")} />
              {r.pending > 0 && !b.locked && (
                <Link href={`/hr/fairness?tab=decisions#team-${r.reviewerId}`} className={buttonClass({ variant: "soft", size: "sm" })}>
                  {t("managers.decide", { n: r.pending })}
                </Link>
              )}
            </Card>
          );
        })}
      </div>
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
