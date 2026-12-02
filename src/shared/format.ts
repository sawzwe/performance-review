/** Small date helpers (Bangkok time). */
export function fmtDate(d: string | null | undefined, locale = "en") {
  if (!d) return "–";
  return new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" }).format(new Date(d.length === 10 ? `${d}T12:00:00+07:00` : d));
}
export function today() {
  return new Date().toISOString().slice(0, 10);
}
export function daysBetween(a: string, b: string) {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);
}

/** A date N days from now, as YYYY-MM-DD (for default form values). */
export function inDays(n: number, from: Date = new Date()) {
  return new Date(from.getTime() + n * 86_400_000).toISOString().slice(0, 10);
}
