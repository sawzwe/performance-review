import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { EmptyState } from "@/shared/ui";
import { loadReviewsBoard } from "@/features/reviews/service";
import { ReviewsBoard } from "@/features/reviews/components/ReviewsBoard";

export default async function ReviewsPage() {
  await requireRole("hr");
  const t = await getTranslations("reviews");
  const b = await loadReviewsBoard(await createClient());
  if (!b) return <EmptyState title={t("noCycle")} />;
  return (
    <div className="fade-in space-y-6">
      <h1 className="t-h1">{t("title")}</h1>
      <ReviewsBoard cycleId={b.cycle.id} cycleName={b.cycle.name} rows={b.rows} managers={b.managers} today={b.today} />
    </div>
  );
}
