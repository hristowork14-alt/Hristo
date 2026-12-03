// The five tools the agent can call, their JSON schemas for Claude, and their handlers.
// Handlers enforce every business rule themselves (hours, lead time, double-booking,
// phone check on changes), so a confused or manipulated model still cannot break them.
import type Anthropic from '@anthropic-ai/sdk';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { computeSlots, type Busy } from './availability';
import type { Sql } from './db';
import { findService, listHours, listServices, listStaff, type Salon, type Service } from './salon';
import { BG_MONTHS, EN_MONTHS, labels, parseDayRefs, parseTimeRef } from './dates';
import { addDays, BG_WEEKDAYS, EN_WEEKDAYS, fromLocal, timeToMinutes, toLocal, weekdayOf } from './time';

/** A logged-in client: their details fill in name/phone in the booking tools. */
export interface Customer {
  name: string;
  phone: string;
}

export interface ToolContext {
  sql: Sql;
  salon: Salon;
  conversationId: string;
  now: Date;
  customer?: Customer;
  /** The logged-in client's id: they can manage their own bookings without a code or phone. */
  clientId?: string;
  /** The customer's latest message: dates the tools get are checked against it. */
  customerText?: string;
  /**
   * Chat mode (set by the agent): book / reschedule / cancel only after the customer said "yes"
   * to a proposal made in an earlier message. Direct calls (tests, scripts) act at once.
   */
  confirm?: { userMessageId: number };
  /** Per-turn memory: dates already checked for the day the customer named. */
  turn?: { checkedDates: Set<string> };
}

// ── Schemas shown to Claude ────────────────────────────────────────────────────

export const TOOL_DEFINITIONS: Anthropic.Beta.BetaTool[] = [
  {
    name: 'get_services',
    description:
      'Returns every service the salon offers with its id, Bulgarian and English name, duration in minutes and price. ' +
      'Call this before mentioning any service, price or duration. If the customer wants several services, use a combo ' +
      'service when one exists (e.g. "Подстригване и брада"), otherwise pass all their ids together. If they ask for a ' +
      'service that is not in the list, tell them the salon does not offer it — never drop it silently.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'check_availability',
    description:
      'Returns the free start times for a service (or several services done one after another) on one date, salon local ' +
      'time. If the day is closed or full, it also returns the nearest dates that have free times. Call this before ' +
      'offering or confirming any time. Use from_time/to_time when the customer asked for a part of the day.',
    input_schema: {
      type: 'object',
      properties: {
        services: { type: 'array', items: { type: 'string' }, description: 'Service ids from get_services (one or more). Use ["any"] if the customer has not chosen a service yet or the salon has no services listed yet' },
        date: { type: 'string', description: 'Date in YYYY-MM-DD format, salon local time. Take it from the calendar in your instructions' },
        from_time: { type: 'string', description: 'Optional: earliest start time HH:MM (e.g. "08:00" for "сутринта")' },
        to_time: { type: 'string', description: 'Optional: latest start time HH:MM' },
      },
      required: ['services', 'date'],
      additionalProperties: false,
    },
  },
  {
    name: 'book_appointment',
    description:
      'Books an appointment for an exact free time the customer chose (never for a vague "сутринта"). In the chat it ' +
      'works in two steps: the first call returns needs_confirmation and a summary; the customer must answer "yes"; ' +
      'then call it again with the same services and slot to book. Returns a booking code.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: "Customer's name (leave out if the customer is logged in)" },
        phone: { type: 'string', description: "Customer's phone number, e.g. 0888123456 or +359888123456 (leave out if the customer is logged in)" },
        services: { type: 'array', items: { type: 'string' }, description: 'Service ids from get_services (one or more, done one after another)' },
        slot: { type: 'string', description: 'Start time as "YYYY-MM-DD HH:MM", salon local time' },
        barber: { type: 'string', description: 'Optional: barber name if the customer asked for a specific one' },
      },
      required: ['services', 'slot'],
      additionalProperties: false,
    },
  },
  {
    name: 'cancel_or_reschedule',
    description:
      'Cancels a booking, or moves it to a new time when new_slot is given. Needs the booking code and the phone ' +
      'number the booking was made with (a logged-in customer needs neither if they have one upcoming booking). ' +
      'Check the new time with check_availability first. In the chat it works in two steps like book_appointment.',
    input_schema: {
      type: 'object',
      properties: {
        booking_id: { type: 'string', description: 'Booking code the customer received, e.g. K7M2QX (optional for a logged-in customer)' },
        phone: { type: 'string', description: 'Phone number used for the booking (leave out if the customer is logged in)' },
        new_slot: { type: 'string', description: 'Optional: new start time "YYYY-MM-DD HH:MM". Leave out to cancel.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'handoff_to_human',
    description:
      'Flags the conversation for a staff member to follow up. Use it when you cannot help from the tools, ' +
      'when the customer asks for a person, complains, or asks something you are unsure about.',
    input_schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Short reason, for the salon staff' },
      },
      required: ['reason'],
      additionalProperties: false,
    },
  },
];

