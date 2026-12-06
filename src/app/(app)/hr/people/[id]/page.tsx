import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { fmtDate, today } from "@/shared/format";
import { Avatar, Badge, BackLink } from "@/shared/ui";
import { loadProfile } from "@/features/people/service";
import { monthStrip } from "@/features/check-ins/cadence";
import { OneToOnes } from "@/features/check-ins/components/OneToOnes";
import { GoalRows } from "@/features/me/components/GoalRows";
import { AtAGlance, CompetencyCard, Standouts, TeamTree } from "@/features/people/components/ProfileParts";
import { Growth } from "@/features/people/components/Growth";
import { ScoresComparison } from "@/features/reviews/components/ScoresComparison";
import { standouts } from "@/features/people/standout";
import { loadLeadership } from "@/features/reviews/service";
import { LeadershipCard } from "@/features/people/components/LeadershipCard";

function months(from: string, to: string) {
  const a = new Date(`${from}T00:00:00Z`);
  const b = new Date(`${to}T00:00:00Z`);
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) - (b.getUTCDate() < a.getUTCDate() ? 1 : 0);
}

/**
 * A person, for HR. Read top to bottom: who they are, this cycle at a glance, how they
 * have grown over the years, what stands out (strengths, what to work on, what to
 * learn), then goals and one-to-ones as supporting detail. On the side: where they sit
 * in the team and their competency picture. Read-only: goals belong to the employee
 * and their manager. The self review is not shown: it doesn't count.
 */
export default async function ProfilePage({ params }: PageProps<"/hr/people/[id]">) {
  await requireRole("hr");
  const { id } = await params;
  const [t, locale] = await Promise.all([getTranslations("people"), getLocale()]);
  const db = await createClient();
  const p = await loadProfile(db, id);
  if (!p) notFound();
  // How their own team sees them as a manager (upward reviews), only for people with reports.
  const leadership = p.cycle && p.reports.length ? await loadLeadership(db, p.cycle.id, id) : null;
  const me = p.person;
  const now = today();
  const m = months(me.hireDate, me.active ? now : (me.endDate ?? now));
  const tenure = m < 1 ? t("tenure.new") : m < 12 ? t("tenure.months", { m }) : t("tenure.years", { y: Math.floor(m / 12), m: m % 12 });
  const strip = p.cycle ? monthStrip({ start: p.cycle.period_start, end: p.cycle.period_end, today: now, dates: p.checkIns.map((c) => c.held_on) }) : null;
  const managerFirst = p.manager?.name.split(" ")[0] ?? t("profile.theManager");
  const first = me.name.split(" ")[0];
  const agreed = p.goals.filter((g) => g.approval === "agreed");
  const goalCounts = {
    total: agreed.length,
    done: agreed.filter((g) => g.status === "done").length,
    // Same rule as the goal list: past its due date and not done counts as at risk.
    onTrack: agreed.filter((g) => (g.status === "on_track" || g.status === "not_started") && !(g.due_date && g.due_date < now)).length,
    atRisk: agreed.filter((g) => g.status !== "done" && (g.status === "at_risk" || g.status === "blocked" || g.status === "missed" || (!!g.due_date && g.due_date < now))).length,
  };
  const developBelow = p.cycle ? Number(p.cycle.develop_below ?? 3.5) : 3.5;
  const stand = standouts(p.competencies, developBelow);

  // Who they are: one quiet line under the name (no boxes; the boxes belong to "this cycle").
  const icon = (d: string) => (
    <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ink-3">
      <path d={d} />
    </svg>
  );
  const link = "underline decoration-line-strong underline-offset-2 hover:decoration-ink";
  const facts: { key: string; icon: string; label: string; value: React.ReactNode; showLabel?: boolean }[] = [
    { key: "level", icon: "M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z", label: t("profile.level"), value: t(`level.${me.seniority}`) },
    { key: "joined", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4", label: t("profile.joined"), value: `${fmtDate(me.hireDate, locale)} (${tenure})`, showLabel: true },
    {
      key: "manager",
      icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6",
      label: t("profile.reportsTo"),
      value: p.manager ? <Link href={`/hr/people/${p.manager.id}`} className={link}>{p.manager.name}</Link> : t("profile.noManager"),
      showLabel: true,
    },
    { key: "email", icon: "M3 6h18v12H3zM3 7l9 6 9-6", label: t("profile.email"), value: <a href={`mailto:${me.email}`} className={link}>{me.email}</a> },
  ];

  return (
    <div className="fade-in space-y-6">
      <BackLink href="/hr/people">{t("profile.back")}</BackLink>
      <header className="flex items-start gap-4">
        <Avatar name={me.name} size={64} />
        <div className="min-w-0">
          <h1 className="t-h1 flex flex-wrap items-center gap-2">
            {me.name}
            {!me.active && <Badge>{t("left")}</Badge>}
          </h1>
          <p className="t-body text-ink-2">{me.title}{me.department ? `, ${me.department}` : ""}</p>
          <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1.5">
            {facts.map((f) => (
              <div key={f.key} className="flex min-w-0 items-center gap-1.5">
                {icon(f.icon)}
                <dt className={f.showLabel ? "t-small text-ink-3" : "sr-only"}>{f.label}</dt>
                <dd className="t-small min-w-0 font-bold break-words text-ink">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,320px)]">
        <div className="min-w-0 space-y-6">
          <AtAGlance
            cycleName={p.cycle?.name ?? null}
            person={me}
            goals={goalCounts}
            oneToOnes={{ met: strip?.met ?? 0, due: strip?.due ?? 0, last: p.checkIns[0]?.held_on ?? null }}
            managerReview={{ done: p.review.managerStatus === "submitted", by: p.review.reviewerName, potential: p.review.potential }}
          />
          <Growth points={p.growth} firstName={first} />
          <Standouts {...stand} department={me.department} threshold={p.cycle ? { cycleId: p.cycle.id, cycleName: p.cycle.name, value: developBelow } : null} />
          <ScoresComparison rows={p.compare} peers={p.peers} showNames />
          {/* Supporting detail */}
          <GoalRows title={t("glance.goals")} goals={p.goals} manager={managerFirst} canEdit={false} add={null} today={now} />
          {strip && <OneToOnes strip={strip} items={p.oneToOnes} today={now} manager={managerFirst} idSuffix="-hr" />}
        </div>

        <aside className="space-y-6">
          <TeamTree
            manager={p.manager ? { id: p.manager.id, name: p.manager.name, title: p.manager.title, active: p.manager.active } : null}
            person={{ id: me.id, name: me.name, title: me.title }}
            reports={p.reports.map((r) => ({ id: r.id, name: r.name, title: r.title }))}
          />
          {leadership && leadership.total > 0 && <LeadershipCard data={leadership} />}
          <CompetencyCard axes={p.review.axes} />
        </aside>
      </div>
    </div>
  );
}
