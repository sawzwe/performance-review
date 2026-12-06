/**
 * The review report for one person: self vs manager on each competency, against the
 * department average, plus goals and plain-language strengths and development areas.
 * Rule-based (no AI): every line comes from the scores and goals, so it can be explained.
 * Returns message keys + values so the UI can translate them. Pure: no I/O.
 */

export type Axis = { code: string; self: number | null; manager: number | null; team: number | null; peer?: number | null };
export type ReportLine = { key: string; values?: Record<string, string | number> };

export type ReportInput = {
  competencies: { id: string; code: string }[];
  self: Map<string, number>; // competency id -> score
  manager: Map<string, number>;
  team: Map<string, number>; // department average of manager scores
  goals: { id: string; title: string; status: string; selfScore: number | null; managerScore: number | null }[];
};

const r1 = (n: number) => Math.round(n * 10) / 10;

export function buildReport(input: ReportInput) {
  const axes: Axis[] = input.competencies.map((c) => ({
    code: c.code,
    self: input.self.get(c.id) ?? null,
    manager: input.manager.get(c.id) ?? null,
    team: input.team.has(c.id) ? r1(input.team.get(c.id)!) : null,
  }));

  const rated = axes.filter((a) => a.manager !== null) as (Axis & { manager: number })[];
  const lines: ReportLine[] = [];

  // Strengths: the manager's top scores of 4+, at most two.
  const strengths = [...rated].filter((a) => a.manager >= 4).sort((a, b) => b.manager - a.manager).slice(0, 2);
  if (strengths.length) lines.push({ key: "strengths", values: { list: strengths.map((s) => s.code).join(",") } });

  // Development: the manager's lowest scores of 3 or less, at most two.
  const develop = [...rated].filter((a) => a.manager <= 3).sort((a, b) => a.manager - b.manager).slice(0, 2);
  if (develop.length) lines.push({ key: "develop", values: { list: develop.map((s) => s.code).join(",") } });

  // Where self and manager see it differently by 2 or more: worth a conversation.
  for (const a of rated) {
    if (a.self === null) continue;
    const gap = a.self - a.manager;
    if (gap >= 2) lines.push({ key: "selfHigher", values: { code: a.code, self: a.self, manager: a.manager } });
    if (gap <= -2) lines.push({ key: "selfLower", values: { code: a.code, self: a.self, manager: a.manager } });
  }

  // Against the team: a full point or more above/below the department average.
  for (const a of rated) {
    if (a.team === null) continue;
    if (a.manager - a.team >= 1) lines.push({ key: "aboveTeam", values: { code: a.code, diff: r1(a.manager - a.team) } });
    if (a.team - a.manager >= 1) lines.push({ key: "belowTeam", values: { code: a.code, diff: r1(a.team - a.manager) } });
  }

  // Goals: a high score on a goal that wasn't delivered, or a low score on one that was.
  for (const g of input.goals) {
    if (g.managerScore === null) continue;
    if (g.managerScore >= 4 && g.status !== "done") lines.push({ key: "goalHighNotDone", values: { title: g.title, score: g.managerScore } });
    if (g.managerScore <= 2 && g.status === "done") lines.push({ key: "goalLowButDone", values: { title: g.title, score: g.managerScore } });
  }

  if (!rated.length) lines.push({ key: "noManagerReview" });
  return { axes, lines };
}
