-- =====================================================================
-- Ebook store: core schema, row-level security and storage buckets.
-- For a Neon project with Managed Better Auth (users live in neon_auth."user").
-- =====================================================================

-- ---------------------------------------------------------------------
-- Profiles & roles
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references neon_auth."user" (id) on delete cascade,
  email text not null,
  display_name text check (char_length(display_name) <= 60),
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

-- Profiles are created by the app the first time a signed-in user is seen
-- (Neon's login tables don't allow triggers).

-- ---------------------------------------------------------------------
-- Settings (key/value, admin-editable)
-- ---------------------------------------------------------------------
create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.settings (key, value) values
  ('download_limit', '5'),
  ('subscription_download_limit', '5'),
  ('default_sample_pages', '10'),
  ('new_badge_days', '30'),
  ('membership_price_usd_cents', '1499'),
  ('membership_price_eur_cents', '1399'),
  ('store_name', '"Novellum"'),
  ('contact_email', '""'),
  ('default_currency', '"USD"');

create or replace function public.setting_int(p_key text, p_default int)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (value #>> '{}')::int from public.settings where key = p_key), p_default);
$$;

-- ---------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------
create table public.genres (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text,
  sort_order int not null default 0
);

insert into public.genres (slug, name, description, sort_order) values
  ('fiction', 'Fiction', 'Novels and novellas built for one more chapter.', 10),
  ('business', 'Business', 'Strategy, leadership and the craft of good work.', 20),
  ('self-help', 'Self-Help', 'Clear thinking for a calmer, stronger life.', 30),
  ('technology', 'Technology', 'Plain-English guides to the tools shaping work.', 40),
  ('history', 'History', 'The stories behind the world we inherited.', 50),
  ('health', 'Health & Wellness', 'Evidence-minded habits for body and mind.', 60),
  ('finance', 'Money & Finance', 'Practical money thinking for the long run.', 70);

create table public.books (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 160),
  subtitle text check (char_length(subtitle) <= 240),
  -- Shown as the book's author. Defaults to the imprint; never an invented human name.
  author text not null default 'Novellum Originals' constraint books_author_len check (char_length(author) between 2 and 80),
  description text not null default '',
  genre_slug text not null references public.genres (slug) on update cascade,
  tags text[] not null default '{}',
  cover_path text,
  pdf_path text,
  sample_path text,
  page_count int check (page_count >= 0),
  sample_pages int not null default 10 check (sample_pages between 1 and 100),
  price_usd_cents int not null default 0 check (price_usd_cents >= 0),
  price_eur_cents int not null default 0 check (price_eur_cents >= 0),
  is_published boolean not null default false,
  published_at timestamptz,
  new_badge text not null default 'auto' check (new_badge in ('auto', 'on', 'off')),
  is_bestseller boolean not null default false,
  is_featured boolean not null default false,
  is_demo boolean not null default false,
  accent_color text check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index books_genre_idx on public.books (genre_slug);
create index books_published_idx on public.books (is_published, published_at desc);

create table public.bundles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  subtitle text,
  description text not null default '',
  price_usd_cents int not null check (price_usd_cents >= 0),
  price_eur_cents int not null check (price_eur_cents >= 0),
  is_published boolean not null default false,
  is_demo boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bundle_items (
  bundle_id uuid not null references public.bundles (id) on delete cascade,
  book_id uuid not null references public.books (id) on delete cascade,
  position int not null default 0,
  primary key (bundle_id, book_id)
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger books_touch before update on public.books
  for each row execute function public.touch_updated_at();
create trigger bundles_touch before update on public.bundles
  for each row execute function public.touch_updated_at();

-- Set published_at the first time a book is published.
create or replace function public.books_set_published_at()
returns trigger
language plpgsql
as $$
begin
  if new.is_published and new.published_at is null then
    new.published_at = now();
  end if;
  return new;
end;
$$;

create trigger books_published_at before insert or update on public.books
  for each row execute function public.books_set_published_at();

-- ---------------------------------------------------------------------
-- Commerce
-- ---------------------------------------------------------------------
create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{3,32}$'),
  description text,
  percent_off int check (percent_off between 1 and 100),
  amount_off_usd_cents int check (amount_off_usd_cents > 0),
  amount_off_eur_cents int check (amount_off_eur_cents > 0),
  applies_to text not null default 'all' check (applies_to in ('all', 'books', 'bundles')),
  max_redemptions int check (max_redemptions > 0),
  redemption_count int not null default 0,
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint discount_kind check (
    (percent_off is not null and amount_off_usd_cents is null and amount_off_eur_cents is null)
    or (percent_off is null and amount_off_usd_cents is not null and amount_off_eur_cents is not null)
  )
);

create table public.checkout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  email text not null,
  kind text not null check (kind in ('cart', 'subscription')),
  currency text not null check (currency in ('USD', 'EUR')),
  items jsonb not null default '[]',
  subtotal_cents int not null default 0,
  discount_cents int not null default 0,
  total_cents int not null default 0,
  discount_code_id uuid references public.discount_codes (id) on delete set null,
  discount_code text,
  provider text not null,
  provider_checkout_id text,
  waiver_accepted_at timestamptz,
  status text not null default 'open' check (status in ('open', 'completed', 'expired')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index checkout_sessions_user_idx on public.checkout_sessions (user_id, created_at desc);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references neon_auth."user" (id) on delete set null,
  email text not null,
  checkout_session_id uuid references public.checkout_sessions (id) on delete set null,
  provider text not null,
  provider_order_id text not null,
  provider_payment_id text,
  order_number text,
  kind text not null default 'cart' check (kind in ('cart', 'subscription')),
  status text not null default 'paid' check (status in ('paid', 'refunded', 'partially_refunded')),
  currency text not null,
  subtotal_cents int not null default 0,
  discount_cents int not null default 0,
  tax_cents int not null default 0,
  total_cents int not null default 0,
  discount_code text,
  receipt_url text,
  test_mode boolean not null default false,
  created_at timestamptz not null default now(),
  refunded_at timestamptz,
  unique (provider, provider_order_id)
);

create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_payment_idx on public.orders (provider, provider_payment_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  item_type text not null check (item_type in ('book', 'bundle', 'subscription')),
  book_id uuid references public.books (id) on delete set null,
  bundle_id uuid references public.bundles (id) on delete set null,
  title text not null,
  unit_price_cents int not null default 0
);

-- A book a customer owns. Never deleted when a book is unpublished.
create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  book_id uuid not null references public.books (id) on delete restrict,
  order_id uuid references public.orders (id) on delete set null,
  source text not null default 'purchase' check (source in ('purchase', 'bundle', 'admin_grant')),
  download_count int not null default 0 check (download_count >= 0),
  download_limit int check (download_limit > 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, book_id)
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references neon_auth."user" (id) on delete cascade,
  email text,
  provider text not null,
  provider_subscription_id text not null,
  provider_customer_id text,
  status text not null,
  currency text,
  price_cents int,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  ends_at timestamptz,
  customer_portal_url text,
  update_payment_url text,
  test_mode boolean not null default false,
  started_notified_at timestamptz,
  cancel_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_subscription_id)
);

