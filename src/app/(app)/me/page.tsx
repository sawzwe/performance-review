import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { fmtDate } from "@/shared/format";
import { Badge, buttonClass, EmptyState, Progress, type Tone } from "@/shared/ui";
import { loadMyHome } from "@/features/people/service";
import { MyResult } from "@/features/results/components/MyResult";
import { Notice } from "@/shared/ui";
import { AddGoalDialog, UpdateGoalDialog } from "@/features/goals/components/GoalDialogs";
import { inDays, today } from "@/shared/format";

const goalTone: Record<string, Tone> = { done: "success", on_track: "info", at_risk: "warning", blocked: "danger", missed: "danger", not_started: "neutral" };

export default async function MyGoalsPage() {
  const user = await requireUser();
  const [t, tg, locale] = await Promise.all([getTranslations("me"), getTranslations("people.goal"), getLocale()]);
  const h = await loadMyHome(await createClient(), user.employeeId);
  if (!h.cycle) return <EmptyState title={t("noCycle")} />;
  const open = h.cycle.status === "reviewing";
  const goalsOpen = ["draft", "active", "reviewing"].includes(h.cycle.status) && h.inCycle;
  const now = today();

  return (
    <div className="fade-in space-y-6">
      <h1 className="t-h1">{t("title", { name: user.fullName.split(" ")[0] })}</h1>

      {/* The result only appears once published; before that, say why it isn't here yet. */}
      {h.inCycle && (h.cycleStatus === "calibrating" || h.cycleStatus === "locked") && (
        <Notice tone="info" title={t("waitingTitle")}>{t(h.cycleStatus === "locked" ? "waitingLocked" : "waitingCalibrating")}</Notice>
      )}
      {h.results.map((r) => <MyResult key={r.cycleId} r={r} />)}

      {h.inCycle && (
        <section className="flex flex-wrap items-center gap-4 rounded-xl bg-surface p-5 shadow-card">
          <div className="min-w-0 flex-1">
            <h2 className="t-h3">{t("selfTitle", { cycle: h.cycle.name })}</h2>
            <p className="t-small mt-0.5 text-ink-3">
              {h.selfStatus === "submitted" ? t("selfDone") : open ? t("selfDue", { date: fmtDate(h.deadline, locale) }) : t("selfClosed")}
            </p>
          </div>
          <Badge tone={h.selfStatus === "submitted" ? "success" : h.selfStatus === "draft" ? "warning" : "neutral"} dot>{t(`self.${h.selfStatus ?? "none"}`)}</Badge>
          {(open || h.selfStatus) && (
            <Link href="/me/review" className={buttonClass({ variant: h.selfStatus === "submitted" ? "secondary" : "primary" })}>
              {t(h.selfStatus === "submitted" ? "view" : h.selfStatus === "draft" ? "continue" : "start")}
            </Link>
          )}
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="t-h2">{t("goals", { n: h.goals.length })}</h2>
          {goalsOpen && <AddGoalDialog cycleId={h.cycle.id} employeeId={user.employeeId} defaultDue={inDays(30)} />}
        </div>
        {h.goals.length === 0 ? (
          <EmptyState title={t("noGoalsTitle")}>{t("noGoals")}</EmptyState>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {h.goals.map((g) => (
              <li key={g.id} className="rounded-xl bg-surface p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <p className="t-h3">{g.title}</p>
                  <Badge tone={goalTone[g.status] ?? "neutral"}>{tg(g.status)}</Badge>
                </div>
                <p className="t-small mt-1 text-ink-3">{t("due", { date: fmtDate(g.due_date, locale) })}{g.completed_at ? `, ${t("doneOn", { date: fmtDate(g.completed_at, locale) })}` : ""}</p>
                <div className="mt-3 flex items-center gap-3">
                  <Progress value={g.progress / 100} label={t("progress", { title: g.title })} tone={g.status === "done" ? "success" : g.status === "at_risk" || g.status === "blocked" ? "warning" : "brand"} />
                  <span className="num t-small w-10 text-right">{g.progress}%</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {g.is_stretch && <Badge tone="info">{t("stretch")}</Badge>}
                  {g.cross_team && <Badge tone="info">{t("crossTeam")}</Badge>}
                  <Badge>{t("weight", { w: g.weight })}</Badge>
                </div>
                {g.late_reason && <p className="t-small mt-2 text-ink-2">{t("lateReason")}: “{g.late_reason}”</p>}
                {goalsOpen && (
                  <div className="mt-3 flex justify-end">
                    <UpdateGoalDialog goal={{ id: g.id, title: g.title, status: g.status, progress: g.progress, lateReason: g.late_reason, overdue: g.status !== "done" && !!g.due_date && g.due_date < now }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
