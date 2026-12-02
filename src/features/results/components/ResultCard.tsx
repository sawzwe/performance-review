import { getLocale, getTranslations } from "next-intl/server";
import { Badge, scoreTone } from "@/shared/ui";
import { fmtDate } from "@/shared/format";
import type { Json } from "@/types/database";
import { AskWhyForm } from "./AskWhyForm";

type Details = {
  label?: string | null;
  goal_score?: number | null;
  competency_score?: number | null;
  adjusted?: boolean;
  summary?: string;
  overall_comment?: string | null;
  goals?: { title: string; score: number | null; comment: string | null }[];
  competencies?: { code?: string; name: string; score: number | null; comment?: string | null }[];
  learning?: { title: string; format: string; minutes: number }[];
};

/**
 * What an employee sees: the final grade and the reasons, not the raw manager score.
 * Works for both the seeded mid-year snapshot and snapshots written by publish.
 */
export async function ResultCard({ cycleId, cycleName, rating, publishedAt, details, canAsk }: { cycleId: string; cycleName: string; rating: number | null; publishedAt: string; details: Json; canAsk: boolean }) {
  const t = await getTranslations();
  const locale = await getLocale();
  const d = (details ?? {}) as Details;
  return (
    <article className="border-t-2 border-ink pt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="label">{cycleName} · {fmtDate(publishedAt, locale)}</p>
          <p className="mt-1 text-2xl font-bold tracking-tight">{rating ? t(`rating.${rating}`) : "–"}</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {rating && <Badge tone={scoreTone(rating)}>{t("me.grade")} {rating}/5</Badge>}
          {d.adjusted && <Badge tone="accent">{t("me.adjusted")}</Badge>}
        </div>
      </div>
      {d.summary && <p className="mt-2 text-sm text-mute">{d.summary}</p>}
      {d.overall_comment && <p className="mt-2 text-sm">“{d.overall_comment}”</p>}
      <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        {d.goal_score != null && <div><dt className="label">{t("me.goalScore")}</dt><dd className="num font-semibold">{Number(d.goal_score).toFixed(1)}</dd></div>}
        {d.competency_score != null && <div><dt className="label">{t("me.competencyScore")}</dt><dd className="num font-semibold">{Number(d.competency_score).toFixed(1)}</dd></div>}
      </dl>
      {d.competencies && d.competencies.length > 0 && (
        <ul className="mt-4 divide-y divide-line text-sm">
          {d.competencies.map((c, i) => (
            <li key={i} className="flex flex-wrap items-start justify-between gap-2 py-2">
              <span className="font-medium">{c.code ? t(`competency.${c.code}.name`) : c.name}</span>
              <span className="flex-1 text-mute sm:px-4">{c.comment}</span>
              {c.score != null && <span className="num">{c.score}/5</span>}
            </li>
          ))}
        </ul>
      )}
      {d.goals && d.goals.length > 0 && (
        <ul className="mt-3 divide-y divide-line text-sm">
          {d.goals.map((g, i) => (
            <li key={i} className="flex flex-wrap items-start justify-between gap-2 py-2">
              <span className="font-medium">{g.title}</span>
              <span className="flex-1 text-mute sm:px-4">{g.comment}</span>
              {g.score != null && <span className="num">{g.score}/5</span>}
            </li>
          ))}
        </ul>
      )}
      {d.learning && d.learning.length > 0 && (
        <div className="mt-4 rounded-md bg-accent-soft p-3 text-sm">
          <p className="label mb-1 text-accent">{t("me.learning")}</p>
          <ul className="space-y-1">{d.learning.map((l, i) => <li key={i}>{l.title} <span className="text-mute">· {l.format} · {t("common.minutes", { n: l.minutes })}</span></li>)}</ul>
        </div>
      )}
      {canAsk && <AskWhyForm cycleId={cycleId} />}
    </article>
  );
}