// ── Input validation (the model's JSON is checked before anything runs) ─────────

const dateRe = /^\d{4}-\d{2}-\d{2}$/;
const slotRe = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})$/;
const timeRe = /^\d{2}:\d{2}$/;
const serviceList = z.array(z.string().min(1)).min(1).max(4);

const inputs = {
  get_services: z.object({}).passthrough(),
  check_availability: z.object({
    service: z.string().min(1).optional(), // older single-service form, still accepted
    services: serviceList.optional(),
    date: z.string().regex(dateRe),
    from_time: z.string().regex(timeRe).optional().nullable(),
    to_time: z.string().regex(timeRe).optional().nullable(),
  }),
  book_appointment: z.object({
    name: z.string().trim().min(2).max(80).optional().nullable(),
    phone: z.string().min(1).max(30).optional().nullable(),
    service: z.string().min(1).optional(),
    services: serviceList.optional(),
    slot: z.string().regex(slotRe),
    barber: z.string().optional().nullable(),
  }),
  cancel_or_reschedule: z.object({
    booking_id: z.string().min(4).max(20).optional().nullable(),
    phone: z.string().min(1).max(30).optional().nullable(),
    new_slot: z.string().regex(slotRe).optional().nullable(),
  }),
  handoff_to_human: z.object({ reason: z.string().min(1).max(500) }),
};

export type ToolName = keyof typeof inputs;

/** What a handler returns: JSON for Claude, plus whether it is an error. */
export interface ToolResult {
  ok: boolean;
  data: Record<string, unknown>;
}

const fail = (error: string, extra: Record<string, unknown> = {}): ToolResult => ({
  ok: false,
  data: { error, ...extra },
});

// ── Entry point: validate, run, log ────────────────────────────────────────────

