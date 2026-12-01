-- Self sign-up:
--  * new salon owners create their own salon from the login page;
--  * staff ask to join a salon with its join code; the owner approves.

-- Staff join requests wait as 'pending' until the owner approves them.
alter table salon_members add column if not exists status text not null default 'active';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'salon_members_status_check') then
    alter table salon_members add constraint salon_members_status_check check (status in ('active', 'pending'));
  end if;
end $$;

-- Short code the owner gives to staff so they can ask to join (no 0/O/1/l/I).
create or replace function public.new_join_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 6)
$$;
alter table salons add column if not exists join_code text;
update salons set join_code = public.new_join_code() where join_code is null;
alter table salons alter column join_code set default public.new_join_code();
create unique index if not exists salons_join_code on salons (join_code);

-- One row per sign-up attempt, for rate limiting.
create table if not exists signup_attempts (
  id         bigint generated always as identity primary key,
  ip         text not null,
  kind       text not null,
  created_at timestamptz not null default now()
);
create index if not exists signup_attempts_ip_time on signup_attempts (ip, created_at);
alter table signup_attempts enable row level security;
grant select, insert, delete on signup_attempts to salonagent_app;
grant usage, select on all sequences in schema public to salonagent_app;
drop policy if exists salonagent_app_all on signup_attempts;
create policy salonagent_app_all on signup_attempts for all to salonagent_app using (true) with check (true);

-- The app role needs to call the code generator; nobody else.
revoke all on function public.new_join_code() from public;
grant execute on function public.new_join_code() to salonagent_app;
do $$
begin
  -- Supabase grants new public functions to its API roles by default; take that back.
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function public.new_join_code() from anon, authenticated;
  end if;
end $$;
