"use client";

import { useTranslations } from "next-intl";
import { Badge, Notice, ScorePicker, Textarea, type Tone } from "@/shared/ui";
import { PendingContext, SubmitButton, useFormAction } from "@/shared/ui/forms";
import { saveReviewAction } from "../actions";
import { SERIES_COLORS } from "../colors";
import type { ReviewFormData } from "../service";
import { PotentialPicker } from "./PotentialPicker";

const goalTone: Record<string, Tone> = { done: "success", on_track: "info", at_risk: "warning", blocked: "danger", missed: "danger", not_started: "neutral" };

type ItemProps = {
  kind: "goal" | "competency";
  id: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  labels: string[];
  ro: boolean;
  mine: ReviewFormData["mine"];
  self: ReviewFormData["self"];
  peers?: ReviewFormData["peers"];
  text: { theirView: (n: number) => string; peersView: (avg: string, n: number) => string; scoreFor: string; comment: string; commentHint: string };
};

/** One scored item: what is being rated, the employee's own view (manager only), score and comment. */
function Item({ kind, id, title, children, labels, ro, mine: mineAll, self: selfAll, peers: peersAll, text }: ItemProps) {
  const mine = mineAll[id];
  const self = selfAll?.[id];
  const peer = peersAll?.[id];
  return (
    <li className="rounded-xl bg-surface p-5 shadow-card">
      <div className="min-w-0">{title}</div>
      {children}
      {(self || peer) && (
        <div className="mt-3 space-y-1 rounded-lg bg-sunken px-4 py-3 shadow-[inset_0_0_0_2px_var(--color-line)]">
          {self && (
            <>
              <p className="t-small font-bold" style={{ color: SERIES_COLORS.self }}>{text.theirView(self.score)}</p>
              {self.comment && <p className="t-small text-ink-2">“{self.comment}”</p>}
            </>
          )}
          {peer && <p className="t-small font-bold" style={{ color: SERIES_COLORS.peer }}>{text.peersView(peer.avg.toFixed(1), peer.n)}</p>}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-start gap-4">
        <ScorePicker name={`score:${kind}:${id}`} legend={text.scoreFor} value={mine?.score} labels={labels} disabled={ro} />
        <label className="min-w-[240px] flex-1">
          <span className="sr-only">{text.comment}</span>
          <Textarea name={`comment:${kind}:${id}`} defaultValue={mine?.comment ?? ""} disabled={ro} rows={2} className="min-h-[68px]" placeholder={text.commentHint} />
        </label>
      </div>
    </li>
  );
}

/**
 * Self or manager review. One card per goal and per competency: a 1-5 score and a comment.
 * A manager sees the employee's own score and words on each item. Save as a draft any time;
 * submitting locks it (the database checks every item is scored and 1s/5s have a comment).
 */
export function ReviewForm({ data, locale }: { data: ReviewFormData; locale: string }) {
  const t = useTranslations("form");
  const tc = useTranslations("competency");
  const th = useTranslations("competencyHint");
  const tg = useTranslations("people.goal");
  const tf = useTranslations("goalForm");
  const { state, onSubmit, pending } = useFormAction(saveReviewAction);
  const ro = !data.editable;
  const labels = [1, 2, 3, 4, 5].map((n) => t(`scale.${n}`));
  const fmt = (d: string | null) => (d ? new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`)) : "–");

  const item = { labels, ro, mine: data.mine, self: data.self, text: { theirView: (n: number) => t("theirView", { score: n }), peersView: (avg: string, n: number) => t("peersView", { avg, n }), scoreFor: t("scoreFor"), comment: t("comment"), commentHint: t("commentHint") } };

  return (
    <PendingContext.Provider value={pending}>
      <form onSubmit={onSubmit} className="space-y-6">
        <input type="hidden" name="cycleId" value={data.cycle.id} />
        <input type="hidden" name="employeeId" value={data.person.id} />
        <input type="hidden" name="kind" value={data.kind} />

        {data.status === "submitted" && <Notice tone="success" title={t("submittedTitle")}>{t("submittedBody")}</Notice>}
        {!data.editable && data.status !== "submitted" && <Notice tone="info">{t("closed")}</Notice>}
        {data.editable && <Notice tone="info">{data.kind === "peer" ? t("howPeer", { name: data.person.name.split(" ")[0] }) : t(data.kind === "self" ? "howSelf" : "howManager")}</Notice>}
        {data.editable && data.waitForSelf && <Notice tone="warning">{t("waitSelf", { name: data.person.name.split(" ")[0], date: fmt(data.waitForSelf) })}</Notice>}

        {data.kind !== "peer" && <section className="space-y-3">
          <h2 className="t-h2">{t("goals", { n: data.goals.length })}</h2>
          <ul className="space-y-3">
            {data.goals.map((g) => (
              <Item
                {...item}
                key={g.id}
                kind="goal"
                id={g.id}
                title={
                  <>
                    <p className="t-h3">{g.title}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge tone={goalTone[g.status] ?? "neutral"}>{tg(g.status)}</Badge>
                      <Badge>{t("due", { date: fmt(g.due) })}</Badge>
                      {g.done && <Badge tone="success">{t("doneOn", { date: fmt(g.done) })}</Badge>}
                      <Badge>{t("priority", { p: tf(`prio.${g.priority as "high" | "medium" | "low"}`) })}</Badge>
                      {g.stretch && <Badge tone="info">{t("stretch")}</Badge>}
                      {g.crossTeam && <Badge tone="info">{t("crossTeam")}</Badge>}
                    </div>
                  </>
                }
              >
                {g.lateReason && <p className="t-small mt-2 text-ink-2">{t("lateReason")}: “{g.lateReason}”</p>}
              </Item>
            ))}
          </ul>
        </section>}

        <section className="space-y-3">
          <h2 className="t-h2">{t(data.kind === "peer" ? "competenciesPeer" : "competencies")}</h2>
          <ul className="space-y-3">
            {data.competencies.map((c) => (
              <Item {...item} peers={data.peers} key={c.id} kind="competency" id={c.id} title={<><p className="t-h3">{tc(c.code)}</p><p className="t-small mt-0.5 text-ink-3">{th(c.code)}</p></>} />
            ))}
          </ul>
        </section>

        {data.kind === "manager" && data.evidence && <PotentialPicker evidence={data.evidence} value={data.potential} disabled={ro} />}

        <section className="rounded-xl bg-surface p-5 shadow-card">
          <label className="block space-y-2">
            <span className="t-h3 block">{t(data.kind === "self" ? "overallSelf" : data.kind === "peer" ? "overallPeer" : "overallManager")}</span>
            {data.selfOverall && <span className="t-small block" style={{ color: SERIES_COLORS.self }}>{t("theyWrote")}: “{data.selfOverall}”</span>}
            <Textarea name="overall" defaultValue={data.overall} disabled={ro} rows={4} />
          </label>
        </section>

        {state?.error && <p role="alert" className="t-small rounded-lg bg-danger-soft px-4 py-3 text-danger">{state.error}</p>}
        {state?.ok && <p role="status" className="t-small rounded-lg bg-success-soft px-4 py-3 text-success">{t(state.message === "Review submitted" ? "submittedToast" : "savedToast")}</p>}

        {data.editable && (
          <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-2 rounded-xl bg-surface/95 p-3 shadow-pop backdrop-blur">
            <p className="t-small mr-auto text-ink-3">{t("rule")}</p>
            <SubmitButton variant="secondary" name="intent" value="save">{t("saveDraft")}</SubmitButton>
            <SubmitButton name="intent" value="submit" demo={`submit-review-${data.person.id}`}>{t("submit")}</SubmitButton>
          </div>
        )}
      </form>
    </PendingContext.Provider>
  );
}
