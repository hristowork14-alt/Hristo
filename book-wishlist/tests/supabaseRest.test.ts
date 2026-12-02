import { describe, expect, it, vi } from 'vitest';
import { createSupabaseServer } from '../server/supabaseRest';

const row = {
  user_id: 'u1',
  shop: 'ozone' as const,
  buy_url: 'https://www.ozone.bg/product/dyun/',
  title: 'Дюн',
  author: null,
  cover_url: null,
  price_cents: 1725,
  currency: 'EUR',
  position: 0,
};

function server(handler: (url: string, init: RequestInit) => Response) {
  const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => handler(String(url), init ?? {}));
  return { fetchMock, ...createSupabaseServer({ url: 'https://p.supabase.co/', serviceKey: 'svc', fetch: fetchMock as typeof fetch }) };
}

describe('createSupabaseServer', () => {
  it("checks a user's token against Supabase Auth", async () => {
    const { auth, fetchMock } = server((_url, init) => {
      const ok = (init.headers as Record<string, string>).Authorization === 'Bearer good';
      return new Response(JSON.stringify(ok ? { id: 'u1' } : { msg: 'bad jwt' }), { status: ok ? 200 : 401 });
    });
    await expect(auth.userIdFromRequest(new Request('https://x', { headers: { Authorization: 'Bearer good' } }))).resolves.toBe('u1');
    await expect(auth.userIdFromRequest(new Request('https://x', { headers: { Authorization: 'Bearer bad' } }))).resolves.toBeNull();
    await expect(auth.userIdFromRequest(new Request('https://x'))).resolves.toBeNull();
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('https://p.supabase.co/auth/v1/user');
  });

  it('reads the lowest position for that user only', async () => {
    const { store } = server((url) => {
      expect(url).toContain('/rest/v1/wishlist_books?');
      expect(url).toContain('user_id=eq.u1');
      expect(url).toContain('order=position.asc');
      return new Response(JSON.stringify([{ position: -3 }]));
    });
    await expect(store.minPosition('u1')).resolves.toBe(-3);
  });

  it('returns null for an empty list', async () => {
    const { store } = server(() => new Response('[]'));
    await expect(store.minPosition('u1')).resolves.toBeNull();
  });

  it('inserts and returns the row, and reports a duplicate (409) as null', async () => {
    let calls = 0;
    const { store } = server((_url, init) => {
      calls++;
      expect(init.method).toBe('POST');
      expect((init.headers as Record<string, string>).Prefer).toBe('return=representation');
      return calls === 1
        ? new Response(JSON.stringify([{ ...row, id: 'b1', bought_at: null, created_at: '2026-12-01T00:00:00Z' }]), { status: 201 })
        : new Response(JSON.stringify({ code: '23505' }), { status: 409 });
    });
    await expect(store.insert(row)).resolves.toMatchObject({ id: 'b1', title: 'Дюн' });
    await expect(store.insert(row)).resolves.toBeNull();
  });

  it('throws on other database errors', async () => {
    const { store } = server(() => new Response('{"message":"boom"}', { status: 500 }));
    await expect(store.insert(row)).rejects.toThrow(/HTTP 500/);
  });
});
