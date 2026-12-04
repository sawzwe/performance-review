import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { fmtDate } from "@/shared/format";
import { Avatar, Badge, buttonClass, EmptyState, Notice } from "@/shared/ui";
import { loadTeamQueue } from "@/features/reviews/service";
import { CycleHeader } from "@/features/cycles/components/CycleHeader";

export default async function TeamPage() {
  const user = await requireRole("manager");
  const [t, locale] = await Promise.all([getTranslations("team"), getLocale()]);
  const q = await loadTeamQueue(await createClient(), user.employeeId);
  if (!q) return <EmptyState title={t("noCycle")} />;
  const p = q.pattern;
  const diff = p && p.my_reviews >= 3 && p.company_avg !== null && p.my_avg !== null ? Number(p.my_avg) - Number(p.company_avg) : null;

  return (
    <div className="fade-in space-y-6">
      <CycleHeader variant="manager" active="write" viewerId={user.employeeId} />

      {diff !== null && Math.abs(diff) >= 0.5 && (
        <Notice tone="warning" title={t(diff > 0 ? "patternHighTitle" : "patternLowTitle", { diff: Math.abs(diff).toFixed(1) })}>
          {t("patternBody", { mine: Number(p!.my_avg).toFixed(2), company: Number(p!.company_avg).toFixed(2) })}
        </Notice>
      )}

      {q.rows.length === 0 ? (
        <EmptyState title={t("emptyTitle")}>{t("empty")}</EmptyState>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {q.rows.map((r) => (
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
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
