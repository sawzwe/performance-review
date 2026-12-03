import { getTranslations } from "next-intl/server";
import { EmptyState } from "./display";

/** Placeholder for a section that is not built yet, so nav links never 404. */
export async function ComingSoon({ title }: { title: string }) {
  const t = await getTranslations("soon");
  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="t-h1">{title}</h1>
      <EmptyState title={t("title")}>{t("body")}</EmptyState>
    </div>
  );
}
