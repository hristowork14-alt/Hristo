-- Admin panel additions (2026-12-10). Safe to run more than once.
--   node --env-file=.env.local scripts/db-apply.mjs db/migrations/2026-12-10-admin.sql
-- The same objects are in db/schema.sql for fresh installs.
-- Afterwards, refresh the Neon Data API schema cache (Neon console → Data API, or
-- re-save its settings): `notify pgrst` alone does not reach Neon's Data API, and
-- until then the new functions answer "not found in the schema cache".

-- 1. Author per book (defaults to the imprint; never an invented human name).
alter table public.books add column if not exists author text not null default 'Novellum Originals';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'books_author_len') then
    alter table public.books add constraint books_author_len check (char_length(author) between 2 and 80);
  end if;
end $$;

-- The catalog view uses b.*, which is fixed when the view is created: recreate it to pick up `author`.
drop view if exists public.catalog_books;
create view public.catalog_books
with (security_invoker = true)
as
select
  b.*,
  case b.new_badge
    when 'on' then true
    when 'off' then false
    else (
      b.published_at is not null
      and b.published_at > now() - make_interval(days => public.setting_int('new_badge_days', 30))
    )
  end as is_new,
  r.avg_rating,
  coalesce(r.review_count, 0)::int as review_count
from public.books b
left join lateral (
  select round(avg(rv.rating)::numeric, 2) as avg_rating, count(*) as review_count
  from public.reviews rv
  where rv.book_id = b.id
) r on true;
grant select on public.catalog_books to service_role;

-- 2. Store settings editable in the admin panel.
insert into public.settings (key, value) values
  ('store_name', '"Novellum"'),
  ('contact_email', '""'),
  ('default_currency', '"USD"')
on conflict (key) do nothing;

-- 3. Dashboard totals, computed over every order in the database.
-- Revenue counts paid orders (order totals, including tax), as the dashboard always has.
-- "Today" starts at midnight in the store's time zone.
create or replace function public.admin_sales_summary(p_tz text default 'Europe/Sofia', p_include_test boolean default true)
returns jsonb
language sql
stable
as $$
  with o as (
    select currency, status, total_cents, created_at
    from public.orders
    where p_include_test or not test_mode
  ),
  b as (
    select (date_trunc('day', now() at time zone p_tz)) at time zone p_tz as today_start,
           now() - interval '30 days' as d30_start
  ),
  per as (
    select
      o.currency,
      coalesce(sum(o.total_cents) filter (where o.created_at >= b.today_start), 0)::bigint as today_cents,
      count(*) filter (where o.created_at >= b.today_start) as today_orders,
      coalesce(sum(o.total_cents) filter (where o.created_at >= b.d30_start), 0)::bigint as d30_cents,
      count(*) filter (where o.created_at >= b.d30_start) as d30_orders,
      coalesce(sum(o.total_cents), 0)::bigint as all_cents,
      count(*) as all_orders
    from o cross join b
    where o.status = 'paid'
    group by o.currency
  )
  select jsonb_build_object(
    'orders_total', (select count(*) from o),
    'orders_paid', (select count(*) from o where status = 'paid'),
    'orders_refunded', (select count(*) from o where status <> 'paid'),
    'by_currency', coalesce((select jsonb_agg(to_jsonb(per) order by per.currency) from per), '[]'::jsonb)
  );
$$;

-- Books sold on their own (bundle and membership sales are not split per book).
create or replace function public.admin_best_sellers(p_limit int default 5, p_include_test boolean default true)
returns table (book_id uuid, title text, slug text, cover_path text, units bigint, usd_cents bigint, eur_cents bigint)
language sql
stable
as $$
  select
    oi.book_id,
    coalesce(max(bk.title), max(oi.title)) as title,
    max(bk.slug) as slug,
    max(bk.cover_path) as cover_path,
    count(*) as units,
    coalesce(sum(oi.unit_price_cents) filter (where o.currency = 'USD'), 0)::bigint as usd_cents,
    coalesce(sum(oi.unit_price_cents) filter (where o.currency = 'EUR'), 0)::bigint as eur_cents
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  left join public.books bk on bk.id = oi.book_id
  where oi.item_type = 'book'
    and oi.book_id is not null
    and o.status = 'paid'
    and (p_include_test or not o.test_mode)
  group by oi.book_id
  order by units desc, title
  limit greatest(1, least(coalesce(p_limit, 5), 50));
$$;

revoke execute on function public.admin_sales_summary(text, boolean) from public;
revoke execute on function public.admin_best_sellers(int, boolean) from public;
grant execute on function public.admin_sales_summary(text, boolean) to service_role;
grant execute on function public.admin_best_sellers(int, boolean) to service_role;

-- Tell the Data API about the new columns and functions.
notify pgrst, 'reload schema';
