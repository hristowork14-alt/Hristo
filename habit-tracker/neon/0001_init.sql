-- Habit tracker schema for Neon (Managed Better Auth + Data API).
-- Run in the Neon SQL Editor. Safe to run more than once.
--
-- habits        one row per habit, owned by a user (auth.user_id() from the login token)
-- habit_checks  one row per (habit, day) the habit was DONE. "Not done" = no row.
-- habit_seeded  marks users who already got the default habits (so deleting them is permanent)
--
-- Days are calendar dates in the user's own time zone, computed by the browser.

create table if not exists public.habits (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null default auth.user_id(),
  name        text not null check (char_length(btrim(name)) between 1 and 100),
  icon        text not null default '⭐' check (char_length(icon) between 1 and 16),
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists habits_user_id_idx on public.habits (user_id, position);

create table if not exists public.habit_checks (
  habit_id    uuid not null references public.habits (id) on delete cascade,
  user_id     text not null default auth.user_id(),
  day         date not null,
  created_at  timestamptz not null default now(),
  primary key (habit_id, day)
);

create index if not exists habit_checks_user_day_idx on public.habit_checks (user_id, day);

create table if not exists public.habit_seeded (
  user_id     text primary key,
  seeded_at   timestamptz not null default now()
);

-- ── Row Level Security: every user sees and changes only their own rows ──────
alter table public.habits enable row level security;
alter table public.habit_checks enable row level security;
alter table public.habit_seeded enable row level security; -- no policies: not reachable from the API

drop policy if exists "habits: owner can read"   on public.habits;
drop policy if exists "habits: owner can insert" on public.habits;
drop policy if exists "habits: owner can update" on public.habits;
drop policy if exists "habits: owner can delete" on public.habits;

create policy "habits: owner can read"   on public.habits for select to authenticated
  using ((select auth.user_id()) = user_id);
create policy "habits: owner can insert" on public.habits for insert to authenticated
  with check ((select auth.user_id()) = user_id);
create policy "habits: owner can update" on public.habits for update to authenticated
  using ((select auth.user_id()) = user_id) with check ((select auth.user_id()) = user_id);
create policy "habits: owner can delete" on public.habits for delete to authenticated
  using ((select auth.user_id()) = user_id);

drop policy if exists "checks: owner can read"   on public.habit_checks;
drop policy if exists "checks: owner can insert" on public.habit_checks;
drop policy if exists "checks: owner can delete" on public.habit_checks;

create policy "checks: owner can read"   on public.habit_checks for select to authenticated
  using ((select auth.user_id()) = user_id);
-- A check may only point at one of the user's own habits.
create policy "checks: owner can insert" on public.habit_checks for insert to authenticated
  with check (
    (select auth.user_id()) = user_id
    and exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.user_id()))
  );
create policy "checks: owner can delete" on public.habit_checks for delete to authenticated
  using ((select auth.user_id()) = user_id);

grant usage on schema public to authenticated;
-- The policies call auth.user_id() as the authenticated role.
grant usage on schema auth to authenticated;
grant execute on function auth.user_id() to authenticated;
grant select, insert, update, delete on public.habits to authenticated;
grant select, insert, delete on public.habit_checks to authenticated;
revoke all on public.habits, public.habit_checks, public.habit_seeded from anonymous;
revoke all on public.habit_seeded from authenticated;

-- ── Default habits: seeded once per user, the first time the app loads ───────
create or replace function public.ensure_default_habits()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid text := auth.user_id();
begin
  if uid is null then
    -- Never silently do nothing: the app retries when the login token isn't ready yet.
    raise exception 'No signed-in user in this request' using errcode = '28000';
  end if;
  insert into public.habit_seeded (user_id) values (uid) on conflict do nothing;
  if not found then
    return; -- already seeded earlier
  end if;
  insert into public.habits (user_id, name, icon, position) values
    (uid, 'No junk food', '🚫🍔', 0),
    (uid, 'Sleep 8h+', '🛏️', 1),
    (uid, 'No short-form content', '🚫🎬', 2),
    (uid, 'No phone before 12pm and 1 hour before bed', '📵', 3),
    (uid, '15 min creativity block', '🎨', 4);
end;
$$;

revoke execute on function public.ensure_default_habits() from public, anonymous;
grant execute on function public.ensure_default_habits() to authenticated;
