import { getLocale, getTranslations } from "next-intl/server";
import type { Goal } from "../repo";
import { goalHealth } from "../health";
import { Badge, Empty, Progress, type Tone } from "@/shared/ui";
import { fmtDate } from "@/shared/format";
import { GoalUpdateForm } from "./GoalUpdateForm";

const healthTone: Record<string, Tone> = { ok: "neutral", done_on_time: "good", done_late_explained: "good", needs_reason: "bad", at_risk: "warn", needs_conversation: "bad" };

export async function GoalList({ goals, editable }: { goals: Goal[]; editable: boolean }) {
  const t = await getTranslations();
  const locale = await getLocale();
  if (!goals.length) return <Empty>{t("me.noGoals")}</Empty>;
  const total = goals.reduce((a, g) => a + g.weight, 0);
  return (
    <div>
      <ul className="divide-y divide-line">
        {goals.map((g) => {
          const h = goalHealth({ status: g.status, startDate: g.start_date, dueDate: g.due_date, completedAt: g.completed_at, estimateDays: g.estimate_days, lateReason: g.late_reason });
          return (
            <li key={g.id} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{g.title}</p>
                  {g.metric && <p className="text-sm text-mute">{g.metric}</p>}
                  <p className="mt-1 flex flex-wrap gap-1 text-xs text-mute">
                    <span>{t("person.weight", { w: g.weight })}</span>·<span>{t(`goals.priorityValue.${g.priority}`)}</span>·<span>{t("person.due", { date: fmtDate(g.due_date, locale) })}</span>
                    {g.is_stretch && <Badge tone="accent">{t("person.stretch")}</Badge>}
                    {g.cross_team && <Badge tone="accent" title={g.cross_team_note ?? undefined}>{t("person.crossTeam")}</Badge>}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone={g.status === "done" ? "good" : g.status === "blocked" || g.status === "missed" ? "bad" : g.status === "at_risk" ? "warn" : "neutral"}>{t(`status.goal.${g.status}`)}</Badge>
                  {h.state !== "ok" && h.state !== "done_on_time" && <Badge tone={healthTone[h.state]}>{t(`status.health.${h.state}`)}</Badge>}
                </div>
              </div>
              <div className="mt-2 flex items-center gap-3"><Progress value={g.progress} tone={g.status === "done" ? "good" : "accent"} /><span className="num w-10 text-right text-xs">{g.progress}%</span></div>
              {g.cross_team_note && <p className="mt-2 text-xs text-mute">↗ {g.cross_team_note}</p>}
              {g.late_reason && <p className="mt-2 rounded bg-panel px-2 py-1 text-xs"><span className="font-medium">{t("person.late")}:</span> {g.late_reason}</p>}
              {editable && <GoalUpdateForm goalId={g.id} progress={g.progress} status={g.status} lateReason={g.late_reason} />}
            </li>
          );
        })}
      </ul>
      <p className={`mt-2 text-xs ${total === 100 ? "text-mute" : "text-warn"}`}>{t("goals.weightTotal", { total })}</p>
    </div>
  );
}
