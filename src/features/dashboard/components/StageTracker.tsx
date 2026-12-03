import { getTranslations } from "next-intl/server";
import { CYCLE_STATUSES, type CycleStatus } from "@/types/database";
import { cx } from "@/shared/ui";

/** Where the cycle is in its life. The stages really are a sequence, so they are numbered. */
export async function StageTracker({ status }: { status: CycleStatus }) {
  const t = await getTranslations("cycle.stage");
  const current = CYCLE_STATUSES.indexOf(status);
  return (
    <ol className="grid grid-cols-5 gap-1.5 rounded-xl bg-surface p-2 shadow-card" aria-label={t("label")}>
      {CYCLE_STATUSES.map((s, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li
            key={s}
            aria-current={now ? "step" : undefined}
            className={cx("flex min-w-0 items-center gap-2.5 rounded-[14px] px-2.5 py-2.5 sm:px-3", now && "bg-brand-soft")}
          >
            <span
              className={cx(
                "num flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-black",
                done && "bg-ink text-white",
                now && "bg-brand text-ink shadow-[0_2px_0_var(--color-brand-lip)]",
                !done && !now && "bg-line text-ink-3",
              )}
            >
              {done ? (
                <svg aria-hidden width="12" height="12" viewBox="0 0 14 14" fill="none"><path d="M2.5 7.5 5.5 10.5 11.5 3.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              ) : (
                i + 1
              )}
            </span>
            <span className={cx("hidden truncate text-[14px] font-extrabold sm:block", now ? "text-brand-ink" : done ? "text-ink" : "text-ink-3")}>{t(s)}</span>
          </li>
        );
      })}
    </ol>
  );
}
