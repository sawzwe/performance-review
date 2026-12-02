import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { getCurrentCycle } from "@/features/cycles/service";
import { listPeople } from "@/features/people/service";
import { loadPersonInCycle } from "@/features/people/service";
import { listResultsFor } from "@/features/results/service";
import { SummaryCard } from "@/features/people/components/SummaryCard";
import { GoalList } from "@/features/goals/components/GoalList";
import { AddGoalForm } from "@/features/goals/components/GoalUpdateForm";
import { CheckInList } from "@/features/check-ins/components/CheckIns";
import { CheckInForm } from "@/features/check-ins/components/CheckInForm";
import { ReviewForm } from "@/features/reviews/components/ReviewForm";
import { ResultCard } from "@/features/results/components/ResultCard";
import { Badge, Empty, Notice, PageHeader, Section } from "@/shared/ui";
import { fmtDate } from "@/shared/format";

export default async function MyPerformance() {
  const user = await requireUser();
  const t = await getTranslations();
  const locale = await getLocale();
  const db = await createClient();
  const [cycle, people, results] = await Promise.all([getCurrentCycle(db), listPeople(db), listResultsFor(db, user.employeeId)]);
  const data = cycle ? await loadPersonInCycle(db, cycle, user.employeeId, user.employeeId) : null;
  const selfReview = data?.myReviews.find((r) => r.kind === "self");
  const inCycle = !!data?.participant && !data.participant.excluded;
  const canEditGoals = !!cycle && inCycle && ["draft", "active", "reviewing"].includes(cycle.status);
  const scoreOf = (kind: "goal" | "competency", id: string) => selfReview?.scores.find((s) => (kind === "goal" ? s.goal_id : s.competency_id) === id);
  const published = results.filter((r) => r.cycle?.status === "published");

  return (
    <>
      <PageHeader label={t("me.label")} title={t("me.title", { name: user.fullName.split(" ")[0] })} description={cycle ? t("me.cycle", { cycle: cycle.name, status: t(`status.cycle.${cycle.status}`) }) : undefined} />
      <div className="grid gap-x-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          {cycle && data && inCycle && (
            <>
              <Section><SummaryCard lines={data.summary} /></Section>
              <Section title={t("person.goals")} actions={<span className="text-xs text-mute">{t("me.goalsHint")}</span>}>
                <GoalList goals={data.goals} editable={canEditGoals} />
                {canEditGoals && cycle.status !== "reviewing" && <AddGoalForm cycleId={cycle.id} employeeId={user.employeeId} />}
              </Section>
              <Section title={t("review.self")} actions={selfReview && <Badge tone={selfReview.status === "submitted" ? "good" : "accent"}>{t(`status.review.${selfReview.status}`)}</Badge>}>
                {cycle.status !== "reviewing" && !selfReview ? <Notice>{t("review.notOpen")}</Notice> : (
                  <ReviewForm
                    cycleId={cycle.id}
                    employeeId={user.employeeId}
                    kind="self"
                    locked={selfReview?.status === "submitted" || cycle.status !== "reviewing"}
                    lockedText={selfReview?.submitted_at ? t("review.submitted", { date: fmtDate(selfReview.submitted_at, locale) }) : undefined}
                    overall={selfReview?.overall_comment ?? null}
                    goals={data.goals.map((g) => ({ id: g.id, title: g.title, hint: g.metric ?? undefined, score: scoreOf("goal", g.id)?.score, comment: scoreOf("goal", g.id)?.comment }))}
                    competencies={data.competencies.map((c) => ({ id: c.id, title: t(`competency.${c.code}.name`), hint: t(`competency.${c.code}.description`), score: scoreOf("competency", c.id)?.score, comment: scoreOf("competency", c.id)?.comment }))}
                  />
                )}
              </Section>
            </>
          )}
          {cycle && data && !inCycle && <Notice>{t("person.notInCycle")}</Notice>}
        </div>
        <div>
          <Section title={t("me.results")}>
            {cycle && cycle.status !== "published" && <p className="mb-4 text-sm text-mute">{t("me.pending")}</p>}
            {published.length === 0 ? <Empty>{t("me.noResults")}</Empty> : (
              <div className="space-y-8">
                {published.map((r) => <ResultCard key={r.cycle_id} cycleId={r.cycle_id} cycleName={r.cycle.name} rating={r.rating} publishedAt={r.published_at} details={r.details} canAsk />)}
              </div>
            )}
          </Section>
          {cycle && data && inCycle && (
            <Section title={t("person.checkIns")}>
              {cycle.status !== "published" && <CheckInForm cycleId={cycle.id} employeeId={user.employeeId} />}
              <CheckInList items={data.checkIns} people={people} />
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
