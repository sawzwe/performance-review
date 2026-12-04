import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { Badge, cx, type Tone } from "@/shared/ui";
import { AddGoalDialog, EditGoalDialog, UpdateGoalDialog } from "@/features/goals/components/GoalDialogs";
import { goalTiming } from "@/features/goals/timing";
import type { Goal } from "@/features/goals/repo";

const tone: Record<string, Tone> = { done: "success", on_track: "info", at_risk: "warning", blocked: "danger", missed: "danger", not_started: "neutral", overdue: "danger" };
const block: Record<string, string> = { done: "bg-[#34b46e]", on_track: "bg-info", at_risk: "bg-[#f5a524]", blocked: "bg-[#ef5a43]", missed: "bg-[#ef5a43]", overdue: "bg-[#ef5a43]", not_started: "bg-line-strong" };

/**
 * My goals, by status (no percentages to guess): one block per agreed goal on top,
 * then one row per goal with its deadline. Tap a row for the details and the one action.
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
  const done = agreed.filter((g) => g.status === "done").length;
  // A goal past its due date isn't "on track", whatever its status says.
  const statusOf = (g: Goal) => (g.status !== "done" && g.status !== "missed" && g.status !== "blocked" && !!g.due_date && g.due_date < today ? "overdue" : g.status);
  const label = (s: string) => (s === "overdue" ? t("overdueBadge") : tg(s));

  return (
    <section aria-labelledby="my-goals" className="rounded-xl bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 id="my-goals" className="t-h3">{t("title")}</h2>
        {agreed.length > 0 ? <p className="t-small font-bold text-ink-2">{t("doneOf", { done, total: agreed.length })}</p> : add && <AddGoalDialog {...add} variant="primary" size="md" />}
      </div>

      {agreed.length > 0 && (
        <>
          {/* One block per goal, coloured by status. */}
          <ol className="mt-3 flex gap-1" aria-label={t("doneOf", { done, total: agreed.length })}>
            {agreed.map((g) => (
              <li key={g.id} title={`${g.title}: ${label(statusOf(g))}`} className={cx("h-2.5 flex-1 rounded-full", block[statusOf(g)] ?? "bg-line")} />
            ))}
          </ol>
          {weight !== 100 && <p className="t-small mt-2 text-warning">{t("weights", { w: weight })}</p>}
        </>
      )}

      {goals.length === 0 ? (
        <p className="t-body mt-4 text-ink-3">{t("none", { manager })}</p>
      ) : (
        <ul className="mt-2 divide-y-2 divide-line">
          {goals.map((g) => {
            const s = statusOf(g);
            const timing = goalTiming({ start: g.start_date ?? g.created_at, due: g.due_date, done: g.status === "done" ? (g.completed_at ?? today) : null, today });
            const when =
              timing.kind === "done" ? t("when.done", { date: fmtDate(timing.date, locale) })
              : timing.kind === "overdue" ? t("when.overdue", { days: timing.days })
              : timing.kind === "dueIn" ? t("when.dueIn", { date: fmtDate(g.due_date, locale), days: timing.days })
              : t("when.noDue");
            const badge =
              g.approval === "proposed" ? <Badge dot>{t("waiting", { manager })}</Badge>
              : g.approval === "changes_requested" ? <Badge tone="warning" dot>{t("sentBack")}</Badge>
              : <Badge tone={tone[s] ?? "neutral"}>{label(s)}</Badge>;
            return (
              <li key={g.id} id={`goal-${g.id}`}>
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-3 py-3.5 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold">{g.title}</span>
                      <span className={cx("t-small block", timing.kind === "overdue" ? "font-bold text-danger" : "text-ink-3")}>{when}</span>
                    </span>
                    {badge}
                    <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-ink-3 transition-transform group-open:rotate-180">
                      <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </summary>
                  <div className="space-y-3 pb-4">
                    {g.approval === "changes_requested" && g.approval_note && (
                      <p className="t-small rounded-lg bg-warning-soft px-3.5 py-2.5 text-warning">
                        <span className="font-bold">{t("managerSaid", { manager })}</span> “{g.approval_note}”
                      </p>
                    )}
                    <dl className="t-small grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                      {g.metric && (
                        <>
                          <dt className="text-ink-3">{t("measure")}</dt>
                          <dd>{g.metric}</dd>
                        </>
                      )}
                      <dt className="text-ink-3">{t("weight")}</dt>
                      <dd>{g.weight}%{g.is_stretch ? `, ${tf("stretch").toLowerCase()}` : ""}{g.cross_team ? `, ${tf("crossTeam").toLowerCase()}` : ""}</dd>
                      {g.late_reason && (
                        <>
                          <dt className="text-ink-3">{t("lateReason")}</dt>
                          <dd>{g.late_reason}</dd>
                        </>
                      )}
                    </dl>
                    {canEdit && (
                      <div className="flex justify-end">
                        {g.approval === "agreed" ? (
                          <UpdateGoalDialog goal={{ id: g.id, title: g.title, status: g.status, lateReason: g.late_reason, overdue: timing.kind === "overdue" }} />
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

      {agreed.length > 0 && add && (
        <div className="mt-2 border-t-2 border-line pt-4">
          <AddGoalDialog {...add} variant="primary" size="md" />
        </div>
      )}
    </section>
  );
}
