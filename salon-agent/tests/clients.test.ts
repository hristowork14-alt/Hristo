// Client accounts: sign-up, /api/me routing, and a chat that already knows who the client is.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POST as signupPOST } from '../src/app/api/signup/route';
import { GET as meGET } from '../src/app/api/me/route';
import { POST as chatPOST } from '../src/app/api/chat/route';
import { handleChat, setDefaultModel } from '../src/lib/agent';
import { setVerifier } from '../src/lib/auth';
import { lastToolResults, NOW, resetDb, scriptedModel } from './helpers';

let env: Awaited<ReturnType<typeof resetDb>>;
let ip = 0;
beforeEach(async () => {
  env = await resetDb();
  await env.sql`insert into salon_members (salon_id, email, role) values (${env.salon.id}, 'owner@example.com', 'owner')`;
  setVerifier(async (t) => (t.includes('@') ? { id: t, email: t } : null)); // token = email (tests only)
});
afterEach(() => {
  setVerifier(null);
  setDefaultModel(null);
});

const signup = (body: object) =>
  signupPOST(new Request('http://x', { method: 'POST', headers: { 'x-nf-client-connection-ip': `10.1.0.${++ip}` }, body: JSON.stringify(body) }));
const me = async (email: string) => (await meGET(new Request('http://x', { headers: { authorization: `Bearer ${email}` } }))).json();

describe('client sign-up and /api/me', () => {
  it('stores a normalised phone; a bad phone is refused', async () => {
    const ok = await signup({ kind: 'client', name: 'Петър Петров', phone: '0888 123 456', email: 'Petar@Mail.bg', password: 'petar-password' });
    expect(ok.status).toBe(200);
    const [c] = await env.sql`select name, phone, email from clients`;
    expect(c).toEqual({ name: 'Петър Петров', phone: '+359888123456', email: 'petar@mail.bg' });
    const bad = await signup({ kind: 'client', name: 'Ана', phone: 'не знам', email: 'ana@mail.bg', password: 'ana-password-1' });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toBe('invalid_phone');
  });

  it('tells the app what each account is', async () => {
    await signup({ kind: 'client', name: 'Петър', phone: '0888123456', email: 'petar@mail.bg', password: 'petar-password' });
    const client = await me('petar@mail.bg');
    expect(client).toMatchObject({ type: 'client', name: 'Петър', phone: '+359888123456', salon: { slug: 'demo-barber', ready: true } });
    expect(await me('owner@example.com')).toMatchObject({ type: 'owner', salon: { name: 'Барбър Студио Витоша' } });
    await env.sql`insert into salon_members (salon_id, email, role, status) values (${env.salon.id}, 'new@barber.bg', 'staff', 'pending')`;
    expect(await me('new@barber.bg')).toMatchObject({ type: 'pending' });
    expect(await me('nobody@example.com')).toMatchObject({ type: 'none' });
  });

  it('a salon without services or barbers reports ready=false (the chat is still offered)', async () => {
    await signup({ kind: 'client', name: 'Петър', phone: '0888123456', email: 'petar@mail.bg', password: 'petar-password' });
    await env.sql`update services set active = false`;
    expect((await me('petar@mail.bg')).salon.ready).toBe(false);
  });
});

describe('chat with a logged-in client', () => {
  it('the agent gets name + phone; booking needs neither in the tool call', async () => {
    await signup({ kind: 'client', name: 'Петър Петров', phone: '0888 123 456', email: 'petar@mail.bg', password: 'petar-password' });
    const fake = scriptedModel([
      { tools: [{ name: 'book_appointment', input: { service: env.svc('Мъжко подстригване').id, slot: '2026-11-17 15:00' } }] },
      (req) => ({ text: `Да ви запиша ли? ${lastToolResults(req)[0].data.needs_confirmation}` }),
      { tools: [{ name: 'book_appointment', input: { service: env.svc('Мъжко подстригване').id, slot: '2026-11-17 15:00' } }] },
      { text: 'ok' },
    ]);
    const [client] = await env.sql`select id, auth_user_id, name, phone from clients`;
    const say = (text: string) => handleChat({
      salonId: env.salon.id, channel: 'web', externalId: `client-${client.auth_user_id}`, text, now: NOW,
      model: fake.model, customer: { name: client.name, phone: client.phone }, clientId: client.id,
    });
    expect((await say('Утре в 15')).reply).toMatch(/^Да ви запиша ли за Мъжко подстригване/);
    const out = await say('да');
    expect(out.reply).toMatch(/^Готово, Петър! .* Код на резервацията: [A-Z2-9]{6}\./);
    expect(fake.requests[0].system).toContain('Name: Петър Петров');
    expect(fake.requests[0].system).toContain('Phone: +359888123456');
    const [b] = await env.sql`select customer_name, customer_phone, client_id from bookings`;
    expect(b).toEqual({ customer_name: 'Петър Петров', customer_phone: '+359888123456', client_id: client.id });
  });

  it('POST /api/chat with a client token uses the client conversation and details', async () => {
    await signup({ kind: 'client', name: 'Петър', phone: '0888123456', email: 'petar@mail.bg', password: 'petar-password' });
    const fake = scriptedModel([{ text: 'Здравейте, Петър!' }]);
    setDefaultModel(fake.model);
    const res = await chatPOST(new Request('http://x/api/chat', {
      method: 'POST',
      headers: { authorization: 'Bearer petar@mail.bg' },
      body: JSON.stringify({ session_id: 'browser-session-1', message: 'Здравейте', salon: 'some-other-salon' }),
    }));
    expect((await res.json()).reply).toBe('Здравейте, Петър!');
    const [conv] = await env.sql`select c.external_id, c.customer_phone, s.slug from conversations c join salons s on s.id = c.salon_id`;
    expect(conv.external_id).toMatch(/^client-/);
    expect(conv.customer_phone).toBe('+359888123456');
    expect(conv.slug).toBe('demo-barber'); // unknown salon in the link -> the client's default salon
  });

  it('an anonymous chat still has to give a name and phone', async () => {
    const fake = scriptedModel([
      { tools: [{ name: 'book_appointment', input: { service: env.svc('Мъжко подстригване').id, slot: '2026-11-17 15:00' } }] },
      (req) => {
        expect(lastToolResults(req)[0].data.error).toBe('missing_name_or_phone');
        return { text: 'Как се казвате и какъв е телефонът ви?' };
      },
    ]);
    await handleChat({ salonId: env.salon.id, channel: 'web', externalId: 'anon-12345', text: 'Утре в 15', now: NOW, model: fake.model });
    const [{ n }] = await env.sql`select count(*)::int as n from bookings`;
    expect(n).toBe(0);
  });
});

