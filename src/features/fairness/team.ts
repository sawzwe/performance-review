import { ratingFor } from "./engine";

/**
 * Fairness decisions are made per manager, not per person: the reason for a suggestion
 * ("this manager rates low") is the same for everyone they reviewed, so HR decides once
 * for the team. People who moved teams had two managers, so they're decided one by one.
 */

export type Member = {
  employeeId: string;
  reviewerId: string | null;
  secondaryReviewerId: string | null;
  /** A suggestion is waiting, or HR already decided one. */
  inPlay: boolean;
};

export type Grouped = {
  teams: Map<string, { followers: string[]; exceptions: string[] }>;
  others: string[];
};

/** Who follows a flagged manager's team decision, who is an exception, and who is neither. */
export function groupDecisions(members: Member[], flagged: Set<string>): Grouped {
  const teams = new Map<string, { followers: string[]; exceptions: string[] }>();
  const team = (id: string) => teams.get(id) ?? (teams.set(id, { followers: [], exceptions: [] }), teams.get(id)!);
  for (const id of flagged) team(id);
  const others: string[] = [];
  for (const m of members) {
    if (!m.inPlay) continue;
    if (!m.secondaryReviewerId && m.reviewerId && flagged.has(m.reviewerId)) team(m.reviewerId).followers.push(m.employeeId);
    else if (m.secondaryReviewerId && m.reviewerId && flagged.has(m.reviewerId)) team(m.reviewerId).exceptions.push(m.employeeId);
    else if (m.secondaryReviewerId && flagged.has(m.secondaryReviewerId)) team(m.secondaryReviewerId).exceptions.push(m.employeeId);
    else others.push(m.employeeId);
  }
  for (const [id, t] of teams) if (!t.followers.length && !t.exceptions.length) teams.delete(id);
  return { teams, others };
}

/** How the team's goals done compare with the company's: within 10 points is "similar". */
export type Read = { dir: "low" | "high"; goals: "fewer" | "similar" | "more" } | null;

/**
 * Is it the manager or the team? Compares goals done (not the manager's own goal scores,
 * which carry the same bias) with the company. The message reads the pair, e.g. a manager
 * who rates high while the team finished fewer goals looks generous.
 */
export function teamRead(bias: number, team: { done: number; total: number }, company: { done: number; total: number }): Read {
  if (!team.total || !company.total) return null;
  const gap = (team.done / team.total - company.done / company.total) * 100;
  return { dir: bias < 0 ? "low" : "high", goals: gap < -10 ? "fewer" : gap > 10 ? "more" : "similar" };
}

/** The rating word only matters when it changes: 3.46 (Good) → 3.80 (Great). */
export function ratingChange(raw: number | null, suggested: number | null): { from: number; to: number } | null {
  if (raw === null || suggested === null) return null;
  const from = ratingFor(raw);
  const to = ratingFor(suggested);
  return from === to ? null : { from, to };
}
