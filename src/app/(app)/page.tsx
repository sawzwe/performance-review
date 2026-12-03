import { getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";
import { ClayArt, EmptyState, PageHeader } from "@/shared/ui";

export default async function Home() {
  const user = await requireUser();
  const t = await getTranslations("home");
  return (
    <div className="max-w-5xl space-y-8">
      <PageHeader title={t("greeting", { name: user.fullName.split(" ")[0] })} art={<ClayArt variant="small" />} />
      <EmptyState title={t("emptyTitle")}>{t("next")}</EmptyState>
    </div>
  );
}
