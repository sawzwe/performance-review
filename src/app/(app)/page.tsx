import { getTranslations } from "next-intl/server";
import { requireUser } from "@/shared/auth/session";

export default async function Home() {
  const user = await requireUser();
  const t = await getTranslations("home");
  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight">{t("greeting", { name: user.fullName.split(" ")[0] })}</h1>
      <p className="mt-2 text-mute">{t("next")}</p>
    </div>
  );
}
