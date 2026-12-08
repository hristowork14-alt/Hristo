-- =====================================================================
-- Ebook store: core schema, row-level security and storage buckets.
-- Safe to run on a brand-new Supabase project (local or hosted).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Profiles & roles
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text check (char_length(display_name) <= 60),
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(coalesce(new.email, 'reader'), '@', 1)
    ), 60)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, email) where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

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
  ('membership_price_eur_cents', '1399');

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
  user_id uuid not null references auth.users (id) on delete cascade,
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
  user_id uuid references auth.users (id) on delete set null,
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
  user_id uuid not null references auth.users (id) on delete cascade,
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
  user_id uuid references auth.users (id) on delete cascade,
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
  user_id uuid not null references auth.users (id) on delete cascade,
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

revoke execute on function public.consume_entitlement_download(uuid, int) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Reviews (verified buyers and active members only)
-- ---------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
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

create or replace function public.can_review(p_book uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    exists (
      select 1 from public.entitlements e
      where e.user_id = auth.uid() and e.book_id = p_book and e.revoked_at is null
    )
    or public.has_active_subscription(auth.uid())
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

-- ---------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.genres enable row level security;
alter table public.books enable row level security;
alter table public.bundles enable row level security;
alter table public.bundle_items enable row level security;
alter table public.discount_codes enable row level security;
alter table public.checkout_sessions enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.entitlements enable row level security;
alter table public.subscriptions enable row level security;
alter table public.downloads enable row level security;
alter table public.reviews enable row level security;
alter table public.contact_messages enable row level security;
alter table public.webhook_events enable row level security;

-- profiles: read own (admins read all); users may only change display_name.
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;

-- settings: admins only (the server reads them with the service key).
create policy settings_admin_all on public.settings for all
  using (public.is_admin()) with check (public.is_admin());

-- genres: public read, admin write.
create policy genres_read on public.genres for select using (true);
create policy genres_admin on public.genres for all
  using (public.is_admin()) with check (public.is_admin());

-- books & bundles: public sees published; admins see and edit all.
create policy books_read on public.books for select
  using (is_published or public.is_admin());
create policy books_admin on public.books for all
  using (public.is_admin()) with check (public.is_admin());

create policy bundles_read on public.bundles for select
  using (is_published or public.is_admin());
create policy bundles_admin on public.bundles for all
  using (public.is_admin()) with check (public.is_admin());

create policy bundle_items_read on public.bundle_items for select
  using (
    public.is_admin() or exists (
      select 1 from public.bundles b where b.id = bundle_id and b.is_published
    )
  );
create policy bundle_items_admin on public.bundle_items for all
  using (public.is_admin()) with check (public.is_admin());

-- discount codes: admins only (validated server-side with the service key).
create policy discount_admin on public.discount_codes for all
  using (public.is_admin()) with check (public.is_admin());

-- checkout sessions, orders, entitlements, subscriptions, downloads:
-- owners can read their own rows; admins read all. Writes happen only on
-- the server with the service key (webhooks, download route).
create policy checkout_sessions_read on public.checkout_sessions for select
  using (user_id = auth.uid() or public.is_admin());

create policy orders_read on public.orders for select
  using (user_id = auth.uid() or public.is_admin());

create policy order_items_read on public.order_items for select
  using (
    public.is_admin() or exists (
      select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()
    )
  );

create policy entitlements_read on public.entitlements for select
  using (user_id = auth.uid() or public.is_admin());
create policy entitlements_admin on public.entitlements for update
  using (public.is_admin()) with check (public.is_admin());

create policy subscriptions_read on public.subscriptions for select
  using (user_id = auth.uid() or public.is_admin());

create policy downloads_read on public.downloads for select
  using (user_id = auth.uid() or public.is_admin());

-- reviews: anyone can read; verified buyers/members write their own;
-- admins can delete any review.
create policy reviews_read on public.reviews for select using (true);
create policy reviews_insert on public.reviews for insert
  with check (user_id = auth.uid() and public.can_review(book_id));
create policy reviews_update_own on public.reviews for update
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_review(book_id));
create policy reviews_delete on public.reviews for delete
  using (user_id = auth.uid() or public.is_admin());

-- contact messages & webhook log: admins read; server inserts.
create policy contact_admin_read on public.contact_messages for select
  using (public.is_admin());
create policy webhook_admin_read on public.webhook_events for select
  using (public.is_admin());

grant select on public.catalog_books to anon, authenticated;

-- ---------------------------------------------------------------------
-- Storage buckets
-- covers: public images. books/samples/deliveries: private, served only
-- through the server (short-lived signed links).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('covers', 'covers', true, 10485760, array['image/webp', 'image/png', 'image/jpeg', 'image/avif']),
  ('books', 'books', false, 52428800, array['application/pdf']),
  ('samples', 'samples', false, 52428800, array['application/pdf']),
  ('deliveries', 'deliveries', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;
