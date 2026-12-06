"use client";

import { useTranslations } from "next-intl";
import { Notice, ScorePicker, Textarea } from "@/shared/ui";
import { PendingContext, SubmitButton, useFormAction } from "@/shared/ui/forms";
import { saveUpwardAction } from "../actions";
import { UPWARD_ITEMS } from "../upward";

type Data = {
  cycleId: string;
  manager: { id: string; name: string };
  status: "none" | "draft" | "submitted";
  overall: string;
  answers: Record<string, { score: number; comment: string | null }>;
};

/** Five leadership questions about my manager, 1-5 with an optional note. Anonymous. */
export function UpwardForm({ d }: { d: Data }) {
  const t = useTranslations("upward");
  const tf = useTranslations("form");
  const { state, onSubmit, pending } = useFormAction(saveUpwardAction);
  const ro = d.status === "submitted" || state?.message === t("sentToast");
  const first = d.manager.name.split(" ")[0];
  const labels = [1, 2, 3, 4, 5].map((n) => tf(`scale.${n}`));
  return (
    <PendingContext.Provider value={pending}>
      <form onSubmit={onSubmit} className="space-y-5">
        <input type="hidden" name="cycleId" value={d.cycleId} />
        <input type="hidden" name="managerId" value={d.manager.id} />
        {ro ? <Notice tone="success" title={t("sentTitle")}>{t("sentBody", { name: first })}</Notice> : <Notice tone="info">{t("how", { name: first })}</Notice>}
        <ul className="space-y-3">
          {UPWARD_ITEMS.map((item) => (
            <li key={item} className="rounded-xl bg-surface p-5 shadow-card">
              <p className="t-h3">{t(`q.${item}.title`, { name: first })}</p>
              <p className="t-small mt-0.5 text-ink-3">{t(`q.${item}.hint`)}</p>
              <div className="mt-4 flex flex-wrap items-start gap-4">
                <ScorePicker name={`score:${item}`} legend={t(`q.${item}.title`, { name: first })} value={d.answers[item]?.score} labels={labels} disabled={ro} />
                <label className="min-w-[240px] flex-1">
                  <span className="sr-only">{tf("comment")}</span>
                  <Textarea name={`comment:${item}`} defaultValue={d.answers[item]?.comment ?? ""} disabled={ro} rows={2} className="min-h-[68px]" placeholder={t("commentHint")} />
                </label>
              </div>
            </li>
          ))}
        </ul>
        <section className="rounded-xl bg-surface p-5 shadow-card">
          <label className="block space-y-2">
            <span className="t-h3 block">{t("overall", { name: first })}</span>
            <Textarea name="overall" defaultValue={d.overall} disabled={ro} rows={3} />
          </label>
        </section>
        {state?.error && <p role="alert" className="t-small rounded-lg bg-danger-soft px-4 py-3 text-danger">{state.error}</p>}
        {state?.ok && !ro && <p role="status" className="t-small rounded-lg bg-success-soft px-4 py-3 text-success">{state.message}</p>}
        {!ro && (
          <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-2 rounded-xl bg-surface/95 p-3 shadow-pop backdrop-blur">
            <p className="t-small mr-auto text-ink-3">{tf("rule")}</p>
            <SubmitButton variant="secondary" name="intent" value="save">{tf("saveDraft")}</SubmitButton>
            <SubmitButton name="intent" value="submit">{t("submit")}</SubmitButton>
          </div>
        )}
      </form>
    </PendingContext.Provider>
  );
}
