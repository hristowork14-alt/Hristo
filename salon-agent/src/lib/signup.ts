// Self sign-up from the login page.
//  * Owners: create a login AND a new, empty salon they own.
//  * Staff:  create a login and ask to join a salon by its join code; the owner approves.
// No confirmation emails (Supabase's built-in mailer only reaches its own org members),
// so abuse is limited by rate limits and by owner approval for staff.
import { z } from 'zod';
import { getSql, type Sql } from './db';
import { isValidEmail, toE164 } from './validate';

const HOUR = 3600_000;
// Limits count real attempts (the form was valid) per network and per email, and accounts
// actually created. A typo in a join code or a taken email doesn't use up the account quota.
export const LIMITS = {
  accountsPerIpPerHour: 10,
  attemptsPerIpPerHour: 30,
  attemptsPerEmailPerHour: 5,
  accountsPerDay: 300, // everyone together: a brake on scripted abuse
};
const MAX_PENDING_PER_SALON = 20;

export type SignupResult =
  | { ok: true; salonSlug?: string; salonName?: string; pending?: boolean }
  | { ok: false; error: string; status: number; retryAfterMin?: number };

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

/**
 * Whether another sign-up may be tried now. Returns the minutes to wait when not.
 * An unknown IP (no client-IP header) is not one shared bucket: only the per-email and daily
 * limits apply then.
 */
async function checkLimits(sql: Sql, ip: string, email: string, now: Date): Promise<SignupResult | null> {
  const hourAgo = new Date(now.getTime() - HOUR);
  const knownIp = ip !== 'unknown';
  const [r] = await sql`
    select
      (select count(*)::int from signup_attempts where ${knownIp} and ip = ${ip} and ok and created_at > ${hourAgo}) as "ipAccounts",
      (select count(*)::int from signup_attempts where ${knownIp} and ip = ${ip} and created_at > ${hourAgo}) as "ipAttempts",
      (select count(*)::int from signup_attempts where email = ${email} and created_at > ${hourAgo}) as "emailAttempts",
      (select count(*)::int from signup_attempts where ok and created_at > ${new Date(now.getTime() - 24 * HOUR)}) as "dayAccounts",
      (select min(created_at) from signup_attempts where ${knownIp} and ip = ${ip} and created_at > ${hourAgo}) as "oldestIp",
      (select min(created_at) from signup_attempts where email = ${email} and created_at > ${hourAgo}) as "oldestEmail"`;
  const wait = (oldest: Date | null) => Math.max(1, Math.ceil(((oldest ? new Date(oldest).getTime() : now.getTime()) + HOUR - now.getTime()) / 60_000));
  const blocked = (retryAfterMin: number): SignupResult => ({ ok: false, error: 'too_many_attempts', status: 429, retryAfterMin });
  if (r.ipAccounts >= LIMITS.accountsPerIpPerHour || r.ipAttempts >= LIMITS.attemptsPerIpPerHour) return blocked(wait(r.oldestIp));
  if (r.emailAttempts >= LIMITS.attemptsPerEmailPerHour) return blocked(wait(r.oldestEmail));
  if (r.dayAccounts >= LIMITS.accountsPerDay) return blocked(60);
  if (!knownIp) console.warn(JSON.stringify({ at: 'signup', warning: 'no client IP header; per-IP limit skipped' }));
  return null;
}

/** Records how an attempt ended (ok = an account was created). */
async function record(sql: Sql, ip: string, kind: string, email: string, result: SignupResult, now: Date): Promise<SignupResult> {
  await sql`insert into signup_attempts (ip, kind, email, ok, created_at) values (${ip}, ${kind}, ${email}, ${result.ok}, ${now})`;
  return result;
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
  const limited = await checkLimits(sql, ip, input.email, now);
  if (limited) return limited;
  return record(sql, ip, 'owner', input.email, await sql.begin(async (tx) => {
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
  }), now);
}

/** New staff member: login + pending request to join the salon with this code. */
export async function requestStaffAccess(input: z.infer<typeof StaffInput>, ip: string, now = new Date()): Promise<SignupResult> {
  const sql = getSql();
  const limited = await checkLimits(sql, ip, input.email, now);
  if (limited) return limited;
  const done = (r: SignupResult) => record(sql, ip, 'staff', input.email, r, now);
  const [salon] = await sql`select id, name from salons where join_code = ${input.joinCode}`;
  if (!salon) return done({ ok: false, error: 'bad_join_code', status: 404 });
  const [{ pending }] = await sql`select count(*)::int as pending from salon_members where salon_id = ${salon.id} and status = 'pending'`;
  if (pending >= MAX_PENDING_PER_SALON) return done({ ok: false, error: 'too_many_pending', status: 429 });
  return done(await sql.begin(async (tx) => {
    const [{ uid }] = await tx`select private.create_login(${input.email}, ${input.password}) as uid`;
    if (!uid) return { ok: false, error: 'email_taken', status: 409 } as SignupResult;
    await tx`insert into salon_members (salon_id, email, role, status, auth_user_id, managed)
             values (${salon.id}, ${input.email}, 'staff', 'pending', ${uid}, true)`;
    console.log(JSON.stringify({ at: 'signup', kind: 'staff', salon: salon.id }));
    return { ok: true, pending: true, salonName: salon.name } as SignupResult;
  }));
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

/** The visitor's IP: Cloudflare's header, Netlify's, then the usual proxy header. */
export function clientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown'
  );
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
  const limited = await checkLimits(sql, ip, input.email, now);
  if (limited) return limited;
  const [salon] = input.salon ? await sql`select id from salons where slug = ${input.salon}` : [];
  return record(sql, ip, 'client', input.email, await sql.begin(async (tx) => {
    const [{ uid }] = await tx`select private.create_login(${input.email}, ${input.password}) as uid`;
    if (!uid) return { ok: false, error: 'email_taken', status: 409 } as SignupResult;
    await tx`insert into clients (auth_user_id, email, name, phone, salon_id)
             values (${uid}, ${input.email}, ${input.name}, ${phone}, ${salon?.id ?? null})`;
    console.log(JSON.stringify({ at: 'signup', kind: 'client' }));
    return { ok: true } as SignupResult;
  }), now);
}
