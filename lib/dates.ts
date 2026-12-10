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

const MIN = 60_000;

/** "HH:MM" to minutes since midnight, or null when malformed. */
export function parseHHMM(s: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** The instant of `minutes` after midnight IST on the IST calendar day `day` ("YYYY-MM-DD"). */
export function istInstant(day: string, minutes: number): Date {
  return new Date(dayToDate(day).getTime() - 330 * MIN + minutes * MIN);
}

/** Minutes after midnight IST of an instant. */
export function istMinutes(d: Date): number {
  return Math.round((d.getTime() - istInstant(istDay(d), 0).getTime()) / MIN);
}
