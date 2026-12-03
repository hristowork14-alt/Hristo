// The live chats that went wrong on Thursday 3 December 2026, replayed with a scripted model
// that makes the same mistakes. The server must catch every one of them.
import { beforeEach, describe, expect, it } from 'vitest';
import { handleChat } from '../src/lib/agent';
import { checkReply, stripMarkdown } from '../src/lib/reply';
import { isAffirmative } from '../src/lib/tools';
import { fromLocal } from '../src/lib/time';
import { insertBooking, lastToolResults, resetDb, scriptedModel, TZ } from './helpers';

const NOW = fromLocal('2026-12-03', '10:00', TZ); // Thursday
let env: Awaited<ReturnType<typeof resetDb>>;
beforeEach(async () => {
  env = await resetDb();
});

const chat = (text: string, model: ReturnType<typeof scriptedModel>['model'], at = NOW) =>
  handleChat({ salonId: env.salon.id, channel: 'test', externalId: 'd1', text, now: at, model });
const bookings = () => env.sql`select * from bookings where status = 'confirmed'`;

describe('dates the customer means', () => {
  it('"петък" but the model checks the Friday two weeks away -> told the right date, corrects itself', async () => {
    const haircut = env.svc('Мъжко подстригване').id;
    const fake = scriptedModel([
      { tools: [{ name: 'check_availability', input: { services: [haircut], date: '2026-12-18' } }] },
      (req) => {
        const [r] = lastToolResults(req);
        expect(r.isError).toBe(true);
        expect(r.data).toMatchObject({ error: 'date_mismatch', correct_dates: [{ date: '2026-12-04', label_bg: 'петък, 4 декември (утре)' }] });
        return { tools: [{ name: 'check_availability', input: { services: [haircut], date: '2026-12-04' } }] };
      },
      (req) => {
        expect(lastToolResults(req)[0].data.label_bg).toBe('петък, 4 декември (утре)');
        return { text: 'В петък, 4 декември, има свободно в 11:00 и 11:30.' };
      },
    ]);
    const out = await chat('петък от 19 часа брада и подстригване', fake.model);
    expect(out.reply).toContain('4 декември');
  });

  it('"Сряда следобед?" on a Thursday is next Wednesday, not "it has passed"', async () => {
    const fake = scriptedModel([
      { tools: [{ name: 'check_availability', input: { services: [env.services[0].id], date: '2026-12-02' } }] },
      (req) => {
        expect(lastToolResults(req)[0].data).toMatchObject({ error: 'date_mismatch', correct_dates: [{ date: '2026-12-09' }] });
        return { tools: [{ name: 'check_availability', input: { services: [env.services[0].id], date: '2026-12-09' } }] };
      },
      (req) => {
        const [r] = lastToolResults(req);
        // "следобед" filters the free times to 12:00-17:00 even though the model didn't pass it.
        expect(r.data.time_window).toBe('12:00-17:00');
        expect(r.data.free_times.every((t: string) => t >= '12:00' && t <= '17:00')).toBe(true);
        return { text: 'В сряда, 9 декември, следобед има свободно в 12:00, 12:30 и 13:00.' };
      },
    ]);
    expect((await chat('Сряда Следобед?', fake.model)).reply).toContain('9 декември');
  });

  it('once the named day was checked, the bot may look at the next day (Friday full -> Saturday)', async () => {
    const s = env.services[0].id;
    const fake = scriptedModel([
      { tools: [{ name: 'check_availability', input: { services: [s], date: '2026-12-04' } }, { name: 'check_availability', input: { services: [s], date: '2026-12-05' } }] },
      (req) => {
        expect(lastToolResults(req).map((r) => r.isError)).toEqual([false, false]);
        return { text: 'Петък и събота имат свободни часове.' };
      },
    ]);
    await chat('петък', fake.model);
  });
});