export async function runTool(name: string, rawInput: unknown, ctx: ToolContext): Promise<ToolResult> {
  const started = Date.now();
  let result: ToolResult;
  try {
    if (!(name in inputs)) {
      result = fail('unknown_tool');
    } else {
      const parsed = inputs[name as ToolName].safeParse(rawInput ?? {});
      if (!parsed.success) {
        result = fail('invalid_input', { details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
      } else {
        result = await HANDLERS[name as ToolName](parsed.data as never, ctx);
      }
    }
  } catch (e) {
    console.error(`[tool] ${name} crashed`, e);
    result = fail('internal_error');
  }

  const durationMs = Date.now() - started;
  // Log every call: to the console (server logs) and to the tool_calls table.
  console.log(
    JSON.stringify({ at: 'tool', conversation: ctx.conversationId, tool: name, input: rawInput, ok: result.ok, durationMs, output: result.data }),
  );
  await ctx.sql`
    insert into tool_calls (conversation_id, tool, input, output, is_error, duration_ms)
    values (${ctx.conversationId}, ${name}, ${ctx.sql.json((rawInput ?? {}) as never)},
            ${ctx.sql.json(result.data as never)}, ${!result.ok}, ${durationMs})`.catch((e) =>
    console.error('[tool] could not log tool call', e),
  );
  return result;
}

// ── Handlers ───────────────────────────────────────────────────────────────────

type Input<N extends ToolName> = z.infer<(typeof inputs)[N]>;
type Handler<N extends ToolName> = (input: Input<N>, ctx: ToolContext) => Promise<ToolResult>;

const HANDLERS: { [N in ToolName]: Handler<N> } = {
  async get_services(_input, ctx) {
    const services = await listServices(ctx.salon.id);
    const data: Record<string, unknown> = {
      currency: ctx.salon.currency,
      services: services.map((s) => ({ id: s.id, name_bg: s.name_bg, name_en: s.name_en, duration_min: s.duration_min, price: s.price })),
    };
    if (!(await bookingReady(ctx))) Object.assign(data, NOT_READY);
    return { ok: true, data };
  },

  async check_availability({ service, services, date, from_time, to_time }, ctx) {
    const ready = await bookingReady(ctx);
    // A salon still setting up (no services or no staff yet): free times come from the
    // opening hours alone, so the assistant can still answer "when are you free?".
    // The customer hasn't picked a service yet ("Петък 19?"): show times for the shortest
    // service, so the assistant can answer at once and ask for the service afterwards.
    const asked = services ?? (service ? [service] : []);
    const notChosen = ready && (asked.length === 0 || asked.every((s) => s === 'any'));
    const all = ready ? await listServices(ctx.salon.id) : [];
    const shortest = [...all].sort((a, b) => a.duration_min - b.duration_min)[0];
    const svc = !ready ? setupSlot(ctx) : resolveServices(all, notChosen ? [shortest.id] : asked);
    if (!svc) return fail('unknown_service', { hint: 'Call get_services and pass service ids' });
    const mismatch = dateGuard(date, ctx);
    if (mismatch) return mismatch;
    const range = checkDateRange(date, ctx);
    if (range) return range;
    ctx.turn?.checkedDates.add(date);

    const day = await daySlots(ctx, svc, date);
    // "сутринта" etc.: only the times in that part of the day (the model passes from/to).
    const wanted = timeWindow(ctx, from_time, to_time, day.hours);
    const inWindow = day.slots.filter((s) => (!wanted.from || s.time >= wanted.from) && (!wanted.to || s.time <= wanted.to));
    const result: Record<string, unknown> = {
      date,
      ...labels(date, today(ctx)),
      weekday_bg: BG_WEEKDAYS[weekdayOf(date)],
      weekday_en: EN_WEEKDAYS[weekdayOf(date)],
      service: { ids: svc.ids, name_bg: svc.name_bg, name_en: svc.name_en, duration_min: svc.duration_min },
      closed: day.closed,
      opening_hours: day.hours ? `${day.hours.open}-${day.hours.close}` : null,
      free_times: inWindow.map((s) => s.time),
    };
    if (wanted.from || wanted.to) {
      result.time_window = `${wanted.from ?? '…'}-${wanted.to ?? '…'}`;
      result.other_free_times_that_day = day.slots.filter((s) => !inWindow.includes(s)).map((s) => s.time).slice(0, 8);
    }
    if (wanted.exact) result.customer_asked_for = wanted.exact;
    if (!ready) Object.assign(result, NOT_READY);
    if (notChosen) {
      result.service = null;
      result.service_not_chosen = true;
      result.hint = `Times are for a ${svc.duration_min}-minute service. Tell the customer the free times, then ask which service they want before booking (longer services may need a later check).`;
    }
    if (day.slots.length === 0) {
      // Help the agent offer an alternative instead of a dead end.
      result.next_available = await nextAvailableDays(ctx, svc, date, 3);
    }
    return { ok: true, data: result };
  },

  async book_appointment({ name: givenName, phone: givenPhone, service, services, slot, barber }, ctx) {
    // A logged-in client's details are used; otherwise the model must pass them.
    const name = ctx.customer?.name ?? givenName ?? '';
    const phone = ctx.customer?.phone ?? givenPhone ?? '';
    if (name.trim().length < 2 || !phone) return fail('missing_name_or_phone', { hint: "Ask for the customer's name and phone number" });
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) return fail('invalid_phone', { hint: 'Ask the customer for a valid phone number' });
    if (!(await bookingReady(ctx))) return fail('online_booking_not_set_up', { hint: NOT_READY.hint });
    const svc = resolveServices(await listServices(ctx.salon.id), services ?? (service ? [service] : []));
    if (!svc) return fail('unknown_service', { hint: 'Call get_services and pass service ids' });
    const [, date, time] = slot.match(slotRe)!;
    const mismatch = dateGuard(date, ctx);
    if (mismatch) return mismatch;
    const range = checkDateRange(date, ctx);
    if (range) return range;

    const day = await daySlots(ctx, svc, date);
    const chosen = day.slots.find((s) => s.time === time);
    if (!chosen) {
      return fail('slot_not_available', {
        ...labels(date, today(ctx)),
        free_times_that_day: day.slots.map((s) => s.time),
        next_available: day.slots.length ? undefined : await nextAvailableDays(ctx, svc, date, 3),
      });
    }

    const staff = await listStaff(ctx.salon.id);
    const order = preferBarber(chosen.freeStaffIds, staff, barber);
    const summary = {
      date, time, today: today(ctx), ...labels(date, today(ctx)),
      services_bg: svc.name_bg, services_en: svc.name_en,
      barber: staff.find((s) => s.id === order[0])?.name ?? null,
      price: svc.price, currency: ctx.salon.currency, customer_name: name.trim(),
    };

    // Chat: the first call only proposes; the booking happens when the customer said "yes".
    const key = { type: 'book', service_ids: svc.ids, slot: `${date} ${time}` };
    const asked = { date, time, mention: svc.name_bg.split(' + ').concat(svc.name_en.split(' + ')) };
    if (ctx.confirm && !(await confirmedByCustomer(ctx, key, asked))) {
      await propose(ctx, key);
      return proposal('book', summary);
    }

    for (const staffId of order) {
      try {
        const code = bookingCode();
        await ctx.sql`
          insert into bookings (code, salon_id, staff_id, service_id, service_ids, duration_min, conversation_id, client_id,
                                customer_name, customer_phone, starts_at, ends_at, price, source)
          values (${code}, ${ctx.salon.id}, ${staffId}, ${svc.ids[0]}, ${svc.ids}, ${svc.duration_min}, ${ctx.conversationId},
                  ${ctx.clientId ?? null}, ${name.trim()}, ${normalizedPhone}, ${chosen.startsAt}, ${chosen.endsAt}, ${svc.price}, 'agent')`;
        await ctx.sql`update conversations set customer_name = ${name.trim()}, customer_phone = ${normalizedPhone},
                      pending_action = null, pending_action_at = null where id = ${ctx.conversationId}`;
        return {
          ok: true,
          data: {
            action: 'book',
            stage: 'done',
            booking_code: code,
            service_bg: svc.name_bg,
            service_en: svc.name_en,
            services_bg: svc.name_bg,
            services_en: svc.name_en,
            date,
            today: today(ctx),
            ...labels(date, today(ctx)),
            weekday_bg: BG_WEEKDAYS[weekdayOf(date)],
            time,
            barber: staff.find((s) => s.id === staffId)?.name,
            price: svc.price,
            currency: ctx.salon.currency,
            customer_name: name.trim(),
          },
        };
      } catch (e) {
        // 23P01 = exclusion constraint: someone booked this barber a moment ago. Try the next one.
        if (isOverlapError(e)) continue;
        throw e;
      }
    }
    return fail('slot_just_taken', { hint: 'Check availability again and offer another time' });
  },

  async cancel_or_reschedule({ booking_id, phone: givenPhone, new_slot }, ctx) {
    const phone = ctx.customer?.phone ?? givenPhone ?? '';
    const found = await findOwnBooking(ctx, booking_id, phone);
    if ('error' in found) return found.error;
    const booking = found.booking;
    if (booking.status !== 'confirmed') return fail('booking_already_cancelled');
    if (booking.starts_at.getTime() < ctx.now.getTime()) return fail('booking_in_the_past');
    const oldLocal = toLocal(booking.starts_at, ctx.salon.timezone);

    if (!new_slot) {
      const key = { type: 'cancel', booking: booking.code };
      if (ctx.confirm && !(await confirmedByCustomer(ctx, key))) {
        await propose(ctx, key);
        return proposal('cancel', { date: oldLocal.date, time: oldLocal.time, today: today(ctx), booking_code: booking.code });
      }
      await ctx.sql`update bookings set status = 'cancelled', updated_at = now() where id = ${booking.id}`;
      await clearPending(ctx);
      return {
        ok: true,
        data: { action: 'cancel', stage: 'done', cancelled: true, booking_code: booking.code, date: oldLocal.date, time: oldLocal.time, today: today(ctx) },
      };
    }

    const [, date, time] = new_slot.match(slotRe)!;
    const mismatch = dateGuard(date, ctx);
    if (mismatch) return mismatch;
    const range = checkDateRange(date, ctx);
    if (range) return range;
    const ids: string[] = booking.service_ids?.length ? booking.service_ids : [booking.service_id];
    const svc: Combined = resolveServices(await listServicesAll(ctx, ids), ids) ?? {
      id: booking.service_id, ids: [booking.service_id], name_bg: booking.name_bg, name_en: booking.name_en,
      duration_min: booking.booked_minutes, price: Number(booking.price),
    };
    svc.duration_min = booking.booked_minutes || svc.duration_min; // keep the booked length
    // Ignore the booking being moved, so it can shift by e.g. 30 minutes onto itself.
    const day = await daySlots(ctx, svc, date, booking.id);
    const chosen = day.slots.find((s) => s.time === time);
    if (!chosen) return fail('slot_not_available', { ...labels(date, today(ctx)), free_times_that_day: day.slots.map((s) => s.time) });

    const key = { type: 'reschedule', booking: booking.code, slot: `${date} ${time}` };
    if (ctx.confirm && !(await confirmedByCustomer(ctx, key, { date, time, mention: [] }))) {
      await propose(ctx, key);
      return proposal('reschedule', { date, time, today: today(ctx), booking_code: booking.code });
    }

    // Keep the same barber if possible.
    const order = [booking.staff_id, ...chosen.freeStaffIds].filter((id, i, a) => chosen.freeStaffIds.includes(id) && a.indexOf(id) === i);
    for (const staffId of order) {
      try {
        await ctx.sql`update bookings set starts_at = ${chosen.startsAt}, ends_at = ${chosen.endsAt},
                      staff_id = ${staffId}, reminder_sent_at = null, updated_at = now() where id = ${booking.id}`;
        await clearPending(ctx);
        const staff = await listStaff(ctx.salon.id);
        return {
          ok: true,
          data: {
            action: 'reschedule',
            stage: 'done',
            rescheduled: true,
            booking_code: booking.code,
            date,
            today: today(ctx),
            ...labels(date, today(ctx)),
            weekday_bg: BG_WEEKDAYS[weekdayOf(date)],
            time,
            barber: staff.find((s) => s.id === staffId)?.name,
          },
        };
      } catch (e) {
        if (isOverlapError(e)) continue;
        throw e;
      }
    }
    return fail('slot_just_taken', { hint: 'Check availability again and offer another time' });
  },

  async handoff_to_human({ reason }, ctx) {
    await ctx.sql`update conversations set handoff = true, handoff_reason = ${reason} where id = ${ctx.conversationId}`;
    return {
      ok: true,
      data: {
        flagged: true,
        salon_phone: ctx.salon.phone,
        note: 'A staff member will see this conversation. Tell the customer they can also call the salon phone.',
      },
    };
  },
};

// ── Helpers ────────────────────────────────────────────────────────────────────

/** One or more services done one after another, as a single appointment. */
type Combined = Service & { ids: string[] };

/** Service ids (or names) -> one combined appointment: durations and prices add up. */
function resolveServices(all: Service[], queries: string[]): Combined | null {
  const picked: Service[] = [];
  for (const q of queries) {
    const s = findService(all, q);
    if (!s) return null;
    if (!picked.some((p) => p.id === s.id)) picked.push(s);
  }
  if (!picked.length) return null;
  return {
    id: picked[0].id,
    ids: picked.map((s) => s.id),
    name_bg: picked.map((s) => s.name_bg).join(' + '),
    name_en: picked.map((s) => s.name_en).join(' + '),
    duration_min: picked.reduce((n, s) => n + s.duration_min, 0),
    price: picked.reduce((n, s) => n + Number(s.price), 0),
  };
}

/** Services by id, including ones the salon has since switched off (for existing bookings). */
async function listServicesAll(ctx: ToolContext, ids: string[]): Promise<Service[]> {
  return ctx.sql<Service[]>`select id, name_bg, name_en, duration_min, price from services
                            where salon_id = ${ctx.salon.id} and id = any(${ids}::uuid[])`;
}

const today = (ctx: ToolContext) => toLocal(ctx.now, ctx.salon.timezone).date;

/**
 * The customer named a day ("петък") but the model asked for another date: refuse and give the
 * right one, so the model corrects itself. Once a named day was checked in this turn, other
 * days are allowed (e.g. Friday is full, so the bot looks at Saturday).
 */
function dateGuard(date: string, ctx: ToolContext): ToolResult | null {
  if (!ctx.customerText) return null;
  const refs = parseDayRefs(ctx.customerText, today(ctx));
  if (!refs.length || refs.some((r) => r.date === date)) return null;
  if (refs.some((r) => ctx.turn?.checkedDates.has(r.date))) return null;
  return fail('date_mismatch', {
    customer_said: refs.map((r) => r.said).join(', '),
    correct_dates: refs.map((r) => ({ date: r.date, ...labels(r.date, today(ctx)) })),
    hint: 'The customer means the date(s) in correct_dates (a weekday without a date is the nearest one). Use them.',
  });
}

/** The part of the day to show: what the model passed, else what the customer wrote ("сутринта"). */
function timeWindow(ctx: ToolContext, from?: string | null, to?: string | null, hours?: { open: string; close: string } | null) {
  const asked = ctx.customerText ? parseTimeRef(ctx.customerText, today(ctx), hours) : {};
  return { from: from ?? asked.from, to: to ?? asked.to, exact: asked.time };
}

/**
 * The booking the customer means. A logged-in client may leave out the code (when they have
 * exactly one upcoming booking here) and never needs the phone check for their own bookings.
 */
async function findOwnBooking(ctx: ToolContext, code: string | null | undefined, phone: string): Promise<{ error: ToolResult } | { booking: Record<string, any> }> {
  const select = ctx.sql`
    select b.*, s.name_bg, s.name_en,
           (extract(epoch from (b.ends_at - b.starts_at)) / 60)::int as booked_minutes
    from bookings b join services s on s.id = b.service_id`;
  if (!code) {
    if (!ctx.clientId) return { error: fail('booking_not_found', { hint: 'Ask the customer for the booking code and phone number' }) };
    const upcoming = await ctx.sql`${select}
      where b.salon_id = ${ctx.salon.id} and b.client_id = ${ctx.clientId} and b.status = 'confirmed' and b.starts_at > ${ctx.now}
      order by b.starts_at`;
    if (upcoming.length === 1) return { booking: upcoming[0] };
    if (!upcoming.length) return { error: fail('no_upcoming_bookings') };
    return {
      error: fail('which_booking', {
        upcoming: upcoming.map((b) => {
          const l = toLocal(b.starts_at, ctx.salon.timezone);
          return { booking_code: b.code, ...labels(l.date, today(ctx)), time: l.time, service_bg: b.name_bg };
        }),
        hint: 'Ask which of these bookings the customer means',
      }),
    };
  }
  const [booking] = await ctx.sql`${select} where b.salon_id = ${ctx.salon.id} and b.code = ${code.trim().toUpperCase()}`;
  const own = booking && ((ctx.clientId && booking.client_id === ctx.clientId) || booking.customer_phone === normalizePhone(phone));
  // Same answer for "no such code" and "wrong phone", so codes cannot be probed.
  if (!own) return { error: fail('booking_not_found', { hint: 'Ask the customer to check the code and the phone number' }) };
  return { booking };
}

// ── Two-step actions: propose, the customer says "yes", then act ───────────────

type PendingKey = Record<string, unknown> & { type: string };
const PROPOSAL_TTL_MS = 30 * 60_000;

async function propose(ctx: ToolContext, key: PendingKey) {
  const pending = { ...key, after_message_id: ctx.confirm!.userMessageId };
  await ctx.sql`update conversations set pending_action = ${ctx.sql.json(pending as never)}, pending_action_at = ${ctx.now}
                where id = ${ctx.conversationId}`;
}

async function clearPending(ctx: ToolContext) {
  await ctx.sql`update conversations set pending_action = null, pending_action_at = null where id = ${ctx.conversationId}`;
}

/**
 * True when this exact action was proposed in an earlier message (not this turn), less than
 * 30 minutes ago, and the customer's latest message says yes (or repeats the same day and time).
 */
async function confirmedByCustomer(ctx: ToolContext, key: PendingKey, asked?: AskedSlot): Promise<boolean> {
  const [conv] = await ctx.sql`select pending_action, pending_action_at from conversations where id = ${ctx.conversationId}`;
  const p = conv?.pending_action as (PendingKey & { after_message_id: number }) | null;
  const sameAsStored = !!p && Object.entries(key).every(([k, v]) => JSON.stringify(p[k]) === JSON.stringify(v));
  // The assistant may have asked "Да запазя ли Подстригване и брада в петък, 4 декември, 11:00?"
  // in its own words before calling the tool; a "да" to that is a yes to this exact action.
  // (When the tool itself proposed this action, the stored proposal and its time limit decide.)
  if (asked && !sameAsStored && isAffirmative(ctx.customerText ?? '') && (await askedInChat(ctx, asked))) return true;
  if (!p || !conv.pending_action_at) return false;
  if (ctx.now.getTime() - new Date(conv.pending_action_at).getTime() > PROPOSAL_TTL_MS) return false;
  if (!(p.after_message_id < ctx.confirm!.userMessageId)) return false;
  const same = Object.entries(key).every(([k, v]) => JSON.stringify(p[k]) === JSON.stringify(v));
  if (!same) return false;
  const text = ctx.customerText ?? '';
  if (isAffirmative(text)) return true;
  // "петък в 10" in reply to "shall I book Friday 10:00?" also counts.
  const slot = typeof key.slot === 'string' ? key.slot : null;
  if (!slot || /(?<![\p{L}])(?:не|no|not)(?![\p{L}])/iu.test(text)) return false;
  const [date, time] = slot.split(' ');
  const t = parseTimeRef(text, today(ctx));
  const days = parseDayRefs(text, today(ctx));
  return t.time === time && (!days.length || days.some((d) => d.date === date));
}

/** The day, time and services the customer is saying "yes" to. */
interface AskedSlot { date: string; time: string; mention: string[] }

/**
 * True when the assistant's message right before the customer's "yes" named the same day
 * (day and month, or the weekday when it is within the next 6 days), the same time and every
 * service. A question about a different time or service does not count.
 */
async function askedInChat(ctx: ToolContext, a: AskedSlot): Promise<boolean> {
  const [prev] = await ctx.sql`
    select m.text from messages m
    where m.conversation_id = ${ctx.conversationId} and m.role = 'assistant' and m.id < ${ctx.confirm!.userMessageId} and m.text is not null
      -- same 30-minute limit as a stored proposal (both times from the database clock)
      and m.created_at > (select created_at from messages where id = ${ctx.confirm!.userMessageId}) - interval '30 minutes'
    order by m.id desc limit 1`;
  const t = String(prev?.text ?? '').toLowerCase();
  if (!t) return false;
  const [, m, d] = a.date.split('-').map(Number);
  const [hh, mm] = a.time.split(':');
  const timeSaid = t.includes(`${hh}:${mm}`) || t.includes(`${Number(hh)}:${mm}`);
  const soon = a.date <= addDays(today(ctx), 6);
  const wd = weekdayOf(a.date);
  const daySaid =
    t.includes(`${d} ${BG_MONTHS[m]}`) || t.includes(`${d} ${EN_MONTHS[m].toLowerCase()}`) || t.includes(`${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}`) ||
    (soon && (t.includes(BG_WEEKDAYS[wd].toLowerCase()) || t.includes(EN_WEEKDAYS[wd].toLowerCase())));
  // Bulgarian or English service names: one language must name every service.
  const names = a.mention.filter(Boolean).map((n) => n.toLowerCase());
  const half = names.length / 2;
  const svcSaid = !names.length || names.slice(0, half).every((n) => t.includes(n)) || names.slice(half).every((n) => t.includes(n));
  return timeSaid && daySaid && svcSaid;
}

const YES = /(?<![\p{L}])(?:да|yes|yep|yeah|ok|okay|ок|окей|добре|потвърждавам|потвърди|потвърдете|запази|запазете|запиши|запишете|става|супер|чудесно|разбира се|точно така|естествено|sure|confirm|confirmed|go ahead|perfect|great)(?![\p{L}])|👍|✅/iu;
const NO = /(?<![\p{L}])(?:не|no|nope|not|друг|друга|друго|по-късно|по-рано|later|earlier|отказ\S*)(?![\p{L}])/iu;

/** "да", "Да, запиши ме", "ok 👍" — but not "да, но по-късно" or "става ли в 10?". */
export function isAffirmative(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!YES.test(t) || NO.test(t)) return false;
  if (/(?<![\p{L}])ли(?![\p{L}])/u.test(t) && !/^(?:да|yes|ok|ок)/.test(t)) return false; // a question
  return true;
}

