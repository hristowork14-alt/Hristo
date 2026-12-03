import { describe, expect, it } from 'vitest';
import { addDays } from '../src/lib/dates';
import { currentStreak, longestStreak } from '../src/lib/streak';

const T = '2026-03-10';
const days = (...offsets: number[]) => new Set(offsets.map((o) => addDays(T, o)));

describe('currentStreak', () => {
  it('is 0 with no completions', () => {
    expect(currentStreak(new Set(), T)).toBe(0);
  });

  it('is 1 when only today is done', () => {
    expect(currentStreak(days(0), T)).toBe(1);
  });

  it('increments by 1 when done today and yesterday', () => {
    expect(currentStreak(days(-1), T)).toBe(1);
    expect(currentStreak(days(0, -1), T)).toBe(2);
    expect(currentStreak(days(0, -1, -2, -3, -4), T)).toBe(5);
  });

  it('resets to 0 after a missed day', () => {
    // Done 3 days ago and before, missed the day before yesterday and yesterday.
    expect(currentStreak(days(-3, -4, -5), T)).toBe(0);
    // Missed yesterday only.
    expect(currentStreak(days(-2, -3), T)).toBe(0);
  });

  it('restarts from 1 when done today after a missed day', () => {
    expect(currentStreak(days(0, -2, -3, -4), T)).toBe(1);
  });

  it('keeps yesterday\'s streak while today is still unchecked', () => {
    expect(currentStreak(days(-1, -2, -3), T)).toBe(3);
  });

  it('unchecking today drops the streak back by one', () => {
    const done = days(0, -1, -2);
    expect(currentStreak(done, T)).toBe(3);
    done.delete(T);
    expect(currentStreak(done, T)).toBe(2);
  });

  it('ignores future days', () => {
    expect(currentStreak(days(1, 2), T)).toBe(0);
  });

  it('crosses month, year and DST boundaries', () => {
    expect(currentStreak(new Set(['2026-03-01', '2026-02-28', '2026-02-27']), '2026-03-01')).toBe(3);
    expect(currentStreak(new Set(['2027-01-01', '2026-12-31']), '2027-01-01')).toBe(2);
    // US DST starts 2026-03-08, EU 2026-03-29.
    expect(currentStreak(new Set(['2026-03-09', '2026-03-08', '2026-03-07']), '2026-03-09')).toBe(3);
    expect(currentStreak(new Set(['2026-03-30', '2026-03-29', '2026-03-28']), '2026-03-30')).toBe(3);
  });
});

describe('longestStreak', () => {
  it('is 0 with no completions and 1 for a single day', () => {
    expect(longestStreak(new Set())).toBe(0);
    expect(longestStreak(days(0))).toBe(1);
  });

  it('returns the longest of several runs', () => {
    // runs: 3 (−10..−8), 5 (−6..−2), 1 (0)
    expect(longestStreak(days(-10, -9, -8, -6, -5, -4, -3, -2, 0))).toBe(5);
  });

  it('keeps the record after the current run breaks', () => {
    const done = days(-9, -8, -7, -6, -1, 0);
    expect(currentStreak(done, T)).toBe(2);
    expect(longestStreak(done)).toBe(4);
  });

  it('equals the current streak while on a personal best', () => {
    const done = days(-2, -1, 0, -6);
    expect(currentStreak(done, T)).toBe(3);
    expect(longestStreak(done)).toBe(3);
  });

  it('does not depend on input order', () => {
    expect(longestStreak(new Set(['2026-03-03', '2026-03-01', '2026-03-02', '2026-02-20']))).toBe(3);
  });

  it('crosses month, year and DST boundaries', () => {
    expect(longestStreak(new Set(['2026-02-27', '2026-02-28', '2026-03-01']))).toBe(3);
    expect(longestStreak(new Set(['2026-12-30', '2026-12-31', '2027-01-01']))).toBe(3);
    expect(longestStreak(new Set(['2026-03-07', '2026-03-08', '2026-03-09', '2026-03-28', '2026-03-29']))).toBe(3);
  });

  it('drops when a day inside the best run is unticked', () => {
    const done = days(-4, -3, -2, -1, 0);
    expect(longestStreak(done)).toBe(5);
    done.delete(addDays(T, -2));
    expect(longestStreak(done)).toBe(2);
  });
});
