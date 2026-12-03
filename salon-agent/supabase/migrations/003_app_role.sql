-- A dedicated, least-privilege database login for the app server (instead of the
-- all-powerful postgres user). It can read/write the app's tables and nothing else.
-- The password is NOT set here (this file is in git). Set it once in the SQL editor:
--   alter role salonagent_app with login password '<long random password>';
-- and use it in DATABASE_URL:
--   postgres://salonagent_app.<project-ref>:<password>@<pooler-host>:6543/postgres

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'salonagent_app') then
    create role salonagent_app nologin;
  end if;
end $$;

grant usage on schema public to salonagent_app;
grant select, insert, update, delete on all tables in schema public to salonagent_app;
grant usage, select on all sequences in schema public to salonagent_app;
alter default privileges in schema public grant select, insert, update, delete on tables to salonagent_app;
alter default privileges in schema public grant usage, select on sequences to salonagent_app;

-- RLS stays ON for every table (so Supabase's public API exposes nothing); this role
-- gets a policy that lets it through. Nobody else has any policy.
do $$
declare t text;
begin
  foreach t in array array['salons','services','staff','working_hours','conversations','bookings',
                           'messages','tool_calls','telegram_updates'] loop
    execute format('drop policy if exists salonagent_app_all on %I', t);
    execute format('create policy salonagent_app_all on %I for all to salonagent_app using (true) with check (true)', t);
  end loop;
end $$;
