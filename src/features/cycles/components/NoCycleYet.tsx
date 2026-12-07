import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonClass, EmptyState } from "@/shared/ui";

/**
 * Before any review cycle exists. HR gets the one button to start; everyone else is told
 * HR hasn't started one yet. In the demo this is the very first screen.
 */
export async function NoCycleYet({ hr }: { hr: boolean }) {
  const t = await getTranslations("noCycleYet");
  return hr ? (
    <EmptyState
      title={t("hrTitle")}
      action={<Link href="/hr/cycles/new" data-demo="start-cycle" className={buttonClass({ variant: "primary" })}>{t("start")}</Link>}
    >
      {t("hrBody")}
    </EmptyState>
  ) : (
    <EmptyState title={t("title")}>{t("body")}</EmptyState>
  );
}
