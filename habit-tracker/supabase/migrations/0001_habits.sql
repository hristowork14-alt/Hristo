-- Habit tracker schema. Safe to run more than once (Supabase → SQL Editor → paste → Run).
--
-- habits        one row per habit, owned by a user
-- habit_checks  one row per (habit, day) the habit was DONE. "Not done" = no row.
--
-- Days are calendar dates in the user's own time zone, computed by the browser,
-- so "today" flips at the user's local midnight, not at UTC midnight.

create table if not exists public.habits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 100),
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists habits_user_id_idx on public.habits (user_id, position);

create table if not exists public.habit_checks (
  habit_id    uuid not null references public.habits (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day         date not null,
  created_at  timestamptz not null default now(),
  primary key (habit_id, day)
);

create index if not exists habit_checks_user_day_idx on public.habit_checks (user_id, day);

-- ── Row Level Security: every user sees and changes only their own rows ──────
alter table public.habits enable row level security;
alter table public.habit_checks enable row level security;

drop policy if exists "habits: owner can read"   on public.habits;
drop policy if exists "habits: owner can insert" on public.habits;
drop policy if exists "habits: owner can update" on public.habits;
drop policy if exists "habits: owner can delete" on public.habits;

create policy "habits: owner can read"   on public.habits for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "habits: owner can insert" on public.habits for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "habits: owner can update" on public.habits for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "habits: owner can delete" on public.habits for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "checks: owner can read"   on public.habit_checks;
drop policy if exists "checks: owner can insert" on public.habit_checks;
drop policy if exists "checks: owner can delete" on public.habit_checks;

create policy "checks: owner can read"   on public.habit_checks for select to authenticated
  using ((select auth.uid()) = user_id);
-- A check may only point at one of the user's own habits.
create policy "checks: owner can insert" on public.habit_checks for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid()))
  );
create policy "checks: owner can delete" on public.habit_checks for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.habits to authenticated;
grant select, insert, delete on public.habit_checks to authenticated;
revoke all on public.habits, public.habit_checks from anon;

-- ── Seed the 5 default habits when a new account is created ──────────────────
-- Runs once per user (on sign-up), so deleting a default habit later is permanent.
create or replace function public.seed_default_habits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.habits (user_id, name, position) values
    (new.id, 'No junk food', 0),
    (new.id, 'Sleep 8h+', 1),
    (new.id, 'No short-form content', 2),
    (new.id, 'No phone before 12pm and 1 hour before bed', 3),
    (new.id, '15 min creativity block', 4);
  return new;
end;
$$;

revoke execute on function public.seed_default_habits() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_seed_habits on auth.users;
create trigger on_auth_user_created_seed_habits
  after insert on auth.users
  for each row execute function public.seed_default_habits();
