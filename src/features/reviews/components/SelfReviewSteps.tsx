"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Progress, Textarea, cx } from "@/shared/ui";
import { PendingContext, SubmitButton, useFormAction } from "@/shared/ui/forms";
import { saveReviewAction } from "../actions";
import type { ReviewFormData } from "../service";

type Step = { kind: "goal" | "competency"; id: string; title: string; sub: string | null } | { kind: "overall" };

/**
 * The self review, one question per screen, for a phone: tap a score, add a line if
 * you like, next. Same form and checks as the full review (saved as a draft any time;
 * a 1 or a 5 needs a sentence), just shown one item at a time.
 */
export function SelfReviewSteps({ data }: { data: ReviewFormData }) {
  const t = useTranslations("form");
  const ts = useTranslations("form.steps");
  const tc = useTranslations("competency");
  const th = useTranslations("competencyHint");
  const { state, onSubmit, pending } = useFormAction(saveReviewAction);

  const steps: Step[] = [
    ...data.goals.map((g) => ({ kind: "goal" as const, id: g.id, title: g.title, sub: g.metric })),
    ...data.competencies.map((c) => ({ kind: "competency" as const, id: c.id, title: tc(c.code), sub: th(c.code) })),
    { kind: "overall" },
  ];
  const [at, setAt] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>(() => Object.fromEntries(Object.entries(data.mine).map(([k, v]) => [k, v.score])));
  const [notes, setNotes] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(data.mine).map(([k, v]) => [k, v.comment ?? ""])));

  const step = steps[at];
  const last = at === steps.length - 1;
  const needsNote = (id: string) => (scores[id] === 1 || scores[id] === 5) && !notes[id]?.trim();
  const canNext = step.kind === "overall" || (!!scores[step.id] && !needsNote(step.id));
  const answered = steps.filter((s) => s.kind !== "overall" && scores[s.id]).length;

  return (
    <PendingContext.Provider value={pending}>
      <form onSubmit={onSubmit} className="space-y-5">
        <input type="hidden" name="cycleId" value={data.cycle.id} />
        <input type="hidden" name="employeeId" value={data.person.id} />
        <input type="hidden" name="kind" value="self" />

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="t-small font-bold text-ink-2">{ts("progress", { at: at + 1, total: steps.length })}</p>
            <p className="t-small text-ink-3">{ts("answered", { n: answered, total: steps.length - 1 })}</p>
          </div>
          <Progress value={(at + 1) / steps.length} label={ts("progressLabel")} />
        </div>

        {/* Every step stays in the form (hidden when not current), so one save sends everything. */}
        {steps.map((s, i) => (
          <section key={s.kind === "overall" ? "overall" : s.id} hidden={i !== at} className="rounded-xl bg-surface p-5 shadow-card">
            {s.kind === "overall" ? (
              <label className="block space-y-2">
                <span className="t-small block font-bold text-brand-ink">{ts("lastQuestion")}</span>
                <span className="t-h2 block">{ts("overall")}</span>
                <span className="t-small block text-ink-3">{ts("overallHint")}</span>
                <Textarea name="overall" defaultValue={data.overall} rows={5} placeholder={ts("overallPlaceholder")} />
              </label>
            ) : (
              <fieldset className="space-y-4">
                <legend className="w-full">
                  <span className="t-small block font-bold text-brand-ink">{ts(s.kind === "goal" ? "aboutGoal" : "aboutSkill")}</span>
                  <span className="t-h2 mt-0.5 block">{s.title}</span>
                  {s.sub && <span className="t-small mt-1 block text-ink-3">{s.sub}</span>}
                </legend>
                <p className="t-body font-bold">{ts(s.kind === "goal" ? "askGoal" : "askSkill")}</p>
                <div className="grid gap-2">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <label key={n} className="cursor-pointer">
                      <input
                        type="radio"
                        name={`score:${s.kind}:${s.id}`}
                        value={n}
                        checked={scores[s.id] === n}
                        onChange={() => setScores((x) => ({ ...x, [s.id]: n }))}
                        className="peer sr-only"
                      />
                      <span className="flex min-h-12 items-center gap-3 rounded-[14px] bg-sunken px-4 text-[15px] font-bold text-ink-2 shadow-[inset_0_0_0_2px_var(--color-line)] transition-colors peer-checked:bg-brand-soft peer-checked:text-ink peer-checked:shadow-[inset_0_0_0_2px_var(--color-brand)] peer-focus-visible:outline-3 peer-focus-visible:outline-info/50">
                        <span className={cx("num flex h-8 w-8 items-center justify-center rounded-full text-[14px] font-black", scores[s.id] === n ? "bg-brand text-ink shadow-[0_2px_0_var(--color-brand-lip)]" : "bg-surface text-ink-3")}>{n}</span>
                        {ts(`scale.${n}`)}
                      </span>
                    </label>
                  ))}
                </div>
                <label className="block space-y-1.5">
                  <span className="t-small block font-bold">{needsNote(s.id) || scores[s.id] === 1 || scores[s.id] === 5 ? ts("noteNeeded") : ts("noteOptional")}</span>
                  <Textarea
                    name={`comment:${s.kind}:${s.id}`}
                    value={notes[s.id] ?? ""}
                    onChange={(e) => setNotes((x) => ({ ...x, [s.id]: e.target.value }))}
                    rows={2}
                    className="min-h-[64px]"
                    placeholder={ts("notePlaceholder")}
                  />
                </label>
              </fieldset>
            )}
          </section>
        ))}

        {state?.error && <p role="alert" className="t-small rounded-lg bg-danger-soft px-4 py-3 text-danger">{state.error}</p>}
        {state?.ok && <p role="status" className="t-small rounded-lg bg-success-soft px-4 py-3 text-success">{t(state.message === "Review submitted" ? "submittedToast" : "savedToast")}</p>}

        {/* Big buttons at the bottom of the screen, where a thumb reaches. */}
        <div className="sticky bottom-3 z-10 space-y-2 rounded-xl bg-surface/95 p-3 shadow-pop backdrop-blur">
          <div className="flex gap-2">
            {at > 0 && (
              <Button variant="secondary" size="lg" onClick={() => setAt(at - 1)}>
                {ts("back")}
              </Button>
            )}
            {last ? (
              <SubmitButton size="lg" block name="intent" value="submit" className="flex-1" demo="submit-self">{ts("submit")}</SubmitButton>
            ) : (
              <Button size="lg" block className="flex-1" disabled={!canNext} onClick={() => setAt(at + 1)}>
                {ts("next")}
              </Button>
            )}
          </div>
          <SubmitButton variant="ghost" size="sm" block name="intent" value="save">{ts("saveLater")}</SubmitButton>
        </div>
      </form>
    </PendingContext.Provider>
  );
}