function proposal(action: 'book' | 'reschedule' | 'cancel', summary: Record<string, unknown>): ToolResult {
  return {
    ok: true,
    data: {
      action,
      stage: 'proposed',
      needs_confirmation: true,
      ...summary,
      hint: 'Nothing is done yet. Show this summary and ask the customer to confirm with "yes". When they confirm, call the same tool again with the same details.',
    },
  };
}

// ── A salon that hasn't finished setting up online booking ─────────────────────

const SALON_CHAIR = 'salon';

/** Online booking needs at least one active service and one active staff member. */
async function bookingReady(ctx: ToolContext): Promise<boolean> {
  const [services, staff] = await Promise.all([listServices(ctx.salon.id), listStaff(ctx.salon.id)]);
  return services.length > 0 && staff.length > 0;
}

/** Stand-in "service" for a salon without services: one slot-step long, no price. */
function setupSlot(ctx: ToolContext): Combined {
  return { id: 'any', ids: ['any'], name_bg: 'час', name_en: 'appointment', duration_min: ctx.salon.slot_step_min, price: 0 };
}

const NOT_READY = {
  online_booking_ready: false,
  hint:
    'This salon has not finished setting up online booking (no services or no staff yet). You can still tell the customer ' +
    'free times from check_availability (use service "any"); free_times come from the opening hours. When they pick a time, ' +
    'call handoff_to_human with the chosen day and time so the salon confirms it, and tell the customer the salon will confirm. ' +
    'Do not quote prices or say the booking is confirmed.',
};

