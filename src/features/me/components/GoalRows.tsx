import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { Badge, InfoTip, Progress, cx, type Tone } from "@/shared/ui";
import { goalTiming } from "@/features/goals/timing";
import { AddGoalDialog, EditGoalDialog, UpdateGoalDialog } from "@/features/goals/components/GoalDialogs";
import type { Goal } from "@/features/goals/repo";

const goalTone: Record<string, Tone> = { done: "success", on_track: "info", at_risk: "warning", blocked: "danger", missed: "danger", not_started: "neutral" };

/**
 * My goals as compact rows: title, how it's measured, status and progress at a glance.
 * Tap a row to open it (details, and the one button that fits: update, or change).
 */
export async function GoalRows({
  goals,
  manager,
  canEdit,
  add,
  today,
}: {
  goals: Goal[];
  manager: string;
  canEdit: boolean;
  add: { cycleId: string; employeeId: string; defaultDue: string } | null;
  today: string;
}) {
  const [t, tg, tf, locale] = await Promise.all([getTranslations("me.goals"), getTranslations("people.goal"), getTranslations("goalForm"), getLocale()]);
  const agreed = goals.filter((g) => g.approval === "agreed");
  const weight = agreed.reduce((a, g) => a + g.weight, 0);
  const progress = weight ? Math.round(agreed.reduce((a, g) => a + g.weight * g.progress, 0) / weight) : 0;
  const done = agreed.filter((g) => g.status === "done").length;

  return (
    <section aria-labelledby="my-goals" className="rounded-xl bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="my-goals" className="t-h3">{t("title")}</h2>
        {add && <AddGoalDialog {...add} variant="soft" />}
      </div>

      {agreed.length > 0 && (
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="t-small flex items-center gap-1.5 text-ink-2">
              {t("overallTitle")}
              <InfoTip label={t("overallInfoLabel")}>{t("overallInfo")}</InfoTip>
            </p>
            <p className="num font-black">{progress}%</p>
          </div>
          <Progress value={progress / 100} label={t("overall")} tone={progress === 100 ? "success" : "brand"} />
          <p className="t-small mt-1.5 text-ink-3">{t("summary", { done, total: agreed.length })}</p>
          <p className={cx("t-small", weight === 100 ? "text-ink-3" : "text-warning")}>{t("weights", { w: weight })}</p>
          <p className="t-small mt-3 flex items-center gap-2 text-ink-3">
            <span aria-hidden className="relative inline-block h-2.5 w-10 overflow-hidden rounded-full bg-line">
              <span className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-brand" />
              <span className="absolute inset-y-0 left-[70%] w-[3px] bg-ink" />
            </span>
            {t("legend")}
          </p>
        </div>
      )}

      {goals.length === 0 ? (
        <p className="t-body mt-4 text-ink-3">{t("none", { manager })}</p>
      ) : (
        <ul className="mt-4 divide-y-2 divide-line">
          {goals.map((g) => {
            const overdue = g.status !== "done" && !!g.due_date && g.due_date < today;
            const timing = goalTiming({ start: g.start_date ?? g.created_at, due: g.due_date, done: g.status === "done" ? (g.completed_at ?? today) : null, today });
            const when =
              timing.kind === "done" ? t("when.done", { date: fmtDate(timing.date, locale) })
              : timing.kind === "overdue" ? t("when.overdue", { date: fmtDate(g.due_date, locale), days: timing.days })
              : timing.kind === "dueIn" ? t("when.dueIn", { date: fmtDate(g.due_date, locale), days: timing.days })
              : t("when.noDue");
            const badge =
              g.approval === "proposed" ? <Badge tone="neutral" dot>{t("waiting", { manager })}</Badge>
              : g.approval === "changes_requested" ? <Badge tone="warning" dot>{t("sentBack")}</Badge>
              // A goal past its due date isn't "on track", whatever its status says.
              : overdue && g.status !== "missed" && g.status !== "blocked" ? <Badge tone="danger">{t("overdueBadge")}</Badge>
              : <Badge tone={goalTone[g.status] ?? "neutral"}>{tg(g.status)}</Badge>;
            return (
              <li key={g.id} id={`goal-${g.id}`}>
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-start gap-3 py-3.5 [&::-webkit-details-marker]:hidden">
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold">{g.title}</p>
                      {g.metric && <p className="t-small truncate text-ink-3">{g.metric}</p>}
                      {g.approval === "agreed" ? (
                        <div className="mt-2">
                          <Progress
                            value={g.progress / 100}
                            label={t("progressOf", { title: g.title })}
                            tone={g.status === "done" ? "success" : g.status === "at_risk" || g.status === "blocked" || timing.kind === "overdue" ? "warning" : "brand"}
                            marker={timing.kind === "dueIn" ? timing.timeUsed : undefined}
                          />
                          <p className="t-small mt-1 flex flex-wrap justify-between gap-x-3">
                            <span className="font-bold text-ink-2">{t("pctDone", { v: g.progress })}</span>
                            <span className={cx(timing.kind === "overdue" ? "font-bold text-danger" : timing.kind === "done" ? "text-success" : "text-ink-3")}>{when}</span>
                          </p>
                        </div>
                      ) : (
                        <p className="t-small mt-1 text-ink-3">{when}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      {badge}
                      <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 text-ink-3 transition-transform group-open:rotate-180">
                        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </summary>
                  <div className="space-y-3 pb-4">
                    {g.approval === "changes_requested" && g.approval_note && (
                      <p className="t-small rounded-lg bg-warning-soft px-3.5 py-2.5 text-warning">
                        <span className="font-bold">{t("managerSaid", { manager })}</span> “{g.approval_note}”
                      </p>
                    )}
                    <dl className="t-small grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                      <dt className="text-ink-3">{t("weight")}</dt>
                      <dd>{g.weight}%</dd>
                      <dt className="text-ink-3">{tf("priority")}</dt>
                      <dd>{tf(`prio.${g.priority as "high" | "medium" | "low"}`)}</dd>
                    </dl>
                    {(g.is_stretch || g.cross_team) && (
                      <div className="flex flex-wrap gap-1.5">
                        {g.is_stretch && <Badge tone="info">{tf("stretch")}</Badge>}
                        {g.cross_team && <Badge tone="info">{tf("crossTeam")}</Badge>}
                      </div>
                    )}
                    {g.late_reason && <p className="t-small text-ink-2">{t("lateReason")}: “{g.late_reason}”</p>}
                    {canEdit && (
                      <div className="flex justify-end">
                        {g.approval === "agreed" ? (
                          <UpdateGoalDialog goal={{ id: g.id, title: g.title, status: g.status, progress: g.progress, lateReason: g.late_reason, overdue }} />
                        ) : (
                          <EditGoalDialog goal={{ id: g.id, title: g.title, metric: g.metric, weight: g.weight, due: g.due_date }} variant={g.approval === "changes_requested" ? "primary" : "soft"} />
                        )}
                      </div>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
