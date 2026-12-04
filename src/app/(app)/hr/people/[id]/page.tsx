import Link from "next/link";
import { BackLink } from "@/shared/ui";
import { notFound } from "next/navigation";
import { monthStrip } from "@/features/check-ins/cadence";
import { MonthStrip } from "@/features/check-ins/components/OneToOnes";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { fmtDate, today } from "@/shared/format";
import { Avatar, Badge, ListRow, type Tone } from "@/shared/ui";
import { loadProfile } from "@/features/people/service";
import { ReviewReport } from "@/features/reviews/components/ReviewReport";
import { AddGoalDialog, UpdateGoalDialog } from "@/features/goals/components/GoalDialogs";
import { inDays } from "@/shared/format";
import { SERIES } from "@/features/reviews/components/RadarChart";

const goalTone: Record<string, Tone> = { done: "success", on_track: "info", at_risk: "warning", blocked: "danger", missed: "danger", not_started: "neutral" };
const statusTone: Record<string, Tone> = { reviewed: "success", missing: "warning", no_reviewer: "danger", excluded: "neutral", not_in_cycle: "neutral" };

function months(from: string, to: string) {
  const a = new Date(`${from}T00:00:00Z`);
  const b = new Date(`${to}T00:00:00Z`);
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) - (b.getUTCDate() < a.getUTCDate() ? 1 : 0);
}

