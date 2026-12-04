import { getTranslations } from "next-intl/server";
import { InfoDialog } from "@/shared/ui/InfoDialog";
import { JOURNEY } from "@/features/goals/journey";

/** "How it works": the year in five sentences, one tap away at the top of the page. */
export async function HowItWorks({ manager }: { manager: string }) {
  const t = await getTranslations("me");
  return (
    <InfoDialog trigger={t("guide.title")} title={t("guide.title")} close={t("guide.close")}>
      <ol className="space-y-3">
        {JOURNEY.map((s, i) => (
          <li key={s} className="flex gap-3">
            <span aria-hidden className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[13px] font-black text-ink-2 shadow-[inset_0_0_0_2px_var(--color-line)]">{i + 1}</span>
            <p className="t-body">
              <span className="font-extrabold">{t(`step.${s}`)}.</span> <span className="text-ink-2">{t(`guide.${s}`, { manager })}</span>
            </p>
          </li>
        ))}
      </ol>
    </InfoDialog>
  );
}
