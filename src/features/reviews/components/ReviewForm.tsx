"use client";

import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { input, Badge } from "@/shared/ui";
import { saveReviewAction } from "../actions";

type Item = { id: string; title: string; hint?: string; evidence?: string; score?: number; comment?: string | null };

function ScoreRow({ kind, item, locked }: { kind: "goal" | "competency"; item: Item; locked: boolean }) {
  const t = useTranslations("review");
  return (
    <li className="py-4">
      <p className="font-medium">{item.title}</p>
      {item.hint && <p className="text-sm text-mute">{item.hint}</p>}
      {item.evidence && <p className="mt-1 text-xs text-mute"><span className="font-medium">{t("evidence")}:</span> {item.evidence}</p>}
      <div className="mt-2 flex flex-wrap items-start gap-3">
        <fieldset className="inline-flex overflow-hidden rounded-md border border-line" disabled={locked}>
          <legend className="sr-only">{item.title}</legend>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input type="radio" name={`score:${kind}:${item.id}`} value={n} defaultChecked={item.score === n} className="peer sr-only" />
              <span className="num flex h-10 w-10 items-center justify-center border-r border-line text-sm last:border-r-0 peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-accent">{n}</span>
            </label>
          ))}
        </fieldset>
        <input name={`comment:${kind}:${item.id}`} defaultValue={item.comment ?? ""} placeholder={t("comment")} disabled={locked} className={`${input} min-w-56 flex-1`} />
      </div>
    </li>
  );
}

export function ReviewForm(props: {
  cycleId: string;
  employeeId: string;
  kind: "self" | "manager";
  goals: Item[];
  competencies: Item[];
  overall: string | null;
  locked: boolean;
  lockedText?: string;
}) {
  const t = useTranslations("review");
  const { locked } = props;
  return (
    <ActionForm action={saveReviewAction}>
      <input type="hidden" name="cycleId" value={props.cycleId} />
      <input type="hidden" name="employeeId" value={props.employeeId} />
      <input type="hidden" name="kind" value={props.kind} />
      {locked && props.lockedText && <p className="mb-3"><Badge tone="good">{props.lockedText}</Badge></p>}
      <p className="text-xs text-mute">{t("scoreHelp")}</p>
      <h3 className="label mt-6">{t("goalsSection")}</h3>
      {props.goals.length ? <ul className="divide-y divide-line">{props.goals.map((g) => <ScoreRow key={g.id} kind="goal" item={g} locked={locked} />)}</ul> : <p className="py-3 text-sm text-mute">{t("noGoals")}</p>}
      <h3 className="label mt-6">{t("competencySection")}</h3>
      <ul className="divide-y divide-line">{props.competencies.map((c) => <ScoreRow key={c.id} kind="competency" item={c} locked={locked} />)}</ul>
      <label className="mt-6 block"><span className="label mb-1 block">{t("overall")}</span><textarea name="overall" rows={3} defaultValue={props.overall ?? ""} disabled={locked} className={input} /></label>
      {!locked && (
        <div className="mt-4 flex flex-wrap gap-2">
          <SubmitButton variant="secondary" name="intent" value="save">{t("saveDraft")}</SubmitButton>
          <SubmitButton name="intent" value="submit">{t("submit")}</SubmitButton>
        </div>
      )}
    </ActionForm>
  );
}
