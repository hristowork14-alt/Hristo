// Understanding the days and times customers write ("петък", "утре вечерта", "4ти декември от 7"),
// in code rather than by the model. Pure functions (no database), so they are easy to test.
//
// Rules (what a person at the front desk would assume):
//  * A weekday without a date is the NEAREST one, today included ("петък" on Thursday = tomorrow).
//  * "следващия петък" / "next Friday" = the one after that (+7 days).
//  * "Петък 19" = Friday at 19:00, unless the nearest Friday really is the 19th.
//  * An explicit date ("4 декември", "4.12", "Dec 4") wins over everything else.
import { addDays, BG_WEEKDAYS, EN_WEEKDAYS, timeToMinutes, weekdayOf } from './time';

export interface DayRef {
  date: string; // YYYY-MM-DD
  said: string; // the words the customer used, e.g. "петък"
}

export interface TimeRef {
  time?: string; // exact HH:MM ("19", "в 7 вечерта")
  from?: string; // part of the day ("сутринта" = 08:00-12:00)
  to?: string;
}

const L = '\\p{L}'; // any letter (JS \b does not work with Cyrillic)
const word = (body: string) => new RegExp(`(?<![${L}])(?:${body})(?![${L}])`, 'giu');

const WEEKDAY_WORDS: [number, string][] = [
  [1, 'понеделник(?:а)?|monday'],
  [2, 'вторник(?:а)?|tuesday'],
  [3, 'сряда(?:та)?|wednesday'],
  [4, 'четвъртък(?:а)?|четвъртак|thursday'],
  [5, 'петък(?:а)?|петак|friday'],
  [6, 'събота(?:та)?|saturday'],
  [7, 'неделя(?:та)?|sunday'],
];

const MONTHS: [number, string][] = [
  [1, 'януари|jan(?:uary)?'],
  [2, 'февруари|feb(?:ruary)?'],
  [3, 'март|mar(?:ch)?'],
  [4, 'април|apr(?:il)?'],
  [5, 'май|may'],
  [6, 'юни|june?'],
  [7, 'юли|july?'],
  [8, 'август|aug(?:ust)?'],
  [9, 'септември|sep(?:t(?:ember)?)?'],
  [10, 'октомври|oct(?:ober)?'],
  [11, 'ноември|nov(?:ember)?'],
  [12, 'декември|dec(?:ember)?'],
];
const MONTH_ANY = MONTHS.map(([, w]) => w).join('|');
const ORDINAL = '(?:\\s*-?\\s*(?:ти|ви|ри|ми|th|st|nd|rd))';

export const BG_MONTHS = ['', 'януари', 'февруари', 'март', 'април', 'май', 'юни', 'юли', 'август', 'септември', 'октомври', 'ноември', 'декември'];
export const EN_MONTHS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function monthOf(w: string): number {
  return MONTHS.find(([, re]) => new RegExp(`^(?:${re})$`, 'i').test(w))?.[0] ?? 0;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Day and month without a year: this year, or next year if that date has already passed. */
function dateFromDayMonth(day: number, month: number, today: string): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  let year = Number(today.slice(0, 4));
  let date = `${year}-${pad(month)}-${pad(day)}`;
  if (!isRealDate(date)) return null;
  if (date < today) {
    year += 1;
    date = `${year}-${pad(month)}-${pad(day)}`;
  }
  return isRealDate(date) ? date : null;
}

