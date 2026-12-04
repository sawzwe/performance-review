/**
 * Where a goal stands against its deadline: how much of the time from start to due
 * has passed (for the "today" marker on its bar), and a plain label.
 */
export type GoalTiming =
  | { kind: "done"; date: string }
  | { kind: "noDue" }
  | { kind: "overdue"; days: number; timeUsed: 1 }
  | { kind: "dueIn"; days: number; timeUsed: number };

const day = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`) / 86_400_000;

export function goalTiming({ start, due, done, today }: { start: string | null; due: string | null; done: string | null; today: string }): GoalTiming {
  if (done) return { kind: "done", date: done };
  if (!due) return { kind: "noDue" };
  const left = day(due) - day(today);
  if (left < 0) return { kind: "overdue", days: -left, timeUsed: 1 };
  const from = start ? day(start) : day(today);
  const span = day(due) - from;
  const timeUsed = span <= 0 ? 1 : Math.min(1, Math.max(0, (day(today) - from) / span));
  return { kind: "dueIn", days: left, timeUsed };
}
