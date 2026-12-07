import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { BackLink, Notice } from "@/shared/ui";
import { allCycles } from "@/features/cycles/service";
import { NewCycleForm } from "@/features/cycles/components/NewCycleForm";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const shift = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
};

/** Start the next review cycle. Defaults follow on from the last one. */
export default async function NewCyclePage() {
  await requireRole("hr");
  const t = await getTranslations("newCycle");
  const cycles = await allCycles(await createClient());
  const open = cycles.find((c) => c.status !== "published");
  const lastEnd = cycles.reduce((m, c) => (c.period_end > m ? c.period_end : m), `${new Date().getUTCFullYear() - 1}-12-31`);
  const start = shift(lastEnd, 1);
  const end = `${Number(start.slice(0, 4))}-12-31`;
  // Late November by default; if that has already passed (a cycle for this year started
  // late, as in the demo), give people two weeks from today instead.
  const today = iso(new Date());
  const lateNov = `${end.slice(0, 4)}-11-28`;
  const reviewDeadline = lateNov > today ? lateNov : shift(today, 14) < end ? shift(today, 14) : end;
  return (
    <div className="fade-in mx-auto max-w-3xl space-y-5">
      <BackLink href="/hr/reviews">{t("back")}</BackLink>
      <header>
        <h1 className="t-h1">{t("title")}</h1>
        <p className="t-body mt-1 text-ink-2">{t("intro")}</p>
      </header>
      {open ? (
        <Notice tone="warning" title={t("openTitle", { name: open.name })}>{t("openBody")}</Notice>
      ) : (
        <NewCycleForm d={{ name: t("defaultName", { year: end.slice(0, 4) }), periodStart: start, periodEnd: end, reviewDeadline, selfDeadline: shift(reviewDeadline, -7) }} />
      )}
    </div>
  );
}
