/**
 * Review cycle insights for HR, from the cycle's raw rows. Pure: no I/O, tested.
 *
 * participation: per reviewer, how many of the reviews they owe are submitted
 *   (self: 1 if they're in the cycle; manager: one per person they review; peer: one per
 *   teammate they were assigned). Excluded people owe nothing and are owed nothing.
 * heatmap: per reviewee, the average competency score from each source (reviewee,
 *   manager, peers) and the average of the sources that answered. Missing = null, never 0.
 */
export type Part = { employeeId: string; reviewerId: string | null; excluded: boolean };
export type Pair = { employeeId: string; peerId: string };
export type Rev = { employeeId: string; reviewerId: string; kind: "self" | "manager" | "peer" | "upward"; status: string; scores: number[] };
/** Upward reviews owed: one per person with an active manager (from the database, anonymously). */
export type UpwardOwed = { reviewerId: string; done: boolean };
export type Count = { done: number; total: number };
export type ParticipationRow = { id: string; self: Count | null; manager: Count | null; peer: Count | null; upward: Count | null; done: number; total: number; pct: number };

const isDone = (revs: Rev[], kind: Rev["kind"], employeeId: string, reviewerId: string) =>
  revs.some((r) => r.kind === kind && r.employeeId === employeeId && r.reviewerId === reviewerId && r.status === "submitted");

export function participation(parts: Part[], pairs: Pair[], revs: Rev[], upward: UpwardOwed[] = []) {
  const inCycle = new Set(parts.filter((p) => !p.excluded).map((p) => p.employeeId));
  const ids = new Set<string>([...inCycle, ...parts.filter((p) => !p.excluded && p.reviewerId).map((p) => p.reviewerId!), ...pairs.filter((x) => inCycle.has(x.employeeId)).map((x) => x.peerId)]);
  const rows: ParticipationRow[] = [...ids].map((id) => {
    const self: Count | null = inCycle.has(id) ? { done: isDone(revs, "self", id, id) ? 1 : 0, total: 1 } : null;
    const mine = parts.filter((p) => !p.excluded && p.reviewerId === id);
    const manager: Count | null = mine.length ? { done: mine.filter((p) => isDone(revs, "manager", p.employeeId, id)).length, total: mine.length } : null;
    const owed = pairs.filter((x) => x.peerId === id && inCycle.has(x.employeeId));
    const peer: Count | null = owed.length ? { done: owed.filter((x) => isDone(revs, "peer", x.employeeId, id)).length, total: owed.length } : null;
    const up = upward.find((u) => u.reviewerId === id);
    const upwardCount: Count | null = up && inCycle.has(id) ? { done: up.done ? 1 : 0, total: 1 } : null;
    const done = (self?.done ?? 0) + (manager?.done ?? 0) + (peer?.done ?? 0) + (upwardCount?.done ?? 0);
    const total = (self?.total ?? 0) + (manager?.total ?? 0) + (peer?.total ?? 0) + (upwardCount?.total ?? 0);
    return { id, self, manager, peer, upward: upwardCount, done, total, pct: total ? Math.round((done / total) * 100) : 100 };
  });
  const sum = (k: "self" | "manager" | "peer" | "upward"): Count => rows.reduce((a, r) => ({ done: a.done + (r[k]?.done ?? 0), total: a.total + (r[k]?.total ?? 0) }), { done: 0, total: 0 });
  const all = { self: sum("self"), manager: sum("manager"), peer: sum("peer"), upward: sum("upward") };
  const done = all.self.done + all.manager.done + all.peer.done + all.upward.done;
  const total = all.self.total + all.manager.total + all.peer.total + all.upward.total;
  return { rows, totals: { ...all, done, total, pct: total ? Math.round((done / total) * 100) : 100 } };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r2 = (n: number | null) => (n === null ? null : Math.round(n * 100) / 100);

export type HeatRow = { id: string; self: number | null; manager: number | null; peer: number | null; peers: number; total: number | null };

export function heatmap(parts: Part[], revs: Rev[]): HeatRow[] {
  return parts
    .filter((p) => !p.excluded)
    .map((p) => {
      const sub = (kind: Rev["kind"]) => revs.filter((r) => r.kind === kind && r.employeeId === p.employeeId && r.status === "submitted" && r.scores.length);
      const self = mean(sub("self")[0]?.scores ?? []);
      const mgrRev = sub("manager").find((r) => r.reviewerId === p.reviewerId) ?? null;
      const manager = mgrRev ? mean(mgrRev.scores) : null;
      const peerAvgs = sub("peer").map((r) => mean(r.scores)!);
      const peer = mean(peerAvgs);
      const total = mean([self, manager, peer].filter((x): x is number => x !== null));
      return { id: p.employeeId, self: r2(self), manager: r2(manager), peer: r2(peer), peers: peerAvgs.length, total: r2(total) };
    });
}
