-- Mô phỏng PHẦN TỐI THIỂU của Supabase để chạy các file sql/ trên PostgreSQL THUẦN (kiểm chứng "không bị khóa vào Supabase").
-- CHỈ dùng trên CSDL thử (CI hoặc máy cục bộ). KHÔNG BAO GIỜ chạy trên Supabase thật.
do $$ begin
  if current_database() in ('postgres') and exists (select 1 from pg_namespace where nspname = 'graphql') then
    raise exception 'Có vẻ đây là Supabase thật: dừng, không chạy stub.';
  end if;
end $$;

create schema if not exists auth;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema auth to anon, authenticated, service_role;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  encrypted_password text,
  email_confirmed_at timestamptz default now(),
  raw_user_meta_data jsonb default '{}'::jsonb,
  raw_app_meta_data jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  last_sign_in_at timestamptz
);

-- Giống Supabase: người dùng hiện tại lấy từ claim "sub" của JWT (ở đây đặt bằng set_config('request.jwt.claim.sub', ...))
create or replace function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create or replace function auth.role() returns text language sql stable as
$$ select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;

create schema if not exists extensions;

-- Supabase mặc định cho anon / authenticated / service_role quyền trên mọi bảng ở schema public (việc chặn thật nằm ở RLS).
-- Phải đặt TRƯỚC khi chạy sql/ để bảng tạo sau được cấp quyền giống Supabase.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
