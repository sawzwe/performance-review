import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import Link from "next/link";
import { buttonClass, EmptyState, Notice } from "@/shared/ui";
import { loadReviewsBoard } from "@/features/reviews/service";
import { ReviewsBoard } from "@/features/reviews/components/ReviewsBoard";
import { getCycleProgress } from "@/features/cycles/progress.service";
import { CycleHeader } from "@/features/cycles/components/CycleHeader";

export default async function ReviewsPage() {
  const user = await requireRole("hr");
  const [t, tc] = await Promise.all([getTranslations("reviews"), getTranslations("cycle")]);
  const [b, p] = await Promise.all([loadReviewsBoard(await createClient()), getCycleProgress(user.employeeId)]);
  if (!b) return <EmptyState title={t("noCycle")} />;
  return (
    <div className="fade-in space-y-6">
      <CycleHeader variant="hr" active="collect" viewerId={user.employeeId} />
      {/* HR can review people too (e.g. their own team). Their queue lives on the manager page. */}
      {p && p.myLeft > 0 && p.cycle.status === "reviewing" && (
        <Notice tone="info" title={tc("own.title", { n: p.myReviews })} action={<Link href="/team" className={buttonClass({ variant: "secondary", size: "sm" })}>{tc("own.open")}</Link>}>
          {tc("own.body", { n: p.myLeft })}
        </Notice>
      )}
      <ReviewsBoard cycleId={b.cycle.id} cycleName={b.cycle.name} rows={b.rows} managers={b.managers} today={b.today} />
    </div>
  );
}
