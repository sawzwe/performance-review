import { getTranslations } from "next-intl/server";
import { InfoTip } from "@/shared/ui";
import type { Box } from "../zones";
import type { Placed } from "../service";
import { PeopleList, type PersonItem } from "./PeopleList";

/** The people in the chosen box (or everyone), each with the reason they sit there. Searchable. */
export async function ZonePeople({ box, people, person, hrefFor }: { box: Box | null; people: Placed[]; person: string | null; hrefFor: (p: { box?: Box | null; person?: string | null }) => string }) {
  const t = await getTranslations("dash.box");
  const tr = await getTranslations("rating");
  const sorted = [...people].sort((a, b) => (a.id === person ? -1 : b.id === person ? 1 : box === "under" || box === "support" ? a.score - b.score : b.score - a.score));
  const why = (p: Placed) => {
    const v = { score: p.score.toFixed(2), done: p.goals.done, total: p.goals.total };
    if (!p.potential || !p.box) return t("why.noPotential", v);
    return t(p.goals.total ? "why.default" : "why.noGoals", { ...v, potential: t(`potential.${p.potential}`), box: t(`${p.box}.name`) });
  };
  const items: PersonItem[] = sorted.map((p) => ({
    id: p.id,
    name: p.name,
    department: p.department,
    score: p.score.toFixed(2),
    rating: tr(String(p.rating)),
    why: why(p),
    href: hrefFor({ box, person: p.id === person ? null : p.id }),
    picked: p.id === person,
    badges: [
      ...(p.goals.stretch ? [{ tone: "info" as const, label: t(p.goals.stretch === "done" ? "badge.stretchDone" : "badge.stretch") }] : []),
      ...(p.goals.crossTeam ? [{ tone: "info" as const, label: t("badge.crossTeam") }] : []),
      ...(p.adjusted ? [{ tone: "brand" as const, label: t("badge.adjusted") }] : []),
      ...(!p.rankable ? [{ tone: "neutral" as const, label: t("badge.notRanked") }] : []),
    ],
  }));
  return (
    <section className="flex h-full flex-col rounded-xl bg-surface p-5 shadow-card" aria-live="polite">
      <h2 className="t-h3 flex items-center gap-2">
        {t(`${box ?? "all"}.name`)}
        <InfoTip label={t(`${box ?? "all"}.name`)}>{t(`${box ?? "all"}.meaning`)}</InfoTip>
      </h2>
      <PeopleList items={items} labels={{ search: t("search"), empty: t("empty"), noMatch: t("noMatch", { q: "{q}" }) }} />
    </section>
  );
}
