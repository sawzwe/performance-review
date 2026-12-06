import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Avatar, Badge, cx } from "@/shared/ui";
import type { Box } from "../zones";
import type { Placed } from "../service";

/** The people in the chosen box (or everyone), each with the reason they sit there. */
export async function ZonePeople({ box, people, person, hrefFor }: { box: Box | null; people: Placed[]; person: string | null; hrefFor: (p: { box?: Box | null; person?: string | null }) => string }) {
  const t = await getTranslations("dash.box");
  const tr = await getTranslations("rating");
  const sorted = [...people].sort((a, b) => (a.id === person ? -1 : b.id === person ? 1 : box === "under" || box === "support" ? a.score - b.score : b.score - a.score));
  const why = (p: Placed) => {
    const v = { score: p.score.toFixed(2), done: p.goals.done, total: p.goals.total };
    if (!p.potential || !p.box) return t("why.noPotential", v);
    return t(p.goals.total ? "why.default" : "why.noGoals", { ...v, potential: t(`potential.${p.potential}`), box: t(`${p.box}.name`) });
  };
  return (
    <section className="flex h-full flex-col rounded-xl bg-surface p-5 shadow-card" aria-live="polite">
      <div className="flex items-start justify-between gap-3">
        <h2 className="t-h3">{t(`${box ?? "all"}.name`)}</h2>
        {box && (
          <Link href={hrefFor({ box: null, person: null })} scroll={false} className="t-small shrink-0 font-extrabold text-brand-ink hover:underline">
            {t("showAll")}
          </Link>
        )}
      </div>
      <p className="t-small mt-0.5 text-ink-2">{t(`${box ?? "all"}.meaning`)}</p>
      {sorted.length === 0 ? (
        <p className="t-body mt-6 text-ink-3">{t("empty")}</p>
      ) : (
        <ul className="mt-4 space-y-2 overflow-y-auto lg:max-h-[460px]">
          {sorted.map((p) => (
            <li key={p.id}>
              <Link
                href={hrefFor({ box, person: p.id === person ? null : p.id })}
                scroll={false}
                className={cx("block rounded-lg px-3.5 py-3 transition-shadow", p.id === person ? "shadow-[inset_0_0_0_3px_var(--color-brand)]" : "shadow-[inset_0_0_0_2px_var(--color-line)] hover:shadow-[inset_0_0_0_2px_var(--color-line-strong)]")}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={p.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-extrabold">{p.name}</p>
                    <p className="t-small truncate text-ink-3">{p.department}</p>
                  </div>
                  <span className="num text-[16px] font-black" title={tr(String(p.rating))}>{p.score.toFixed(2)}</span>
                </div>
                <p className="t-small mt-2 text-ink-2">{why(p)}</p>
                {(p.goals.stretch || p.goals.crossTeam || p.adjusted || !p.rankable) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.goals.stretch && <Badge tone="info">{t(p.goals.stretch === "done" ? "badge.stretchDone" : "badge.stretch")}</Badge>}
                    {p.goals.crossTeam && <Badge tone="info">{t("badge.crossTeam")}</Badge>}
                    {p.adjusted && <Badge tone="brand">{t("badge.adjusted")}</Badge>}
                    {!p.rankable && <Badge>{t("badge.notRanked")}</Badge>}
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
