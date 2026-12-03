import { getTranslations } from "next-intl/server";
import { requireRole } from "@/shared/auth/session";
import { ComingSoon } from "@/shared/ui/ComingSoon";

export default async function Page() {
  await requireRole("manager");
  const t = await getTranslations("nav");
  return <ComingSoon title={t("team")} />;
}
