import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { env } from "@/shared/config/env";
import { getCurrentCycle, listAudit, listTransitions } from "@/features/cycles/service";
import { computeCycleFairness, reviewerProgress } from "@/features/fairness/service";
import { isActive } from "@/features/people/service";
import { CycleStepper } from "@/features/cycles/components/CycleStepper";
import { TransitionButtons } from "@/features/cycles/components/TransitionButtons";
import { AssignReviewer, ExtendDeadline, RemindReviewer, ResetDemoButton } from "@/features/cycles/components/ParticipantActions";
import { PerformerList } from "@/features/fairness/components/Performers";
import { DistributionBars } from "@/features/fairness/components/Distribution";
import { PatternTable } from "@/features/fairness/components/PatternTable";
import { Badge, Empty, Notice, PageHeader, Section, Stat, btn } from "@/shared/ui";
import { fmtDate, inDays } from "@/shared/format";

export default async function HrDashboard() {
  await requireRole("hr");
  const t = await getTranslations();
  const locale = await getLocale();
  const db = await createClient();
  const cycle = await getCurrentCycle(db);
  if (!cycle) {
    return (
      <>
        <PageHeader label={t("hr.label")} title={t("nav.overview")} />
        <Empty>{t("hr.noCycle")} <Link className="text-accent underline" href="/hr/cycles">{t("cycles.create")}</Link></Empty>
      </>
    );
  }

  const [f, transitions, activity] = await Promise.all([computeCycleFairness(db, cycle), listTransitions(db, cycle.status), listAudit(db, 8)]);
  const { engine, people, participants } = f;
  const included = participants.filter((p) => !p.excluded);
  const excluded = participants.length - included.length;
  const unranked = included.filter((p) => !p.rankable).length;
  const submitted = included.filter((p) => f.managerReviews.some((r) => r.employee_id === p.employee_id && r.reviewer_id === p.reviewer_id && r.status === "submitted")).length;
  const selfDone = f.selfReviews.filter((r) => r.status === "submitted" && included.some((p) => p.employee_id === r.employee_id)).length;
  const reviewers = reviewerProgress(f);
  const late = reviewers.filter((r) => r.submitted < r.total);
  const overdue = reviewers.filter((r) => r.overdue);
  const noReviewer = included.filter((p) => !p.reviewer_id || !isActive(people.get(p.reviewer_id) ?? { endDate: null }));
  const managers = [...people.values()].filter((p) => isActive(p) && [...people.values()].some((x) => x.managerId === p.id && isActive(x)));
  const comp = Math.round(Number(cycle.competency_weight ?? 0.3) * 100);

  return (
    <>
      <PageHeader
        label={t("hr.label")}
        title={cycle.name}
        description={`${t("hr.deadline", { date: fmtDate(cycle.review_deadline, locale) })} · ${t("cycles.settings", { goal: 100 - comp, comp, bias: Number(cycle.bias_threshold), min: cycle.min_reviews_for_flag, tenure: cycle.min_tenure_days })}`}
        actions={<Link href={`/hr/cycles/${cycle.id}`} className={btn.secondary}>{t("cycles.participants")}</Link>}
      />

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <CycleStepper status={cycle.status} />
        <TransitionButtons cycleId={cycle.id} transitions={transitions.map((x) => ({ to: x.to_status, label: x.label }))} />
      </div>

      <div className="mb-10 grid grid-cols-2 gap-6 md:grid-cols-5">
        <Stat label={t("hr.stats.included")} value={included.length} hint={t("hr.stats.includedHint", { excluded, unranked })} />
        <Stat label={t("hr.stats.managerReviews")} value={`${submitted}/${included.length}`} tone={submitted < included.length ? "warn" : "good"} />
        <Stat label={t("hr.stats.selfReviews")} value={`${selfDone}/${included.length}`} />
        <Stat label={t("hr.stats.overdue")} value={overdue.length} tone={overdue.length ? "bad" : "good"} />
        <Stat label={t("hr.stats.decisions")} value={engine.pendingDecisions} tone={engine.pendingDecisions ? "warn" : "good"} hint={<Link href="/hr/fairness" className="text-accent hover:underline">{t("hr.openFairness")} →</Link>} />
      </div>

      <div className="grid gap-x-12 lg:grid-cols-2">
        <Section title={t("hr.attention")}>
          {late.length === 0 && noReviewer.length === 0 && <Empty>{t("hr.attentionEmpty")}</Empty>}
          <ul className="divide-y divide-line">
            {noReviewer.map((p) => {
              const person = people.get(p.employee_id)!;
              const former = p.reviewer_id ? people.get(p.reviewer_id) : undefined;
              const skip = former?.managerId ? people.get(former.managerId) : undefined;
              const options = [...(skip ? [skip] : []), ...managers.filter((m) => m.id !== skip?.id && m.id !== p.employee_id)].map((m) => ({ id: m.id, label: `${m.fullName} · ${m.title}` }));
              return (
                <li key={p.id} className="py-3">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge tone="bad">{t("hr.needsReviewer")}</Badge>
                    <Link href={`/people/${p.employee_id}`} className="font-semibold hover:underline">{person.fullName}</Link>
                    <span className="text-xs text-mute">{person.title}{p.reason_code ? ` · ${t(`status.reason.${p.reason_code}`)}` : ""}{former ? ` (${former.fullName})` : ""}</span>
                  </div>
                  <AssignReviewer participantId={p.id} options={options} />
                </li>
              );
            })}
            {late.map((r) => {
              const person = people.get(r.reviewerId)!;
              const missing = r.total - r.submitted;
              return (
                <li key={r.reviewerId} className="py-3">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge tone={r.overdue ? "bad" : "warn"}>{r.overdue ? t("hr.overdueBy") : t("hr.dueBy", { date: fmtDate(r.deadline, locale) })}</Badge>
                    <span className="font-semibold">{person.fullName}</span>
                    <span className="text-xs text-mute">{person.department} · {t("hr.late", { done: r.submitted, total: r.total })}</span>
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    <RemindReviewer cycleId={cycle.id} reviewerId={r.reviewerId} message={t("hr.remindMessage", { missing })} />
                    <ExtendDeadline participantIds={r.participantIds} defaultDate={inDays(7)} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>

        <Section title={t("hr.distribution")}>
          <DistributionBars data={engine.distribution} />
          <p className="mt-3 text-xs text-mute">{t("hr.distributionHint")}</p>
        </Section>

        <Section title={t("hr.high")} actions={<span className="text-xs text-mute">{t("hr.highHint")}</span>}>
          <PerformerList items={engine.high} people={people} />
        </Section>
        <Section title={t("hr.low")} actions={<span className="text-xs text-mute">{t("hr.lowHint")}</span>}>
          <PerformerList items={engine.low} people={people} />
        </Section>
      </div>
      {cycle.status !== "published" && <Notice tone="warn">{t("hr.provisional")}</Notice>}

      <Section className="mt-10" title={t("hr.patterns")} actions={<Link href="/hr/fairness" className={btn.ghost}>{t("hr.openFairness")} →</Link>}>
        <p className="mb-3 text-sm text-mute">{t("hr.patternsHint", { avg: engine.orgMean?.toFixed(2) ?? "–", threshold: Number(cycle.bias_threshold), min: cycle.min_reviews_for_flag })}</p>
        <PatternTable reviewers={engine.reviewers} people={people} />
      </Section>

      <div className="grid gap-x-12 lg:grid-cols-2">
        <Section title={t("hr.activity")}>
          <ul className="space-y-2 text-sm">
            {activity.map((a) => (
              <li key={a.id} className="flex justify-between gap-4">
                <span><span className="font-medium">{people.get(a.actor_employee_id ?? "")?.fullName ?? "System"}</span> <span className="text-mute">{a.action}</span></span>
                <span className="num shrink-0 text-xs text-mute">{fmtDate(a.at, locale)}</span>
              </li>
            ))}
          </ul>
        </Section>
        {env.demoMode && (
          <Section title={t("hr.reset")}>
            <p className="mb-3 text-sm text-mute">{t("hr.resetHint")}</p>
            <ResetDemoButton />
          </Section>
        )}
      </div>
    </>
  );
}
