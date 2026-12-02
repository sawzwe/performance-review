/**
 * Rule-based "auto summary" of a person, so a manager (or a covering manager) can understand
 * someone in 30 seconds. Inspired by keeping one notes chat per team member.
 *
 * Returns message keys + values (not sentences) so the UI can translate them.
 * One function, so a real LLM could replace it later behind the same interface.
 */
export type SummaryInput = {
  goals: { title: string; status: string; progress: number; priority: string; crossTeam: boolean; crossTeamNote: string | null; isStretch: boolean; lateReason: string | null }[];
  checkIns: { heldOn: string; mood: number | null; blockers: string | null; highlights: string | null }[];
  competencyScores?: { code: string; score: number }[];
};

export type SummaryLine = { key: string; values?: Record<string, string | number> };

export function summarize(input: SummaryInput): SummaryLine[] {
  const lines: SummaryLine[] = [];
  const { goals, checkIns } = input;

  if (goals.length === 0) {
    lines.push({ key: "noGoals" });
  } else {
    const top = goals.find((g) => g.priority === "high") ?? goals[0];
    const done = goals.filter((g) => g.status === "done").length;
    lines.push({ key: "focus", values: { count: goals.length, top: top.title } });
    lines.push({ key: "delivery", values: { done, total: goals.length } });
    const blocked = goals.filter((g) => g.status === "blocked" || g.status === "missed");
    if (blocked.length) lines.push({ key: "blocked", values: { count: blocked.length, reason: blocked[0].lateReason ?? "-" } });
    const lateExplained = goals.filter((g) => g.status === "done" && g.lateReason).length;
    if (lateExplained) lines.push({ key: "lateExplained", values: { count: lateExplained } });
    const cross = goals.find((g) => g.crossTeam);
    if (cross) lines.push({ key: "crossTeam", values: { note: cross.crossTeamNote ?? cross.title } });
    if (goals.some((g) => g.isStretch)) lines.push({ key: "stretch" });
  }

  const sorted = [...checkIns].sort((a, b) => a.heldOn.localeCompare(b.heldOn));
  const moods = sorted.map((c) => c.mood).filter((m): m is number => m != null);
  if (moods.length >= 2) {
    const recent = moods.slice(-2).reduce((a, b) => a + b, 0) / Math.min(2, moods.length);
    const earlier = moods.slice(0, -2);
    const before = earlier.length ? earlier.reduce((a, b) => a + b, 0) / earlier.length : recent;
    const trend = recent - before >= 0.75 ? "up" : before - recent >= 0.75 ? "down" : "steady";
    lines.push({ key: `mood_${trend}`, values: { recent: recent.toFixed(1) } });
  }
  const withBlockers = sorted.filter((c) => c.blockers);
  if (withBlockers.length >= 2) lines.push({ key: "recurringBlockers", values: { count: withBlockers.length, latest: withBlockers.at(-1)!.blockers! } });
  if (sorted.length === 0) lines.push({ key: "noCheckIns" });

  const comps = input.competencyScores ?? [];
  if (comps.length) {
    const low = [...comps].sort((a, b) => a.score - b.score)[0];
    if (low.score <= 3) lines.push({ key: "growthArea", values: { code: low.code } });
  }
  return lines;
}
