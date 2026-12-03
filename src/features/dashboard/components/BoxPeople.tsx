import { getTranslations } from "next-intl/server";
import { Avatar, Badge } from "@/shared/ui";
import type { BoxKey } from "../ninebox";
import type { Placed } from "../service";

/** The people in the selected box, each with the signals that put them there. */
export async function BoxPeople({ box, people }: { box: BoxKey; people: Placed[] }) {
  const t = await getTranslations("dash.box");
  const tr = await getTranslations("rating");
  return (
    <section className="flex h-full flex-col rounded-xl bg-surface p-5 shadow-card" aria-live="polite">
      <h2 className="t-h3">{t(`${box}.name`)}</h2>
      <p className="t-small mt-0.5 text-ink-2">{t(`${box}.meaning`)}</p>
      {people.length === 0 ? (
        <p className="t-body mt-6 text-ink-3">{t("empty")}</p>
      ) : (
        <ul className="mt-4 space-y-2 overflow-y-auto lg:max-h-[420px]">
          {people.map((p) => (
            <li key={p.id} className="rounded-lg px-3.5 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
              <div className="flex items-center gap-3">
                <Avatar name={p.name} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-extrabold">{p.name}</p>
                  <p className="t-small truncate text-ink-3">{p.department}</p>
                </div>
                <span className="num text-[16px] font-black" title={tr(String(p.rating))}>{p.score.toFixed(2)}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone={p.signals.delivery === 1 ? "success" : p.signals.delivery ? "neutral" : "warning"}>{t("signal.goals", { done: p.signals.done, total: p.signals.total })}</Badge>
                {p.signals.stretch > 0 && <Badge tone="info">{t(p.signals.stretch === 1 ? "signal.stretchDone" : "signal.stretch")}</Badge>}
                {p.signals.crossTeam > 0 && <Badge tone="info">{t("signal.crossTeam")}</Badge>}
                {p.adjusted && <Badge tone="brand">{t("signal.adjusted")}</Badge>}
                {!p.rankable && <Badge>{t("signal.notRanked")}</Badge>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
