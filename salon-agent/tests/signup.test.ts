// Self sign-up: new owners get their own salon; staff ask to join with a code.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POST as signupPOST } from '../src/app/api/signup/route';
import { POST as joinPOST } from '../src/app/api/owner/join/route';
import { GET as overviewGET } from '../src/app/api/owner/overview/route';
import { GET as servicesGET } from '../src/app/api/owner/services/route';
import { GET as barbersGET, PUT as barbersPUT } from '../src/app/api/owner/barbers/route';
import { GET as teamGET, POST as teamPOST } from '../src/app/api/owner/team/route';
import { setVerifier } from '../src/lib/auth';
import { slugify } from '../src/lib/signup';
import { resetDb } from './helpers';

let env: Awaited<ReturnType<typeof resetDb>>;
let ipCounter = 0;
beforeEach(async () => {
  env = await resetDb();
  await env.sql`insert into salon_members (salon_id, email, role) values (${env.salon.id}, 'owner@example.com', 'owner')`;
  // Fake Supabase session check: the token IS the email (tests only).
  setVerifier(async (t) => (t.includes('@') ? { id: t, email: t } : null));
});
afterEach(() => setVerifier(null));

const signup = (body: object, ip = `10.0.0.${++ipCounter}`) =>
  signupPOST(new Request('http://x/api/signup', { method: 'POST', headers: { 'x-nf-client-connection-ip': ip }, body: JSON.stringify(body) }));
const as = (email: string, method = 'GET', body?: object) =>
  new Request('http://x', { method, headers: { authorization: `Bearer ${email}` }, body: body ? JSON.stringify(body) : undefined });
async function passwordWorks(email: string, password: string) {
  const [r] = await env.sql`select encrypted_password = extensions.crypt(${password}, encrypted_password) as ok from auth.users where email = ${email}`;
  return !!r?.ok;
}
const joinCode = async () => (await env.sql`select join_code from salons where id = ${env.salon.id}`)[0].join_code as string;

describe('owner sign-up', () => {
  it('creates a login and a new empty salon with default hours; the owner sees only their salon', async () => {
    const res = await signup({ kind: 'owner', email: 'New@Owner.com', password: 'a-good-password', salonName: 'Салон Красота', phone: '0888 111 222' });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.salonSlug).toMatch(/^salon-krasota-[a-z0-9]{4}$/);
    expect(await passwordWorks('new@owner.com', 'a-good-password')).toBe(true);

    const ov = await (await overviewGET(as('new@owner.com'))).json();
    expect(ov.salon.name).toBe('Салон Красота');
    expect(ov.me.role).toBe('owner');
    expect(ov.setup).toEqual({ services: 0, barbers: 0, hours: 6 });
    expect((await (await servicesGET(as('new@owner.com'))).json()).services).toEqual([]); // not the demo salon's
  });

  it('refuses a taken email, a short password and too many accounts from one IP', async () => {
    expect((await signup({ kind: 'owner', email: 'owner@example.com', password: 'x', salonName: 'A Salon' })).status).toBe(400);
    await env.sql`select private.create_login('taken@example.com', 'whatever-password')`;
    const taken = await signup({ kind: 'owner', email: 'taken@example.com', password: 'a-good-password', salonName: 'A Salon' });
    expect(taken.status).toBe(409);
    expect((await taken.json()).error).toBe('email_taken');
    // 10 new accounts per hour per IP; the 11th is refused.
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await signup({ kind: 'owner', email: `spam${i}@example.com`, password: 'a-good-password', salonName: 'Spam' }, '6.6.6.6')).status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('a new owner can add barbers, which the booking tools then use', async () => {
    await signup({ kind: 'owner', email: 'b@owner.com', password: 'a-good-password', salonName: 'Barber B' });
    const put = await barbersPUT(as('b@owner.com', 'PUT', { barbers: [{ name: 'Стефан', active: true }] }));
    expect((await put.json()).barbers.map((b: { name: string }) => b.name)).toEqual(['Стефан']);
    expect((await (await overviewGET(as('b@owner.com'))).json()).setup.barbers).toBe(1);
    // Staff of another salon can't touch them.
    expect((await barbersPUT(as('owner@example.com', 'PUT', { barbers: [] }))).status).toBe(200); // own salon only
    expect((await (await barbersGET(as('b@owner.com'))).json()).barbers).toHaveLength(1);
  });

  it('slugs are URL-safe and unique-ish', () => {
    expect(slugify('Барбър Студио Витоша!')).toMatch(/^barbar-studio-vitosha-[a-z0-9]{4}$/);
    expect(slugify('***')).toMatch(/^salon-[a-z0-9]{4}$/);
  });
});

