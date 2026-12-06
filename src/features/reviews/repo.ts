import "server-only";
import type { DbClient } from "@/shared/supabase/server";
import type { ReviewKind, Tables } from "@/types/database";

export type Review = Tables<"reviews">;
export type Score = Tables<"review_scores">;
export type ReviewWithScores = Review & { scores: Score[] };

export async function listReviews(
  db: DbClient,
  cycleId: string,
  filter: { kind?: ReviewKind; reviewerId?: string; employeeId?: string } = {},
): Promise<ReviewWithScores[]> {
  let q = db.from("reviews").select("*, review_scores(*)").eq("cycle_id", cycleId);
  if (filter.kind) q = q.eq("kind", filter.kind);
  if (filter.reviewerId) q = q.eq("reviewer_id", filter.reviewerId);
  if (filter.employeeId) q = q.eq("employee_id", filter.employeeId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []).map(({ review_scores, ...r }) => ({ ...r, scores: (review_scores as unknown as Score[]) ?? [] }));
}

export async function findReview(db: DbClient, cycleId: string, employeeId: string, reviewerId: string, kind: ReviewKind) {
  const rows = await listReviews(db, cycleId, { kind, reviewerId, employeeId });
  return rows[0] ?? null;
}

export async function createReview(db: DbClient, row: { cycle_id: string; employee_id: string; reviewer_id: string; kind: ReviewKind }) {
  const { data, error } = await db.from("reviews").insert(row).select("id").single();
  if (error) throw new Error(error.message);
  return data.id;
}

export async function updateReviewComment(db: DbClient, id: string, overall: string | null, potential?: number | null) {
  const row = { overall_comment: overall, updated_at: new Date().toISOString(), ...(potential !== undefined ? { potential } : {}) };
  const { error, count } = await db.from("reviews").update(row, { count: "exact" }).eq("id", id);
  if (error) throw new Error(error.message);
  if (!count) throw new Error("This review is locked");
}

/** Replace all scores of a draft review (RLS only allows this on your own drafts). */
export async function replaceScores(db: DbClient, reviewId: string, scores: { goal_id?: string; competency_id?: string; score: number; comment: string | null }[]) {
  const del = await db.from("review_scores").delete().eq("review_id", reviewId);
  if (del.error) throw new Error(del.error.message);
  if (!scores.length) return;
  const { error } = await db.from("review_scores").insert(scores.map((s) => ({ review_id: reviewId, goal_id: s.goal_id ?? null, competency_id: s.competency_id ?? null, score: s.score, comment: s.comment })));
  if (error) throw new Error(error.message);
}

export async function submitReview(db: DbClient, reviewId: string) {
  const { error } = await db.rpc("submit_review", { p_review: reviewId });
  if (error) throw new Error(error.message);
}

export async function listCompetencies(db: DbClient) {
  const { data, error } = await db.from("competencies").select("*").order("sort_order");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listLearning(db: DbClient) {
  const { data } = await db.from("learning_items").select("*");
  return data ?? [];
}

export async function listAdjustments(db: DbClient, cycleId: string) {
  const { data, error } = await db.from("adjustments").select("*").eq("cycle_id", cycleId);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function upsertAdjustment(db: DbClient, row: Omit<Tables<"adjustments">, "id" | "decided_at">) {
  const { error } = await db.from("adjustments").upsert({ ...row, decided_at: new Date().toISOString() }, { onConflict: "cycle_id,employee_id" });
  if (error) throw new Error(error.message);
}
