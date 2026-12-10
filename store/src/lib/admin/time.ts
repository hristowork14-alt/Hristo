/** The store's own time zone: "today" and date filters in the admin panel follow it. */
export const STORE_TZ = "Europe/Sofia";

/** Minutes the time zone is ahead of UTC at the given instant. */
function offsetMinutes(at: Date, tz: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** "YYYY-MM-DD" → the UTC instant when that day starts in the store's time zone (or null if invalid). */
export function dayStartUtc(day: string | undefined, tz = STORE_TZ): string | null {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const midnightUtc = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(midnightUtc.getTime())) return null;
  return new Date(midnightUtc.getTime() - offsetMinutes(midnightUtc, tz) * 60000).toISOString();
}

/** The day after "YYYY-MM-DD" (for inclusive "to" dates). */
export function nextDay(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
