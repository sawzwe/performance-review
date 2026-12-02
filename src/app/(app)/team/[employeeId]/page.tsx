import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { getCurrentCycle } from "@/features/cycles/service";
import { listPeople } from "@/features/people/service";
import { loadPersonInCycle } from "@/features/people/service";
import { SummaryCard } from "@/features/people/components/SummaryCard";
import { GoalList } from "@/features/goals/components/GoalList";
import { CheckInList } from "@/features/check-ins/components/CheckIns";
import { CheckInForm } from "@/features/check-ins/components/CheckInForm";
import { ReviewForm } from "@/features/reviews/components/ReviewForm";
import { Badge, Notice, PageHeader, Section } from "@/shared/ui";
import { fmtDate } from "@/shared/format";

export default async function TeamMemberPage({ params }: PageProps<"/team/[employeeId]">) {
  const user = await requireRole("manager");
  const { employeeId } = await params;
  const t = await getTranslations();
  const locale = await getLocale();
  const db = await createClient();
  const cycle = await getCurrentCycle(db);
  const people = await listPeople(db);
  const person = people.get(employeeId);
  if (!cycle || !person) notFound();

  const data = await loadPersonInCycle(db, cycle, employeeId, user.employeeId);
  const p = data.participant;
  const isReviewer = !!p && (p.reviewer_id === user.employeeId || p.secondary_reviewer_id === user.employeeId);
  if (!isReviewer && user.role !== "hr") notFound();

  const review = data.myReviews.find((r) => r.kind === "manager");
  const locked = review?.status === "submitted" || cycle.status !== "reviewing";
  const scoreOf = (kind: "goal" | "competency", id: string) => review?.scores.find((s) => (kind === "goal" ? s.goal_id : s.competency_id) === id);

  return (
    <>
      <PageHeader
        label={`${person.department} · ${cycle.name}`}
        title={person.fullName}
        description={`${person.title} · ${t("person.joined", { date: fmtDate(person.hireDate, locale) })}`}
        actions={<Link href="/team" className="text-sm text-accent hover:underline">← {t("nav.myTeam")}</Link>}
      />
      {p?.reason_code && <div className="mb-6"><Notice tone="accent">{t(`status.reason.${p.reason_code}`)}{p.note ? ` · ${p.note}` : ""}{p.secondary_reviewer_id === user.employeeId ? ` · ${t("team.previousManagerNote", { months: p.secondary_months })}` : ""}</Notice></div>}

      <div className="grid gap-x-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <Section><SummaryCard lines={data.summary} /></Section>
          <Section title={t("person.goals")}><GoalList goals={data.goals} editable={cycle.status !== "published"} /></Section>
          <Section title={t("review.manager")} actions={review && <Badge tone={review.status === "submitted" ? "good" : "accent"}>{t(`status.review.${review.status}`)}</Badge>}>
            {cycle.status !== "reviewing" && !review ? <Notice>{t("review.notOpen")}</Notice> : (
              <ReviewForm
                cycleId={cycle.id}
                employeeId={employeeId}
                kind="manager"
                locked={locked}
                lockedText={review?.submitted_at ? t("review.submitted", { date: fmtDate(review.submitted_at, locale) }) : undefined}
                overall={review?.overall_comment ?? null}
                goals={data.goals.map((g) => ({
                  id: g.id,
                  title: g.title,
                  hint: g.metric ?? undefined,
                  evidence: [t(`status.goal.${g.status}`), `${g.progress}%`, g.late_reason, g.cross_team_note].filter(Boolean).join(" · "),
                  score: scoreOf("goal", g.id)?.score,
                  comment: scoreOf("goal", g.id)?.comment,
                }))}
                competencies={data.competencies.map((c) => ({ id: c.id, title: t(`competency.${c.code}.name`), hint: t(`competency.${c.code}.description`), score: scoreOf("competency", c.id)?.score, comment: scoreOf("competency", c.id)?.comment }))}
              />
            )}
          </Section>
        </div>
        <Section title={t("person.checkIns")}>
          {cycle.status !== "published" && <CheckInForm cycleId={cycle.id} employeeId={employeeId} />}
          <CheckInList items={data.checkIns} people={people} />
        </Section>
      </div>
    </>
  );
}