describe('a "yes" to the assistant\'s own question (live QA, 3 December)', () => {
  const combo = () => env.svc('Подстригване и брада').id;
  const ask = (text: string) => scriptedModel([{ text }]);

  it('the bot asked "Подстригване и брада, петък 4 декември, 11:00?" itself -> one "да" books it', async () => {
    await chat('Подстригване и брада в 11:00 в петък', ask('Чудесно, 11:00 в петък, 4 декември е свободно за „Подстригване и брада“. Да запазя ли час?').model);
    const fake = scriptedModel([
      { tools: [{ name: 'book_appointment', input: { name: 'Христо', phone: '0876766761', services: [combo()], slot: '2026-12-04 11:00' } }] },
      { text: 'ignored' },
    ]);
    const out = await chat('да', fake.model);
    expect(await bookings()).toHaveLength(1);
    expect(out.reply).toContain('Готово');
  });

  it('the bot asked about 11:00 but books 10:00 after "да" -> only a proposal', async () => {
    await chat('Подстригване и брада в петък', ask('Свободно е в 11:00 в петък, 4 декември, за „Подстригване и брада“. Да запазя ли?').model);
    const fake = scriptedModel([
      { tools: [{ name: 'book_appointment', input: { name: 'Христо', phone: '0876766761', services: [combo()], slot: '2026-12-04 10:00' } }] },
      { text: 'ignored' },
    ]);
    const out = await chat('да', fake.model);
    expect(await bookings()).toHaveLength(0);
    expect(out.reply).toContain('10:00');
    expect(out.reply).toContain('Напишете „да“');
  });

  it('the bot never named the service (it guessed one) -> only a proposal', async () => {
    await chat('петък в 11', ask('Свободен е часът 11:00 в петък, 4 декември. Желаете ли да потвърдим записа?').model);
    const fake = scriptedModel([
      { tools: [{ name: 'book_appointment', input: { name: 'Христо', phone: '0876766761', services: [combo()], slot: '2026-12-04 11:00' } }] },
      { text: 'ignored' },
    ]);
    await chat('да', fake.model);
    expect(await bookings()).toHaveLength(0);
  });
});

describe('nothing is booked without an explicit "yes"', () => {
  it('"Нека бъде петък сутринта" -> the model books 09:00 at once -> only a proposal, nothing booked', async () => {
    const combo = env.svc('Подстригване и брада').id;
    const fake = scriptedModel([
      { tools: [{ name: 'book_appointment', input: { name: 'Христо', phone: '0876766761', services: [combo], slot: '2026-12-04 09:00' } }] },
      { text: 'Вашата резервация е потвърдена за **петък 4 декември, 09:00**. Код: BL4FYD.' },
    ]);
    const out = await chat('Нека бъде петък сутринта.', fake.model);
    expect(await bookings()).toHaveLength(0);
    expect(out.reply).toBe('Да ви запиша ли за Подстригване и брада — петък, 4 декември (утре), 09:00 ч. при Георги, цена 25 EUR? Напишете „да“, за да потвърдя.');
    expect(out.reply).not.toContain('BL4FYD');
  });

  it('"не, по-късно" after a proposal: even if the model books again, nothing happens', async () => {
    const s = env.services[0].id;
    const book = { tools: [{ name: 'book_appointment', input: { name: 'Христо', phone: '0876766761', services: [s], slot: '2026-12-04 10:00' } }] };
    const fake = scriptedModel([book, { text: '?' }, book, { text: '?' }]);
    await chat('петък в 10', fake.model);
    const out = await chat('не, по-късно', fake.model);
    expect(await bookings()).toHaveLength(0);
    expect(out.reply).toMatch(/^Да ви запиша ли/); // asked again instead
  });

  it('"а става ли в 10" moves nothing until the customer confirms; a proposal expires after 30 minutes', async () => {
    const s = env.services[0];
    await insertBooking({ salonId: env.salon.id, staffId: env.staff[0].id, serviceId: s.id, date: '2026-12-04', time: '09:00', minutes: 30, phone: '+359876766761', code: 'BL4FYD' });
    const move = { tools: [{ name: 'cancel_or_reschedule', input: { booking_id: 'BL4FYD', phone: '0876766761', new_slot: '2026-12-04 10:00' } }] };
    const fake = scriptedModel([move, { text: '?' }, move, { text: '?' }, move, { text: '?' }]);
    const t1 = await chat('а става ли в 10', fake.model);
    expect(t1.reply).toBe('Да преместя ли часа ви (BL4FYD) за петък, 4 декември (утре), 10:00 ч.? Напишете „да“, за да потвърдя.');
    // 31 minutes later "да" is too late: proposed again, not moved.
    const late = new Date(NOW.getTime() + 31 * 60_000);
    expect((await chat('да', fake.model, late)).reply).toMatch(/^Да преместя ли/);
    const t3 = await chat('да', fake.model, new Date(late.getTime() + 60_000));
    expect(t3.reply).toMatch(/^Готово! Часът ви е преместен за петък, 4 декември \(утре\), 10:00 ч\./);
  });

  it('isAffirmative', () => {
    for (const yes of ['да', 'Да!', 'Да, запиши ме', 'ok 👍', 'добре', 'Yes please', 'става', 'потвърждавам']) expect(isAffirmative(yes), yes).toBe(true);
    for (const no of ['не', 'да, но по-късно', 'става ли в 10?', 'не, друг час', 'no', 'по-рано']) expect(isAffirmative(no), no).toBe(false);
  });
});

