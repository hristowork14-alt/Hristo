-- Book Wishlist on Neon Postgres. Safe to run more than once.
-- Only the Vercel functions talk to this database (with DATABASE_URL); the browser never does,
-- so every query in server/neonStore.ts scopes rows to the signed-in user itself.

create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null check (email = lower(email) and char_length(email) between 3 and 254),
  -- bcrypt hash ($2a$/$2b$), the same format Supabase uses, so copied accounts keep their password
  password_hash text not null,
  created_at    timestamptz not null default now()
);
create unique index if not exists users_email_key on users (email);

create table if not exists sessions (
  -- SHA-256 of the random token in the httpOnly cookie; the token itself is never stored
  token_hash text primary key,
  user_id    uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists sessions_user_idx on sessions (user_id);
create index if not exists sessions_expires_idx on sessions (expires_at);

create table if not exists wishlist_books (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users (id) on delete cascade,
  shop        text not null check (shop in ('ozone')),
  buy_url     text not null check (buy_url ~ '^https://www\.ozone\.bg/product/'),
  title       text not null check (char_length(title) between 1 and 300),
  author      text check (char_length(author) <= 200),
  cover_url   text check (cover_url ~ '^https://cdn\.ozone\.bg/'),
  price_cents integer check (price_cents >= 0),
  currency    text check (char_length(currency) = 3),
  position    double precision not null default 0,
  bought_at   timestamptz,
  created_at  timestamptz not null default now(),
  unique (user_id, buy_url)
);
create index if not exists wishlist_books_user_position_idx on wishlist_books (user_id, position);
