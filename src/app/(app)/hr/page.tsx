import Link from "next/link";
import { cache, Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { buttonClass, InfoTip, Notice } from "@/shared/ui";
import { loadHrDashboard } from "@/features/dashboard/service";
import { getCycleProgress, getPendingDecisions } from "@/features/cycles/progress.service";
import { nextForHr } from "@/features/cycles/next";
import { NextBar } from "@/features/cycles/components/NextBar";
import { BOXES, type Box } from "@/features/dashboard/zones";
import { RatingScatter } from "@/features/dashboard/components/RatingScatter";
import { ZonePeople } from "@/features/dashboard/components/ZonePeople";
import { MoodTrend } from "@/features/dashboard/components/MoodTrend";
import { RatingSpread } from "@/features/dashboard/components/RatingSpread";
import { UrlSelect } from "@/features/dashboard/components/UrlSelect";
import { DashboardSkeleton } from "@/features/dashboard/components/DashboardSkeleton";
import { NoCycleYet } from "@/features/cycles/components/NoCycleYet";

const getDashboard = cache(async (dept: string | null) => loadHrDashboard(await createClient(), { department: dept }));

type Filters = { dept: string | null; box: Box | null; person: string | null };

export default async function HrDashboardPage({ searchParams }: PageProps<"/hr">) {
  const user = await requireRole("hr");
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : null);
  const filters: Filters = {
    dept: str("dept"),
    box: BOXES.includes(sp.box as Box) ? (sp.box as Box) : null,
    person: str("person"),
  };
  // Keyed by department: changing it shows the skeleton while it reloads.
  return (
    <Suspense key={filters.dept ?? "all"} fallback={<DashboardSkeleton />}>
      <Dashboard f={filters} viewerId={user.employeeId} />
    </Suspense>
  );
}

async function Dashboard({ f, viewerId }: { f: Filters; viewerId: string }) {
  const t = await getTranslations("dash");
  const [d, p, pending] = await Promise.all([getDashboard(f.dept), getCycleProgress(viewerId), getPendingDecisions()]);
  if (!d) return <NoCycleYet hr />;

  // Every link keeps the other filters.
  const link = (patch: Partial<Record<"box" | "person", string | null>>) => {
    const p = new URLSearchParams();
    if (d.department) p.set("dept", d.department);
    const next = { box: f.box, person: f.person, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/hr?${s}` : "/hr";
  };
  const boxHref = (x: { box?: Box | null; person?: string | null }) => link({ box: x.box ?? null, person: x.person ?? null });
  const unplaced = d.unplaced.missingReview + d.unplaced.needsReviewer;
  const noPotential = d.placed.filter((p) => !p.potential).length;

  return (
    <div className="fade-in space-y-6">
      {/* From HR's home, the review cycle's one next thing to do. */}
      {p && (() => {
        const next = nextForHr({ status: p.cycle.status, missing: p.missing, pending, signed: p.signed, signers: p.signers });
        return <NextBar who="hr" next={next} here={next.href === "/hr"} />;
      })()}
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="t-h1">{d.cycle.name}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <UrlSelect param="dept" current={d.department} allLabel={t("allDepartments")} label={t("department")} options={d.departments.map((x) => ({ value: x, label: x }))} className="min-w-[200px]" />
          <Link href="/hr/fairness" className={buttonClass()}>
            {t("openFairness")}
          </Link>
        </div>
      </header>

      {
        <div className="grid items-stretch gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <section className="rounded-xl bg-surface p-5 shadow-card" aria-labelledby="scatter-title">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 id="scatter-title" className="t-h3 flex items-center gap-2">
                {t("scatter.title")}
                <InfoTip label={t("about", { what: t("scatter.title") })}>{t("scatter.hint")}</InfoTip>
              </h2>
            </div>
            {/* What the chart is filtered to, and one obvious way back to everyone. */}
            {f.box && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <>
                  <span className="t-small inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 font-extrabold text-white">
                    {t("scatter.showing", { box: t(`box.${f.box}.name`), n: d.placed.filter((p) => p.box === f.box).length })}
                  </span>
                  <Link href={boxHref({ box: null, person: null })} scroll={false} className={buttonClass({ variant: "secondary", size: "sm" })}>
                    {t("scatter.clear")}
                  </Link>
                </>
              </div>
            )}
            <div className="mt-4">
              <RatingScatter people={d.placed} box={f.box} person={f.person} hrefFor={boxHref} />
            </div>
            {(unplaced > 0 || noPotential > 0 || d.pendingDecisions > 0) && (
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
                    noPotential > 0 ? t("scatter.noPotential", { n: noPotential }) : null,
                    d.pendingDecisions > 0 ? t("scatter.pending", { n: d.pendingDecisions }) : null,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                </Notice>
              </div>
            )}
          </section>
          <ZonePeople box={f.box} person={f.person} people={f.box ? d.placed.filter((p) => p.box === f.box) : d.placed} hrefFor={boxHref} />
        </div>
      }

      <div className="grid gap-6 lg:grid-cols-2">
        <MoodTrend quarters={d.quarters} current={d.currentQuarter} />
        <section className="rounded-xl bg-surface p-5 shadow-card">
          <h2 className="t-h3 mb-4 flex items-center gap-2">
            {t("spread.title")}
            <InfoTip label={t("about", { what: t("spread.title") })}>{t("spread.hint")} {t("spread.legend")}</InfoTip>
          </h2>
          <RatingSpread distribution={d.distribution} />
        </section>
      </div>
    </div>
  );
}