/** Free slots for one service on one date. `ignoreBookingId` is used when rescheduling. */
async function daySlots(ctx: ToolContext, svc: Service, date: string, ignoreBookingId?: string) {
  const tz = ctx.salon.timezone;
  const hours = (await listHours(ctx.salon.id)).find((h) => h.weekday === weekdayOf(date)) ?? null;
  const staff = await listStaff(ctx.salon.id);
  // No staff added yet: treat the salon as one chair, so the opening hours still give free times.
  const staffIds = staff.length ? staff.map((s) => s.id) : [SALON_CHAIR];
  const dayStart = fromLocal(date, '00:00', tz);
  const dayEnd = fromLocal(addDays(date, 1), '00:00', tz);
  const rows = await ctx.sql`
    select id, staff_id, starts_at, ends_at from bookings
    where salon_id = ${ctx.salon.id} and status = 'confirmed'
      and starts_at < ${dayEnd} and ends_at > ${dayStart}`;
  const busy: Busy[] = rows
    .filter((r) => r.id !== ignoreBookingId)
    .map((r) => ({ staffId: staff.length ? r.staff_id : SALON_CHAIR, start: r.starts_at, end: r.ends_at }));

  const slots = computeSlots({
    date,
    hours,
    durationMin: svc.duration_min,
    stepMin: ctx.salon.slot_step_min,
    staffIds,
    busy,
    tz,
    now: ctx.now,
    minLeadMin: ctx.salon.min_lead_min,
  });
  return { closed: !hours, hours, slots };
}

