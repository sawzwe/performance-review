/**
 * What stands out in one person's review, over the company's fixed competencies, from
 * the manager's scores. Two simple rules:
 *   - strength: scored 4 or 5
 *   - to work on: scored below the cycle's threshold (set by HR, default 3.5)
 * Pure: no I/O, so the rule is tested and can be explained to HR.
 */
export type CompetencyView = {
  code: string;
  manager: number | null; // manager's score 1-5 (null = not reviewed yet)
  team: number | null; // department average
  note: string | null; // manager's comment on this competency
};

export type Standout = CompetencyView & { manager: number; vsTeam: number | null };

export const STRENGTH_FROM = 4;

export function standouts(all: CompetencyView[], developBelow: number) {
  const rated: Standout[] = all
    .filter((c): c is CompetencyView & { manager: number } => c.manager !== null)
    .map((c) => ({ ...c, vsTeam: c.team === null ? null : Math.round((c.manager - c.team) * 10) / 10 }));
  const gap = (s: Standout) => s.vsTeam ?? 0;
  return {
    reviewed: rated.length > 0,
    // Highest first; ties: furthest above the team first.
    strengths: rated.filter((c) => c.manager >= STRENGTH_FROM).sort((a, b) => b.manager - a.manager || gap(b) - gap(a)),
    // Lowest first; ties: furthest below the team first.
    improve: rated.filter((c) => c.manager < developBelow).sort((a, b) => a.manager - b.manager || gap(a) - gap(b)),
  };
}
