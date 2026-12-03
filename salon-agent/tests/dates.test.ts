// Days and times the way customers write them. "Today" is Thursday 3 December 2026,
// the day the live chat got these wrong.
import { describe, expect, it } from 'vitest';
import { dayLabel, parseDayRefs, parseTimeRef } from '../src/lib/dates';

const TODAY = '2026-12-03'; // Thursday
const days = (text: string) => parseDayRefs(text, TODAY).map((r) => r.date);
const OPEN = { open: '09:00', close: '20:00' };

describe('parseDayRefs: a weekday without a date is the nearest one', () => {
  it.each([
    ['петък', ['2026-12-04']],
    ['Петък 19?', ['2026-12-04']],
    ['Сряда Следобед?', ['2026-12-09']],
    ['Събота вечер', ['2026-12-05']],
    ['в неделя', ['2026-12-06']],
    ['четвъртък', ['2026-12-03']], // today counts
    ['понеделника', ['2026-12-07']],
    ['утре', ['2026-12-04']],
    ['днес', ['2026-12-03']],
    ['вдругиден', ['2026-12-05']],
    ['следващия петък', ['2026-12-11']],
    ['този петък', ['2026-12-04']],
    ['Аз искам за този петък от 7 часа вечерта', ['2026-12-04']],
    ['петък или събота', ['2026-12-04', '2026-12-05']],
    ['Friday', ['2026-12-04']],
    ['next Friday', ['2026-12-11']],
    ['tomorrow at 5', ['2026-12-04']],
  ])('%s', (text, expected) => expect(days(text)).toEqual(expected));

  it('explicit dates win', () => {
    expect(days('4ти Декември Петък от 7 часа?')).toEqual(['2026-12-04']);
    expect(days('на 18 декември')).toEqual(['2026-12-18']);
    expect(days('4.12')).toEqual(['2026-12-04']);
    expect(days('04.12.2026')).toEqual(['2026-12-04']);
    expect(days('Dec 4th')).toEqual(['2026-12-04']);
    expect(days('2 януари')).toEqual(['2027-01-02']); // already passed this year -> next year
  });

  it('a number right after the weekday is the day of the month only when it matches', () => {
    expect(days('петък 4-ти')).toEqual(['2026-12-04']);
    expect(days('петък 18-ти')).toEqual(['2026-12-18']);
    expect(days('петък 19')).toEqual(['2026-12-04']); // 19 is an hour, not a Saturday
  });

  it('no day words -> nothing (so "да" is never checked)', () => {
    expect(days('да')).toEqual([]);
    expect(days('0876766761 Христо')).toEqual([]);
    expect(days('в 10.30')).toEqual([]);
  });
});

describe('parseTimeRef', () => {
  const time = (text: string, hours: { open: string; close: string } | null = OPEN) => parseTimeRef(text, TODAY, hours);
  it.each([
    ['Петък 19?', { time: '19:00' }],
    ['петък от 19 часа брада и подстригване', { time: '19:00' }],
    ['Аз искам за този петък от 7 часа вечерта', { time: '19:00' }],
    ['4ти Декември Петък от 7 часа?', { time: '19:00' }], // 07:00 is before opening
    ['а става ли в 10', { time: '10:00' }],
    ['в 10:30', { time: '10:30' }],
    ['7 сутринта', { time: '07:00' }],
    ['в 3 следобед', { time: '15:00' }],
    ['Нека бъде петък сутринта.', { from: '08:00', to: '12:00' }],
    ['Сряда Следобед?', { from: '12:00', to: '17:00' }],
    ['Събота вечер', { from: '17:00', to: '21:00' }],
    ['да', {}],
    ['0876766761 Христо', {}],
    ['на 18 декември', {}],
  ])('%s', (text, expected) => expect(time(text)).toEqual(expected));
});

describe('dayLabel', () => {
  it('writes the day the way the customer reads it', () => {
    expect(dayLabel('2026-12-04', 'bg', TODAY)).toBe('петък, 4 декември (утре)');
    expect(dayLabel('2026-12-04', 'en', TODAY)).toBe('Friday, 4 December (tomorrow)');
    expect(dayLabel('2026-12-09', 'bg', TODAY)).toBe('сряда, 9 декември');
  });
});