async function nextAvailableDays(ctx: ToolContext, svc: Service, fromDate: string, count: number) {
  const found: { date: string; label_bg: string; label_en: string; weekday_bg: string; first_free_times: string[] }[] = [];
  for (let i = 1; i <= 14 && found.length < count; i++) {
    const date = addDays(fromDate, i);
    if (checkDateRange(date, ctx)) break;
    const { slots } = await daySlots(ctx, svc, date);
    if (slots.length) found.push({ date, ...labels(date, today(ctx)), weekday_bg: BG_WEEKDAYS[weekdayOf(date)], first_free_times: slots.slice(0, 4).map((s) => s.time) });
  }
  return found;
}

/** Rejects dates in the past or too far ahead. Returns null when the date is fine. */
function checkDateRange(date: string, ctx: ToolContext): ToolResult | null {
  const today = toLocal(ctx.now, ctx.salon.timezone).date;
  if (isNaN(Date.parse(date))) return fail('invalid_date');
  if (date < today) return fail('date_in_the_past', { today });
  if (date > addDays(today, ctx.salon.max_days_ahead)) return fail('date_too_far_ahead', { latest: addDays(today, ctx.salon.max_days_ahead) });
  return null;
}

function preferBarber(freeIds: string[], staff: { id: string; name: string }[], barber?: string | null) {
  if (!barber) return freeIds;
  const wanted = staff.find((s) => s.name.toLowerCase().startsWith(barber.trim().toLowerCase().slice(0, 3)));
  if (!wanted || !freeIds.includes(wanted.id)) return freeIds;
  return [wanted.id, ...freeIds.filter((id) => id !== wanted.id)];
}

/** Normalizes Bulgarian numbers to +359XXXXXXXXX. Accepts other international numbers too. */
export function normalizePhone(raw: string): string | null {
  let p = raw.replace(/[\s\-().\/]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (/^0\d{8,9}$/.test(p)) p = '+359' + p.slice(1); // 0888123456 -> +359888123456
  if (/^359\d{8,9}$/.test(p)) p = '+' + p;
  return /^\+\d{8,15}$/.test(p) ? p : null;
}

/** Short, readable booking code (no 0/O/1/I to avoid confusion over the phone). */
function bookingCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
}

function isOverlapError(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === '23P01';
}
