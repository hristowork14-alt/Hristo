// Staff logins: the owner creates them from the dashboard; staff get limited access.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GET as overviewGET } from '../src/app/api/owner/overview/route';
import { PUT as servicesPUT } from '../src/app/api/owner/services/route';
import { GET as teamGET, POST as teamPOST } from '../src/app/api/owner/team/route';
import { setVerifier } from '../src/lib/auth';
import { temporaryPassword } from '../src/lib/team';
import { resetDb } from './helpers';

let env: Awaited<ReturnType<typeof resetDb>>;
// Fake Supabase session check: the token IS the email (tests only).
beforeEach(async () => {
  env = await resetDb();
  await env.sql`insert into salon_members (salon_id, email, role) values (${env.salon.id}, 'owner@example.com', 'owner')`;
  setVerifier(async (t) => (t.includes('@') ? { id: t, email: t } : null));
});
afterEach(() => setVerifier(null));

const call = (fn: (r: Request) => Promise<Response>, as: string, body?: unknown) =>
  fn(new Request('http://x/api/owner/team', {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${as}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  }));

/** Does this password open the login? (checks the bcrypt hash like Supabase does) */
async function passwordWorks(email: string, password: string) {
  const [r] = await env.sql`select encrypted_password = extensions.crypt(${password}, encrypted_password) as ok
                            from auth.users where email = ${email}`;
  return !!r?.ok;
}

describe('temporary passwords', () => {
  it('are easy to read: no 0/o/1/l/i', () => {
    for (let i = 0; i < 50; i++) expect(temporaryPassword()).toMatch(/^[a-hj-km-np-z2-9]{4}-[a-hj-km-np-z2-9]{4}-[a-hj-km-np-z2-9]{4}$/);
  });
});

describe('team management', () => {
  it('owner adds a staff member: a confirmed login is created and its password shown once', async () => {
    const res = await call(teamPOST, 'owner@example.com', { action: 'add', email: '  Maria@Example.com ' });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.member).toMatchObject({ email: 'maria@example.com', role: 'staff', managed: true });
    expect(await passwordWorks('maria@example.com', body.temporary_password)).toBe(true);
    const [u] = await env.sql`select email_confirmed_at is not null as confirmed from auth.users where email = 'maria@example.com'`;
    expect(u.confirmed).toBe(true);
    // The list never contains passwords.
    const list = await (await call(teamGET, 'owner@example.com')).json();
    expect(JSON.stringify(list)).not.toContain(body.temporary_password);
    expect(list.members.map((m: { email: string }) => m.email)).toEqual(['owner@example.com', 'maria@example.com']);
    // Adding twice is refused.
    expect((await call(teamPOST, 'owner@example.com', { action: 'add', email: 'maria@example.com' })).status).toBe(409);
  });

  it('staff can open bookings but not services or the team', async () => {
    await call(teamPOST, 'owner@example.com', { action: 'add', email: 'maria@example.com' });
    const ov = await overviewGET(new Request('http://x/api/owner/overview', { headers: { authorization: 'Bearer maria@example.com' } }));
    expect(ov.status).toBe(200);
    expect((await ov.json()).me).toEqual({ email: 'maria@example.com', role: 'staff' });
    const put = await servicesPUT(new Request('http://x', { method: 'PUT', headers: { authorization: 'Bearer maria@example.com' }, body: JSON.stringify({ services: [] }) }));
    expect(put.status).toBe(403);
    expect((await call(teamGET, 'maria@example.com')).status).toBe(403);
    expect((await call(teamPOST, 'maria@example.com', { action: 'add', email: 'x@example.com' })).status).toBe(403);
  });

  it('an email that already has a login keeps its own password and cannot be reset by the owner', async () => {
    await env.sql`select private.create_login('boss@other-salon.com', 'their-own-password')`;
    const added = await (await call(teamPOST, 'owner@example.com', { action: 'add', email: 'boss@other-salon.com' })).json();
    expect(added).toMatchObject({ existing_account: true, member: { managed: false } });
    expect(added.temporary_password).toBeUndefined();
    const reset = await call(teamPOST, 'owner@example.com', { action: 'reset', id: added.member.id });
    expect(reset.status).toBe(403);
    expect(await passwordWorks('boss@other-salon.com', 'their-own-password')).toBe(true);
  });

  it('reset gives a new password; remove revokes access and disables the login', async () => {
    const { member, temporary_password: first } = await (await call(teamPOST, 'owner@example.com', { action: 'add', email: 'ivo@example.com' })).json();
    const reset = await (await call(teamPOST, 'owner@example.com', { action: 'reset', id: member.id })).json();
    expect(await passwordWorks('ivo@example.com', first)).toBe(false);
    expect(await passwordWorks('ivo@example.com', reset.temporary_password)).toBe(true);

    await call(teamPOST, 'owner@example.com', { action: 'remove', id: member.id });
    expect(await passwordWorks('ivo@example.com', reset.temporary_password)).toBe(false);
    const ov = await overviewGET(new Request('http://x', { headers: { authorization: 'Bearer ivo@example.com' } }));
    expect(ov.status).toBe(403);
  });

  it('the owner cannot be removed or reset, and other salons are out of reach', async () => {
    const [owner] = await env.sql`select id from salon_members where role = 'owner'`;
    expect((await call(teamPOST, 'owner@example.com', { action: 'remove', id: owner.id })).status).toBe(403);
    expect((await call(teamPOST, 'owner@example.com', { action: 'reset', id: owner.id })).status).toBe(403);
    expect((await call(teamPOST, 'owner@example.com', { action: 'remove', id: '00000000-0000-0000-0000-000000000000' })).status).toBe(404);
  });
});
