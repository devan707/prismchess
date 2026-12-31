
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role supabase_auth_admin nologin; create role authenticator nologin; create role supabase_admin nologin;create role dashboard_user nologin;
create schema auth; create schema storage; create schema extensions; create schema cron; create schema net; create schema vault; create schema realtime;
grant usage on schema auth, public, storage, extensions to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create table auth.users (instance_id uuid, id uuid primary key, aud text, role text, email text, encrypted_password text, email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz default now(), updated_at timestamptz default now(), confirmation_token text, recovery_token text, email_change_token_new text, email_change text, is_anonymous boolean not null default false, last_sign_in_at timestamptz);
create table auth.identities (id uuid default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, provider text);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''),'{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
create function auth.role() returns text language sql stable as $$ select coalesce(auth.jwt() ->> 'role','') $$;
create function auth.email() returns text language sql stable as $$ select auth.jwt() ->> 'email' $$;
create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid, metadata jsonb, created_at timestamptz default now());
create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name,'/') $$;
create publication supabase_realtime;
create table cron.job (jobid bigint, jobname text, schedule text, command text);
create function cron.schedule(a text,b text,c text) returns bigint language sql as $$ select 1::bigint $$;
create function cron.unschedule(a text) returns boolean language sql as $$ select true $$;
create extension pgcrypto schema extensions;

create extension if not exists "uuid-ossp" schema extensions; create extension if not exists pg_trgm schema extensions; create extension if not exists unaccent schema extensions; create extension if not exists citext schema extensions;
alter database prism set search_path = "$user", public, extensions;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;