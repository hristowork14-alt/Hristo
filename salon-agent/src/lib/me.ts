// Who is logged in, and where should the app take them?
import { dayLabel } from './dates';
import { getSql } from './db';
import { toLocal } from './time';
import { setupStatus } from './owner';
import { getSalonBySlug, type Salon } from './salon';
import type { Customer } from './tools';

/** The one salon clients book with (Adonis Barbershop in production). */
export const clientSalonSlug = () => process.env.CLIENT_SALON_SLUG || process.env.DEFAULT_SALON_SLUG || 'demo-barber';

export async function clientSalon(): Promise<Salon | null> {
  return getSalonBySlug(clientSalonSlug());
}

export type ClientRow = Customer & { id: string; auth_user_id: string; salon_id: string | null; email?: string };

export async function findClient(email: string): Promise<ClientRow | null> {
  const [c] = await getSql()`select id, auth_user_id, name, phone, salon_id from clients where lower(email) = lower(${email})`;
  return (c as never) ?? null;
}

/** The client's salon: the one they last chatted with (from a salon link), else the default. */
export async function clientSalonFor(client: ClientRow): Promise<Salon | null> {
  if (client.salon_id) {
    const [s] = await getSql()<Salon[]>`select * from salons where id = ${client.salon_id}`;
    if (s) return s;
  }
  return clientSalon();
}

/**
 * Which salon a logged-in client is chatting with: the salon from the link they opened
 * (if it exists), otherwise their saved salon / the default. The choice is remembered.
 */
export async function resolveClientSalon(client: ClientRow, requestedSlug?: string | null): Promise<Salon | null> {
  const requested = requestedSlug ? await getSalonBySlug(requestedSlug) : null;
  const salon = requested ?? (await clientSalonFor(client));
  if (salon && salon.id !== client.salon_id) {
    await getSql()`update clients set salon_id = ${salon.id} where id = ${client.id}`;
  }
  return salon;
}

export type Me =
  | { type: 'owner' | 'staff'; salon: { name: string } }
  | { type: 'pending'; salon: { name: string } }
  | { type: 'client'; name: string; phone: string; salon: { name: string; slug: string; phone: string | null; ready: boolean } | null }
  | { type: 'none' };

export async function whoAmI(email: string): Promise<Me> {
  const sql = getSql();
  const [member] = await sql`
    select m.role, m.status, s.name from salon_members m join salons s on s.id = m.salon_id
    where lower(m.email) = lower(${email})
    order by (m.status = 'active') desc, (m.role = 'owner') desc, m.created_at limit 1`;
  if (member?.status === 'active') return { type: member.role, salon: { name: member.name } };
  const [legacyOwner] = await sql`select name from salons where lower(owner_email) = lower(${email}) limit 1`;
  if (legacyOwner) return { type: 'owner', salon: { name: legacyOwner.name } };
  if (member?.status === 'pending') return { type: 'pending', salon: { name: member.name } };

  const client = await findClient(email);
  if (client) {
    const salon = await clientSalonFor(client);
    let ready = false;
    if (salon) {
      const s = await setupStatus(salon);
      ready = s.services > 0 && s.barbers > 0 && s.hours > 0;
    }
    return {
      type: 'client',
      name: client.name,
      phone: client.phone,
      salon: salon ? { name: salon.name, slug: salon.slug, phone: salon.phone, ready } : null,
    };
  }
  return { type: 'none' };
}

// ── A client's own salons, bookings and account ────────────────────────────────

/** The salons a client has chatted with (newest first), for "Моите салони". */
export async function clientSalons(client: ClientRow): Promise<{ name: string; slug: string }[]> {
  return getSql()<{ name: string; slug: string }[]>`
    select s.name, s.slug from conversations c join salons s on s.id = c.salon_id
    where c.client_id = ${client.id} or (c.channel = 'web' and c.external_id = ${`client-${client.auth_user_id}`})
    group by s.id order by max(c.last_message_at) desc`;
}

/**
 * The client's bookings from now on, at every salon. Bookings made before accounts were
 * linked (no client_id) count when the phone number matches.
 */
export async function clientBookings(client: ClientRow, now = new Date()) {
  const rows = await getSql()`
    select b.code, b.starts_at, b.price, b.status, s.name as salon_name, s.slug, s.timezone, s.currency, st.name as barber,
           coalesce((select string_agg(x.name_bg, ' + ' order by array_position(b.service_ids, x.id))
                     from services x where x.id = any(b.service_ids)), sv.name_bg) as services
    from bookings b join salons s on s.id = b.salon_id join services sv on sv.id = b.service_id
    left join staff st on st.id = b.staff_id
    where (b.client_id = ${client.id} or (b.client_id is null and b.customer_phone = ${client.phone}))
      and b.status = 'confirmed' and b.starts_at > ${now}
    order by b.starts_at limit 20`;
  return rows.map((r) => {
    const l = toLocal(r.starts_at, r.timezone);
    return {
      code: r.code as string, salon: r.salon_name as string, slug: r.slug as string, date: l.date, time: l.time,
      label: dayLabel(l.date, 'bg', toLocal(now, r.timezone).date), services: r.services as string,
      barber: r.barber as string | null, price: Number(r.price), currency: r.currency as string,
    };
  });
}

/** Cancels one of the client's own future bookings (a plain button, no AI needed). */
export async function cancelClientBooking(client: ClientRow, code: string, now = new Date()): Promise<boolean> {
  const rows = await getSql()`
    update bookings set status = 'cancelled', updated_at = now()
    where code = ${code.trim().toUpperCase()} and status = 'confirmed' and starts_at > ${now}
      and (client_id = ${client.id} or (client_id is null and customer_phone = ${client.phone}))
    returning id`;
  if (rows.length) console.log(JSON.stringify({ at: 'client', action: 'cancel', code }));
  return rows.length > 0;
}

/**
 * Deletes a client's account: future bookings are cancelled, their chats are deleted, past
 * bookings keep only the name (no phone), and the login is removed.
 */
export async function deleteClientAccount(client: ClientRow, now = new Date()) {
  const sql = getSql();
  await sql.begin(async (tx) => {
    const mine = tx`(client_id = ${client.id} or (client_id is null and customer_phone = ${client.phone}))`;
    await tx`update bookings set status = 'cancelled', updated_at = now() where ${mine} and status = 'confirmed' and starts_at > ${now}`;
    await tx`update bookings set customer_phone = '', client_id = null where ${mine}`;
    await tx`delete from conversations where client_id = ${client.id} or (channel = 'web' and external_id = ${`client-${client.auth_user_id}`})`;
    await tx`delete from clients where id = ${client.id}`;
    await tx`select private.delete_login(${client.auth_user_id})`;
  });
  console.log(JSON.stringify({ at: 'client', action: 'delete_account' }));
}
