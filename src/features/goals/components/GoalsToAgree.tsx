"use client";

import { useTranslations } from "next-intl";
import { ActionDialog, Avatar, Badge, Field, Textarea } from "@/shared/ui";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import { decideGoalAction } from "../actions";

type Item = {
  id: string;
  title: string;
  metric: string | null;
  priority: string;
  due: string;
  stretch: boolean;
  crossTeam: boolean;
  person: { name: string; title: string };
};

/** The manager's side of goal setting: agree each proposed goal, or send it back with a note. */
export function GoalsToAgree({ items }: { items: Item[] }) {
  const t = useTranslations("goalForm");
  const tt = useTranslations("team.goals");
  return (
    <section aria-labelledby="goals-to-agree" className="space-y-3 rounded-xl bg-surface p-5 shadow-card">
      <div>
        <h2 id="goals-to-agree" className="t-h2">{tt("title", { n: items.length })}</h2>
        <p className="t-small mt-1 text-ink-3">{tt("hint")}</p>
      </div>
      <ul className="space-y-2">
        {items.map((g) => (
          <li key={g.id} className="rounded-lg p-4 shadow-[inset_0_0_0_2px_var(--color-line)]">
            <div className="flex flex-wrap items-start gap-3">
              <Avatar name={g.person.name} size={36} />
              <div className="min-w-0 flex-1">
                <p className="t-small text-ink-3">{g.person.name}</p>
                <p className="font-extrabold">{g.title}</p>
                {g.metric && <p className="t-small mt-0.5 text-ink-2">{g.metric}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge>{t(`prio.${g.priority as "high" | "medium" | "low"}`)}</Badge>
                  <Badge>{g.due}</Badge>
                  {g.stretch && <Badge tone="info">{t("stretch")}</Badge>}
                  {g.crossTeam && <Badge tone="info">{t("crossTeam")}</Badge>}
                </div>
              </div>
              <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                <ActionDialog trigger={t("askChange")} triggerVariant="ghost" title={t("askTitle")} description={g.title} action={decideGoalAction} submitLabel={t("askSubmit")} cancelLabel={t("cancel")}>
                  <input type="hidden" name="goalId" value={g.id} />
                  <input type="hidden" name="decision" value="change" />
                  <p className="t-small text-ink-2">{t("askHint")}</p>
                  <Field label={t("askNote")}>{(p) => <Textarea {...p} name="note" rows={3} required placeholder={t("askNotePlaceholder")} />}</Field>
                </ActionDialog>
                <ActionForm action={decideGoalAction}>
                  <input type="hidden" name="goalId" value={g.id} />
                  <input type="hidden" name="decision" value="agree" />
                  <SubmitButton size="sm" demo="agree-goal">{t("agree")}</SubmitButton>
                </ActionForm>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
