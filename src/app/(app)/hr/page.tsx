import Link from "next/link";
import { cache, Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { buttonClass, EmptyState, Notice, Tabs } from "@/shared/ui";
import { loadHrDashboard } from "@/features/dashboard/service";
import { ZONES, type Zone } from "@/features/dashboard/zones";
import { RatingScatter } from "@/features/dashboard/components/RatingScatter";
import { ZonePeople } from "@/features/dashboard/components/ZonePeople";
import { QuarterGoals } from "@/features/dashboard/components/QuarterGoals";
import { MoodTrend } from "@/features/dashboard/components/MoodTrend";
import { RatingSpread } from "@/features/dashboard/components/RatingSpread";
import { UrlSelect } from "@/features/dashboard/components/UrlSelect";
import { QuarterSnapshot } from "@/features/dashboard/components/QuarterSnapshot";
import { DashboardSkeleton } from "@/features/dashboard/components/DashboardSkeleton";

const getDashboard = cache(async (dept: string | null, quarter: number | null) => loadHrDashboard(await createClient(), { department: dept, quarter }));

type Filters = { dept: string | null; quarter: number | null; zone: Zone | null; person: string | null };

export default async function HrDashboardPage({ searchParams }: PageProps<"/hr">) {
  await requireRole("hr");
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : null);
  const qn = Number(sp.q);
  const filters: Filters = {
    dept: str("dept"),
    quarter: Number.isInteger(qn) && qn >= 1 && qn <= 4 ? qn : null,
    zone: ZONES.includes(sp.zone as Zone) ? (sp.zone as Zone) : null,
    person: str("person"),
  };
  // Keyed by department and period: changing either shows the skeleton while it reloads.
  return (
    <Suspense key={`${filters.dept ?? "all"}-${filters.quarter ?? "year"}`} fallback={<DashboardSkeleton />}>
      <Dashboard f={filters} />
    </Suspense>
  );
}

async function Dashboard({ f }: { f: Filters }) {
  const t = await getTranslations("dash");
  const d = await getDashboard(f.dept, f.quarter);
  if (!d) return <EmptyState title={t("noCycle")} />;

  // Every link keeps the other filters.
  const link = (patch: Partial<Record<"q" | "zone" | "person", string | null>>) => {
    const p = new URLSearchParams();
    if (d.department) p.set("dept", d.department);
    const next = { q: d.quarter ? String(d.quarter.index) : null, zone: f.zone, person: f.person, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/hr?${s}` : "/hr";
  };
  const zoneHref = (x: { zone?: Zone | null; person?: string | null }) => link({ zone: x.zone ?? null, person: x.person ?? null });
  const count = (z: Zone) => d.placed.filter((p) => p.zone === z).length;
  const unplaced = d.unplaced.missingReview + d.unplaced.needsReviewer;

  return (
    <div className="fade-in space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <h1 className="t-h1">{d.cycle.name}</h1>
          <Tabs
            label={t("period")}
            current={d.quarter ? `q${d.quarter.index}` : "year"}
            items={[
              { key: "year", label: t("fullYear"), href: link({ q: null }) },
              ...[1, 2, 3, 4].map((q) => ({
                key: `q${q}`,
                href: link({ q: String(q), zone: null, person: null }),
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    Q{q}
                    {q === d.currentQuarter && (
                      <>
                        <span aria-hidden className="h-2 w-2 rounded-full bg-brand" />
                        <span className="sr-only">({t("now")})</span>
                      </>
                    )}
                  </span>
                ),
              })),
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <UrlSelect param="dept" current={d.department} allLabel={t("allDepartments")} label={t("department")} options={d.departments.map((x) => ({ value: x, label: x }))} className="min-w-[200px]" />
          <Link href="/hr/fairness" className={buttonClass()}>
            {t("openFairness")}
          </Link>
        </div>
      </header>

      {d.quarter ? (
        <QuarterSnapshot q={d.quarter} />
      ) : (
        <div className="grid items-stretch gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <section className="rounded-xl bg-surface p-5 shadow-card" aria-labelledby="scatter-title">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="scatter-title" className="t-h3">{t("scatter.title")}</h2>
                <p className="t-small mt-0.5 max-w-[60ch] text-ink-3">{t("scatter.hint")}</p>
              </div>
            </div>
            <div className="mt-4">
              <Tabs
                wrap
                label={t("scatter.zones")}
                current={f.zone ?? "all"}
                items={[
                  { key: "all", label: t("zone.all.name"), href: zoneHref({ zone: null }), count: d.placed.length },
                  ...(["over", "well", "under", "check"] as const).map((z) => ({ key: z, label: t(`zone.${z}.name`), href: zoneHref({ zone: z }), count: count(z) })),
                ]}
              />
            </div>
            <div className="mt-4">
              <RatingScatter people={d.placed} zone={f.zone} person={f.person} hrefFor={zoneHref} />
            </div>
            {(unplaced > 0 || d.pendingDecisions > 0) && (
              <div className="mt-3">
                <Notice
                  tone="info"
                  action={
                    <Link href="/hr/fairness" className={buttonClass({ variant: "soft", size: "sm" })}>
                      {t("scatter.review")}
                    </Link>
                  }
                >
                  {[
                    unplaced > 0 ? t("scatter.unplaced", { n: unplaced, missing: d.unplaced.missingReview, noReviewer: d.unplaced.needsReviewer }) : null,
                    d.pendingDecisions > 0 ? t("scatter.pending", { n: d.pendingDecisions }) : null,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                </Notice>
              </div>
            )}
          </section>
          <ZonePeople zone={f.zone} person={f.person} people={f.zone ? d.placed.filter((p) => p.zone === f.zone) : d.placed} hrefFor={zoneHref} />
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
