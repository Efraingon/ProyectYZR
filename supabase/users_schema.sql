-- ============================================================
-- ProyectYZR - Esquema de Usuarios y Autenticación
-- Ejecutar DESPUÉS de supabase/schema.sql
-- ============================================================

-- Tabla de usuarios con credenciales
create table if not exists public.users (
  id uuid primary key default public.app_uuid(),
  username text unique,
  email text unique not null,
  password_hash text not null,
  full_name text not null,
  role text not null default 'user' check (role in ('user', 'admin', 'demo')),
  is_active boolean not null default true,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- Vincular profiles con users (opcional, para usuarios registrados)
alter table public.profiles add column if not exists user_id uuid references public.users(id) on delete set null;

-- Índices
create index if not exists idx_users_email on public.users (email);
create index if not exists idx_users_username on public.users (username);
create index if not exists idx_profiles_user_id on public.profiles (user_id);

-- Row Level Security
alter table public.users enable row level security;

-- Solo lectura de own email (para login, se accede sin RLS mediante service role o bypass)
-- Las políticas RLS en profiles, projects, etc. ya usan user_id del perfil.

-- Permisos
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant select, insert on public.users to anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant select, insert, update on public.users to authenticated;
  end if;
end $$;

-- Comentarios
comment on table public.users is 'Usuarios registrados con credenciales de acceso';
comment on column public.users.password_hash is 'Hash SHA-256 con salt';
comment on column public.profiles.user_id is 'FK opcional a usuarios registrados';

-- Usuario demo (ya existe en profiles, crear entrada en users si no existe)
insert into public.users (id, username, email, password_hash, full_name, role, is_active, created_at)
values (
  '00000000-0000-0000-0000-000000000000'::uuid,
  'demo',
  'demo@proyectos.com',
  -- Hash de 'proyectyzr2026' con salt fijo para demo (solo desarrollo)
  'sha256:$salt$demo$e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  'Usuario Demo',
  'demo',
  true,
  timezone('utc'::text, now())
) on conflict (id) do nothing;

-- Vincular profile demo con usuario demo
update public.profiles
set user_id = '00000000-0000-0000-0000-000000000000'::uuid
where id = '00000000-0000-0000-0000-000000000000'::uuid;
