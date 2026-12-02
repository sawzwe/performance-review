import { getTranslations } from "next-intl/server";
import type { SummaryLine } from "../summary";

export async function SummaryCard({ lines }: { lines: SummaryLine[] }) {
  const t = await getTranslations();
  return (
    <div className="rounded-lg bg-panel p-5">
      <p className="label mb-2">{t("summary.title")}</p>
      <ul className="space-y-1.5 text-sm">
        {lines.map((l, i) => {
          const values = { ...(l.values ?? {}) };
          if (l.key === "growthArea" && typeof values.code === "string") values.code = t(`competency.${values.code}.name`);
          return <li key={i}>{t(`summary.${l.key}`, values)}</li>;
        })}
      </ul>
      <p className="mt-3 text-xs text-mute">{t("summary.disclaimer")}</p>
    </div>
  );
}
