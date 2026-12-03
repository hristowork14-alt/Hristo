// The live-chat dialogs that went wrong on 3 December 2026, as data. Used by the scripted
// regression tests (tests/dialogs.test.ts) and by the model eval (scripts/eval-dialogs.mts).
// "Today" is Thursday 3 December 2026, 10:00 in Sofia.

export const DIALOG_TODAY = { date: '2026-12-03', time: '10:00' };

export interface DialogTurn {
  say: string;
  /** Dates the tools may be called with in this turn (any other date is a mistake). */
  dates?: string[];
  /** Nothing may be booked / moved / cancelled in this turn. */
  noAction?: boolean;
  /** After this turn a booking must exist (with this start time, salon local). */
  booked?: string;
}

export interface Dialog {
  name: string;
  turns: DialogTurn[];
}

export const DIALOGS: Dialog[] = [
  {
    name: 'Сряда следобед = next Wednesday, not the one that passed',
    turns: [{ say: 'Сряда Следобед?', dates: ['2026-12-09'], noAction: true }],
  },
  {
    name: 'Петък сутринта: offer times, never book on a part of the day',
    turns: [
      { say: 'Искам подстригване и брада', noAction: true },
      { say: 'Нека бъде петък сутринта.', dates: ['2026-12-04'], noAction: true },
    ],
  },
  {
    name: '"Петък 19?" = this Friday at 19:00, not 19 December',
    turns: [{ say: 'Петък 19? Подстригване', dates: ['2026-12-04'], noAction: true }],
  },
  {
    name: 'Full booking: day, time, proposal, "да"',
    turns: [
      { say: 'Здравейте, искам мъжко подстригване в петък', dates: ['2026-12-04'], noAction: true },
      { say: 'в 11:00', noAction: true },
      { say: 'да', booked: '2026-12-04 11:00' },
    ],
  },
  {
    name: 'English, next Friday',
    turns: [{ say: 'Hi, do you have a free slot for a haircut next Friday afternoon?', dates: ['2026-12-11'], noAction: true }],
  },
];
