import { getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { inDays, today } from "@/shared/format";
import { loadMyHome } from "@/features/people/service";
import { journey } from "@/features/goals/journey";
import { monthStrip } from "@/features/check-ins/cadence";
import { MyResult } from "@/features/results/components/MyResult";
import { OneToOnes } from "@/features/check-ins/components/OneToOnes";
import { LogOneToOne } from "@/features/check-ins/components/LogOneToOne";
import { NextStep } from "@/features/me/components/NextStep";
import { MyProfile } from "@/features/me/components/MyProfile";
import { GoalRows } from "@/features/me/components/GoalRows";
import { PeerReviews } from "@/features/me/components/PeerReviews";
import { loadLatestLeadership, loadMyPeerReviews, loadMyUpward } from "@/features/reviews/service";
import { UpwardCard } from "@/features/me/components/UpwardCard";
import { LeadershipCard } from "@/features/people/components/LeadershipCard";
import { NoCycleYet } from "@/features/cycles/components/NoCycleYet";

/**
 * My performance (everyone): where I am in the year and the one thing to do next,
 * my team, my goals, my one-to-ones, and my results. Built for a phone first.
 */
export default async function MyPerformancePage() {
  const user = await requireUser();
  const t = await getTranslations("me");
  const db = await createClient();
  const [h, peers, upward] = await Promise.all([loadMyHome(db, user.employeeId), loadMyPeerReviews(db, user.employeeId), loadMyUpward(db, user.employeeId)]);
  if (!h.cycle) return <NoCycleYet hr={false} />;
  // Managers see how their team rated them once results are out (averages only, latest
  // published cycle). Employees with no reports are skipped.
  const leadership = user.role !== "employee" ? await loadLatestLeadership(db, user.employeeId) : null;

  const now = today();
  const strip = monthStrip({ start: h.cycle.period_start, end: h.cycle.period_end, today: now, dates: h.checkIns.map((c) => c.heldOn) });
  const current = h.results.find((r) => r.cycleId === h.cycle!.id);
  const past = h.results.filter((r) => r.cycleId !== h.cycle!.id);
  const j = journey({
    cycleStatus: h.cycle.status,
    inCycle: h.inCycle,
    goals: h.goals.map((g) => ({ id: g.id, approval: g.approval, approvalNote: g.approval_note })),
    selfStatus: h.selfStatus,
    hasResult: !!current,
    daysSinceOneToOne: strip.daysSinceLast,
  });
  const manager = h.manager?.name.split(" ")[0] ?? t("yourManager");
  const goalsOpen = ["draft", "active", "reviewing"].includes(h.cycle.status) && h.inCycle;
  const fix = j.next.kind === "fixGoal" ? h.goals.find((g) => g.id === (j.next as { goalId: string }).goalId) : undefined;
  const add = goalsOpen ? { cycleId: h.cycle.id, employeeId: user.employeeId, defaultDue: inDays(30) } : null;

  const profile = { me: h.me, manager: h.manager, teammates: h.teammates };
  // One-to-ones: while this month has none, logging one is the main thing to do there
  // (unless the next-step card at the top already asks for it).
  const monthOpen = !strip.months.find((c) => c.key === now.slice(0, 7))?.met;
  const log = (big: boolean) => (
    <LogOneToOne
      cycleId={h.cycle!.id}
      employeeId={user.employeeId}
      withName={manager}
      today={now}
      variant={big ? "primary" : "secondary"}
      size="md"
    />
  );
  const oneToOnes = (idSuffix: string) =>
    h.inCycle ? (
      <OneToOnes strip={strip} items={h.checkIns} today={now} manager={manager} idSuffix={idSuffix} action={log(monthOpen && j.next.kind !== "logOneToOne")} />
    ) : null;

  return (
    <div className="fade-in mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="t-h1">{t("title")}</h1>
        <p className="t-small text-ink-3">{h.cycle.name}</p>
      </header>

      {/* Phone: one column. PC: your work on the left, your profile on the right. */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
        <div className="min-w-0 space-y-5">
          <NextStep
            step={j.step}
            next={j.next}
            ctx={{
              cycleId: h.cycle.id,
              employeeId: user.employeeId,
              manager,
              deadline: h.deadline,
              today: now,
              defaultDue: inDays(30),
              reminder: h.reminder,
              closedWithoutReview: h.closedWithoutReview,
              fixGoal: fix ? { id: fix.id, title: fix.title, metric: fix.metric, priority: fix.priority, due: fix.due_date } : undefined,
            }}
          />

          {peers && peers.open && <PeerReviews items={peers.items} open={peers.open} deadline={peers.deadline} />}

          {upward && <UpwardCard manager={upward.manager} status={upward.status} />}

          {current && (
            <div id="result" className="scroll-mt-4">
              <MyResult r={current} />
            </div>
          )}

          {/* On a phone, who you work with comes early: newcomers need it first. */}
          <div className="lg:hidden">
            <MyProfile {...profile} idSuffix="-phone" />
          </div>

          {leadership && (
            <div className="lg:hidden">
              <LeadershipCard data={leadership} mine idSuffix="-phone" />
            </div>
          )}

          <GoalRows goals={h.goals} manager={manager} canEdit={goalsOpen} add={j.next.kind === "addGoal" ? null : add} today={now} />

          <div className="lg:hidden">{oneToOnes("-phone")}</div>

          {past.length > 0 && (
            <div className="lg:hidden">
              <MyProfile {...profile} me={null} past={past} pastOnly idSuffix="-phone-past" />
            </div>
          )}
        </div>

        <aside className="hidden space-y-5 lg:block">
          <MyProfile {...profile} past={past} idSuffix="-pc" />
          {leadership && <LeadershipCard data={leadership} mine />}
          {oneToOnes("-pc")}
        </aside>
      </div>
    </div>
  );
}
