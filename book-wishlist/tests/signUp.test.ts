import { describe, expect, it, vi } from 'vitest';
import { createSignUpHandler, type UserAdmin } from '../server/handlers';
import { createSupabaseServer } from '../server/supabaseRest';

const post = (body: unknown, ip = '1.2.3.4') =>
  new Request('https://x.test/functions/v1/sign-up', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

function admin(): UserAdmin & { created: { email: string; password: string }[] } {
  const created: { email: string; password: string }[] = [];
  return {
    created,
    async createConfirmedUser(email, password) {
      if (created.some((u) => u.email === email)) return 'taken';
      created.push({ email, password });
      return 'created';
    },
  };
}

describe('sign-up handler', () => {
  it('creates a confirmed account with a normalized email', async () => {
    const a = admin();
    const res = await createSignUpHandler({ admin: a })(post({ email: '  Reader@Example.com ', password: 'long-enough' }));
    expect(res.status).toBe(201);
    expect(a.created).toEqual([{ email: 'reader@example.com', password: 'long-enough' }]);
  });

  it('reports an email that is already registered', async () => {
    const handler = createSignUpHandler({ admin: admin() });
    await handler(post({ email: 'a@example.com', password: 'password1' }));
    const again = await handler(post({ email: 'A@example.com', password: 'password2' }));
    expect(again.status).toBe(409);
    expect(await again.json()).toEqual({ error: 'email_taken' });
  });

  it('rejects bad input without creating anything', async () => {
    const a = admin();
    const handler = createSignUpHandler({ admin: a });
    expect(await (await handler(post({ email: 'not-an-email', password: 'password1' }))).json()).toEqual({ error: 'invalid_email' });
    expect(await (await handler(post({ email: 'a@example.com', password: 'short' }))).json()).toEqual({ error: 'invalid_password' });
    expect(await (await handler(post({ email: 'a@example.com', password: 'x'.repeat(73) }))).json()).toEqual({ error: 'invalid_password' });
    expect((await handler(post('not json'))).status).toBe(400);
    expect((await handler(new Request('https://x.test/', { method: 'GET' }))).status).toBe(405);
    expect(a.created).toHaveLength(0);
  });

  it('limits sign-ups per IP address', async () => {
    const handler = createSignUpHandler({ admin: admin() });
    for (let i = 0; i < 10; i++) expect((await handler(post({ email: `u${i}@example.com`, password: 'password1' }))).status).toBe(201);
    expect((await handler(post({ email: 'u10@example.com', password: 'password1' }))).status).toBe(429);
    expect((await handler(post({ email: 'u11@example.com', password: 'password1' }, '5.6.7.8'))).status).toBe(201);
  });
});

describe('createConfirmedUser (Supabase admin API)', () => {
  function server(res: () => Response) {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => res());
    return { fetchMock, ...createSupabaseServer({ url: 'https://p.supabase.co', serviceKey: 'svc', fetch: fetchMock as typeof fetch }) };
  }

  it('creates the user already confirmed, with the service key', async () => {
    const { admin: a, fetchMock } = server(() => new Response('{"id":"u1"}', { status: 200 }));
    await expect(a.createConfirmedUser('a@example.com', 'password1')).resolves.toBe('created');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe('https://p.supabase.co/auth/v1/admin/users');
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'a@example.com', password: 'password1', email_confirm: true });
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer svc');
  });

  it('maps "email exists" to taken and throws on other errors', async () => {
    const taken = server(
      () =>
        new Response('{"code":422,"error_code":"email_exists","msg":"A user with this email address has already been registered"}', {
          status: 422,
        }),
    );
    await expect(taken.admin.createConfirmedUser('a@example.com', 'password1')).resolves.toBe('taken');
    const broken = server(() => new Response('{"msg":"boom"}', { status: 500 }));
    await expect(broken.admin.createConfirmedUser('a@example.com', 'password1')).rejects.toThrow(/HTTP 500/);
  });
});
