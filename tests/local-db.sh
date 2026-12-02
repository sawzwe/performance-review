#!/usr/bin/env bash
# Rebuild a local Postgres copy of the Supabase schema for testing (needs a local Postgres).
set -euo pipefail
DB=${DB:-pr}
# Start the local cluster if it is not running (sandbox convenience).
pg_isready -q || pg_ctlcluster 16 main start 2>/dev/null || true; sleep 1
dropdb --if-exists "$DB" && createdb "$DB"
psql -d "$DB" -v ON_ERROR_STOP=1 -q <<'SQL'
-- Minimal stand-in for Supabase's auth schema and roles.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
create schema extensions;
create table auth.users (instance_id uuid, id uuid primary key, aud text, role text, email text, encrypted_password text, email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz, confirmation_token text, email_change text, email_change_token_new text, recovery_token text);
create table auth.identities (id uuid primary key, user_id uuid references auth.users on delete cascade, provider_id text, identity_data jsonb, provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $f$;
grant usage on schema auth to authenticated, anon;
SQL
for f in supabase/migrations/*.sql; do psql -d "$DB" -v ON_ERROR_STOP=1 -q -f "$f" > /dev/null; done
psql -d "$DB" -q -c "grant usage on schema public to authenticated; grant all on all tables in schema public to authenticated;"
echo "local db $DB ready"
