import { getLocale, getTranslations } from "next-intl/server";
import { fmtDate } from "@/shared/format";
import { Badge, Textarea, cx } from "@/shared/ui";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { requestExplanationAction } from "../actions";
import type { ResultDetails } from "@/features/people/service";

/**
 * The employee's own result, once published: the rating and the reasons, never raw
 * scores or a comparison with anyone else. They can ask HR to explain it.
 */
export async function MyResult({ r, plain }: { r: { cycleId: string; cycle: string; rating: number | null; publishedAt: string; details: ResultDetails }; plain?: boolean }) {
  const [t, tr, tc, locale] = await Promise.all([getTranslations("result"), getTranslations("rating"), getTranslations("competency"), getLocale()]);
  const comps = (r.details.competencies ?? []).filter((c) => c.score !== null);
  const name = (c: { code?: string; name: string }) => (c.code ? tc(c.code) : c.name);
  const strengths = [...comps].filter((c) => (c.score ?? 0) >= 4).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 2);
  const develop = [...comps].filter((c) => (c.score ?? 5) <= 3).sort((a, b) => (a.score ?? 0) - (b.score ?? 0)).slice(0, 2);

  return (
    <section className={cx(!plain && "rounded-xl bg-surface p-5 shadow-card")} aria-labelledby={plain ? undefined : `result-${r.cycleId}`}>
      {!plain && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id={`result-${r.cycleId}`} className="t-h3">{t("title", { cycle: r.cycle })}</h2>
            <p className="t-small text-ink-3">{t("published", { date: fmtDate(r.publishedAt, locale) })}</p>
          </div>
          {r.rating && <Badge tone={r.rating >= 4 ? "success" : r.rating === 3 ? "info" : "warning"} className="h-9 px-4 text-[15px]">{tr(String(r.rating))}</Badge>}
        </div>
      )}

      {/* Where the rating sits on the 1-5 scale: a rating alone is just a word. */}
      {r.rating && (
        <div className={cx(!plain && "mt-4")}>
          <ol className="grid grid-cols-5 gap-1" aria-label={t("scaleLabel", { rating: tr(String(r.rating)) })}>
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n} aria-hidden className="space-y-1.5">
                <span className={cx("block h-2.5 rounded-full", n === r.rating ? "bg-brand shadow-[0_2px_0_var(--color-brand-lip)]" : n < r.rating! ? "bg-brand-soft" : "bg-line")} />
                {/* Narrow places (plain): bars only; the rating is already named above them. */}
                {!plain && <span className={cx("block text-center text-[11px] leading-tight", n === r.rating ? "font-black text-ink" : "font-bold text-ink-3")}>{tr(String(n))}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}

      {(r.details.overall_comment || r.details.summary) && <p className="t-body mt-4 rounded-lg bg-sunken p-4 text-ink">{r.details.overall_comment ?? r.details.summary}</p>}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {strengths.length > 0 && (
          <div>
            <h3 className="t-small mb-1.5 text-ink-2">{t("strengths")}</h3>
            <div className="flex flex-wrap gap-1.5">{strengths.map((c) => <Badge key={c.name} tone="success">{name(c)}</Badge>)}</div>
          </div>
        )}
        {develop.length > 0 && (
          <div>
            <h3 className="t-small mb-1.5 text-ink-2">{t("develop")}</h3>
            <div className="flex flex-wrap gap-1.5">{develop.map((c) => <Badge key={c.name} tone="warning">{name(c)}</Badge>)}</div>
          </div>
        )}
      </div>

      {(r.details.goals ?? []).some((g) => g.comment) && (
        <>
          <h3 className="t-small mt-5 mb-2 text-ink-2">{t("goals")}</h3>
          <ul className="space-y-2">
            {r.details.goals!.filter((g) => g.comment).map((g) => (
              <li key={g.title} className="rounded-lg px-3.5 py-2.5 shadow-[inset_0_0_0_2px_var(--color-line)]">
                <p className="text-[14px] font-extrabold">{g.title}</p>
                <p className="t-small mt-0.5 text-ink-2">{g.comment}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      {(r.details.learning ?? []).length > 0 && (
        <>
          <h3 className="t-small mt-5 mb-2 text-ink-2">{t("learning")}</h3>
          <ul className="flex flex-wrap gap-2">
            {r.details.learning!.map((l) => <li key={l.title}><Badge tone="info">{l.title}, {t("minutes", { n: l.minutes })}</Badge></li>)}
          </ul>
        </>
      )}

      {r.details.adjusted && <p className="t-small mt-4 text-ink-3">{t("adjusted")}</p>}

      <details className="group mt-5">
        <summary className="t-small cursor-pointer list-none text-brand-ink [&::-webkit-details-marker]:hidden">{t("ask")}</summary>
        <ActionForm action={requestExplanationAction} className="mt-3 space-y-3">
          <input type="hidden" name="cycleId" value={r.cycleId} />
          <Textarea name="question" rows={2} required minLength={5} className="min-h-[72px]" placeholder={t("askHint")} />
          <SubmitButton variant="secondary" size="sm">{t("send")}</SubmitButton>
        </ActionForm>
      </details>
    </section>
  );
}
