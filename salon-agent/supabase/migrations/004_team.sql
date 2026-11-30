-- Staff accounts: who may open a salon's dashboard, and with which role.
--   owner: everything (bookings, chats, services, hours, team)
--   staff: bookings and chats only
-- Logins are Supabase Auth users. The owner creates staff logins from the dashboard
-- (no emails needed); the two functions below do the Supabase Auth part.

create table if not exists salon_members (
  id           uuid primary key default gen_random_uuid(),
  salon_id     uuid not null references salons(id) on delete cascade,
  email        text not null,
  role         text not null default 'staff' check (role in ('owner', 'staff')),
  -- Set when THIS salon created the login: only then may the owner reset its password.
  -- (An email that already had an account keeps its own password; nobody can reset it.)
  auth_user_id uuid,
  managed      boolean not null default false,
  created_at   timestamptz not null default now()
);
create unique index if not exists salon_members_salon_email on salon_members (salon_id, lower(email));
create index if not exists salon_members_email on salon_members (lower(email));
alter table salon_members enable row level security;

-- The salon's owner_email becomes its first member.
insert into salon_members (salon_id, email, role)
select id, owner_email, 'owner' from salons where owner_email is not null
on conflict do nothing;

-- The app's database role may use the table (003 grants future tables automatically,
-- but RLS still needs a policy).
grant select, insert, update, delete on salon_members to salonagent_app;
drop policy if exists salonagent_app_all on salon_members;
create policy salonagent_app_all on salon_members for all to salonagent_app using (true) with check (true);

-- ── Login management, callable only by the app's role ──────────────────────────
-- SECURITY DEFINER: they run with the owner's (postgres) rights on the auth schema,
-- but do exactly one narrow thing each. The app checks who may call them.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to salonagent_app;

-- Creates a confirmed email+password login. Returns NULL if the email already has one
-- (existing accounts are never touched).
create or replace function private.create_login(p_email text, p_password text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
begin
  if exists (select 1 from auth.users where lower(email) = lower(p_email)) then
    return null;
  end if;
  uid := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', lower(p_email),
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
    jsonb_build_object('sub', uid::text, 'email', lower(p_email), 'email_verified', true),
    'email', now(), now(), now());
  return uid;
end
$$;

-- Sets a new password for a login the app created (looked up by id, never by email).
create or replace function private.set_login_password(p_user_id uuid, p_password text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_user_id;
  return found;
end
$$;

revoke all on function private.create_login(text, text) from public;
revoke all on function private.set_login_password(uuid, text) from public;
grant execute on function private.create_login(text, text) to salonagent_app;
grant execute on function private.set_login_password(uuid, text) to salonagent_app;