function isRealDate(date: string): boolean {
  const d = new Date(date + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

/** The nearest date (today included) that falls on this ISO weekday. */
export function nearestWeekday(weekday: number, today: string): string {
  return addDays(today, (weekday - weekdayOf(today) + 7) % 7);
}

/** Explicit dates in the text, with the text they came from (so they can be removed before time parsing). */
function explicitDates(text: string, today: string): { date: string; said: string }[] {
  const found: { date: string; said: string }[] = [];
  const add = (date: string | null, said: string) => date && found.push({ date, said: said.trim() });

  for (const m of text.matchAll(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g)) {
    if (isRealDate(`${m[1]}-${m[2]}-${m[3]}`)) add(`${m[1]}-${m[2]}-${m[3]}`, m[0]);
  }
  // "4 декември", "4-ти декември", "4ти Декември", "4th of December"
  for (const m of text.matchAll(new RegExp(`(?<!\\d)(\\d{1,2})${ORDINAL}?\\s*(?:of\\s+)?(${MONTH_ANY})(?![${L}])`, 'giu'))) {
    add(dateFromDayMonth(Number(m[1]), monthOf(m[2]), today), m[0]);
  }
  // "December 4", "Dec 4th"
  for (const m of text.matchAll(new RegExp(`(?<![${L}])(${MONTH_ANY})\\s+(\\d{1,2})${ORDINAL}?(?!\\d)`, 'giu'))) {
    add(dateFromDayMonth(Number(m[2]), monthOf(m[1]), today), m[0]);
  }
  // "4.12", "04.12.2026", "4/12" (not a time like "10.30": the month must be 1-12)
  for (const m of text.matchAll(/(?<![\d:.])(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?![\d:])(?!\s*(?:ч|h))/g)) {
    const year = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : null;
    const date = year
      ? (isRealDate(`${year}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`) ? `${year}-${pad(Number(m[2]))}-${pad(Number(m[1]))}` : null)
      : dateFromDayMonth(Number(m[1]), Number(m[2]), today);
    add(date, m[0]);
  }
  return found;
}

/**
 * The dates the customer means in this message (empty if they named no day).
 * Several days ("петък или събота") give several dates.
 */
export function parseDayRefs(text: string, today: string): DayRef[] {
  const t = text.toLowerCase();
  const explicit = explicitDates(t, today);
  if (explicit.length) return dedupe(explicit);

  const refs: DayRef[] = [];
  for (const m of t.matchAll(word('днес|днеска|today|tonight'))) refs.push({ date: today, said: m[0] });
  for (const m of t.matchAll(word('вдругиден|day after tomorrow'))) refs.push({ date: addDays(today, 2), said: m[0] });
  for (const m of t.matchAll(word('утре|tomorrow'))) {
    if (!/after\s+tomorrow/.test(t.slice(Math.max(0, (m.index ?? 0) - 10), (m.index ?? 0) + 8))) refs.push({ date: addDays(today, 1), said: m[0] });
  }

  for (const [weekday, body] of WEEKDAY_WORDS) {
    for (const m of t.matchAll(word(body))) {
      const at = m.index ?? 0;
      const before = t.slice(Math.max(0, at - 20), at);
      const after = t.slice(at + m[0].length, at + m[0].length + 12);
      const next = /(?:следващ(?:ия|ата|ият|ия)?|другия|другата|next)\s*$/.test(before);
      let date = nearestWeekday(weekday, today);
      if (next) date = addDays(date, 7);
      // "петък 4-ти" / "петък 4" right after the weekday: a day of the month only when it matches.
      const num = after.match(/^\s*(\d{1,2})(\s*-?\s*(?:ти|ви|ри|ми|th|st|nd|rd))?(?!\d|\s*[:.ч]|\s*h)/);
      if (num) {
        const day = Number(num[1]);
        const byDay = [0, 7, 14, 21, 28, 35].map((k) => addDays(nearestWeekday(weekday, today), k)).find((d) => Number(d.slice(8)) === day);
        if (byDay && (byDay === date || num[2])) date = byDay;
      }
      refs.push({ date, said: (next ? before.match(/(?:следващ\S*|другия|другата|next)\s*$/)![0] : '') + m[0] });
    }
  }
  return dedupe(refs);
}

function dedupe(refs: DayRef[]): DayRef[] {
  const seen = new Set<string>();
  return refs.filter((r) => (seen.has(r.date) ? false : (seen.add(r.date), true)));
}

const PARTS: [string, string, string][] = [
  ['сутрин(?:та)?|сутрешн\\S*|рано|morning', '08:00', '12:00'],
  ['обед(?:а)?|по обяд|noon|lunch(?:time)?', '11:30', '14:00'],
  ['следобед(?:а)?|след обед|afternoon', '12:00', '17:00'],
  ['вечер(?:та)?|вечерн\\S*|evening|tonight', '17:00', '21:00'],
];

/**
 * The time the customer asked for: an exact time, or a part of the day.
 * `hours` (that day's opening hours) decides "в 7" = 07:00 or 19:00.
 */
export function parseTimeRef(text: string, today: string, hours?: { open: string; close: string } | null): TimeRef {
  let t = text.toLowerCase();
  // Remove dates and phone numbers so their digits are not read as hours.
  for (const d of explicitDates(t, today)) t = t.replace(d.said, ' ');
  t = t.replace(/\+?\d[\d\s-]{7,}\d/g, ' ');

  let part: [string, string] | null = null;
  let partWord = '';
  for (const [body, from, to] of PARTS) {
    const m = t.match(word(body));
    if (m) {
      part = [from, to];
      partWord = m[0];
      break;
    }
  }

  let hour: number | null = null;
  let minute = 0;
  const hm = t.match(/(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/);
  const withUnit = t.match(/(?<!\d)([01]?\d|2[0-3])\s*(?:ч(?:\.|аса|ас)?|h|o'?clock|часа)(?![\p{L}])/u);
  const afterWord = t.match(/(?:(?<![\p{L}])(?:в|от|към|около|след|за|at|around|from|after)\s+)([01]?\d|2[0-3])(?!\s*(?:-?\s*(?:ти|ви|ри|ми))?\s*(?:ден|дни|мин|days?|min))(?![\d:.])/u);
  const afterWeekday = t.match(new RegExp(`(?:${WEEKDAY_WORDS.map(([, w]) => w).join('|')})\\s+([01]?\\d|2[0-3])(?!\\s*-?\\s*(?:ти|ви|ри|ми|th|st|nd|rd))(?![\\d:.])`, 'iu'));
  const beforePart = t.match(/(?<![\d:.])([01]?\d|2[0-3])\s+(?:часа\s+)?(?:сутрин|вечер|следобед|morning|evening|afternoon|pm|am)/u);
  const alone = t.trim().match(/^(?:в\s+)?([01]?\d|2[0-3])\s*[?!.]*$/);
  if (hm) {
    hour = Number(hm[1]);
    minute = Number(hm[2]);
  } else {
    const m = withUnit ?? afterWord ?? beforePart ?? alone;
    if (m) hour = Number(m[1]);
    else if (afterWeekday) {
      // "петък 19": an hour unless parseDayRefs used the number as the day of the month.
      const day = Number(afterWeekday[1]);
      const refs = parseDayRefs(text, today);
      if (!refs.some((r) => Number(r.date.slice(8)) === day)) hour = day;
    }
  }

  if (hour === null) return part ? { from: part[0], to: part[1] } : {};

  // 12-hour words: "7 вечерта" = 19:00, "3 следобед" = 15:00, "7 сутринта" = 07:00.
  if (hour < 12 && part && (partWord.match(/вечер|следобед|след обед|evening|afternoon|tonight/))) hour += 12;
  else if (hour < 12 && !part && /\bpm\b/.test(t)) hour += 12;
  else if (hour >= 1 && hour < 12 && !part && !hm) {
    // "в 7" with no part of the day: whichever of 07:00 / 19:00 the salon is open at.
    const inHours = (h: number) => !hours || (timeToMinutes(`${pad(h)}:00`) >= timeToMinutes(hours.open) && timeToMinutes(`${pad(h)}:00`) < timeToMinutes(hours.close));
    if (!inHours(hour) && inHours(hour + 12)) hour += 12;
    else if (!hours && hour < 8) hour += 12;
  }
  return { time: `${pad(hour)}:${pad(minute)}` };
}

/** "петък, 4 декември (утре)" / "Friday, 4 December (tomorrow)". */
export function dayLabel(date: string, lang: 'bg' | 'en', today?: string): string {
  const wd = weekdayOf(date);
  const day = Number(date.slice(8));
  const month = Number(date.slice(5, 7));
  const base = lang === 'bg' ? `${BG_WEEKDAYS[wd]}, ${day} ${BG_MONTHS[month]}` : `${EN_WEEKDAYS[wd]}, ${day} ${EN_MONTHS[month]}`;
  if (!today) return base;
  const rel = date === today ? (lang === 'bg' ? 'днес' : 'today') : date === addDays(today, 1) ? (lang === 'bg' ? 'утре' : 'tomorrow') : '';
  return rel ? `${base} (${rel})` : base;
}

/** Both labels, for tool results. */
export function labels(date: string, today: string) {
  return { label_bg: dayLabel(date, 'bg', today), label_en: dayLabel(date, 'en', today) };
}
