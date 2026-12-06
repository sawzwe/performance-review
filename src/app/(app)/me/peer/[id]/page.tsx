import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { Avatar, BackLink } from "@/shared/ui";
import { loadReviewForm } from "@/features/reviews/service";
import { ReviewForm } from "@/features/reviews/components/ReviewForm";

/** A peer review: how a teammate works with you, competencies only. Anonymous to them. */
export default async function PeerReviewPage({ params }: PageProps<"/me/peer/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const [t, locale] = await Promise.all([getTranslations("form"), getLocale()]);
  const data = await loadReviewForm(await createClient(), { employeeId: id, viewerId: user.employeeId, kind: "peer" });
  if (!data) notFound();
  return (
    <div className="fade-in mx-auto max-w-3xl space-y-6">
      <BackLink href="/me">{t("backMe")}</BackLink>
      <header className="flex items-center gap-4">
        <Avatar name={data.person.name} size={56} />
        <div>
          <h1 className="t-h1">{t("peerTitle", { name: data.person.name })}</h1>
          <p className="t-body text-ink-2">{data.person.title}, {data.cycle.name}</p>
        </div>
      </header>
      <ReviewForm data={data} locale={locale} />
    </div>
  );
}
