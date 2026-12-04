import { getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { inDays, today } from "@/shared/format";
import { EmptyState } from "@/shared/ui";
import { loadMyHome } from "@/features/people/service";
import { journey } from "@/features/goals/journey";
import { monthStrip } from "@/features/check-ins/cadence";
import { MyResult } from "@/features/results/components/MyResult";
import { OneToOnes } from "@/features/check-ins/components/OneToOnes";
import { LogOneToOne } from "@/features/check-ins/components/LogOneToOne";
import { NextStep } from "@/features/me/components/NextStep";
import { MyTeam } from "@/features/me/components/MyTeam";
import { GoalRows } from "@/features/me/components/GoalRows";
import { HowItWorks } from "@/features/me/components/HowItWorks";

/**
 * My performance (everyone): where I am in the year and the one thing to do next,
 * my team, my goals, my one-to-ones, and my results. Built for a phone first.
 */
export default async function MyPerformancePage() {
  const user = await requireUser();
  const t = await getTranslations("me");
  const h = await loadMyHome(await createClient(), user.employeeId);
  if (!h.cycle) return <EmptyState title={t("noCycle")} />;

  const now = today();
  const strip = monthStrip({ start: h.cycle.period_start, end: h.cycle.period_end, today: now, dates: h.checkIns.map((c) => c.heldOn) });
  const current = h.results.find((r) => r.cycleId === h.cycle!.id);
  const past = h.results.filter((r) => r.cycleId !== h.cycle!.id);
  const j = journey({
    cycleStatus: h.cycle.status,
    inCycle: h.inCycle,
    goals: h.goals.map((g) => ({ id: g.id, approval: g.approval, weight: g.weight, approvalNote: g.approval_note })),
    selfStatus: h.selfStatus,
    hasResult: !!current,
    daysSinceOneToOne: strip.daysSinceLast,
  });
  const manager = h.manager?.name.split(" ")[0] ?? t("yourManager");
  const goalsOpen = ["draft", "active", "reviewing"].includes(h.cycle.status) && h.inCycle;
  const fix = j.next.kind === "fixGoal" ? h.goals.find((g) => g.id === (j.next as { goalId: string }).goalId) : undefined;
  const add = goalsOpen ? { cycleId: h.cycle.id, employeeId: user.employeeId, defaultDue: inDays(30) } : null;

  return (
    <div className="fade-in mx-auto max-w-3xl space-y-5">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="t-h1">{t("title")}</h1>
        <p className="t-small text-ink-3">{h.cycle.name}</p>
      </header>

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
          fixGoal: fix ? { id: fix.id, title: fix.title, metric: fix.metric, weight: fix.weight, due: fix.due_date } : undefined,
        }}
      />

      {current && (
        <div id="result" className="scroll-mt-4">
          <MyResult r={current} />
        </div>
      )}

      <MyTeam department={h.me?.department ?? null} manager={h.manager} teammates={h.teammates} />

      <GoalRows goals={h.goals} manager={manager} canEdit={goalsOpen} add={j.next.kind === "addGoal" || j.next.kind === "fillWeights" ? null : add} today={now} />

      {h.inCycle && (
        <OneToOnes
          strip={strip}
          items={h.checkIns}
          action={j.next.kind === "logOneToOne" ? undefined : <LogOneToOne cycleId={h.cycle.id} employeeId={user.employeeId} withName={manager} today={now} />}
        />
      )}

      {past.length > 0 && (
        <details className="group rounded-xl bg-surface p-5 shadow-card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
            <span className="t-h3">{t("past", { n: past.length })}</span>
            <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 text-ink-3 transition-transform group-open:rotate-180">
              <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <div className="mt-4 space-y-6 divide-y-2 divide-line [&>*+*]:pt-6">
            {past.map((r) => <MyResult key={r.cycleId} r={r} plain />)}
          </div>
        </details>
      )}

      <HowItWorks open={h.goals.length === 0} manager={manager} />
    </div>
  );
}
