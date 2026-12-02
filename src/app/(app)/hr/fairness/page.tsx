import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { getCurrentCycle, getCycle, listCycles } from "@/features/cycles/service";
import { computeCycleFairness } from "@/features/fairness/service";
import { PatternTable } from "@/features/fairness/components/PatternTable";
import { AcceptAllForm, DecisionForm } from "@/features/fairness/components/DecisionForm";
import { Badge, Empty, PageHeader, Section, scoreTone, table } from "@/shared/ui";

export default async function FairnessPage({ searchParams }: PageProps<"/hr/fairness">) {
  await requireRole("hr");
  const t = await getTranslations();
  const { cycle: cycleParam, all } = await searchParams;
  const db = await createClient();
  const cycle = typeof cycleParam === "string" ? await getCycle(db, cycleParam) : await getCurrentCycle(db);
  if (!cycle) return <Empty>{t("hr.noCycle")}</Empty>;
  const [f, cycles] = await Promise.all([computeCycleFairness(db, cycle), listCycles(db)]);
  const { engine, people } = f;
  const editable = cycle.status !== "published";
  const showAll = all === "1";
  const scored = engine.employees.filter((e) => e.rawScore !== null).sort((a, b) => Number(b.needsDecision) - Number(a.needsDecision) || (b.finalScore ?? 0) - (a.finalScore ?? 0));
  const rows = showAll ? scored : scored.filter((e) => e.needsDecision || e.decision || e.evidenceFlag);
  const outliers = engine.reviewers.filter((r) => r.correction !== 0);

  return (
    <>
      <PageHeader
        label={t("fairness.label")}
        title={t("fairness.title")}
        description={t("fairness.intro")}
        actions={
          <nav className="flex flex-wrap gap-1 text-sm">
            {cycles.filter((c) => c.status !== "draft").map((c) => (
              <Link key={c.id} href={`/hr/fairness?cycle=${c.id}`} className={`rounded px-2 py-1 ${c.id === cycle.id ? "bg-ink text-white" : "text-mute hover:text-ink"}`}>{c.name}</Link>
            ))}
          </nav>
        }
      />

      <Section title={t("hr.patterns")}>
        <p className="mb-3 text-sm text-mute">{t("hr.patternsHint", { avg: engine.orgMean?.toFixed(2) ?? "–", threshold: Number(cycle.bias_threshold), min: cycle.min_reviews_for_flag })}</p>
        <PatternTable reviewers={engine.reviewers} people={people} showExplanation />
        {editable && outliers.map((r) => (
          <div key={r.reviewerId} className="mt-4 rounded-md bg-panel p-4 text-sm">
            <p className="font-medium">{people.get(r.reviewerId)?.fullName}: {t("fairness.correction")} {r.correction > 0 ? "−" : "+"}{Math.abs(r.correction).toFixed(2)}</p>
            <AcceptAllForm cycleId={cycle.id} reviewerId={r.reviewerId} defaultReason={`${people.get(r.reviewerId)?.department} ratings run ${r.bias > 0 ? "above" : "below"} the company average by ${Math.abs(r.bias).toFixed(2)}.`} />
          </div>
        ))}
      </Section>

      <Section
        title={`${t("fairness.people")} (${rows.length})`}
        actions={<Link href={`/hr/fairness?cycle=${cycle.id}${showAll ? "" : "&all=1"}`} className="text-sm text-accent hover:underline">{showAll ? t("fairness.onlyPending") : `${t("fairness.people")}: ${scored.length}`}</Link>}
      >
        {rows.length === 0 ? <Empty>{t("fairness.noScores")}</Empty> : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr>
                  <th className={table.th}>{t("team.person")}</th>
                  <th className={`${table.th} text-right`}>{t("fairness.raw")}</th>
                  <th className={`${table.th} text-right`}>{t("fairness.suggested")}</th>
                  <th className={`${table.th} text-right`}>{t("fairness.final")}</th>
                  <th className={table.th}>{t("fairness.why")}</th>
                  {editable && <th className={table.th}>{t("fairness.decide")}</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => {
                  const p = people.get(e.employeeId)!;
                  return (
                    <tr key={e.employeeId}>
                      <td className={table.td}>
                        <Link href={`/people/${e.employeeId}`} className="font-medium hover:underline">{p.fullName}</Link>
                        <p className="text-xs text-mute">{p.department}</p>
                        {e.rank && <p className="text-xs text-mute">#{e.rank}{e.tied ? " =" : ""}</p>}
                      </td>
                      <td className={`${table.td} ${table.num}`}>{e.rawScore?.toFixed(2)}</td>
                      <td className={`${table.td} ${table.num}`}>{e.suggestedScore?.toFixed(2)}</td>
                      <td className={`${table.td} ${table.num}`}><Badge tone={scoreTone(e.finalScore)}>{e.finalScore?.toFixed(2)}</Badge></td>
                      <td className={`${table.td} max-w-md text-xs text-mute`}>
                        <ul className="list-disc space-y-0.5 pl-4">{e.explanation.map((x, i) => <li key={i}>{x}</li>)}</ul>
                        {e.evidenceFlag && <Badge tone="bad">{t(`status.flag.${e.evidenceFlag}`)}</Badge>}
                      </td>
                      {editable && (
                        <td className={`${table.td} min-w-80`}>
                          {e.decision && <p className="mb-2 text-xs text-good">{t("fairness.decided", { decision: t(`fairness.decision.${e.decision.decision}`) })}</p>}
                          <DecisionForm cycleId={cycle.id} employeeId={e.employeeId} suggested={e.suggestedScore!} raw={e.rawScore!} />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}