describe('staff join requests', () => {
  it('pending until the owner approves; then staff access', async () => {
    const code = await joinCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    const res = await signup({ kind: 'staff', email: 'maria@example.com', password: 'maria-password', joinCode: code.toLowerCase() });
    expect(await res.json()).toMatchObject({ ok: true, pending: true, salonName: 'Барбър Студио Витоша' });

    const before = await overviewGET(as('maria@example.com'));
    expect(before.status).toBe(403);
    expect(await before.json()).toMatchObject({ error: 'pending_approval', salon: 'Барбър Студио Витоша' });

    const team = await (await teamGET(as('owner@example.com'))).json();
    const req = team.members.find((m: { email: string }) => m.email === 'maria@example.com');
    expect(req.status).toBe('pending');
    await teamPOST(as('owner@example.com', 'POST', { action: 'approve', id: req.id }));

    const after = await (await overviewGET(as('maria@example.com'))).json();
    expect(after.me).toEqual({ email: 'maria@example.com', role: 'staff' });
  });

  it('a wrong code is refused; a rejected request disables the login', async () => {
    expect((await signup({ kind: 'staff', email: 'x@example.com', password: 'x-password-1', joinCode: 'ZZZZZZ' })).status).toBe(404);
    await signup({ kind: 'staff', email: 'ivan@example.com', password: 'ivan-password', joinCode: await joinCode() });
    const team = await (await teamGET(as('owner@example.com'))).json();
    const req = team.members.find((m: { email: string }) => m.email === 'ivan@example.com');
    await teamPOST(as('owner@example.com', 'POST', { action: 'reject', id: req.id }));
    expect(await passwordWorks('ivan@example.com', 'ivan-password')).toBe(false);
    expect((await overviewGET(as('ivan@example.com'))).status).toBe(403);
  });

  it('the owner can issue a new code; the old one stops working', async () => {
    const old = await joinCode();
    const res = await (await teamPOST(as('owner@example.com', 'POST', { action: 'regenerate_code' }))).json();
    expect(res.join_code).not.toBe(old);
    expect((await signup({ kind: 'staff', email: 'late@example.com', password: 'late-password', joinCode: old })).status).toBe(404);
  });

  it('someone who already has a login asks to join from the dashboard', async () => {
    await env.sql`select private.create_login('existing@example.com', 'their-password')`;
    const res = await joinPOST(as('existing@example.com', 'POST', { joinCode: await joinCode() }));
    expect(await res.json()).toMatchObject({ ok: true, pending: true });
    expect((await (await overviewGET(as('existing@example.com'))).json()).error).toBe('pending_approval');
    expect((await joinPOST(new Request('http://x', { method: 'POST', body: '{}' }))).status).toBe(401);
  });
});

describe('sign-up limits (live problem: a barber blocked after normal testing)', () => {
  const cf = (body: object, ip: string | null) =>
    signupPOST(new Request('http://x/api/signup', { method: 'POST', headers: ip ? { 'cf-connecting-ip': ip } : {}, body: JSON.stringify(body) }));
  const owner = (n: number) => ({ kind: 'owner', email: `o${n}@example.com`, password: 'a-good-password', salonName: `Салон ${n}` });

  it('owner + clients + wrong join codes from one network: the barber can still sign up', async () => {
    const ip = '203.0.113.7';
    expect((await cf(owner(1), ip)).status).toBe(200);
    for (let i = 0; i < 3; i++) {
      expect((await cf({ kind: 'client', email: `c${i}@example.com`, password: 'a-good-password', name: 'Иван', phone: '0888123456' }, ip)).status).toBe(200);
    }
    for (let i = 0; i < 4; i++) expect((await cf({ kind: 'staff', email: 'barber@example.com', password: 'a-good-password', joinCode: 'ZZZZZZ' }, ip)).status).toBe(404);
    const ok = await cf({ kind: 'staff', email: 'barber@example.com', password: 'a-good-password', joinCode: await joinCode() }, ip);
    expect(ok.status).toBe(200);
  });

  it('the 11th account from one network within an hour waits, and is told how long', async () => {
    for (let i = 0; i < 10; i++) expect((await cf(owner(i), '198.51.100.1')).status).toBe(200);
    const res = await cf(owner(99), '198.51.100.1');
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toBe('too_many_attempts');
    expect(body.retry_after_min).toBeGreaterThan(50);
    expect((await cf(owner(100), '198.51.100.2')).status).toBe(200); // another network is fine
  });

  it('no IP header is not one shared bucket for everybody', async () => {
    for (let i = 0; i < 12; i++) expect((await cf(owner(i), null)).status).toBe(200);
  });

  it('one email can be tried 5 times an hour', async () => {
    for (let i = 0; i < 5; i++) await cf({ kind: 'staff', email: 'x@example.com', password: 'a-good-password', joinCode: 'ZZZZZZ' }, `192.0.2.${i}`);
    expect((await cf({ kind: 'staff', email: 'x@example.com', password: 'a-good-password', joinCode: 'ZZZZZZ' }, '192.0.2.99')).status).toBe(429);
  });
});
