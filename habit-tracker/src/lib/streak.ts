import { addDays, type Day } from './dates';

/**
 * Current streak = number of consecutive days, ending today, on which the habit was done.
 *
 * - Done today and yesterday → yesterday's streak + 1.
 * - A day in the past that was not marked done breaks the chain → streak is 0.
 * - Today is still in progress, so not having checked it *yet* doesn't wipe out the
 *   streak: until midnight the streak shown is the run ending yesterday. If today ends
 *   unchecked, tomorrow it counts as a missed day and the streak shows 0.
 */
export function currentStreak(doneDays: ReadonlySet<Day>, todayDay: Day): number {
  let day = doneDays.has(todayDay) ? todayDay : addDays(todayDay, -1);
  let streak = 0;
  while (doneDays.has(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

/**
 * Longest streak ever = the longest run of consecutive calendar days the habit was done.
 * Calculated from the saved check-ins, so it is the same on every device and corrects
 * itself if a past day is unticked.
 */
export function longestStreak(doneDays: ReadonlySet<Day>): number {
  const days = [...doneDays].sort();
  let best = 0;
  let run = 0;
  let prev: Day | null = null;
  for (const day of days) {
    run = prev !== null && addDays(prev, 1) === day ? run + 1 : 1;
    if (run > best) best = run;
    prev = day;
  }
  return best;
}