export default async function ProfilePage({ params }: PageProps<"/hr/people/[id]">) {
  await requireRole("hr");
  const { id } = await params;
  const [t, tr, tf, locale] = await Promise.all([getTranslations("people"), getTranslations("rating"), getTranslations("goalForm"), getLocale()]);
  const p = await loadProfile(await createClient(), id);
  if (!p) notFound();
  const me = p.person;
  const m = months(me.hireDate, me.active ? today() : (me.endDate ?? today()));
  const goalsOpen = !!p.cycle && ["draft", "active", "reviewing"].includes(p.cycle.status) && me.cycle.status !== "not_in_cycle" && me.cycle.status !== "excluded";
  const tenure = m < 1 ? t("tenure.new") : m < 12 ? t("tenure.months", { m }) : t("tenure.years", { y: Math.floor(m / 12), m: m % 12 });

  const facts: [string, React.ReactNode][] = [
    [t("col.role"), me.title],
    [t("col.department"), me.department ?? "–"],
    [t("col.level"), t(`level.${me.seniority}`)],
    [t("profile.joined"), `${fmtDate(me.hireDate, locale)} (${tenure})`],
    [t("profile.access"), me.appRole ? t(`profile.role.${me.appRole}`) : t("profile.noLogin")],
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

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-6">
          <section className="rounded-xl bg-surface p-5 shadow-card">
            <h2 className="t-h3">{t("profile.about")}</h2>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">
              {facts.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="t-small text-ink-3">{k}</dt>
                  <dd className="t-body break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-xl bg-surface p-5 shadow-card">
            <h2 className="t-h3">{t("profile.team")}</h2>
            <h3 className="t-small mt-4 mb-2 text-ink-2">{t("profile.reportsTo")}</h3>
            {p.manager ? (
              <Link href={`/hr/people/${p.manager.id}`} className="block">
                <ListRow leading={<Avatar name={p.manager.name} size={32} />} title={p.manager.name} subtitle={p.manager.title} trailing={!p.manager.active ? <Badge tone="danger">{t("left")}</Badge> : undefined} className="hover:shadow-[inset_0_0_0_2px_var(--color-line-strong)]" />
              </Link>
            ) : (
              <p className="t-body text-ink-3">{t("profile.noManager")}</p>
            )}
            {p.reports.length > 0 && (
              <>
                <h3 className="t-small mt-4 mb-2 text-ink-2">{t("profile.manages", { n: p.reports.length })}</h3>
                <ul className="space-y-2">
                  {p.reports.map((r) => (
                    <li key={r.id}>
                      <Link href={`/hr/people/${r.id}`} className="block">
                        <ListRow leading={<Avatar name={r.name} size={32} />} title={r.name} subtitle={r.title} className="hover:shadow-[inset_0_0_0_2px_var(--color-line-strong)]" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="rounded-xl bg-surface p-5 shadow-card">
            <h2 className="t-h3">{t("profile.history")}</h2>
            {me.past.length === 0 ? (
              <p className="t-body mt-3 text-ink-3">{t("noPast")}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {me.past.map((r) => (
                  <li key={r.cycle} className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
                    <span>
                      <span className="block font-extrabold">{r.cycle}</span>
                      <span className="t-small text-ink-3">{r.rating ? tr(String(r.rating)) : "–"}</span>
                    </span>
                    <span className="num text-[18px] font-black">{r.score?.toFixed(2) ?? "–"}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-xl bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="t-h3">{p.cycle?.name ?? t("profile.thisYear")}</h2>
                <p className="t-small mt-0.5 text-ink-3">{t("profile.provisional")}</p>
              </div>
              <Badge tone={statusTone[me.cycle.status]} dot>{t(`status.${me.cycle.status}`)}</Badge>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {[
                [t("profile.score"), me.cycle.score?.toFixed(2) ?? "–"],
                [t("profile.rating"), me.cycle.newJoiner ? t("newJoiner") : me.cycle.rating ? tr(String(me.cycle.rating)) : "–"],
                [t("profile.goalsDone"), me.cycle.goalsTotal ? `${me.cycle.goalsDone}/${me.cycle.goalsTotal}` : "–"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-sunken px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
                  <p className="t-small text-ink-2">{k}</p>
                  <p className="mt-1 text-[18px] leading-tight font-black">{v}</p>
                </div>
              ))}
            </div>
          </section>

          <ReviewReport review={p.review} department={me.department} />

          <section className="rounded-xl bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="t-h3">{t("profile.goals", { n: p.goals.length })}</h2>
              {goalsOpen && <AddGoalDialog cycleId={p.cycle!.id} employeeId={me.id} defaultDue={inDays(30)} />}
            </div>
            {p.goals.length === 0 ? (
              <p className="t-body mt-3 text-ink-3">{t("profile.noGoals")}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {p.goals.map((g) => (
                  <li key={g.id} className="rounded-lg px-3.5 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-extrabold">{g.title}</p>
                        <p className="t-small text-ink-3">
                          {t("profile.due", { date: fmtDate(g.due_date, locale) })}
                          {g.completed_at ? `, ${t("profile.doneOn", { date: fmtDate(g.completed_at, locale) })}` : ""}
                        </p>
                      </div>
                      {g.approval === "agreed" ? (
                        <Badge tone={goalTone[g.status] ?? "neutral"}>{t(`goal.${g.status}`)}</Badge>
                      ) : (
                        <Badge tone={g.approval === "proposed" ? "neutral" : "warning"} dot>{t(`profile.approval.${g.approval}`)}</Badge>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {g.is_stretch && <Badge tone="info">{t("profile.stretch")}</Badge>}
                      {g.cross_team && <Badge tone="info">{t("profile.crossTeam")}</Badge>}
                      <Badge>{t("profile.priority", { p: tf(`prio.${g.priority as "high" | "medium" | "low"}`) })}</Badge>
                      {g.selfScore !== null && <span className="t-small inline-flex h-7 items-center rounded-full bg-sunken px-3" style={{ color: SERIES.self }}>{t("profile.selfScore", { v: g.selfScore })}</span>}
                      {g.managerScore !== null && <span className="t-small inline-flex h-7 items-center rounded-full bg-sunken px-3" style={{ color: SERIES.manager }}>{t("profile.managerScore", { v: g.managerScore })}</span>}
                    </div>
                    {g.late_reason && <p className="t-small mt-2 text-ink-2">{t("profile.lateReason")}: “{g.late_reason}”</p>}
                    {goalsOpen && (
                      <div className="mt-3 flex justify-end">
                        <UpdateGoalDialog goal={{ id: g.id, title: g.title, status: g.status, lateReason: g.late_reason, overdue: g.status !== "done" && !!g.due_date && g.due_date < today() }} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl bg-surface p-5 shadow-card">
            <h2 className="t-h3">{t("profile.checkIns", { n: p.checkIns.length })}</h2>
            {p.cycle && (() => {
              const strip = monthStrip({ start: p.cycle.period_start, end: p.cycle.period_end, today: today(), dates: p.checkIns.map((c) => c.held_on) });
              return (
                <div className="mt-3">
                  <p className="t-small mb-1.5 text-ink-3">{t("profile.cadence", { met: strip.met, due: strip.due })}</p>
                  <MonthStrip strip={strip} />
                </div>
              );
            })()}
            {p.checkIns.length === 0 ? (
              <p className="t-body mt-3 text-ink-3">{t("profile.noCheckIns")}</p>
            ) : (
              <ol className="mt-3 space-y-3 border-l-2 border-line pl-4">
                {p.checkIns.map((c) => (
                  <li key={c.id} className="relative">
                    <span aria-hidden className="absolute top-1.5 -left-[23px] h-3 w-3 rounded-full bg-brand ring-4 ring-surface" />
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold">{fmtDate(c.held_on, locale)}</span>
                      {c.mood !== null && <Badge tone={c.mood <= 2 ? "warning" : c.mood >= 4 ? "success" : "neutral"}>{t("profile.mood", { v: c.mood })}</Badge>}
                    </p>
                    {c.highlights && <p className="t-small mt-1 text-ink-2">{t("profile.highlights")}: {c.highlights}</p>}
                    {c.blockers && <p className="t-small mt-0.5 text-ink-2">{t("profile.blockers")}: {c.blockers}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
