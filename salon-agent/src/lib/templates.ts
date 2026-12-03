// Replies written by code, not by the model, wherever the facts must be exact:
// "shall I book…?", "booked", "moved", "cancelled". The model's own wording is dropped for
// these, so the day, time, service, barber, price and booking code are always right.
import { dayLabel } from './dates';

export type Lang = 'bg' | 'en';

/** The customer's language from their latest message: English if mostly Latin letters. */
export function langOf(text: string): Lang {
  const latin = (text.match(/[a-z]/gi) ?? []).length;
  const cyrillic = (text.match(/[Ѐ-ӿ]/g) ?? []).length;
  return latin > cyrillic ? 'en' : 'bg';
}

export function money(price: number, currency: string, lang: Lang): string {
  const n = Number.isInteger(price) ? String(price) : price.toFixed(2);
  return `${lang === 'bg' ? n.replace('.', ',') : n} ${currency}`;
}

/** Data returned by the booking tools (see tools.ts). */
export interface ActionData {
  action: 'book' | 'reschedule' | 'cancel';
  stage: 'proposed' | 'done';
  date: string;
  time: string;
  today: string;
  services_bg?: string;
  services_en?: string;
  barber?: string | null;
  price?: number;
  currency?: string;
  booking_code?: string;
  customer_name?: string | null;
}

export function actionReply(d: ActionData, lang: Lang): string {
  const day = dayLabel(d.date, lang, d.today);
  const services = (lang === 'bg' ? d.services_bg : d.services_en) ?? '';
  const price = d.price != null && d.currency ? money(d.price, d.currency, lang) : '';
  const first = d.customer_name?.split(' ')[0];
  if (lang === 'bg') {
    const at = `${day}, ${d.time} ч.`;
    const barber = d.barber ? ` при ${d.barber}` : '';
    if (d.action === 'book' && d.stage === 'proposed')
      return `Да ви запиша ли за ${services} — ${at}${barber}${price ? `, цена ${price}` : ''}? Напишете „да“, за да потвърдя.`;
    if (d.action === 'book')
      return `Готово${first ? `, ${first}` : ''}! Записах ви за ${services} — ${at}${barber}.${price ? ` Цена: ${price}.` : ''} Код на резервацията: ${d.booking_code}. Запазете го за промени.`;
    if (d.action === 'reschedule' && d.stage === 'proposed')
      return `Да преместя ли часа ви${d.booking_code ? ` (${d.booking_code})` : ''} за ${at}? Напишете „да“, за да потвърдя.`;
    if (d.action === 'reschedule')
      return `Готово! Часът ви е преместен за ${at}${barber}. Кодът остава ${d.booking_code}.`;
    if (d.stage === 'proposed') return `Да откажа ли часа ви${d.booking_code ? ` (${d.booking_code})` : ''} — ${at}? Напишете „да“, за да потвърдя.`;
    return `Часът ви${d.booking_code ? ` ${d.booking_code}` : ''} за ${at} е отказан. Ако искате нов час, просто ми пишете.`;
  }
  const at = `${day} at ${d.time}`;
  const barber = d.barber ? ` with ${d.barber}` : '';
  if (d.action === 'book' && d.stage === 'proposed')
    return `Shall I book ${services} — ${at}${barber}${price ? `, ${price}` : ''}? Reply “yes” to confirm.`;
  if (d.action === 'book')
    return `Done${first ? `, ${first}` : ''}! You're booked for ${services} — ${at}${barber}.${price ? ` Price: ${price}.` : ''} Your booking code is ${d.booking_code}; keep it for changes.`;
  if (d.action === 'reschedule' && d.stage === 'proposed')
    return `Shall I move your appointment${d.booking_code ? ` (${d.booking_code})` : ''} to ${at}? Reply “yes” to confirm.`;
  if (d.action === 'reschedule') return `Done! Your appointment is now ${at}${barber}. The code stays ${d.booking_code}.`;
  if (d.stage === 'proposed') return `Shall I cancel your appointment${d.booking_code ? ` (${d.booking_code})` : ''} on ${at}? Reply “yes” to confirm.`;
  return `Your appointment${d.booking_code ? ` ${d.booking_code}` : ''} on ${at} is cancelled. Message me any time to book a new one.`;
}

/** Free times as a short message (used when the model's own reply was unusable). */
export function freeTimesReply(d: { date: string; today: string; free_times: string[]; closed?: boolean }, lang: Lang): string {
  const day = dayLabel(d.date, lang, d.today);
  const times = d.free_times.slice(0, 6).join(', ');
  if (lang === 'bg') {
    if (d.closed) return `В ${day} салонът не работи. Кой друг ден ви е удобен?`;
    return times ? `За ${day} има свободни часове: ${times}. Кой ви е удобен?` : `За ${day} няма свободни часове. Да проверя ли друг ден?`;
  }
  if (d.closed) return `The salon is closed on ${day}. Which other day suits you?`;
  return times ? `Free times on ${day}: ${times}. Which one suits you?` : `There are no free times on ${day}. Shall I check another day?`;
}
