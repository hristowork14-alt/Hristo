-- Adds an emoji icon to every habit. Run after 0001_habits.sql. Safe to run more than once.

alter table public.habits
  add column if not exists icon text not null default '⭐'
  check (char_length(icon) between 1 and 16);

-- Give the preloaded habits their icons (only where the icon is still the default).
update public.habits h set icon = d.icon
from (values
  ('No junk food', '🚫🍔'),
  ('Sleep 8h+', '🛏️'),
  ('No short-form content', '🚫🎬'),
  ('No phone before 12pm and 1 hour before bed', '📵'),
  ('15 min creativity block', '🎨')
) as d(name, icon)
where h.name = d.name and h.icon = '⭐';

-- New accounts get the default habits with icons.
create or replace function public.seed_default_habits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.habits (user_id, name, icon, position) values
    (new.id, 'No junk food', '🚫🍔', 0),
    (new.id, 'Sleep 8h+', '🛏️', 1),
    (new.id, 'No short-form content', '🚫🎬', 2),
    (new.id, 'No phone before 12pm and 1 hour before bed', '📵', 3),
    (new.id, '15 min creativity block', '🎨', 4);
  return new;
end;
$$;

revoke execute on function public.seed_default_habits() from public, anon, authenticated;