describe('client registration validation', () => {
  const base = { kind: 'client', name: 'Иван Иванов', password: 'ivan-password' };
  const err = async (body: object) => (await (await signup({ ...base, ...body })).json()).error;

  it('phone must be valid for the chosen country (dial code selector)', async () => {
    expect(await err({ email: 'a1@abv.bg', phone: '0888 123 456', country: 'BG' })).toBeUndefined();
    expect(await err({ email: 'a2@abv.bg', phone: '691 234 5678', country: 'GR' })).toBeUndefined();
    expect(await err({ email: 'a3@abv.bg', phone: '123', country: 'BG' })).toBe('invalid_phone');
    expect(await err({ email: 'a4@abv.bg', phone: '0888 12', country: 'BG' })).toBe('invalid_phone'); // too short
    expect(await err({ email: 'a5@abv.bg', phone: '+30 691 234 5678', country: 'BG' })).toBe('invalid_phone'); // Greek number, Bulgaria chosen
    const phones = (await env.sql`select phone from clients order by created_at`).map((r) => r.phone);
    expect(phones).toEqual(['+359888123456', '+306912345678']);
  });

  it('email must be a real address; gmail.com and abv.bg are accepted', async () => {
    expect(await err({ email: 'ivan@abv.bg', phone: '0888111222' })).toBeUndefined();
    expect(await err({ email: 'ivan@gmail.com', phone: '0888111223' })).toBeUndefined();
    for (const bad of ['ivan@abv', 'ivan.abv.bg', 'ivan@ abv.bg', '@abv.bg', 'ivan@abv.b']) {
      expect(await err({ email: bad, phone: '0888111224' })).toBe('invalid_email');
    }
  });

  it('registering from a salon link remembers that salon', async () => {
    const [other] = await env.sql`insert into salons (slug, name) values ('beni-test', 'Beni Test') returning id`;
    await signup({ ...base, email: 'link@abv.bg', phone: '0888111225', salon: 'beni-test' });
    expect((await me('link@abv.bg')).salon).toMatchObject({ slug: 'beni-test', name: 'Beni Test' });
    void other;
  });
});

describe('logged-in client chats with the salon from the link', () => {
  it('opening another salon’s chat link switches the client to that salon and remembers it', async () => {
    await env.sql`insert into salons (slug, name) values ('beni-test', 'Beni Test')`;
    await signup({ kind: 'client', name: 'Петър', phone: '0888123456', email: 'petar@mail.bg', password: 'petar-password' });
    expect((await me('petar@mail.bg')).salon.slug).toBe('demo-barber'); // default (CLIENT_SALON_SLUG)
    setDefaultModel(scriptedModel([{ text: 'Здравейте от Beni!' }]).model);
    await chatPOST(new Request('http://x/api/chat', {
      method: 'POST', headers: { authorization: 'Bearer petar@mail.bg' },
      body: JSON.stringify({ session_id: 'browser-session-2', message: 'Здравейте', salon: 'beni-test' }),
    }));
    const [conv] = await env.sql`select s.slug, c.customer_name from conversations c join salons s on s.id = c.salon_id`;
    expect(conv).toEqual({ slug: 'beni-test', customer_name: 'Петър' });
    expect((await me('petar@mail.bg')).salon.slug).toBe('beni-test');
  });
});
