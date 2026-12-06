import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { fmtDate, today } from "@/shared/format";
import { Avatar, Badge, BackLink } from "@/shared/ui";
import { loadProfile } from "@/features/people/service";
import { ReviewReport } from "@/features/reviews/components/ReviewReport";
import { monthStrip } from "@/features/check-ins/cadence";
import { OneToOnes } from "@/features/check-ins/components/OneToOnes";
import { GoalRows } from "@/features/me/components/GoalRows";
import { AtAGlance, PastResults, TeamTree, WhatWasSaid } from "@/features/people/components/ProfileParts";

function months(from: string, to: string) {
  const a = new Date(`${from}T00:00:00Z`);
  const b = new Date(`${to}T00:00:00Z`);
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) - (b.getUTCDate() < a.getUTCDate() ? 1 : 0);
}

/**
 * A person, for HR. Read top to bottom: this cycle at a glance, what was said, the
 * ratings behind it, then goals and one-to-ones. On the side: who they are, where they
 * sit in the team, and how their results have moved. Read-only: goals belong to the
 * employee and their manager.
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
  // The result before this cycle's (past includes this cycle once it's published).
  const previous = me.past.find((r) => r.cycle !== p.cycle?.name && r.score !== null) ?? null;
  const managerFirst = p.manager?.name.split(" ")[0] ?? t("profile.theManager");

  const facts: [string, React.ReactNode][] = [
    [t("col.role"), me.title],
    [t("col.department"), me.department ?? "–"],
    [t("col.level"), t(`level.${me.seniority}`)],
    [t("profile.joined"), `${fmtDate(me.hireDate, locale)} (${tenure})`],
    [t("profile.email"), me.email],
  ];

  return (
    <div className="fade-in space-y-6">
      <BackLink href="/hr/people">{t("profile.back")}</BackLink>
      <header className="flex flex-wrap items-center gap-4">
        <Avatar name={me.name} size={64} />
        <div className="min-w-0">
          <h1 className="t-h1 flex flex-wrap items-center gap-2">
            {me.name}
            {!me.active && <Badge>{t("left")}</Badge>}
          </h1>
          <p className="t-body text-ink-2">{me.title}{me.department ? `, ${me.department}` : ""}</p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
        {/* Main: most important first */}
        <div className="min-w-0 space-y-6">
          <AtAGlance
            cycle={p.cycle ? { name: p.cycle.name, status: p.cycle.status } : null}
            person={me}
            previous={previous}
            oneToOnes={strip ? { met: strip.met, due: strip.due } : { met: 0, due: 0 }}
            selfStatus={p.review.selfStatus}
            managerStatus={p.review.managerStatus}
          />
          <WhatWasSaid manager={p.review.managerComment} managerName={p.review.reviewerName} self={p.review.selfComment} name={me.name} />
          <ReviewReport review={p.review} department={me.department} hideQuotes />
          <GoalRows goals={p.goals} manager={managerFirst} canEdit={false} add={null} today={now} />
          {strip && <OneToOnes strip={strip} items={p.oneToOnes} today={now} manager={managerFirst} idSuffix="-hr" />}
        </div>

        {/* Side: who they are and where they sit */}
        <aside className="space-y-6">
          <section aria-labelledby="about" className="rounded-xl bg-surface p-5 shadow-card">
            <h2 id="about" className="t-h3">{t("profile.about")}</h2>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2">
              {facts.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="t-small text-ink-3">{k}</dt>
                  <dd className="t-small font-bold break-words text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <TeamTree
            manager={p.manager ? { id: p.manager.id, name: p.manager.name, title: p.manager.title, active: p.manager.active } : null}
            person={{ id: me.id, name: me.name, title: me.title }}
            reports={p.reports.map((r) => ({ id: r.id, name: r.name, title: r.title }))}
          />
          <PastResults past={me.past} />
        </aside>
      </div>
    </div>
  );
}
