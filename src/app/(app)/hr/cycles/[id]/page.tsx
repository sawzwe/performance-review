import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { getCycle, listTransitions } from "@/features/cycles/service";
import { computeCycleFairness } from "@/features/fairness/service";
import { isActive } from "@/features/people/service";
import { CycleStepper } from "@/features/cycles/components/CycleStepper";
import { TransitionButtons } from "@/features/cycles/components/TransitionButtons";
import { AssignReviewer, ExcludeToggle, ExtendDeadline, RankToggle } from "@/features/cycles/components/ParticipantActions";
import { Badge, PageHeader, Section, scoreTone, table, type Tone } from "@/shared/ui";
import { fmtDate, inDays } from "@/shared/format";

const statusTone: Record<string, Tone> = { excluded: "neutral", needs_reviewer: "bad", missing_review: "warn", pending_decision: "accent", ready: "good" };

export default async function CycleDetail({ params }: PageProps<"/hr/cycles/[id]">) {
  await requireRole("hr");
  const { id } = await params;
  const t = await getTranslations();
  const locale = await getLocale();
  const db = await createClient();
  const cycle = await getCycle(db, id);
  if (!cycle) notFound();
  const [f, transitions] = await Promise.all([computeCycleFairness(db, cycle), listTransitions(db, cycle.status)]);
  const { people } = f;
  const managers = [...people.values()].filter((p) => isActive(p) && [...people.values()].some((x) => x.managerId === p.id));
  const editable = cycle.status !== "published";
  const rows = f.participants
    .map((p) => ({ p, person: people.get(p.employee_id)!, e: f.engine.employees.find((x) => x.employeeId === p.employee_id)! }))
    .sort((a, b) => (a.person.department ?? "").localeCompare(b.person.department ?? "") || a.person.fullName.localeCompare(b.person.fullName));

  return (
    <>
      <PageHeader label={t("cycles.label")} title={cycle.name} description={`${fmtDate(cycle.period_start, locale)} – ${fmtDate(cycle.period_end, locale)} · ${t("hr.deadline", { date: fmtDate(cycle.review_deadline, locale) })}`} actions={<Link href="/hr/cycles" className="text-sm text-accent hover:underline">← {t("nav.cycles")}</Link>} />
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <CycleStepper status={cycle.status} />
        <TransitionButtons cycleId={cycle.id} transitions={transitions.map((x) => ({ to: x.to_status, label: x.label }))} />
      </div>
      <Section title={`${t("cycles.participants")} (${rows.length})`}>
        <div className={table.wrap}>
          <table className={table.table}>
            <thead>
              <tr>
                <th className={table.th}>{t("team.person")}</th>
                <th className={table.th}>{t("cycles.reviewer")}</th>
                <th className={table.th}>{t("cycles.review")}</th>
                <th className={`${table.th} text-right`}>{t("cycles.score")}</th>
                <th className={table.th}>{t("cycles.flags")}</th>
                {editable && <th className={table.th}>{t("cycles.actions")}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, person, e }) => {
                const reviewer = p.reviewer_id ? people.get(p.reviewer_id) : undefined;
                const secondary = p.secondary_reviewer_id ? people.get(p.secondary_reviewer_id) : undefined;
                const reviewerGone = !reviewer || !isActive(reviewer);
                return (
                  <tr key={p.id} className={p.excluded ? "opacity-60" : ""}>
                    <td className={table.td}>
                      <Link href={`/people/${p.employee_id}`} className="font-medium hover:underline">{person.fullName}</Link>
                      <p className="text-xs text-mute">{person.title} · {person.department}</p>
                    </td>
                    <td className={table.td}>
                      <p className={reviewerGone ? "text-bad" : ""}>{reviewer?.fullName ?? "–"}</p>
                      {secondary && <p className="text-xs text-mute">{t("cycles.previousManager", { name: secondary.fullName, months: p.secondary_months })}</p>}
                      {p.deadline_override && <p className="text-xs text-warn">{t("cycles.extended", { date: fmtDate(p.deadline_override, locale) })}</p>}
                    </td>
                    <td className={table.td}><Badge tone={statusTone[e.status]}>{t(`status.participant.${e.status}`)}</Badge></td>
                    <td className={`${table.td} ${table.num}`}>
                      {e.finalScore !== null ? <Badge tone={scoreTone(e.finalScore)}>{e.finalScore.toFixed(2)}</Badge> : "–"}
                      {e.rank && <p className="text-xs text-mute">#{e.rank}</p>}
                    </td>
                    <td className={table.td}>
                      <span className="flex max-w-xs flex-wrap gap-1">
                        {p.reason_code && <Badge>{t(`status.reason.${p.reason_code}`)}</Badge>}
                        {!p.rankable && !p.excluded && p.reason_code !== "new_joiner" && <Badge>{t("cycles.rankOff")}</Badge>}
                        {e.evidenceFlag && <Badge tone="bad">{t(`status.flag.${e.evidenceFlag}`)}</Badge>}
                      </span>
                      {p.note && <p className="mt-1 max-w-xs text-xs text-mute">{p.note}</p>}
                    </td>
                    {editable && (
                      <td className={`${table.td} min-w-56 space-y-2`}>
                        {!p.excluded && reviewerGone && (
                          <AssignReviewer participantId={p.id} options={managers.filter((m) => m.id !== p.employee_id).map((m) => ({ id: m.id, label: m.fullName }))} />
                        )}
                        {!p.excluded && e.status === "missing_review" && <ExtendDeadline participantIds={[p.id]} defaultDate={inDays(7)} />}
                        <div className="flex flex-wrap gap-1">
                          <ExcludeToggle participantId={p.id} excluded={p.excluded} />
                          {!p.excluded && <RankToggle participantId={p.id} rankable={p.rankable} />}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
