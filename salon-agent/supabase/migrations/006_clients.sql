-- Client (customer) accounts. A logged-in client books through the chat without being
-- asked for their name and phone: the agent already has them.
create table if not exists clients (
  id           uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique,
  email        text not null unique,
  name         text not null,
  phone        text not null,               -- normalised, e.g. +359888123456
  created_at   timestamptz not null default now()
);
alter table clients enable row level security;
grant select, insert, update, delete on clients to salonagent_app;
drop policy if exists salonagent_app_all on clients;
create policy salonagent_app_all on clients for all to salonagent_app using (true) with check (true);
