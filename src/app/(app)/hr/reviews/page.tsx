import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import Link from "next/link";
import { buttonClass, Notice } from "@/shared/ui";
import { Tabs } from "@/shared/ui/tabs";
import { loadCycleInsights, loadReviewsBoard } from "@/features/reviews/service";
import { ReviewsBoard } from "@/features/reviews/components/ReviewsBoard";
import { getCycleProgress } from "@/features/cycles/progress.service";
import { CycleHeader } from "@/features/cycles/components/CycleHeader";
import { Participation } from "@/features/cycles/components/Participation";
import { Heatmap } from "@/features/cycles/components/Heatmap";
import { StagePanel } from "@/features/cycles/components/StagePanel";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { demoFillAction } from "@/features/cycles/actions";
import { env } from "@/shared/config/env";
import { NoCycleYet } from "@/features/cycles/components/NoCycleYet";

const VIEWS = ["board", "participation", "heatmap"] as const;
type View = (typeof VIEWS)[number];

/**
 * Review cycle (HR): is this cycle on track, and is it fair? Three views of the same
 * cycle: each person's review (and exceptions), who still owes reviews, and how each
 * person was scored by each source.
 */
export default async function ReviewsPage({ searchParams }: PageProps<"/hr/reviews">) {
  const user = await requireRole("hr");
  const sp = await searchParams;
  const view: View = VIEWS.includes(sp.view as View) ? (sp.view as View) : "board";
  const [t, tc] = await Promise.all([getTranslations("reviews"), getTranslations("cycle")]);
  const db = await createClient();
  const [b, p, ins] = await Promise.all([
    view === "board" ? loadReviewsBoard(db) : null,
    getCycleProgress(user.employeeId),
    view === "board" ? null : loadCycleInsights(db),
  ]);
  if (!p) return <NoCycleYet hr />;
  return (
    <div className="fade-in space-y-6">
      <CycleHeader variant="hr" active="collect" viewerId={user.employeeId} />
      {/* HR can review people too (e.g. their own team). Their queue lives on the manager page. */}
      {p.myLeft > 0 && p.cycle.status === "reviewing" && (
        <Notice tone="info" title={tc("own.title", { n: p.myReviews })} action={<Link href="/team" className={buttonClass({ variant: "secondary", size: "sm" })}>{tc("own.open")}</Link>}>
          {tc("own.body", { n: p.myLeft })}
        </Notice>
      )}
      {/* Demo: one person can't write everyone's reviews, so fill in the rest. */}
      {env.demoMode && p.cycle.status === "reviewing" && p.missing > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sunken p-4 shadow-[inset_0_0_0_2px_var(--color-line)]">
          <p className="t-small max-w-[70ch] text-ink-2">{tc("demoFillHint")}</p>
          <ActionForm action={demoFillAction}>
            <input type="hidden" name="cycleId" value={p.cycle.id} />
            <SubmitButton variant="soft" size="sm" demo="demo-reviews">{tc("demoFill")}</SubmitButton>
          </ActionForm>
        </section>
      )}
      {["draft", "active"].includes(p.cycle.status) && (
        <StagePanel
          cycleId={p.cycle.id}
          status={p.cycle.status}
          people={p.included}
          noReviewer={b ? b.rows.filter((r) => r.needsReviewer).length : 0}
          goals={await db.from("goals").select("approval").eq("cycle_id", p.cycle.id).then((r) => ({ agreed: (r.data ?? []).filter((g) => g.approval === "agreed").length, proposed: (r.data ?? []).filter((g) => g.approval === "proposed").length }))}
        />
      )}
      <Tabs
        label={t("views.label")}
        current={view}
        items={VIEWS.map((v) => ({ key: v, label: t(`views.${v}`), href: v === "board" ? "/hr/reviews" : `/hr/reviews?view=${v}` }))}
      />
      {view === "board" && b && <ReviewsBoard cycleId={b.cycle.id} cycleName={b.cycle.name} rows={b.rows} managers={b.managers} today={b.today} open={b.cycle.status === "reviewing"} editable={["draft", "active", "reviewing"].includes(b.cycle.status)} />}
      {view === "participation" && ins && <Participation cycleId={ins.cycle.id} open={ins.open} rows={ins.participation.rows} totals={ins.participation.totals} />}
      {view === "heatmap" && ins && <Heatmap rows={ins.heatmap} departments={ins.departments} />}
    </div>
  );
}
