import Link from "next/link";
import { PendingLink } from "@/shared/ui/PendingLink";
import { RemindSelfReview } from "@/features/reviews/components/RemindSelfReview";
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
import { NoCycleYet } from "@/features/cycles/components/NoCycleYet";

type Show = "all" | "review" | "self" | "done";
const SHOWS: Show[] = ["all", "review", "self", "done"];

/**
 * The manager's review cycle: goals to agree, then their team with where each review
 * stands. Filters make a big team as easy as a small one; the "self review missing"
 * view is where reminders go out, one person or everyone at once.
 */
export default async function TeamPage({ searchParams }: PageProps<"/team">) {
  const user = await requireRole("manager");
  const sp = await searchParams;
  const show: Show = SHOWS.includes(sp.show as Show) ? (sp.show as Show) : "all";
  const [t, locale] = await Promise.all([getTranslations("team"), getLocale()]);
  const db = await createClient();
  const [q, toAgree] = await Promise.all([loadTeamQueue(db, user.employeeId), loadGoalsToAgree(db, user.employeeId)]);
  if (!q) return <NoCycleYet hr={false} />;
  const p = q.pattern;
  const now = today();
  const reviewing = q.cycle.status === "reviewing";
  // Before reviews open (draft, goal setting), the page is about goals and one-to-ones only.
  const started = !["draft", "active"].includes(q.cycle.status);
  const match = (r: (typeof q.rows)[number], s: Show) =>
    s === "all" ? true : s === "review" ? r.mine !== "submitted" : s === "self" ? !r.selfIn : r.mine === "submitted";
  const counts = Object.fromEntries(SHOWS.map((s) => [s, q.rows.filter((r) => match(r, s)).length])) as Record<Show, number>;
  const rows = q.rows.filter((r) => match(r, show));
  const remindedToday = (at: string | null) => !!at && at.slice(0, 10) === now;
  const selfMissing = q.rows.filter((r) => !r.selfIn && !remindedToday(r.remindedAt));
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
        <>
        {/* Filters (with counts) and, while reviews are open, one tap to remind everyone who's behind.
            Before reviews open there's nothing to filter by yet. */}
        {started && <div className="flex flex-wrap items-center gap-2">
          <nav aria-label={t("filter.label")} className="flex flex-wrap gap-1.5">
            {SHOWS.map((s) => (
              <Link
                key={s}
                href={s === "all" ? "/team" : `/team?show=${s}`}
                aria-current={s === show ? "page" : undefined}
                className={
                  s === show
                    ? "inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[14px] font-extrabold text-white"
                    : "inline-flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-[14px] font-extrabold text-ink-2 shadow-[inset_0_0_0_2px_var(--color-line)] hover:text-ink"
                }
              >
                {t(`filter.${s}`)}
                <span className={s === show ? "num text-white/70" : "num text-ink-3"}>{counts[s]}</span>
              </Link>
            ))}
          </nav>
          {reviewing && selfMissing.length > 0 && (
            <div className="ml-auto">
              <RemindSelfReview cycleId={q.cycle.id} employeeIds={selfMissing.map((r) => r.person.id)} label={t("remind.all", { n: selfMissing.length })} variant="secondary" />
            </div>
          )}
        </div>}

        {rows.length === 0 ? (
          <p className="t-body rounded-xl bg-surface p-6 text-center text-ink-3 shadow-card">{t(`filter.empty.${show}`)}</p>
        ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((r) => {
            // One-to-ones with this person: the monthly target at a glance, and a quick way to log one.
            const strip = monthStrip({ start: q.cycle.period_start, end: q.cycle.period_end, today: now, dates: r.oneToOnes });
            return (
            <li key={r.person.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface p-4 shadow-card">
              <Avatar name={r.person.name} size={44} />
              <div className="min-w-0 flex-1">
                <p className="t-h3 truncate">{r.person.name}</p>
                <p className="t-small truncate text-ink-3">{r.person.title}</p>
                {started && <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge tone={r.mine === "submitted" ? "success" : r.mine === "draft" ? "warning" : "neutral"} dot>{t(`mine.${r.mine ?? "none"}`)}</Badge>
                  <Badge tone={r.selfIn ? "info" : "neutral"}>{t(r.selfIn ? "selfIn" : "selfNotIn")}</Badge>
                  {r.previousManager && <Badge tone="info">{t("previous", { months: r.months })}</Badge>}
                  {r.overdueDays > 0 ? <Badge tone="danger">{t("overdue", { days: r.overdueDays })}</Badge> : r.mine !== "submitted" && <Badge>{t("due", { date: fmtDate(r.deadline, locale) })}</Badge>}
                </div>}
              </div>
              {/* Phone: actions on their own row so the name isn't squeezed. */}
              <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                {reviewing && !r.selfIn && (remindedToday(r.remindedAt) ? <Badge tone="success">{t("remind.done")}</Badge> : <RemindSelfReview cycleId={q.cycle.id} employeeIds={[r.person.id]} label={t("remind.one")} />)}
                {started && (
                  <PendingLink href={`/team/${r.person.id}`} data-demo={`review-${r.person.id}`} className={buttonClass({ variant: r.mine === "submitted" ? "secondary" : "primary", size: "sm" })}>
                    {t(r.mine === "submitted" ? "view" : r.mine === "draft" ? "continue" : "start")}
                  </PendingLink>
                )}
              </div>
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
        </>
      )}
    </div>
  );
}
