"use server";

import { z } from "zod";
import { createClient } from "@/shared/supabase/server";
import { requireRole, requireUser } from "@/shared/auth/session";
import { getTranslations } from "next-intl/server";
import { fd, runAction } from "@/shared/action";
import { remindTeam, saveUpward } from "./service";
import { UPWARD_ITEMS } from "./upward";
import type { ActionResult } from "@/shared/ui/forms";
import { createReview, findReview, replaceScores, submitReview, updateReviewComment } from "./repo";

/**
 * Save a review draft, and optionally submit it.
 * Form fields: score:goal:<id>, comment:goal:<id>, score:competency:<id>, comment:competency:<id>.
 * The database re-checks completeness and "1s and 5s need a comment" on submit.
 * Kinds: self, manager, peer (peers rate competencies only).
 */
export async function saveReviewAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const meta = z
      .object({ cycleId: z.uuid(), employeeId: z.uuid(), kind: z.enum(["self", "manager", "peer"]), intent: z.enum(["save", "submit"]), overall: z.string().trim().max(3000).optional(), potential: z.coerce.number().int().min(1).max(3).optional() })
      .parse({ cycleId: form.get("cycleId"), employeeId: form.get("employeeId"), kind: form.get("kind"), intent: form.get("intent"), overall: form.get("overall") ?? undefined, potential: form.get("potential") || undefined });
    if (meta.kind === "self" && meta.employeeId !== user.employeeId) throw new Error("You can only write your own self-review");

    const scores: { goal_id?: string; competency_id?: string; score: number; comment: string | null }[] = [];
    for (const [key, value] of form.entries()) {
      const m = /^score:(goal|competency):([0-9a-f-]{36})$/.exec(key);
      if (!m || !value) continue;
      const score = Number(value);
      if (!(score >= 1 && score <= 5)) continue;
      const comment = String(form.get(`comment:${m[1]}:${m[2]}`) ?? "").trim() || null;
      scores.push(m[1] === "goal" ? { goal_id: m[2], score, comment } : { competency_id: m[2], score, comment });
    }

    const db = await createClient();
    const existing = await findReview(db, meta.cycleId, meta.employeeId, user.employeeId, meta.kind);
    if (existing?.status === "submitted") throw new Error("This review is already submitted and locked");
    const reviewId = existing?.id ?? (await createReview(db, { cycle_id: meta.cycleId, employee_id: meta.employeeId, reviewer_id: user.employeeId, kind: meta.kind }));
    // Potential is the manager's call only.
    await updateReviewComment(db, reviewId, meta.overall || null, meta.kind === "manager" ? (meta.potential ?? null) : undefined);
    await replaceScores(db, reviewId, scores);
    if (meta.intent === "submit") {
      // A manager's review explains every score (the form says so too; this is the backstop).
      if (meta.kind === "manager" && (scores.some((x) => !x.comment) || !meta.overall)) throw new Error((await getTranslations("form"))("commentsNeeded"));
      try {
        await submitReview(db, reviewId);
      } catch (e) {
        // The database says the manager has to wait for the self review (until its deadline).
        const m = e instanceof Error ? /SELF_REVIEW_FIRST:(\d{4}-\d{2}-\d{2})/.exec(e.message) : null;
        if (m) throw new Error((await getTranslations("form"))("waitSelfError", { date: m[1] }));
        if (e instanceof Error && e.message.includes("POTENTIAL_NEEDED")) throw new Error((await getTranslations("form"))("potential.needed"));
        throw e;
      }
      return "Review submitted";
    }
    return "Draft saved";
  });
}

/** Manager: remind one person, or everyone selected, to do their self review. */
export async function remindSelfReviewAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("manager");
  const t = await getTranslations("team.remind");
  return runAction(async () => {
    const { cycleId } = z.object({ cycleId: z.uuid() }).parse(fd(form));
    const ids = z.array(z.uuid()).min(1).parse(form.getAll("employeeId"));
    const n = await remindTeam(await createClient(), user.employeeId, cycleId, ids, `${user.fullName} reminded you to do your self review.`);
    return t("sent", { n });
  });
}

/** Save (or submit) my upward review of my manager. Fields: score:<item>, comment:<item>, overall. */
export async function saveUpwardAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const t = await getTranslations("upward");
  return runAction(async () => {
    const meta = z
      .object({ cycleId: z.uuid(), managerId: z.uuid(), intent: z.enum(["save", "submit"]), overall: z.string().trim().max(2000).optional() })
      .parse({ cycleId: form.get("cycleId"), managerId: form.get("managerId"), intent: form.get("intent"), overall: form.get("overall") ?? undefined });
    const answers = UPWARD_ITEMS.flatMap((item) => {
      const score = Number(form.get(`score:${item}`));
      if (!(score >= 1 && score <= 5)) return [];
      return [{ item, score, comment: String(form.get(`comment:${item}`) ?? "").trim() || null }];
    });
    await saveUpward(await createClient(), user.employeeId, { cycleId: meta.cycleId, managerId: meta.managerId, overall: meta.overall || null, answers, submit: meta.intent === "submit" });
    return meta.intent === "submit" ? t("sentToast") : t("savedToast");
  });
}
