import { getTranslations } from "next-intl/server";
import { buttonClass } from "@/shared/ui";
import { PendingLink } from "@/shared/ui/PendingLink";
import type { Next } from "../next";

/**
 * The one next thing to do, always in the same place: "Step 1 of 3 · what's left · button".
 * When you're already on the page where it happens, the button takes you to the spot
 * (`here`), otherwise to the right page.
 */
export async function NextBar({ next, who, here }: { next: Next; who: "hr" | "manager"; here?: boolean }) {
  const t = await getTranslations(`cycle.next.${who}`);
  const tc = await getTranslations("cycle.next");
  const label = t(`${next.key}.title`, next.values ?? {});
  const body = t(`${next.key}.body`, next.values ?? {});
  const done = next.key === "published";
  return (
    <section aria-label={tc("label")} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl bg-ink px-5 py-4 text-white shadow-card">
      <div className="min-w-0 flex-1">
        <p className="t-small font-extrabold text-white/70">
          {next.step ? tc("stepOf", { step: next.step, total: 3 }) : done ? tc("doneLabel") : tc("label")}
        </p>
        <p className="mt-0.5 text-[17px] leading-snug font-extrabold">{label}</p>
        <p className="t-small mt-0.5 text-white/80">{body}</p>
      </div>
      {next.href && !here && (
        <PendingLink href={next.href} className={buttonClass({ variant: "primary" })}>
          {t(`${next.key}.button`)}
        </PendingLink>
      )}
    </section>
  );
}
