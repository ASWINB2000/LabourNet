/** Calendar helpers pinned to India Standard Time: the whole product runs on Kerala's clock. */

const IST = "Asia/Kolkata";

const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" });

/** The IST calendar day of an instant, as "YYYY-MM-DD". */
export function istDay(d: Date = new Date()): string {
  return ymd.format(d);
}

/** "YYYY-MM-DD" to a Date at UTC midnight, the value Postgres `date` columns round-trip as. */
export function dayToDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/** A `date` column value (UTC midnight) back to "YYYY-MM-DD". */
export function dateToDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const d = dayToDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return dateToDay(d);
}

/** Inclusive day count between two "YYYY-MM-DD" strings (never below 0). */
export function daysInclusive(from: string, to: string): number {
  const ms = dayToDate(to).getTime() - dayToDate(from).getTime();
  return Math.max(0, Math.round(ms / 86_400_000) + 1);
}
