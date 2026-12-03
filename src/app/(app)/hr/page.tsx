import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { daysBetween, fmtDate, today } from "@/shared/format";
import { Avatar, Badge, buttonClass, Card, ClayArt, EmptyState, ListRow, PageHeader, Progress, Stat } from "@/shared/ui";
import { loadHrDashboard, type HrDashboard } from "@/features/dashboard/service";
import { StageTracker } from "@/features/dashboard/components/StageTracker";
import { RatingSpread } from "@/features/dashboard/components/RatingSpread";
import { RemindButton } from "@/features/dashboard/components/RemindButton";

export default async function HrDashboardPage() {
  await requireRole("hr");
  const [t, locale] = await Promise.all([getTranslations("hr"), getLocale()]);
  const d = await loadHrDashboard(await createClient());

  if (!d) {
    return <EmptyState title={t("noCycle.title")}>{t("noCycle.body")}</EmptyState>;
  }

  const { cycle, totals } = d;
  const open = totals.included - totals.reviewed;
  const pct = totals.included ? Math.round((totals.reviewed / totals.included) * 100) : 0;
  const deadline = fmtDate(cycle.review_deadline, locale);

  return (
    <div className="max-w-6xl space-y-6">
      <PageHeader
        art={<ClayArt variant="small" />}
        title={cycle.name}
        description={open > 0 ? t("lead.open", { deadline, open, total: totals.included }) : t("lead.done")}
        actions={
          <Link href="/hr/fairness" className={buttonClass()}>
            {t("openFairness")}
          </Link>
        }
      />

      <StageTracker status={cycle.status} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t("stat.reviewed")} value={`${totals.reviewed} / ${totals.included}`} detail={t("stat.reviewedDetail", { pct })} />
        <Stat label={t("stat.overdue")} value={totals.overdueReviewers} detail={t("stat.overdueDetail")} tone={totals.overdueReviewers ? "warning" : undefined} />
        <Stat label={t("stat.needsReviewer")} value={totals.needsReviewer} detail={t("stat.needsReviewerDetail")} tone={totals.needsReviewer ? "danger" : undefined} />
        <Stat label={t("stat.decisions")} value={totals.pendingDecisions} detail={t("stat.decisionsDetail")} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
        <Attention d={d} />

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="t-h3">{t("departments.title")}</h2>
            <ul className="mt-4 space-y-3.5">
              {d.departments.map((dep) => {
                const share = dep.total ? dep.done / dep.total : 0;
                return (
                  <li key={dep.name} className="space-y-1.5">
                    <div className="t-small flex justify-between gap-3">
                      <span>{dep.name}</span>
                      <span className="num text-ink-2">{t("departments.count", { done: dep.done, total: dep.total })}</span>
                    </div>
                    <Progress value={share} label={t("departments.aria", { name: dep.name })} tone={share === 1 ? "success" : share < 0.5 ? "warning" : "brand"} />
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="t-h3">{t("spread.title")}</h2>
            <p className="t-small mt-1 mb-4 text-ink-3">{open > 0 ? t("spread.provisional", { open }) : t("spread.final")}</p>
            <RatingSpread distribution={d.distribution} />
          </Card>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Performers title={t("performers.high")} empty={t("performers.emptyHigh")} rows={d.high} tone="success" />
        <Performers title={t("performers.low")} empty={t("performers.emptyLow")} rows={d.low} tone="warning" />
      </div>
    </div>
  );
}

async function Attention({ d }: { d: NonNullable<HrDashboard> }) {
  const [t, locale] = await Promise.all([getTranslations("hr"), getLocale()]);
  const now = today();
  const nothing = !d.owing.length && !d.needsReviewer.length && !d.patterns.length;

  return (
    <Card className="p-5">
      <h2 className="t-h3">{t("attention.title")}</h2>
      {nothing && <p className="t-body mt-3 text-ink-2">{t("attention.nothing")}</p>}

      {d.needsReviewer.length > 0 && (
        <section className="mt-4">
          <h3 className="t-small mb-2 text-ink-2">{t("attention.noReviewer")}</h3>
          <div className="space-y-2">
            {d.needsReviewer.map((n) => (
              <ListRow
                key={n.person.id}
                leading={<Avatar name={n.person.name} size={36} />}
                title={n.person.name}
                subtitle={n.formerReviewer ? t("attention.reviewerLeft", { name: n.formerReviewer.name }) : t("attention.noManager")}
                trailing={
                  <Link href={`/hr/people?focus=${n.person.id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>
                    {t("attention.assign")}
                  </Link>
                }
              />
            ))}
          </div>
        </section>
      )}

      {d.owing.length > 0 && (
        <section className="mt-5">
          <h3 className="t-small mb-2 text-ink-2">{t("attention.late")}</h3>
          <div className="space-y-2">
            {d.owing.map((o) => (
              <ListRow
                key={o.reviewer.id}
                leading={<Avatar name={o.reviewer.name} size={36} />}
                title={o.reviewer.name}
                subtitle={
                  o.extendedCount
                    ? t("attention.owingExtended", { open: o.open, total: o.total, extended: o.extendedCount, date: fmtDate(o.extendedTo, locale) })
                    : t("attention.owing", { open: o.open, total: o.total, dept: o.reviewer.department ?? "" })
                }
                trailing={
                  <div className="flex items-center gap-2">
                    {o.overdueSince ? (
                      <Badge tone="danger" dot>{t("attention.overdue", { days: daysBetween(o.overdueSince, now) })}</Badge>
                    ) : o.extendedCount ? (
                      <Badge tone="info" dot>{t("attention.extended", { date: fmtDate(o.extendedTo, locale) })}</Badge>
                    ) : (
                      <Badge>{t("attention.due", { date: fmtDate(o.nextDeadline, locale) })}</Badge>
                    )}
                    {o.overdueSince && (
                      <RemindButton
                        cycleId={d.cycle.id}
                        reviewerId={o.reviewer.id}
                        message={t("attention.remindMessage", { cycle: d.cycle.name, open: o.overdueCount })}
                        label={t("attention.remind")}
                        doneLabel={t("attention.reminded")}
                        alreadyLabel={o.remindedAt && o.remindedAt.slice(0, 10) === now ? t("attention.remindedToday") : undefined}
                      />
                    )}
                  </div>
                }
              />
            ))}
          </div>
        </section>
      )}

      {d.patterns.length > 0 && (
        <section className="mt-5">
          <h3 className="t-small mb-2 text-ink-2">{t("attention.patterns")}</h3>
          <div className="space-y-2">
            {d.patterns.map((p) => (
              <ListRow
                key={p.reviewer.id}
                leading={<Avatar name={p.reviewer.name} size={36} />}
                title={p.reviewer.name}
                subtitle={t(p.flag === "lenient" ? "attention.higher" : "attention.lower", { diff: Math.abs(p.bias).toFixed(1), n: p.n })}
                trailing={<Badge tone="warning" dot>{t(`attention.${p.flag}`)}</Badge>}
              />
            ))}
          </div>
          <Link href="/hr/fairness" className={buttonClass({ variant: "ghost", size: "sm", block: false }) + " mt-2"}>
            {t("attention.review")}
          </Link>
        </section>
      )}
    </Card>
  );
}

async function Performers({ title, empty, rows, tone }: { title: string; empty: string; rows: NonNullable<HrDashboard>["high"]; tone: "success" | "warning" }) {
  const t = await getTranslations("hr.performers");
  const tr = await getTranslations("rating");
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="t-h3">{title}</h2>
        <Link href="/hr/fairness" className={buttonClass({ variant: "ghost", size: "sm" })}>
          {t("all")}
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="t-body mt-3 text-ink-2">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((r) => (
            <li key={r.person.id}>
              <ListRow
                leading={<Avatar name={r.person.name} size={36} />}
                title={r.person.name}
                subtitle={r.rating ? tr(String(r.rating)) : r.person.title}
                trailing={
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <Badge tone={tone} className="num">{r.score?.toFixed(2)}</Badge>
                    {r.goalsTotal > 0 && <Badge className="max-sm:hidden">{t("goals", { done: r.goalsDone, total: r.goalsTotal })}</Badge>}
                    {r.crossTeam && <Badge tone="info" className="max-sm:hidden">{t("crossTeam")}</Badge>}
                    {r.adjusted && <Badge tone="brand" className="max-sm:hidden">{t("adjusted")}</Badge>}
                  </div>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
