import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { getCurrentCycle, listParticipants, listReminders, myRatingPattern } from "@/features/cycles/service";
import { listGoals } from "@/features/goals/service";
import { listCheckIns } from "@/features/check-ins/service";
import { listReviews } from "@/features/reviews/service";
import { listPeople } from "@/features/people/service";
import { Badge, Empty, Notice, PageHeader, Progress, Section, table } from "@/shared/ui";
import { fmtDate } from "@/shared/format";

export default async function TeamPage() {
  const user = await requireRole("manager");
  const t = await getTranslations();
  const locale = await getLocale();
  const db = await createClient();
  const cycle = await getCurrentCycle(db);
  if (!cycle) return <Empty>{t("hr.noCycle")}</Empty>;

  const [participants, people, goals, checkIns, reviews, reminders, pattern] = await Promise.all([
    listParticipants(db, cycle.id),
    listPeople(db),
    listGoals(db, cycle.id),
    listCheckIns(db, cycle.id),
    listReviews(db, cycle.id, { reviewerId: user.employeeId, kind: "manager" }),
    listReminders(db, cycle.id),
    myRatingPattern(db, cycle.id),
  ]);
  const mine = participants.filter((p) => !p.excluded && (p.reviewer_id === user.employeeId || p.secondary_reviewer_id === user.employeeId));
  const myReminders = reminders.filter((r) => r.to_employee_id === user.employeeId);
  const diff = pattern && pattern.my_reviews > 0 ? Number(pattern.my_avg) - Number(pattern.company_avg) : null;

  return (
    <>
      <PageHeader label={t("team.label")} title={t("team.title")} description={`${cycle.name} · ${t(`status.cycle.${cycle.status}`)} · ${t("hr.deadline", { date: fmtDate(cycle.review_deadline, locale) })}`} />

      {myReminders.length > 0 && (
        <Section title={t("team.reminders")}>
          <ul className="space-y-2">{myReminders.map((r) => <li key={r.id}><Notice tone="warn">{r.message} <span className="text-xs">({fmtDate(r.sent_at, locale)})</span></Notice></li>)}</ul>
        </Section>
      )}

      {diff !== null && pattern && (
        <Section title={t("team.pattern")}>
          <p className="text-sm">{t("team.patternBody", { mine: Number(pattern.my_avg).toFixed(2), n: pattern.my_reviews, company: Number(pattern.company_avg).toFixed(2) })}</p>
          <p className={`mt-1 text-sm ${Math.abs(diff) > 0.5 ? "text-warn" : "text-good"}`}>{diff > 0.5 ? t("team.patternHigh") : diff < -0.5 ? t("team.patternLow") : t("team.patternOk")}</p>
        </Section>
      )}

      <Section title={`${t("team.title")} (${mine.length})`}>
        {mine.length === 0 ? <Empty>{t("team.none")}</Empty> : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead><tr>
                <th className={table.th}>{t("team.person")}</th>
                <th className={table.th}>{t("team.goals")}</th>
                <th className={`${table.th} text-right`}>{t("team.mood")}</th>
                <th className={table.th}>{t("team.yourReview")}</th>
                <th className={table.th}>{t("team.deadline")}</th>
              </tr></thead>
              <tbody>
                {mine.map((p) => {
                  const person = people.get(p.employee_id)!;
                  const g = goals.filter((x) => x.employee_id === p.employee_id);
                  const avg = g.length ? Math.round(g.reduce((a, x) => a + x.progress, 0) / g.length) : 0;
                  const risky = g.filter((x) => ["blocked", "missed", "at_risk"].includes(x.status)).length;
                  const last = checkIns.filter((c) => c.employee_id === p.employee_id).sort((a, b) => b.held_on.localeCompare(a.held_on))[0];
                  const review = reviews.find((r) => r.employee_id === p.employee_id);
                  const deadline = p.deadline_override ?? cycle.review_deadline;
                  const overdue = review?.status !== "submitted" && cycle.status === "reviewing" && new Date(`${deadline}T23:59:59+07:00`) < new Date();
                  return (
                    <tr key={p.id}>
                      <td className={table.td}>
                        <Link href={`/team/${p.employee_id}`} className="font-semibold hover:underline">{person.fullName}</Link>
                        <p className="text-xs text-mute">{person.title}</p>
                        {p.secondary_reviewer_id === user.employeeId && <p className="text-xs text-accent">{t("team.previousManagerNote", { months: p.secondary_months })}</p>}
                        {p.reason_code && <Badge>{t(`status.reason.${p.reason_code}`)}</Badge>}
                      </td>
                      <td className={`${table.td} min-w-40`}>
                        <div className="flex items-center gap-2"><Progress value={avg} /><span className="num text-xs">{avg}%</span></div>
                        <p className="mt-1 text-xs text-mute">{g.length} · {risky > 0 ? <span className="text-warn">{risky} {t("status.goal.at_risk").toLowerCase()}</span> : t("status.goal.on_track").toLowerCase()}</p>
                      </td>
                      <td className={`${table.td} ${table.num}`}>{last?.mood ? <span className={last.mood <= 2 ? "text-bad" : ""}>{last.mood}/5</span> : "–"}</td>
                      <td className={table.td}><Badge tone={review?.status === "submitted" ? "good" : review ? "accent" : "neutral"}>{t(`status.review.${review?.status ?? "none"}`)}</Badge></td>
                      <td className={`${table.td} whitespace-nowrap`}>{overdue ? <Badge tone="bad">{t("team.overdue")}</Badge> : <span className="num text-xs">{fmtDate(deadline, locale)}</span>}</td>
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
