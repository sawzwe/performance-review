import { getLocale } from "next-intl/server";
import { setLocaleAction } from "@/features/auth/actions";
import { cx } from "./cx";

/** EN / ไทย segmented switch. A plain form so it works without JavaScript. */
export async function LocaleSwitch() {
  const locale = await getLocale();
  return (
    <form action={setLocaleAction} aria-label="Language" className="inline-flex gap-1 rounded-full bg-surface p-1 shadow-[inset_0_0_0_2px_var(--color-line)]">
      {(["en", "th"] as const).map((l) => (
        <button
          key={l}
          name="locale"
          value={l}
          aria-pressed={l === locale}
          className={cx(
            "h-8 min-w-11 rounded-full px-3 text-[13px] font-extrabold transition-colors",
            l === locale ? "bg-ink text-white" : "text-ink-2 hover:bg-sunken",
          )}
        >
          {l === "en" ? "EN" : "ไทย"}
        </button>
      ))}
    </form>
  );
}
