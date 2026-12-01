// Self sign-up from the login page.
//  * Owners: create a login AND a new, empty salon they own.
//  * Staff:  create a login and ask to join a salon by its join code; the owner approves.
// No confirmation emails (Supabase's built-in mailer only reaches its own org members),
// so abuse is limited by rate limits and by owner approval for staff.
import { z } from 'zod';
import { getSql, type Sql } from './db';
import { isValidEmail, toE164 } from './validate';

const HOUR = 3600_000;
const PER_IP_PER_HOUR = 5;
const ALL_PER_DAY = 50;
const MAX_PENDING_PER_SALON = 20;

export type SignupResult =
  | { ok: true; salonSlug?: string; salonName?: string; pending?: boolean }
  | { ok: false; error: string; status: number };

const password = z.string().min(10, 'password_too_short').max(72);
const email = z.string().trim().toLowerCase().email().max(200);

export const OwnerInput = z.object({
  kind: z.literal('owner'),
  email,
  password,
  salonName: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(40).optional().default(''),
});
export const StaffInput = z.object({
  kind: z.literal('staff'),
  email,
  password,
  joinCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/),
});
export const JoinInput = z.object({ joinCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/) });

/** Records the attempt and says whether it's allowed. */
async function rateLimit(sql: Sql, ip: string, kind: string, now: Date): Promise<boolean> {
  const [{ ipCount, allCount }] = await sql`
    select
      (select count(*)::int from signup_attempts where ip = ${ip} and created_at > ${new Date(now.getTime() - HOUR)}) as "ipCount",
      (select count(*)::int from signup_attempts where created_at > ${new Date(now.getTime() - 24 * HOUR)}) as "allCount"`;
  await sql`insert into signup_attempts (ip, kind, created_at) values (${ip}, ${kind}, ${now})`;
  return ipCount < PER_IP_PER_HOUR && allCount < ALL_PER_DAY;
}

// Bulgarian -> Latin for URL slugs ("Барбър Студио" -> "barbar-studio").
const BG: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sht', ъ: 'a', ь: 'y', ю: 'yu', я: 'ya',
};
export function slugify(name: string): string {
  const latin = name.toLowerCase().split('').map((c) => BG[c] ?? c).join('');
  const base = latin.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'salon';
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}

/** New owner: login + salon (default Mon-Fri 9-18, Sat 10-14; services and barbers added in the dashboard). */
export async function createOwnerSignup(input: z.infer<typeof OwnerInput>, ip: string, now = new Date()): Promise<SignupResult> {
  const sql = getSql();
  if (!(await rateLimit(sql, ip, 'owner', now))) return { ok: false, error: 'too_many_attempts', status: 429 };
  return sql.begin(async (tx) => {
    const [{ uid }] = await tx`select private.create_login(${input.email}, ${input.password}) as uid`;
    if (!uid) return { ok: false, error: 'email_taken', status: 409 } as SignupResult;
    const slug = slugify(input.salonName);
    const [salon] = await tx`
      insert into salons (slug, name, phone, owner_email) values (${slug}, ${input.salonName}, ${input.phone || null}, ${input.email})
      returning id, slug, name`;
    await tx`insert into salon_members (salon_id, email, role, status, auth_user_id, managed)
             values (${salon.id}, ${input.email}, 'owner', 'active', ${uid}, false)`;
    for (const [day, open, close] of [[1, '09:00', '18:00'], [2, '09:00', '18:00'], [3, '09:00', '18:00'], [4, '09:00', '18:00'], [5, '09:00', '18:00'], [6, '10:00', '14:00']] as const) {
      await tx`insert into working_hours (salon_id, weekday, open_time, close_time) values (${salon.id}, ${day}, ${open}, ${close})`;
    }
    console.log(JSON.stringify({ at: 'signup', kind: 'owner', salon: salon.id }));
    return { ok: true, salonSlug: salon.slug, salonName: salon.name } as SignupResult;
  });
}

