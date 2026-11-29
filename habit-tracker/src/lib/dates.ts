/** A calendar day as "YYYY-MM-DD" in the user's local time zone. */
export type Day = string;

export function toDay(date: Date): Day {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function today(): Day {
  return toDay(new Date());
}

/** Adds (or subtracts) whole calendar days. Uses noon to stay clear of DST jumps. */
export function addDays(day: Day, amount: number): Day {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d, 12);
  date.setDate(date.getDate() + amount);
  return toDay(date);
}

export function formatDay(day: Day): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}
