import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { createClient } from "@/shared/supabase/server";
import { Avatar } from "@/shared/ui";
import { loadReviewForm } from "@/features/reviews/service";
import { ReviewForm } from "@/features/reviews/components/ReviewForm";

export default async function ManagerReviewPage({ params }: PageProps<"/team/[id]">) {
  const user = await requireRole("manager");
  const { id } = await params;
  const [t, locale] = await Promise.all([getTranslations("form"), getLocale()]);
  const data = await loadReviewForm(await createClient(), { employeeId: id, viewerId: user.employeeId, kind: "manager" });
  if (!data) notFound();
  return (
    <div className="fade-in mx-auto max-w-4xl space-y-6">
      <Link href="/team" className="t-small inline-flex items-center gap-1 text-brand-ink hover:underline">← {t("backTeam")}</Link>
      <header className="flex items-center gap-4">
        <Avatar name={data.person.name} size={56} />
        <div>
          <h1 className="t-h1">{t("managerTitle", { name: data.person.name })}</h1>
          <p className="t-body text-ink-2">{data.person.title}, {data.cycle.name}</p>
        </div>
      </header>
      <ReviewForm data={data} locale={locale} />
    </div>
  );
}
