// Provides shared school hours, weekday names, and time conversion helpers.
/** Allowed class hours. Mirrored in supabase/migrations/0004_hardening.sql (validate_schedule): change both together. */
export const SCHOOL_START = "07:00";
export const SCHOOL_END = "20:30";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
// Receives an ISO weekday number and returns its name or a question mark.
export const dayName = (n: number) => DAYS[n - 1] ?? "?";

/** "08:30" or "08:30:00" -> minutes since midnight */
// Receives a clock time and returns its minutes since midnight.
export function toMinutes(t: string): number {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m);
}

/** "13:30:00" -> "1:30 PM" */
// Receives a clock time and returns it in 12-hour display format.
export function formatTime(t: string): string {
  const mins = toMinutes(t);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** ISO weekday: Monday = 1 ... Sunday = 7 */
// Receives a date and returns its weekday using Monday = 1 through Sunday = 7.
export function isoWeekday(d = new Date()): number {
  return d.getDay() === 0 ? 7 : d.getDay();
}