describe('several services in one booking', () => {
  it('haircut + beard trim: total time and price, one appointment', async () => {
    const ids = [env.svc('Мъжко подстригване').id, env.svc('Оформяне на брада').id];
    const book = { tools: [{ name: 'book_appointment', input: { name: 'Христо', phone: '0876766761', services: ids, slot: '2026-12-04 11:00' } }] };
    const fake = scriptedModel([book, { text: '?' }, book, { text: '?' }]);
    const t1 = await chat('петък в 11, подстригване и брада', fake.model);
    expect(t1.reply).toContain('Мъжко подстригване + Оформяне на брада');
    expect(t1.reply).toContain('цена 25 EUR');
    await chat('да', fake.model);
    const [b] = await bookings();
    expect(b.service_ids).toEqual(ids);
    expect(b.duration_min).toBe(60);
    expect((b.ends_at.getTime() - b.starts_at.getTime()) / 60_000).toBe(60);
    expect(Number(b.price)).toBe(25);
  });
});

describe('replies a customer must never see', () => {
  // The last message of the live chat on 3 December, as it was shown.
  const GARBLED = 'Харес ****** **\n\nХарес?\n\n...\n\n...\n\n...\n\nה\n\n…\n\n...\n\nThe\n\n...\n\nUser…\n\nOops! The assistant\'s final output is garbled. Need to correct: respond with proper confirmation.';

  it('checkReply catches the garbled live reply; normal replies pass', () => {
    expect(checkReply(GARBLED, { customerText: 'да' })).toEqual(expect.arrayContaining(['junk_lines', 'foreign_script', 'meta_talk']));
    expect(checkReply('В петък, 4 декември, има свободно в 11:00 и 11:30. Кой час ви е удобен?', { customerText: 'петък' })).toEqual([]);
    expect(checkReply('Friday 4 December: 11:00 or 11:30?', { customerText: 'Friday?' })).toEqual([]);
    expect(checkReply('Здравейте! 😊 Цената е 15 EUR.', { customerText: 'цена', knownPrices: [15] })).toEqual([]);
    expect(checkReply('Цената е 12 EUR.', { customerText: 'цена', knownPrices: [15] })).toEqual(['unknown_price']);
    expect(checkReply('Кодът ви е ZZZ999.', { customerText: 'код', knownCodes: ['BL4FYD'] })).toEqual(['unknown_booking_code']);
    expect(checkReply('Sure, Friday works.', { customerText: 'Петък става ли?' })).toEqual([]); // short: no language check
  });

  it('checkReply catches broken words (live QA, 3 December)', () => {
    const live = '11:00 е свободно в понедел понеделник (7 December ). Иска това да присъедин м за пр ?\n11:00 е свободно в понеделник, 7 декември. Искате ли да премествам детското подстригване от 10:00 на 11:00? Напишете „да“, за да потвърдите.';
    expect(checkReply(live, { customerText: 'Може ли детското подстригване да е в 11 вместо в 10?' })).toEqual(
      expect.arrayContaining(['broken_words', 'mixed_language']),
    );
    // Normal Bulgarian with short words passes.
    const ok = 'Да, в понеделник, 7 декември, от 11:00 ч. е свободно. Да ви го запазя ли? Цената е 15 EUR, а ще ви чака Мартин.';
    expect(checkReply(ok, { customerText: 'понеделник в 11?' })).toEqual([]);
    expect(checkReply('Готово, QA! Записах ви за Детско подстригване — понеделник, 7 декември, 10:00 ч. при Adonis. Цена: 15 EUR. Код на резервацията: L8DMHP. Запазете го за промени.', { customerText: 'да' })).toEqual([]);
  });

  it('a garbled reply is retried once; the clean retry is shown', async () => {
    const fake = scriptedModel([{ text: GARBLED }, { text: 'Извинете! С какво мога да помогна?' }]);
    const out = await chat('здравейте', fake.model);
    expect(out.reply).toBe('Извинете! С какво мога да помогна?');
    expect((fake.requests[1] as { temperature?: number }).temperature).toBe(0);
    expect(fake.requests[1].system).toContain('неизползваем');
    // The garbage is not in the stored history either.
    const texts = (await env.sql`select text from messages where role = 'assistant'`).map((r) => r.text);
    expect(texts).toEqual(['Извинете! С какво мога да помогна?']);
  });

  it('garbled twice -> a reply written in code from the last free-times result', async () => {
    const s = env.services[0].id;
    const fake = scriptedModel([
      { tools: [{ name: 'check_availability', input: { services: [s], date: '2026-12-04' } }] },
      { text: GARBLED },
      { text: GARBLED },
    ]);
    const out = await chat('петък', fake.model);
    expect(out.reply).toMatch(/^За петък, 4 декември \(утре\) има свободни часове: 09:00, 09:30/);
  });

  it('Markdown is removed', () => {
    expect(stripMarkdown('Код: **BL4FYD**. ## Важно\n- едно')).toBe('Код: BL4FYD. ## Важно\n• едно');
    expect(stripMarkdown('# Заглавие\n**петък**')).toBe('Заглавие\nпетък');
  });
});
