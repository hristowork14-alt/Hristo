-- Book Wishlist: one table, one row per saved book.
-- Safe to run more than once. Lives in the same Supabase project as daily-habits; it only adds
-- public.wishlist_books and touches nothing else.

create table if not exists public.wishlist_books (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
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

create index if not exists wishlist_books_user_position_idx on public.wishlist_books (user_id, position);

alter table public.wishlist_books enable row level security;

-- Browsers (the "authenticated" role) may read, reorder, mark bought and delete their own books.
-- They may NOT insert: books are only added by the add-book function, which checks that the book
-- is an unchanged search result from the shop. They may only change `position` and `bought_at`.
revoke all on public.wishlist_books from anon, authenticated;
grant select, delete on public.wishlist_books to authenticated;
grant update (position, bought_at) on public.wishlist_books to authenticated;

drop policy if exists "wishlist: read own" on public.wishlist_books;
create policy "wishlist: read own" on public.wishlist_books
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "wishlist: update own" on public.wishlist_books;
create policy "wishlist: update own" on public.wishlist_books
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "wishlist: delete own" on public.wishlist_books;
create policy "wishlist: delete own" on public.wishlist_books
  for delete to authenticated using ((select auth.uid()) = user_id);
