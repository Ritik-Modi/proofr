// Date formatting for the pipeline. Fixed to India time so the server render
// and the browser agree (and match the overdue rule, which uses IST "today").
const TZ = "Asia/Kolkata";

export function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
}

/** A YYYY-MM-DD date (no time zone). */
export function formatDate(ymd: string): string {
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
}
