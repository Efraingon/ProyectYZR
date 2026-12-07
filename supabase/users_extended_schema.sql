-- ============================================================
-- ProyectYZR - Esquema extendido de Usuarios
-- Ejecutar DESPUÉS de supabase/users_schema.sql
-- ============================================================

-- 1. Agregar campos para verificación de email y reset de contraseña
alter table public.users add column if not exists email_verified boolean not null default false;
alter table public.users add column if not exists email_verification_token text;
alter table public.users add column if not exists email_verification_expires timestamptz;
alter table public.users add column if not exists password_reset_token text;
alter table public.users add column if not exists password_reset_expires timestamptz;
alter table public.users add column if not exists last_login timestamptz;
alter table public.users add column if not exists failed_login_attempts int not null default 0;
alter table public.users add column if not exists locked_until timestamptz;

-- 2. Tabla de sesiones de usuario (para gestión de sesiones activas)
create table if not exists public.user_sessions (
  id uuid primary key default public.app_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  session_token text not null,
  ip_address text,
  user_agent text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  expires_at timestamp with time zone not null,
  last_activity timestamp with time zone default timezone('utc'::text, now())
);

create index if not exists idx_user_sessions_user_id on public.user_sessions (user_id);
create index if not exists idx_user_sessions_token on public.user_sessions (session_token);
create index if not exists idx_user_sessions_expires on public.user_sessions (expires_at);

-- 3. Tabla de logs de auditoría de usuarios
create table if not exists public.user_audit_logs (
  id uuid primary key default public.app_uuid(),
  user_id uuid references public.users(id) on delete set null,
  action text not null,
  details jsonb,
  ip_address text,
  user_agent text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

create index if not exists idx_user_audit_logs_user_id on public.user_audit_logs (user_id);
create index if not exists idx_user_audit_logs_created_at on public.user_audit_logs (created_at desc);

-- 4. RLS para user_sessions
alter table public.user_sessions enable row level security;

drop policy if exists "Users manage own sessions" on public.user_sessions;
create policy "Users manage own sessions" on public.user_sessions
  for all
  using (public.app_uid() = user_id)
  with check (public.app_uid() = user_id);

-- 5. RLS para user_audit_logs (solo admins pueden leer todos, usuarios solo los suyos)
alter table public.user_audit_logs enable row level security;

drop policy if exists "Admins read all audit logs" on public.user_audit_logs;
create policy "Admins read all audit logs" on public.user_audit_logs
  for select
  using (
    exists (
      select 1 from public.users
      where id = public.app_uid() and role in ('admin', 'demo')
    )
  );

drop policy if exists "Users read own audit logs" on public.user_audit_logs;
create policy "Users read own audit logs" on public.user_audit_logs
  for select
  using (public.app_uid() = user_id);

-- 6. Permisos
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant select, insert on public.user_sessions to anon;
    grant select, insert on public.user_audit_logs to anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant select, insert, update, delete on public.user_sessions to authenticated;
    grant select, insert on public.user_audit_logs to authenticated;
  end if;
end $$;

-- 7. Actualizar trigger updated_at para users
drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at before update on public.users
  for each row execute function public.set_updated_at();

-- 8. Índices adicionales
create index if not exists idx_users_email_verified on public.users (email_verified);
create index if not exists idx_users_role on public.users (role);

-- Comentarios
comment on table public.user_sessions is 'Sesiones activas de usuarios para gestión y revocación';
comment on table public.user_audit_logs is 'Logs de auditoría de acciones de usuarios';
comment on column public.users.email_verified is 'Si el email ha sido verificado';
comment on column public.users.password_reset_token is 'Token para restablecer contraseña';
comment on column public.users.failed_login_attempts is 'Intentos fallidos de login para protección contra fuerza bruta';
comment on column public.users.locked_until is 'Hasta cuándo está bloqueada la cuenta por intentos fallidos';
