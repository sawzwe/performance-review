import Link from "next/link";
import { cache, Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { buttonClass, EmptyState, Notice } from "@/shared/ui";
import { loadHrDashboard } from "@/features/dashboard/service";
import { BOXES, type BoxKey } from "@/features/dashboard/ninebox";
import { YearTimeline } from "@/features/dashboard/components/YearTimeline";
import { NineBox } from "@/features/dashboard/components/NineBox";
import { BoxPeople } from "@/features/dashboard/components/BoxPeople";
import { QuarterGoals } from "@/features/dashboard/components/QuarterGoals";
import { MoodTrend } from "@/features/dashboard/components/MoodTrend";
import { RatingSpread } from "@/features/dashboard/components/RatingSpread";
import { UrlSelect } from "@/features/dashboard/components/UrlSelect";
import { QuarterSnapshot } from "@/features/dashboard/components/QuarterSnapshot";
import { DashboardSkeleton } from "@/features/dashboard/components/DashboardSkeleton";

const ALL_BOXES = BOXES.flat() as BoxKey[];
const getDashboard = cache(async (dept: string | null, quarter: number | null) => loadHrDashboard(await createClient(), { department: dept, quarter }));

export default async function HrDashboardPage({ searchParams }: PageProps<"/hr">) {
  await requireRole("hr");
  const sp = await searchParams;
  const dept = typeof sp.dept === "string" && sp.dept ? sp.dept : null;
  const box: BoxKey = ALL_BOXES.includes(sp.box as BoxKey) ? (sp.box as BoxKey) : "star";
  const qn = Number(sp.q);
  const quarter = Number.isInteger(qn) && qn >= 1 && qn <= 4 ? qn : null;
  // Keyed by the filters: changing one shows the dashboard skeleton while it reloads.
  return (
    <Suspense key={`${dept ?? "all"}-${quarter ?? "year"}`} fallback={<DashboardSkeleton />}>
      <Dashboard dept={dept} quarter={quarter} box={box} />
    </Suspense>
  );
}

async function Dashboard({ dept, quarter, box }: { dept: string | null; quarter: number | null; box: BoxKey }) {
  const t = await getTranslations("dash");
  const d = await getDashboard(dept, quarter);
  if (!d) return <EmptyState title={t("noCycle")} />;

  const link = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams({ ...(d.department ? { dept: d.department } : {}), ...(d.quarter ? { q: String(d.quarter.index) } : {}), box });
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) p.delete(k);
      else p.set(k, v);
    }
    return `/hr?${p.toString()}`;
  };
  const hrefFor = (b: BoxKey) => link({ box: b });
  const quarterHref = (q: number | null) => link({ q: q === null ? null : String(q) });
  const unplaced = d.unplaced.missingReview + d.unplaced.needsReviewer;

  return (
    <div className="fade-in space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="t-h1">{d.cycle.name}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <UrlSelect param="q" current={d.quarter ? String(d.quarter.index) : null} allLabel={t("fullYear")} label={t("period")} options={[1, 2, 3, 4].map((q) => ({ value: String(q), label: t("quarterOption", { q }) }))} />
          <UrlSelect param="dept" current={d.department} allLabel={t("allDepartments")} label={t("department")} options={d.departments.map((x) => ({ value: x, label: x }))} className="min-w-[200px]" />
          <Link href="/hr/fairness" className={buttonClass()}>
            {t("openFairness")}
          </Link>
        </div>
      </header>

      <YearTimeline d={d} hrefFor={quarterHref} />

      {d.quarter ? (
        <QuarterSnapshot q={d.quarter} />
      ) : (
      <div className="grid items-stretch gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="rounded-xl bg-surface p-5 shadow-card" aria-labelledby="grid-title">
          <h2 id="grid-title" className="t-h3">{t("grid.title")}</h2>
          <p className="t-small mt-0.5 mb-4 text-ink-3">{t("grid.hint")}</p>
          <NineBox placed={d.placed} selected={box} hrefFor={hrefFor} />
          {(unplaced > 0 || d.pendingDecisions > 0) && (
            <div className="mt-4">
              <Notice
                tone="info"
                action={
                  <Link href="/hr/fairness" className={buttonClass({ variant: "soft", size: "sm" })}>
                    {t("grid.review")}
                  </Link>
                }
              >
                {[
                  unplaced > 0 ? t("grid.unplaced", { n: unplaced, missing: d.unplaced.missingReview, noReviewer: d.unplaced.needsReviewer }) : null,
                  d.pendingDecisions > 0 ? t("grid.pending", { n: d.pendingDecisions }) : null,
                ]
                  .filter(Boolean)
                  .join(" ")}
              </Notice>
            </div>
          )}
        </section>
        <BoxPeople box={box} people={d.placed.filter((p) => p.box === box)} />
      </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2 2xl:grid-cols-3">
        <QuarterGoals quarters={d.quarters} current={d.currentQuarter} selected={d.quarter?.index} />
        <MoodTrend quarters={d.quarters} current={d.currentQuarter} selected={d.quarter?.index} />
        <section className="rounded-xl bg-surface p-5 shadow-card lg:col-span-2 2xl:col-span-1">
          <h2 className="t-h3">{t("spread.title")}</h2>
          <p className="t-small mt-0.5 mb-4 text-ink-3">{t("spread.hint")}</p>
          <RatingSpread distribution={d.distribution} />
        </section>
      </div>
    </div>
  );
}
