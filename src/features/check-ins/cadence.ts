/**
 * One-to-one cadence: the target is one a month. For each month of the cycle so far,
 * did one happen? Pure, so it's easy to test and reuse (employee, manager, HR).
 */
export type MonthCell = { key: string; month: number; met: boolean; future: boolean };

export function monthStrip({ start, end, today, dates }: { start: string; end: string; today: string; dates: string[] }) {
  const met = new Set(dates.map((d) => d.slice(0, 7)));
  const months: MonthCell[] = [];
  const [sy, sm] = start.split("-").map(Number);
  const [ey, em] = end.split("-").map(Number);
  const nowKey = today.slice(0, 7);
  for (let y = sy, m = sm; y < ey || (y === ey && m <= em); m === 12 ? (y++, (m = 1)) : m++) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    months.push({ key, month: m, met: met.has(key), future: key > nowKey });
  }
  // The current month only counts once it has one: it isn't over yet.
  const counted = months.filter((c) => !c.future && (c.key < nowKey || c.met));
  const last = [...dates].sort().at(-1) ?? null;
  const daysSinceLast = last ? Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000) : null;
  return { months, met: counted.filter((c) => c.met).length, due: counted.length, last, daysSinceLast };
}
