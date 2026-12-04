import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { loadReviewForm } from "@/features/reviews/service";
import { ReviewForm } from "@/features/reviews/components/ReviewForm";
import { SelfReviewSteps } from "@/features/reviews/components/SelfReviewSteps";

export default async function SelfReviewPage() {
  const user = await requireUser();
  const [t, locale] = await Promise.all([getTranslations("form"), getLocale()]);
  const data = await loadReviewForm(await createClient(), { employeeId: user.employeeId, viewerId: user.employeeId, kind: "self" });
  if (!data) notFound();
  return (
    <div className="fade-in mx-auto max-w-2xl space-y-5">
      <Link href="/me" className="t-small inline-flex items-center gap-1 text-brand-ink hover:underline">← {t("backMe")}</Link>
      <h1 className="t-h1">{t("selfTitle", { cycle: data.cycle.name })}</h1>
      {/* While it's open: one question per screen. Once submitted (or closed): the whole thing, read-only. */}
      {data.editable ? <SelfReviewSteps data={data} /> : <ReviewForm data={data} locale={locale} />}
    </div>
  );
}
