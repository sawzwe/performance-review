import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { getCurrentCycle } from "@/features/cycles/service";
import { listPeople } from "@/features/people/service";
import { loadPersonInCycle } from "@/features/people/service";
import { listResultsFor } from "@/features/results/service";
import { SummaryCard } from "@/features/people/components/SummaryCard";
import { GoalList } from "@/features/goals/components/GoalList";
import { CheckInList } from "@/features/check-ins/components/CheckIns";
import { ResultCard } from "@/features/results/components/ResultCard";
import { Empty, Notice, PageHeader, Section } from "@/shared/ui";
import { fmtDate } from "@/shared/format";

/** Read-only profile. RLS decides what the viewer can see; non-HR viewers are sent to their own views. */
export default async function PersonPage({ params }: PageProps<"/people/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  if (id === user.employeeId) redirect("/me");
  if (user.role !== "hr") redirect(`/team/${id}`);
  const t = await getTranslations();
  const locale = await getLocale();
  const db = await createClient();
  const [cycle, people, results] = await Promise.all([getCurrentCycle(db), listPeople(db), listResultsFor(db, id)]);
  const person = people.get(id);
  if (!person) notFound();
  const data = cycle ? await loadPersonInCycle(db, cycle, id, user.employeeId) : null;
  const manager = person.managerId ? people.get(person.managerId) : undefined;
  return (
    <>
      <PageHeader
        label={`${person.department ?? ""}${cycle ? ` · ${cycle.name}` : ""}`}
        title={person.fullName}
        description={`${person.title} · ${t("person.joined", { date: fmtDate(person.hireDate, locale) })}${manager ? ` · ${manager.fullName}` : ""}${person.endDate ? ` · ${t("status.reason.resigned")} ${fmtDate(person.endDate, locale)}` : ""}`}
        actions={cycle && <Link href={`/hr/cycles/${cycle.id}`} className="text-sm text-accent hover:underline">← {t("cycles.participants")}</Link>}
      />
      {data?.participant?.reason_code && <div className="mb-6"><Notice tone="accent">{t(`status.reason.${data.participant.reason_code}`)}{data.participant.note ? ` · ${data.participant.note}` : ""}</Notice></div>}
      <div className="grid gap-x-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          {data && <Section><SummaryCard lines={data.summary} /></Section>}
          {data && <Section title={t("person.goals")}><GoalList goals={data.goals} editable={false} /></Section>}
          <Section title={t("person.results")}>
            {results.length === 0 ? <Empty>{t("me.noResults")}</Empty> : <div className="space-y-8">{results.map((r) => <ResultCard key={r.cycle_id} cycleId={r.cycle_id} cycleName={r.cycle.name} rating={r.rating} publishedAt={r.published_at} details={r.details} canAsk={false} />)}</div>}
          </Section>
        </div>
        {data && <Section title={t("person.checkIns")}><CheckInList items={data.checkIns} people={people} /></Section>}
      </div>
    </>
  );
}