/** New staff member: login + pending request to join the salon with this code. */
export async function requestStaffAccess(input: z.infer<typeof StaffInput>, ip: string, now = new Date()): Promise<SignupResult> {
  const sql = getSql();
  if (!(await rateLimit(sql, ip, 'staff', now))) return { ok: false, error: 'too_many_attempts', status: 429 };
  const [salon] = await sql`select id, name from salons where join_code = ${input.joinCode}`;
  if (!salon) return { ok: false, error: 'bad_join_code', status: 404 };
  const [{ pending }] = await sql`select count(*)::int as pending from salon_members where salon_id = ${salon.id} and status = 'pending'`;
  if (pending >= MAX_PENDING_PER_SALON) return { ok: false, error: 'too_many_pending', status: 429 };
  return sql.begin(async (tx) => {
    const [{ uid }] = await tx`select private.create_login(${input.email}, ${input.password}) as uid`;
    if (!uid) return { ok: false, error: 'email_taken', status: 409 } as SignupResult;
    await tx`insert into salon_members (salon_id, email, role, status, auth_user_id, managed)
             values (${salon.id}, ${input.email}, 'staff', 'pending', ${uid}, true)`;
    console.log(JSON.stringify({ at: 'signup', kind: 'staff', salon: salon.id }));
    return { ok: true, pending: true, salonName: salon.name } as SignupResult;
  });
}

/** Someone who already has a login (but no salon) asks to join one. */
export async function requestAccessForUser(userEmail: string, joinCode: string): Promise<SignupResult> {
  const sql = getSql();
  const [salon] = await sql`select id, name from salons where join_code = ${joinCode}`;
  if (!salon) return { ok: false, error: 'bad_join_code', status: 404 };
  const [exists] = await sql`select 1 from salon_members where salon_id = ${salon.id} and lower(email) = lower(${userEmail})`;
  if (exists) return { ok: true, pending: true, salonName: salon.name };
  const [{ pending }] = await sql`select count(*)::int as pending from salon_members where salon_id = ${salon.id} and status = 'pending'`;
  if (pending >= MAX_PENDING_PER_SALON) return { ok: false, error: 'too_many_pending', status: 429 };
  await sql`insert into salon_members (salon_id, email, role, status, managed)
            values (${salon.id}, ${userEmail.toLowerCase()}, 'staff', 'pending', false)`;
  return { ok: true, pending: true, salonName: salon.name };
}

/** Client IP on Netlify (falls back to the usual proxy header). */
export function clientIp(req: Request): string {
  return req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}

// ── Clients (customers) ────────────────────────────────────────────────────────

export const ClientInput = z.object({
  kind: z.literal('client'),
  // Email and phone are checked in createClientSignup, so each gets its own clear error.
  email: z.string().trim().toLowerCase().max(200),
  password,
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(1).max(30),
  country: z.string().trim().toUpperCase().length(2).optional().default('BG'),
  salon: z.string().trim().max(80).optional(), // slug of the salon whose link they came from
});

/** New client: login + client profile (name, phone) the booking agent uses. */
export async function createClientSignup(input: z.infer<typeof ClientInput>, ip: string, now = new Date()): Promise<SignupResult> {
  if (!isValidEmail(input.email)) return { ok: false, error: 'invalid_email', status: 400 };
  const phone = toE164(input.phone, input.country);
  if (!phone) return { ok: false, error: 'invalid_phone', status: 400 };
  const sql = getSql();
  if (!(await rateLimit(sql, ip, 'client', now))) return { ok: false, error: 'too_many_attempts', status: 429 };
  const [salon] = input.salon ? await sql`select id from salons where slug = ${input.salon}` : [];
  return sql.begin(async (tx) => {
    const [{ uid }] = await tx`select private.create_login(${input.email}, ${input.password}) as uid`;
    if (!uid) return { ok: false, error: 'email_taken', status: 409 } as SignupResult;
    await tx`insert into clients (auth_user_id, email, name, phone, salon_id)
             values (${uid}, ${input.email}, ${input.name}, ${phone}, ${salon?.id ?? null})`;
    console.log(JSON.stringify({ at: 'signup', kind: 'client' }));
    return { ok: true } as SignupResult;
  });
}
