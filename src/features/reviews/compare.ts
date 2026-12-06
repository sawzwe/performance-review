/**
 * Scores comparison for one person: for each competency, what the reviewee (self), the
 * manager and the peers said, and the average of whoever answered. Plus one plain line on
 * how the person sees themself compared with how others see them.
 * Pure: no I/O, tested.
 */
export type Source = "self" | "manager" | "peer";
export type Answer = { source: Source; score: number; name: string };
export type CompareRow = {
  code: string;
  self: number | null;
  manager: number | null;
  peer: number | null; // average of peers
  peers: number; // how many peers answered
  average: number | null; // of the sources that answered
  answers: Answer[];
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function compareRows(competencies: string[], answers: (Answer & { code: string })[]): CompareRow[] {
  return competencies.map((code) => {
    const mine = answers.filter((a) => a.code === code);
    const one = (s: Source) => mine.find((a) => a.source === s)?.score ?? null;
    const peerScores = mine.filter((a) => a.source === "peer").map((a) => a.score);
    const peer = mean(peerScores);
    const self = one("self");
    const manager = one("manager");
    const avg = mean([self, manager, peer].filter((x): x is number => x !== null));
    return {
      code,
      self,
      manager,
      peer: peer === null ? null : r2(peer),
      peers: peerScores.length,
      average: avg === null ? null : r2(avg),
      answers: mine.map(({ source, score, name }) => ({ source, score, name })),
    };
  });
}

/** How far apart self and others must be (on average, out of 5) before we call it out. */
export const GAP = 0.5;

/**
 * Self view vs others' view, across all competencies where both exist.
 * "others" = the mean of the manager and the peer average on each competency.
 */
export function perception(rows: CompareRow[]): { kind: "lower" | "higher" | "match"; self: number; others: number } | null {
  const pairs = rows
    .map((r) => {
      const others = mean([r.manager, r.peer].filter((x): x is number => x !== null));
      return r.self !== null && others !== null ? { self: r.self, others } : null;
    })
    .filter((x): x is { self: number; others: number } => x !== null);
  if (!pairs.length) return null;
  const self = r2(mean(pairs.map((p) => p.self))!);
  const others = r2(mean(pairs.map((p) => p.others))!);
  const kind = self - others <= -GAP ? "lower" : self - others >= GAP ? "higher" : "match";
  return { kind, self, others };
}
