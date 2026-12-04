import { getTranslations } from "next-intl/server";
import { JOURNEY } from "@/features/goals/journey";

/** The year in five sentences, for anyone using this for the first time. Open by default for newcomers. */
export async function HowItWorks({ open, manager }: { open: boolean; manager: string }) {
  const t = await getTranslations("me");
  return (
    <details open={open} className="group rounded-xl bg-surface p-5 shadow-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className="t-h3">{t("guide.title")}</span>
        <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 text-ink-3 transition-transform group-open:rotate-180">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <ol className="mt-4 space-y-3">
        {JOURNEY.map((s, i) => (
          <li key={s} className="flex gap-3">
            <span aria-hidden className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[13px] font-black text-ink-2 shadow-[inset_0_0_0_2px_var(--color-line)]">{i + 1}</span>
            <p className="t-body">
              <span className="font-extrabold">{t(`step.${s}`)}.</span> <span className="text-ink-2">{t(`guide.${s}`, { manager })}</span>
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}
