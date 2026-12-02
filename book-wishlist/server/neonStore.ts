// Neon Postgres access for the Vercel functions (schema: neon/0001_init.sql).
// Uses Neon's HTTP driver: one HTTPS request per query, no connection pool to manage.

import type { NeonQueryFunction } from '@neondatabase/serverless';
import type { WishlistBook } from '../shared/types';
import type { AccountStore, BookStore } from './accounts';

type Sql = NeonQueryFunction<false, false>;
type Row = Record<string, unknown>;

const iso = (v: unknown): string | null => (v == null ? null : v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

function toBook(r: Row): WishlistBook {
  return {
    id: String(r.id),
    user_id: String(r.user_id),
    shop: r.shop as WishlistBook['shop'],
    buy_url: String(r.buy_url),
    title: String(r.title),
    author: (r.author as string | null) ?? null,
    cover_url: (r.cover_url as string | null) ?? null,
    price_cents: r.price_cents == null ? null : Number(r.price_cents),
    currency: (r.currency as string | null) ?? null,
    position: Number(r.position),
    bought_at: iso(r.bought_at),
    created_at: iso(r.created_at)!,
  };
}

export function createNeonStore(sql: Sql): AccountStore & BookStore {
  return {
    // ── accounts & sessions ──
    async createUser(email, passwordHash) {
      const rows = (await sql`
        insert into users (email, password_hash) values (${email}, ${passwordHash})
        on conflict (email) do nothing
        returning id`) as Row[];
      return rows[0] ? String(rows[0].id) : null;
    },
    async findUser(email) {
      const rows = (await sql`select id, password_hash from users where email = ${email}`) as Row[];
      return rows[0] ? { id: String(rows[0].id), passwordHash: String(rows[0].password_hash) } : null;
    },
    async createSession(userId, tokenHash, expiresAt) {
      await sql`insert into sessions (token_hash, user_id, expires_at) values (${tokenHash}, ${userId}, ${expiresAt.toISOString()})`;
      // Housekeeping: drop this user's expired sessions.
      await sql`delete from sessions where user_id = ${userId} and expires_at < now()`;
    },
    async sessionUser(tokenHash) {
      const rows = (await sql`
        select u.id, u.email from sessions s join users u on u.id = s.user_id
        where s.token_hash = ${tokenHash} and s.expires_at > now()`) as Row[];
      return rows[0] ? { id: String(rows[0].id), email: String(rows[0].email) } : null;
    },
    async deleteSession(tokenHash) {
      await sql`delete from sessions where token_hash = ${tokenHash}`;
    },

    // ── wishlist (always scoped to the user) ──
    async list(userId) {
      const rows = (await sql`select * from wishlist_books where user_id = ${userId} order by position asc, created_at desc`) as Row[];
      return rows.map(toBook);
    },
    async minPosition(userId) {
      const rows = (await sql`select min(position) as min from wishlist_books where user_id = ${userId}`) as Row[];
      return rows[0]?.min == null ? null : Number(rows[0].min);
    },
    async insert(row) {
      const rows = (await sql`
        insert into wishlist_books (user_id, shop, buy_url, title, author, cover_url, price_cents, currency, position)
        values (${row.user_id}, ${row.shop}, ${row.buy_url}, ${row.title}, ${row.author}, ${row.cover_url},
                ${row.price_cents}, ${row.currency}, ${row.position})
        on conflict (user_id, buy_url) do nothing
        returning *`) as Row[];
      return rows[0] ? toBook(rows[0]) : null;
    },
    async update(userId, id, patch) {
      const setPosition = patch.position !== undefined;
      const setBought = patch.bought_at !== undefined;
      const rows = (await sql`
        update wishlist_books set
          position  = case when ${setPosition} then ${patch.position ?? 0}::double precision else position end,
          bought_at = case when ${setBought} then ${patch.bought_at ?? null}::timestamptz else bought_at end
        where id = ${id} and user_id = ${userId}
        returning *`) as Row[];
      return rows[0] ? toBook(rows[0]) : null;
    },
    async remove(userId, id) {
      const rows = (await sql`delete from wishlist_books where id = ${id} and user_id = ${userId} returning id`) as Row[];
      return rows.length > 0;
    },
  };
}
