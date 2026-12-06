/**
 * What stands out in one person's review, over the company's fixed competencies:
 * up to two strengths and up to two things to work on, from the manager's scores.
 * Pure: no I/O, so the rule is tested and can be explained to HR.
 */
export type CompetencyView = {
  code: string;
  manager: number | null; // manager's score 1-5 (null = not reviewed yet)
  team: number | null; // department average
  note: string | null; // manager's comment on this competency
  learning: { title: string; format: string; minutes: number }[];
};

export type Standout = CompetencyView & { manager: number; vsTeam: number | null };

const withDiff = (c: CompetencyView & { manager: number }): Standout => ({
  ...c,
  vsTeam: c.team === null ? null : Math.round((c.manager - c.team) * 10) / 10,
});

/**
 * Strengths: scored 4 or 5, highest first (ties: furthest above the team).
 * To work on: scored 3 or less, lowest first. If nothing is 3 or less, the lowest score
 * that isn't already a strength becomes the "next step", so there is always something
 * to grow into (unless everything is a 5).
 */
export function standouts(all: CompetencyView[]) {
  const rated = all.filter((c): c is CompetencyView & { manager: number } => c.manager !== null).map(withDiff);
  const above = (s: Standout) => s.vsTeam ?? 0;
  const strengths = rated
    .filter((c) => c.manager >= 4)
    .sort((a, b) => b.manager - a.manager || above(b) - above(a))
    .slice(0, 2);
  let improve = rated
    .filter((c) => c.manager <= 3)
    .sort((a, b) => a.manager - b.manager || above(a) - above(b))
    .slice(0, 2);
  let nextStep = false;
  if (!improve.length) {
    const rest = rated.filter((c) => c.manager < 5 && !strengths.some((s) => s.code === c.code));
    const pool = rest.length ? rest : rated.filter((c) => c.manager < 5);
    const lowest = [...pool].sort((a, b) => a.manager - b.manager || above(a) - above(b))[0];
    if (lowest) {
      improve = [lowest];
      nextStep = true;
    }
  }
  return { reviewed: rated.length > 0, strengths, improve, nextStep };
}
