import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonClass, ClayArt } from "@/shared/ui";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <ClayArt variant="empty" />
      <h1 className="t-h1 mt-6">{t("title")}</h1>
      <p className="t-body mt-2 max-w-[44ch] text-ink-2">{t("body")}</p>
      <Link href="/" className={`${buttonClass()} mt-6`}>
        {t("home")}
      </Link>
    </main>
  );
}