create index subscriptions_user_idx on public.subscriptions (user_id);
create trigger subscriptions_touch before update on public.subscriptions
  for each row execute function public.touch_updated_at();

create or replace function public.has_active_subscription(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user
      and (
        s.status in ('active', 'on_trial', 'trialing', 'past_due')
        or (s.status in ('cancelled', 'canceled') and s.ends_at is not null and s.ends_at > now())
      )
  );
$$;

create table public.downloads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  book_id uuid not null references public.books (id) on delete cascade,
  entitlement_id uuid references public.entitlements (id) on delete set null,
  subscription_id uuid references public.subscriptions (id) on delete set null,
  via text not null check (via in ('purchase', 'subscription', 'admin')),
  created_at timestamptz not null default now()
);

create index downloads_user_book_idx on public.downloads (user_id, book_id);

-- Atomically use one download of an owned book. Returns the new count,
-- or null when the limit is reached.
create or replace function public.consume_entitlement_download(p_entitlement uuid, p_default_limit int)
returns int
language sql
security definer
set search_path = ''
as $$
  update public.entitlements
     set download_count = download_count + 1
   where id = p_entitlement
     and revoked_at is null
     and download_count < coalesce(download_limit, p_default_limit)
  returning download_count;
$$;

revoke execute on function public.consume_entitlement_download(uuid, int) from public;

-- ---------------------------------------------------------------------
-- Reviews (verified buyers and active members only)
-- ---------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete cascade,
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  title text check (char_length(title) <= 120),
  body text not null check (char_length(body) between 10 and 4000),
  display_name text,
  verified_via text check (verified_via in ('purchase', 'membership')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (book_id, user_id)
);

