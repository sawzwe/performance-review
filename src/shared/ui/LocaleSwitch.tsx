import { getLocale } from "next-intl/server";
import { setLocaleAction } from "@/features/auth/actions";
import { cx } from "./index";

export async function LocaleSwitch() {
  const locale = await getLocale();
  return (
    <form action={setLocaleAction} className="flex items-center gap-1 text-xs" aria-label="Language">
      {(["en", "th"] as const).map((l) => (
        <button key={l} name="locale" value={l} className={cx("min-h-8 rounded px-2 font-medium uppercase", l === locale ? "bg-ink text-white" : "text-mute hover:text-ink")} aria-pressed={l === locale}>
          {l === "en" ? "EN" : "ไทย"}
        </button>
      ))}
    </form>
  );
}
