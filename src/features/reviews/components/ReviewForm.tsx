"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Badge, Notice, ScorePicker, Textarea, cx, type Tone } from "@/shared/ui";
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
  text: { theirView: (n: number) => string; peersView: (avg: string, n: number) => string; scoreFor: string; comment: string; commentHint: string; needScore: string; needComment: string };
  /** What's still missing on this item, after a submit attempt. */
  error?: Missing;
};

type Missing = "score" | "comment";

/** Says what's missing, right where it's missing. */
function MissingNote({ children }: { children: React.ReactNode }) {
  return <p className="t-small mt-2 font-bold text-danger">{children}</p>;
}

/** One scored item: what is being rated, the employee's own view (manager only), score and comment. */
function Item({ kind, id, title, children, labels, ro, mine: mineAll, self: selfAll, peers: peersAll, text, error }: ItemProps) {
  const mine = mineAll[id];
  const self = selfAll?.[id];
  const peer = peersAll?.[id];
  return (
    <li id={`item-${kind}:${id}`} className={cx("rounded-xl bg-surface p-5 shadow-card", error && "ring-2 ring-danger")}>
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
      {error && <MissingNote>{error === "score" ? text.needScore : text.needComment}</MissingNote>}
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

  const item = { labels, ro, mine: data.mine, self: data.self, text: { theirView: (n: number) => t("theirView", { score: n }), peersView: (avg: string, n: number) => t("peersView", { avg, n }), scoreFor: t("scoreFor"), comment: t("comment"), commentHint: t("commentHint"), needScore: t("need.score"), needComment: t("need.comment") } };

  // Checked here before sending, so the person sees exactly what's missing, on the item.
  // A manager's review explains every score; self and peer reviews only explain a 1 or a 5.
  // The server and the database check the same rules again.
  const [missing, setMissing] = useState<Record<string, Missing>>({});
  const explainAll = data.kind === "manager";
  const check = (form: HTMLFormElement) => {
    const f = new FormData(form);
    const m: Record<string, Missing> = {};
    const items: [string, string][] = [...(data.kind !== "peer" ? data.goals.map((g) => ["goal", g.id] as [string, string]) : []), ...data.competencies.map((c) => ["competency", c.id] as [string, string])];
    for (const [k, id] of items) {
      const score = Number(f.get(`score:${k}:${id}`) || 0);
      const comment = String(f.get(`comment:${k}:${id}`) ?? "").trim();
      if (!score) m[`${k}:${id}`] = "score";
      else if (!comment && (explainAll || score === 1 || score === 5)) m[`${k}:${id}`] = "comment";
    }
    if (data.kind === "manager" && data.evidence && !f.get("potential")) m.potential = "score";
    if (explainAll && !String(f.get("overall") ?? "").trim()) m.overall = "comment";
    return m;
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.value === "submit") {
      const m = check(e.currentTarget);
      setMissing(m);
      const first = Object.keys(m)[0];
      if (first) {
        e.preventDefault();
        document.getElementById(`item-${first}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
    }
    onSubmit(e);
  };
  // Once shown, the list of what's missing updates as it gets filled in.
  const recheck = (e: FormEvent<HTMLFormElement>) => {
    if (Object.keys(missing).length) setMissing(check(e.currentTarget));
  };
  const nMissing = Object.keys(missing).length;

  return (
    <PendingContext.Provider value={pending}>
      <form onSubmit={submit} onChange={recheck} noValidate className="space-y-6">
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
                error={missing[`goal:${g.id}`]}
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
              <Item {...item} peers={data.peers} error={missing[`competency:${c.id}`]} key={c.id} kind="competency" id={c.id} title={<><p className="t-h3">{tc(c.code)}</p><p className="t-small mt-0.5 text-ink-3">{th(c.code)}</p></>} />
            ))}
          </ul>
        </section>

        {data.kind === "manager" && data.evidence && (
          <div id="item-potential" className={cx("rounded-xl", missing.potential && "ring-2 ring-danger")}>
            <PotentialPicker evidence={data.evidence} value={data.potential} disabled={ro} />
            {missing.potential && <div className="px-5 pb-4"><MissingNote>{t("need.potential")}</MissingNote></div>}
          </div>
        )}

        <section id="item-overall" className={cx("rounded-xl bg-surface p-5 shadow-card", missing.overall && "ring-2 ring-danger")}>
          <label className="block space-y-2">
            <span className="t-h3 block">{t(data.kind === "self" ? "overallSelf" : data.kind === "peer" ? "overallPeer" : "overallManager")}</span>
            {data.selfOverall && <span className="t-small block" style={{ color: SERIES_COLORS.self }}>{t("theyWrote")}: “{data.selfOverall}”</span>}
            <Textarea name="overall" defaultValue={data.overall} disabled={ro} rows={4} />
          </label>
          {missing.overall && <MissingNote>{t("need.overall")}</MissingNote>}
        </section>

        {state?.error && <p role="alert" className="t-small rounded-lg bg-danger-soft px-4 py-3 text-danger">{state.error}</p>}
        {state?.ok && <p role="status" className="t-small rounded-lg bg-success-soft px-4 py-3 text-success">{t(state.message === "Review submitted" ? "submittedToast" : "savedToast")}</p>}

        {data.editable && (
          <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-2 rounded-xl bg-surface/95 p-3 shadow-pop backdrop-blur">
            {nMissing > 0 ? (
              <p role="alert" className="t-small mr-auto font-bold text-danger">{t("need.summary", { n: nMissing })}</p>
            ) : (
              <p className="t-small mr-auto text-ink-3">{t(explainAll ? "ruleManager" : "rule")}</p>
            )}
            <SubmitButton variant="secondary" name="intent" value="save">{t("saveDraft")}</SubmitButton>
            <SubmitButton name="intent" value="submit" demo={`submit-review-${data.person.id}`}>{t("submit")}</SubmitButton>
          </div>
        )}
      </form>
    </PendingContext.Provider>
  );
}