create index reviews_book_idx on public.reviews (book_id, created_at desc);
create trigger reviews_touch before update on public.reviews
  for each row execute function public.touch_updated_at();

create or replace function public.can_review(p_user uuid, p_book uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and (
    exists (
      select 1 from public.entitlements e
      where e.user_id = p_user and e.book_id = p_book and e.revoked_at is null
    )
    or public.has_active_subscription(p_user)
  );
$$;

-- Fill reviewer name and verification from trusted data, never from the client.
create or replace function public.reviews_fill()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  -- Only verified buyers and active members may review. Enforced here so no
  -- code path can publish a review from anyone else.
  if not public.can_review(new.user_id, new.book_id) then
    raise exception 'Only readers who own this book or have an active membership can review it.'
      using errcode = '42501';
  end if;
  select coalesce(nullif(trim(display_name), ''), 'Verified reader')
    into v_name
    from public.profiles where id = new.user_id;
  new.display_name = coalesce(v_name, 'Verified reader');
  if exists (
    select 1 from public.entitlements e
    where e.user_id = new.user_id and e.book_id = new.book_id and e.revoked_at is null
  ) then
    new.verified_via = 'purchase';
  else
    new.verified_via = 'membership';
  end if;
  return new;
end;
$$;

create trigger reviews_fill_trg before insert or update on public.reviews
  for each row execute function public.reviews_fill();

-- ---------------------------------------------------------------------
-- Contact form & webhook audit log
-- ---------------------------------------------------------------------
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 120),
  email text not null check (char_length(email) <= 254),
  subject text check (char_length(subject) <= 160),
  message text not null check (char_length(message) <= 5000),
  created_at timestamptz not null default now()
);

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  event_name text not null,
  payload jsonb not null,
  processed_at timestamptz,
  error text,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);

-- ---------------------------------------------------------------------
-- Public catalog view (computed "New" badge + rating summary)
-- ---------------------------------------------------------------------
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

-- Admin dashboard totals, computed over every order in the database.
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

-- ---------------------------------------------------------------------
-- Access control
-- Browsers never query the database directly. Only the store's server does,
-- through the Neon Data API with short-lived tokens it signs itself for the
-- "service_role" role. Every table has row-level security on, and the only
-- policy lets service_role through; the authenticated and anonymous roles get
-- no grants at all.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin;
  end if;
end $$;
grant service_role to authenticator;
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter table public.profiles enable row level security;
create policy service_all on public.profiles for all to service_role using (true) with check (true);
alter table public.settings enable row level security;
create policy service_all on public.settings for all to service_role using (true) with check (true);
alter table public.genres enable row level security;
create policy service_all on public.genres for all to service_role using (true) with check (true);
alter table public.books enable row level security;
create policy service_all on public.books for all to service_role using (true) with check (true);
alter table public.bundles enable row level security;
create policy service_all on public.bundles for all to service_role using (true) with check (true);
alter table public.bundle_items enable row level security;
create policy service_all on public.bundle_items for all to service_role using (true) with check (true);
alter table public.discount_codes enable row level security;
create policy service_all on public.discount_codes for all to service_role using (true) with check (true);
alter table public.checkout_sessions enable row level security;
create policy service_all on public.checkout_sessions for all to service_role using (true) with check (true);
alter table public.orders enable row level security;
create policy service_all on public.orders for all to service_role using (true) with check (true);
alter table public.order_items enable row level security;
create policy service_all on public.order_items for all to service_role using (true) with check (true);
alter table public.entitlements enable row level security;
create policy service_all on public.entitlements for all to service_role using (true) with check (true);
alter table public.subscriptions enable row level security;
create policy service_all on public.subscriptions for all to service_role using (true) with check (true);
alter table public.downloads enable row level security;
create policy service_all on public.downloads for all to service_role using (true) with check (true);
alter table public.reviews enable row level security;
create policy service_all on public.reviews for all to service_role using (true) with check (true);
alter table public.contact_messages enable row level security;
create policy service_all on public.contact_messages for all to service_role using (true) with check (true);
alter table public.webhook_events enable row level security;
create policy service_all on public.webhook_events for all to service_role using (true) with check (true);
revoke all on all tables in schema public from anonymous, authenticated;
