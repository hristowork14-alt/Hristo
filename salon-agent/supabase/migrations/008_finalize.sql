-- v1.0 finalization:
--  * two-step bookings (the bot proposes, the customer says "yes", then it books);
--  * conversations and bookings linked to the client account that made them;
--  * several services in one booking;
--  * fairer sign-up limits (only real attempts, outcome recorded);
--  * AI usage counter per salon per day;
--  * deleting a client's login (account deletion).
-- Safe to run more than once.

-- What the bot proposed and is waiting for the customer to confirm (book / reschedule / cancel).
alter table conversations add column if not exists pending_action    jsonb;
alter table conversations add column if not exists pending_action_at timestamptz;
-- The logged-in client this conversation belongs to (web chat requires a client account).
alter table conversations add column if not exists client_id uuid references clients(id) on delete set null;
-- "Нов разговор": the model only sees messages after this one (the owner still sees all).
alter table conversations add column if not exists context_from_message_id bigint;

-- Several services in one appointment (service_id stays the first one).
alter table bookings add column if not exists service_ids  uuid[];
alter table bookings add column if not exists duration_min int;
alter table bookings add column if not exists client_id    uuid references clients(id) on delete set null;
create index if not exists bookings_client on bookings (client_id, starts_at);

-- Sign-up limits count validated attempts and accounts actually created.
alter table signup_attempts add column if not exists ok    boolean;
alter table signup_attempts add column if not exists email text;
create index if not exists signup_attempts_email_time on signup_attempts (email, created_at);

-- AI replies per salon per day and provider (shown on the dashboard).
create table if not exists ai_usage (
  salon_id uuid not null references salons(id) on delete cascade,
  day      date not null,
  provider text not null,
  calls    int  not null default 0,
  primary key (salon_id, day, provider)
);
alter table ai_usage enable row level security;
grant select, insert, update, delete on ai_usage to salonagent_app;
drop policy if exists salonagent_app_all on ai_usage;
create policy salonagent_app_all on ai_usage for all to salonagent_app using (true) with check (true);

-- Removes a login (used when a client deletes their account). Only the app role may call it.
create schema if not exists private;
create or replace function private.delete_login(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from auth.users where id = p_user_id;
  return found;
end
$$;
revoke all on function private.delete_login(uuid) from public;
grant execute on function private.delete_login(uuid) to salonagent_app;
