import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { fmtDate, today } from "@/shared/format";
import { Avatar, Badge, buttonClass, EmptyState, Notice } from "@/shared/ui";
import { loadTeamQueue } from "@/features/reviews/service";
import { CycleHeader } from "@/features/cycles/components/CycleHeader";
import { loadGoalsToAgree } from "@/features/goals/service";
import { GoalsToAgree } from "@/features/goals/components/GoalsToAgree";
import { monthStrip } from "@/features/check-ins/cadence";
import { MonthStrip } from "@/features/check-ins/components/OneToOnes";
import { LogOneToOne } from "@/features/check-ins/components/LogOneToOne";

export default async function TeamPage() {
  const user = await requireRole("manager");
  const [t, locale] = await Promise.all([getTranslations("team"), getLocale()]);
  const db = await createClient();
  const [q, toAgree] = await Promise.all([loadTeamQueue(db, user.employeeId), loadGoalsToAgree(db, user.employeeId)]);
  if (!q) return <EmptyState title={t("noCycle")} />;
  const p = q.pattern;
  const now = today();
  const diff = p && p.my_reviews >= 3 && p.company_avg !== null && p.my_avg !== null ? Number(p.my_avg) - Number(p.company_avg) : null;

  return (
    <div className="fade-in space-y-6">
      <CycleHeader variant="manager" active="write" viewerId={user.employeeId} />
      {toAgree.length > 0 && (
        <GoalsToAgree
          items={toAgree.map((g) => ({ id: g.id, title: g.title, metric: g.metric, priority: g.priority, due: fmtDate(g.due_date ?? "", locale), stretch: g.is_stretch, crossTeam: g.cross_team, person: g.person }))}
        />
      )}

      {diff !== null && Math.abs(diff) >= 0.5 && (
        <Notice tone="warning" title={t(diff > 0 ? "patternHighTitle" : "patternLowTitle", { diff: Math.abs(diff).toFixed(1) })}>
          {t("patternBody", { mine: Number(p!.my_avg).toFixed(2), company: Number(p!.company_avg).toFixed(2) })}
        </Notice>
      )}

      {q.rows.length === 0 ? (
        <EmptyState title={t("emptyTitle")}>{t("empty")}</EmptyState>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {q.rows.map((r) => {
            // One-to-ones with this person: the monthly target at a glance, and a quick way to log one.
            const strip = monthStrip({ start: q.cycle.period_start, end: q.cycle.period_end, today: now, dates: r.oneToOnes });
            return (
            <li key={r.person.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface p-4 shadow-card">
              <Avatar name={r.person.name} size={44} />
              <div className="min-w-0 flex-1">
                <p className="t-h3 truncate">{r.person.name}</p>
                <p className="t-small truncate text-ink-3">{r.person.title}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge tone={r.mine === "submitted" ? "success" : r.mine === "draft" ? "warning" : "neutral"} dot>{t(`mine.${r.mine ?? "none"}`)}</Badge>
                  <Badge tone={r.selfIn ? "info" : "neutral"}>{t(r.selfIn ? "selfIn" : "selfNotIn")}</Badge>
                  {r.previousManager && <Badge tone="info">{t("previous", { months: r.months })}</Badge>}
                  {r.overdueDays > 0 ? <Badge tone="danger">{t("overdue", { days: r.overdueDays })}</Badge> : r.mine !== "submitted" && <Badge>{t("due", { date: fmtDate(r.deadline, locale) })}</Badge>}
                </div>
              </div>
              <Link href={`/team/${r.person.id}`} className={buttonClass({ variant: r.mine === "submitted" ? "secondary" : "primary", size: "sm" })}>
                {t(r.mine === "submitted" ? "view" : r.mine === "draft" ? "continue" : "start")}
              </Link>
              <div className="flex w-full items-center gap-3 border-t-2 border-line pt-3">
                <div className="min-w-0 flex-1">
                  <p className="t-small mb-1.5 text-ink-3">{t("oneToOnes", { met: strip.met, due: strip.due })}</p>
                  <MonthStrip strip={strip} size="sm" />
                </div>
                <LogOneToOne cycleId={q.cycle.id} employeeId={r.person.id} withName={r.person.name.split(" ")[0]} today={now} variant="ghost" />
              </div>
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
