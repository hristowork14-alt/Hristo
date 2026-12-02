// Runs only with TEST_DATABASE_URL set to a disposable Neon branch that has neon/0001_init.sql:
//   TEST_DATABASE_URL=postgresql://… npx vitest run tests/neonStore.integration.test.ts
import { neon } from '@neondatabase/serverless';
import { describe, expect, it } from 'vitest';
import { createNeonStore } from '../server/neonStore';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('Neon store (integration)', () => {
  const sql = neon(url ?? 'postgresql://unused@localhost/unused');
  const store = createNeonStore(sql);
  const email = `it-${Date.now()}@example.invalid`;

  it('creates users, sessions and scoped books', async () => {
    const userId = (await store.createUser(email, '$2b$10$fakehashfakehashfakehashfakehashfakehashfakehashfake12'))!;
    expect(userId).toMatch(/^[0-9a-f-]{36}$/);
    expect(await store.createUser(email, 'x')).toBeNull();
    expect((await store.findUser(email))?.id).toBe(userId);

    await store.createSession(userId, 'a'.repeat(64), new Date(Date.now() + 60_000));
    await store.createSession(userId, 'b'.repeat(64), new Date(Date.now() - 60_000));
    expect(await store.sessionUser('a'.repeat(64))).toEqual({ id: userId, email });
    expect(await store.sessionUser('b'.repeat(64))).toBeNull();

    expect(await store.minPosition(userId)).toBeNull();
    const row = {
      user_id: userId,
      shop: 'ozone' as const,
      buy_url: 'https://www.ozone.bg/product/deep-work/',
      title: 'Deep Work',
      author: null,
      cover_url: null,
      price_cents: 2050,
      currency: 'EUR',
      position: 0,
    };
    const book = (await store.insert(row))!;
    expect(book).toMatchObject({ title: 'Deep Work', price_cents: 2050, bought_at: null });
    expect(Date.parse(book.created_at)).not.toBeNaN();
    expect(await store.insert(row)).toBeNull();
    expect(await store.minPosition(userId)).toBe(0);

    const when = '2026-12-02T10:00:00.000Z';
    expect(await store.update(userId, book.id, { bought_at: when })).toMatchObject({ bought_at: when, position: 0 });
    expect(await store.update(userId, book.id, { position: -1.5 })).toMatchObject({ bought_at: when, position: -1.5 });
    expect(await store.update('00000000-0000-4000-8000-000000000000', book.id, { position: 3 })).toBeNull();
    expect(await store.list(userId)).toHaveLength(1);
    expect(await store.remove('00000000-0000-4000-8000-000000000000', book.id)).toBe(false);
    expect(await store.remove(userId, book.id)).toBe(true);

    await store.deleteSession('a'.repeat(64));
    expect(await store.sessionUser('a'.repeat(64))).toBeNull();
    await sql`delete from users where id = ${userId}`;
  }, 30_000);
});
