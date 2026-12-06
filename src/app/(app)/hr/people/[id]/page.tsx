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
import { standouts } from "@/features/people/standout";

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
  const p = await loadProfile(await createClient(), id);
  if (!p) notFound();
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
  const stand = standouts(p.competencies);

  // Who they are, as tiles in the header card (same tiles as "at a glance").
  const facts: [string, React.ReactNode][] = [
    [t("profile.level"), t(`level.${me.seniority}`)],
    [t("profile.joined"), `${fmtDate(me.hireDate, locale)} (${tenure})`],
    [t("profile.reportsTo"), p.manager?.name ?? t("profile.noManager")],
    [t("profile.email"), <a key="e" href={`mailto:${me.email}`} className="underline decoration-line-strong underline-offset-2 hover:decoration-ink">{me.email}</a>],
  ];

  return (
    <div className="fade-in space-y-6">
      <BackLink href="/hr/people">{t("profile.back")}</BackLink>
      <header className="rounded-xl bg-surface p-5 shadow-card">
        <div className="flex items-center gap-4">
          <Avatar name={me.name} size={64} />
          <div className="min-w-0">
            <h1 className="t-h1 flex flex-wrap items-center gap-2">
              {me.name}
              {!me.active && <Badge>{t("left")}</Badge>}
            </h1>
            <p className="t-body text-ink-2">{me.title}{me.department ? `, ${me.department}` : ""}</p>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k} className="min-w-0 rounded-lg bg-sunken px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
              <dt className="t-small text-ink-3">{k}</dt>
              <dd className="mt-0.5 text-[15px] leading-snug font-extrabold break-words text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,320px)]">
        <div className="min-w-0 space-y-6">
          <AtAGlance
            cycleName={p.cycle?.name ?? null}
            person={me}
            goals={goalCounts}
            oneToOnes={{ met: strip?.met ?? 0, due: strip?.due ?? 0, last: p.checkIns[0]?.held_on ?? null }}
            managerReview={{ done: p.review.managerStatus === "submitted", by: p.review.reviewerName }}
          />
          <Growth points={p.growth} firstName={first} />
          <Standouts {...stand} department={me.department} />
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
          <CompetencyCard axes={p.review.axes} department={me.department} />
        </aside>
      </div>
    </div>
  );
}
