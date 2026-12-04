-- ============================================================
-- ProyectYZR - Gestión de Proyectos + integración con Facturación
-- Ejecutar DESPUÉS de:
--   1) supabase/schema.sql
--   2) supabase/billing_schema.sql
--
-- Diseño detallado: PROJECTS_BILLING_ARCHITECTURE.md
-- Idempotente: puede ejecutarse varias veces.
-- ============================================================

-- 0. Dependencias
do $$
begin
  if to_regclass('public.projects') is null then
    raise exception 'Falta public.projects: ejecuta primero supabase/schema.sql';
  end if;
  if to_regclass('public.customers') is null
     or to_regclass('public.quotes') is null
     or to_regclass('public.invoices') is null
     or to_regclass('public.project_expenses') is null
     or to_regclass('public.invoice_balances') is null then
    raise exception 'Falta el módulo de facturación: ejecuta primero supabase/billing_schema.sql';
  end if;
end $$;

-- 1. Extender projects (sin duplicar datos del cliente ni de la cotización)
alter table public.projects add column if not exists code text;
alter table public.projects add column if not exists client_id uuid references public.customers on delete set null;
alter table public.projects add column if not exists source_quote_id uuid references public.quotes on delete set null;
alter table public.projects add column if not exists manager_id uuid references public.profiles on delete set null;
alter table public.projects add column if not exists billing_mode text not null default 'fixed_price';
alter table public.projects add column if not exists currency text not null default 'USD';
alter table public.projects add column if not exists budget_amount numeric(14, 2) not null default 0;
alter table public.projects add column if not exists end_date date;
alter table public.projects add column if not exists closed_at timestamp with time zone;

-- Estados nuevos sin romper los existentes (pending/archived siguen válidos durante la transición).
alter table public.projects drop constraint if exists projects_status_check;
alter table public.projects add constraint projects_status_check
  check (status in ('draft', 'pending', 'active', 'paused', 'completed', 'cancelled', 'archived'));

alter table public.projects drop constraint if exists projects_billing_mode_check;
alter table public.projects add constraint projects_billing_mode_check
  check (billing_mode in ('fixed_price', 'milestones', 'time_materials', 'mixed'));

create unique index if not exists idx_projects_user_code
  on public.projects (user_id, code) where code is not null;
create index if not exists idx_projects_client on public.projects (client_id);
create index if not exists idx_projects_manager on public.projects (manager_id);
create index if not exists idx_projects_source_quote on public.projects (source_quote_id);

-- 2. Tarifas por empleado (costo interno y precio de venta)
create table if not exists public.employee_cost_rates (
  id uuid primary key default public.app_uuid(),
  user_id uuid references public.profiles on delete cascade not null,
  role text,
  cost_per_hour numeric(12, 2) not null default 0 check (cost_per_hour >= 0),
  bill_per_hour numeric(12, 2) not null default 0 check (bill_per_hour >= 0),
  currency text not null default 'USD',
  valid_from date not null default current_date,
  valid_to date,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  check (valid_to is null or valid_to >= valid_from)
);

create index if not exists idx_employee_rates_user on public.employee_cost_rates (user_id, valid_from desc);

-- 3. Etapas
create table if not exists public.project_stages (
  id uuid primary key default public.app_uuid(),
  project_id uuid references public.projects on delete cascade not null,
  name text not null,
  description text,
  position integer not null default 0,
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'blocked')),
  planned_start date,
  planned_end date,
  actual_start date,
  actual_end date,
  weight numeric(5, 2) not null default 0 check (weight >= 0 and weight <= 100),
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now()),
  constraint project_stages_id_project_unique unique (id, project_id)
);

-- 4. Tareas
create table if not exists public.project_tasks (
  id uuid primary key default public.app_uuid(),
  project_id uuid references public.projects on delete cascade not null,
  stage_id uuid references public.project_stages on delete set null,
  code text,
  title text not null,
  description text,
  status text not null default 'todo'
    check (status in ('todo', 'in_progress', 'blocked', 'done', 'cancelled')),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'critical')),
  assignee_id uuid references public.profiles on delete set null,
  estimated_hours numeric(8, 2) not null default 0 check (estimated_hours >= 0),
  billable boolean not null default true,
  start_date date,
  due_date date,
  completed_at timestamp with time zone,
  position integer not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now()),
  constraint project_tasks_code_unique unique (project_id, code)
);

-- 5. Subtareas / checklist
create table if not exists public.project_subtasks (
  id uuid primary key default public.app_uuid(),
  task_id uuid references public.project_tasks on delete cascade not null,
  title text not null,
  done boolean not null default false,
  assignee_id uuid references public.profiles on delete set null,
  estimated_hours numeric(8, 2) check (estimated_hours is null or estimated_hours >= 0),
  completed_at timestamp with time zone,
  position integer not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 6. Hitos facturables
create table if not exists public.project_milestones (
  id uuid primary key default public.app_uuid(),
  project_id uuid references public.projects on delete cascade not null,
  stage_id uuid references public.project_stages on delete set null,
  name text not null,
  description text,
  due_date date,
  amount numeric(14, 2) not null default 0 check (amount >= 0),
  billing_percentage numeric(5, 2) check (billing_percentage is null or (billing_percentage >= 0 and billing_percentage <= 100)),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'approved', 'invoiced', 'cancelled')),
  completed_at timestamp with time zone,
  approved_at timestamp with time zone,
  approved_by uuid references public.profiles on delete set null,
  evidence_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- 7. Presupuesto versionado
create table if not exists public.project_budgets (
  id uuid primary key default public.app_uuid(),
  project_id uuid references public.projects on delete cascade not null,
  version integer not null default 1 check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'approved', 'superseded')),
  currency text not null default 'USD',
  total_amount numeric(14, 2) not null default 0 check (total_amount >= 0),
  labor_amount numeric(14, 2) not null default 0 check (labor_amount >= 0),
  expense_amount numeric(14, 2) not null default 0 check (expense_amount >= 0),
  contingency_pct numeric(5, 2) not null default 0 check (contingency_pct >= 0),
  approved_by uuid references public.profiles on delete set null,
  approved_at timestamp with time zone,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  constraint project_budgets_version_unique unique (project_id, version)
);

create table if not exists public.project_budget_items (
  id uuid primary key default public.app_uuid(),
  budget_id uuid references public.project_budgets on delete cascade not null,
  kind text not null default 'labor'
    check (kind in ('labor', 'expense', 'milestone', 'fixed_fee')),
  description text not null,
  quantity numeric(14, 3) not null default 1 check (quantity > 0),
  unit text not null default 'unidad',
  unit_cost numeric(14, 2) not null default 0 check (unit_cost >= 0),
  unit_price numeric(14, 2) not null default 0 check (unit_price >= 0),
  tax_rate numeric(5, 2) not null default 16 check (tax_rate >= 0 and tax_rate <= 100),
  stage_id uuid references public.project_stages on delete set null,
  milestone_id uuid references public.project_milestones on delete set null,
  position integer not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 8. Registro de horas con snapshot de tarifas
create table if not exists public.timesheets (
  id uuid primary key default public.app_uuid(),
  user_id uuid references public.profiles on delete cascade not null,
  project_id uuid references public.projects on delete cascade not null,
  task_id uuid references public.project_tasks on delete set null,
  work_date date not null default current_date,
  hours numeric(5, 2) not null check (hours > 0 and hours <= 24),
  description text,
  cost_rate_snapshot numeric(12, 2) not null default 0 check (cost_rate_snapshot >= 0),
  bill_rate_snapshot numeric(12, 2) not null default 0 check (bill_rate_snapshot >= 0),
  billable boolean not null default true,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'approved', 'rejected', 'invoiced')),
  submitted_at timestamp with time zone,
  approved_at timestamp with time zone,
  approved_by uuid references public.profiles on delete set null,
  rejected_reason text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- 9. Imputación de hitos y horas a facturas
create table if not exists public.invoice_milestone_allocations (
  invoice_id uuid references public.invoices on delete cascade not null,
  milestone_id uuid references public.project_milestones on delete restrict not null,
  amount numeric(14, 2) not null check (amount > 0),
  created_at timestamp with time zone default timezone('utc'::text, now()),
  primary key (invoice_id, milestone_id)
);

create table if not exists public.invoice_time_allocations (
  invoice_id uuid references public.invoices on delete cascade not null,
  timesheet_id uuid references public.timesheets on delete restrict not null unique,
  amount numeric(14, 2) not null check (amount > 0),
  created_at timestamp with time zone default timezone('utc'::text, now()),
  primary key (invoice_id, timesheet_id)
);

-- 10. Aprobación de gastos (la tabla ya existe en billing_schema.sql)
alter table public.project_expenses add column if not exists status text not null default 'approved';
alter table public.project_expenses drop constraint if exists project_expenses_status_check;
alter table public.project_expenses add constraint project_expenses_status_check
  check (status in ('draft', 'approved', 'rejected'));
alter table public.project_expenses add column if not exists approved_by uuid references public.profiles on delete set null;
alter table public.project_expenses add column if not exists approved_at timestamp with time zone;
alter table public.project_expenses add column if not exists supplier text;

-- 11. Índices
create index if not exists idx_stages_project on public.project_stages (project_id, position);
create index if not exists idx_tasks_project on public.project_tasks (project_id, status);
create index if not exists idx_tasks_stage on public.project_tasks (stage_id);
create index if not exists idx_tasks_assignee on public.project_tasks (assignee_id);
create index if not exists idx_subtasks_task on public.project_subtasks (task_id, position);
create index if not exists idx_milestones_project on public.project_milestones (project_id, status);
create index if not exists idx_milestones_due on public.project_milestones (due_date);
create index if not exists idx_budgets_project on public.project_budgets (project_id, version desc);
create unique index if not exists idx_budgets_one_approved
  on public.project_budgets (project_id) where status = 'approved';
create index if not exists idx_budget_items_budget on public.project_budget_items (budget_id, position);
create index if not exists idx_timesheets_project on public.timesheets (project_id, work_date);
create index if not exists idx_timesheets_user on public.timesheets (user_id, work_date);
create index if not exists idx_timesheets_status on public.timesheets (status);
create index if not exists idx_timesheets_task on public.timesheets (task_id);
create index if not exists idx_milestone_alloc_invoice on public.invoice_milestone_allocations (invoice_id);
create index if not exists idx_time_alloc_invoice on public.invoice_time_allocations (invoice_id);

-- 12. updated_at automático
drop trigger if exists trg_stages_updated_at on public.project_stages;
create trigger trg_stages_updated_at before update on public.project_stages
  for each row execute function public.set_updated_at();

drop trigger if exists trg_tasks_updated_at on public.project_tasks;
create trigger trg_tasks_updated_at before update on public.project_tasks
  for each row execute function public.set_updated_at();

drop trigger if exists trg_milestones_updated_at on public.project_milestones;
create trigger trg_milestones_updated_at before update on public.project_milestones
  for each row execute function public.set_updated_at();

drop trigger if exists trg_timesheets_updated_at on public.timesheets;
create trigger trg_timesheets_updated_at before update on public.timesheets
  for each row execute function public.set_updated_at();

-- 13. Helpers de seguridad y reglas
-- Si el hito se define por porcentaje, calcula su importe contra el presupuesto
-- aprobado (o el presupuesto cacheado del proyecto) antes de validar.
create or replace function public.fn_milestone_amount()
returns trigger
language plpgsql
as $$
declare
  v_budget numeric(14, 2);
begin
  if new.amount = 0 and new.billing_percentage is not null then
    select coalesce(
             (
               select b.total_amount
               from public.project_budgets b
               where b.project_id = new.project_id and b.status = 'approved'
               order by b.version desc
               limit 1
             ),
             p.budget_amount,
             0
           )
      into v_budget
      from public.projects p
     where p.id = new.project_id;

    new.amount := round(coalesce(v_budget, 0) * new.billing_percentage / 100, 2);
  end if;
  return new;
end $$;

drop trigger if exists trg_milestone_amount on public.project_milestones;
create trigger trg_milestone_amount
  before insert or update of amount, billing_percentage on public.project_milestones
  for each row execute function public.fn_milestone_amount();

create or replace function public.fn_can_access_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and (
        p.user_id = public.app_uid()
        or p.user_id = '00000000-0000-0000-0000-000000000000'::uuid
      )
  );
$$;

create or replace function public.fn_can_access_invoice(p_invoice_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.invoices i
    where i.id = p_invoice_id
      and (
        i.user_id = public.app_uid()
        or i.user_id = '00000000-0000-0000-0000-000000000000'::uuid
      )
  );
$$;

-- Bloquea nuevas horas, tareas, hitos o gastos en proyectos cerrados/cancelados.
create or replace function public.fn_assert_project_open()
returns trigger
language plpgsql
as $$
declare
  v_status text;
begin
  select status into v_status from public.projects where id = new.project_id;
  if v_status is null then
    raise exception 'El proyecto % no existe', new.project_id;
  end if;
  if v_status in ('completed', 'cancelled', 'archived') then
    -- Permitir que una factura de cierre marque horas/hitos como facturados, y que
    -- la anulación de esa factura los libere. El resto de cambios sigue bloqueado.
    if tg_op = 'UPDATE' then
      if tg_table_name in ('timesheets', 'project_milestones')
         and (
           (old.status = 'approved' and new.status = 'invoiced')
           or (old.status = 'invoiced' and new.status = 'approved')
         ) then
        return new;
      end if;
    end if;
    raise exception 'El proyecto está %; no admite nuevos registros', v_status;
  end if;
  return new;
end $$;

-- La etapa debe pertenecer al mismo proyecto que la tarea o el hito.
create or replace function public.fn_validate_stage_project()
returns trigger
language plpgsql
as $$
begin
  if new.stage_id is not null and not exists (
    select 1
    from public.project_stages s
    where s.id = new.stage_id
      and s.project_id = new.project_id
  ) then
    raise exception 'La etapa % no pertenece al proyecto %', new.stage_id, new.project_id;
  end if;
  return new;
end $$;

drop trigger if exists trg_tasks_stage_project on public.project_tasks;
create trigger trg_tasks_stage_project before insert or update on public.project_tasks
  for each row execute function public.fn_validate_stage_project();

drop trigger if exists trg_milestones_stage_project on public.project_milestones;
create trigger trg_milestones_stage_project before insert or update on public.project_milestones
  for each row execute function public.fn_validate_stage_project();

-- La tarea de una hoja de horas debe pertenecer al mismo proyecto.
create or replace function public.fn_validate_timesheet_task_project()
returns trigger
language plpgsql
as $$
begin
  if new.task_id is not null and not exists (
    select 1
    from public.project_tasks t
    where t.id = new.task_id
      and t.project_id = new.project_id
  ) then
    raise exception 'La tarea % no pertenece al proyecto %', new.task_id, new.project_id;
  end if;
  return new;
end $$;

drop trigger if exists trg_timesheets_task_project on public.timesheets;
create trigger trg_timesheets_task_project before insert or update on public.timesheets
  for each row execute function public.fn_validate_timesheet_task_project();

-- Las líneas del presupuesto solo pueden apuntar a etapas/hitos de su proyecto.
create or replace function public.fn_validate_budget_item_project()
returns trigger
language plpgsql
as $$
declare
  v_project_id uuid;
begin
  select b.project_id into v_project_id
    from public.project_budgets b
   where b.id = new.budget_id;

  if v_project_id is null then
    raise exception 'El presupuesto % no existe', new.budget_id;
  end if;
  if new.stage_id is not null and not exists (
    select 1 from public.project_stages s
     where s.id = new.stage_id and s.project_id = v_project_id
  ) then
    raise exception 'La etapa % no pertenece al proyecto del presupuesto', new.stage_id;
  end if;
  if new.milestone_id is not null and not exists (
    select 1 from public.project_milestones m
     where m.id = new.milestone_id and m.project_id = v_project_id
  ) then
    raise exception 'El hito % no pertenece al proyecto del presupuesto', new.milestone_id;
  end if;
  return new;
end $$;

drop trigger if exists trg_budget_items_project on public.project_budget_items;
create trigger trg_budget_items_project before insert or update on public.project_budget_items
  for each row execute function public.fn_validate_budget_item_project();

drop trigger if exists trg_tasks_project_open on public.project_tasks;
create trigger trg_tasks_project_open before insert or update on public.project_tasks
  for each row execute function public.fn_assert_project_open();

drop trigger if exists trg_milestones_project_open on public.project_milestones;
create trigger trg_milestones_project_open before insert or update on public.project_milestones
  for each row execute function public.fn_assert_project_open();

drop trigger if exists trg_timesheets_project_open on public.timesheets;
create trigger trg_timesheets_project_open before insert or update on public.timesheets
  for each row execute function public.fn_assert_project_open();

drop trigger if exists trg_expenses_project_open on public.project_expenses;
create trigger trg_expenses_project_open before insert or update on public.project_expenses
  for each row execute function public.fn_assert_project_open();

-- Un empleado no puede superar 24 h registradas por día.
create or replace function public.fn_timesheet_daily_limit()
returns trigger
language plpgsql
as $$
declare
  v_total numeric(6, 2);
begin
  select coalesce(sum(hours), 0)
    into v_total
    from public.timesheets
   where user_id = new.user_id
     and work_date = new.work_date
     and id <> new.id
     and status in ('draft', 'submitted', 'approved', 'invoiced');

  if v_total + new.hours > 24 then
    raise exception 'El empleado supera 24 horas registradas el % (actual: %, nuevo: %)',
      new.work_date, v_total, new.hours;
  end if;
  return new;
end $$;

drop trigger if exists trg_timesheet_daily_limit on public.timesheets;
create trigger trg_timesheet_daily_limit before insert or update of hours, work_date, user_id on public.timesheets
  for each row execute function public.fn_timesheet_daily_limit();

-- Un hito solo se factura si está aprobado y no supera su importe.
create or replace function public.fn_validate_milestone_allocation()
returns trigger
language plpgsql
as $$
declare
  v_invoice_project uuid;
  v_milestone_project uuid;
  v_milestone_amount numeric(14, 2);
  v_milestone_status text;
  v_allocated numeric(14, 2);
begin
  select project_id into v_invoice_project from public.invoices where id = new.invoice_id;
  select project_id, amount, status
    into v_milestone_project, v_milestone_amount, v_milestone_status
    from public.project_milestones
   where id = new.milestone_id;

  if v_invoice_project is null or v_milestone_project is null then
    raise exception 'Factura o hito inexistente';
  end if;
  if v_invoice_project <> v_milestone_project then
    raise exception 'La factura y el hito pertenecen a proyectos distintos';
  end if;
  if v_milestone_status not in ('approved', 'invoiced') then
    raise exception 'Solo se facturan hitos aprobados (estado actual: %)', v_milestone_status;
  end if;

  select coalesce(sum(amount), 0)
    into v_allocated
    from public.invoice_milestone_allocations
   where milestone_id = new.milestone_id
     and not (invoice_id = new.invoice_id and milestone_id = new.milestone_id);

  if v_allocated + new.amount > v_milestone_amount + 0.01 then
    raise exception 'La asignación supera el importe del hito (% > %)', v_allocated + new.amount, v_milestone_amount;
  end if;
  return new;
end $$;

drop trigger if exists trg_validate_milestone_allocation on public.invoice_milestone_allocations;
create trigger trg_validate_milestone_allocation
  before insert or update on public.invoice_milestone_allocations
  for each row execute function public.fn_validate_milestone_allocation();

create or replace function public.fn_mark_milestone_invoiced()
returns trigger
language plpgsql
as $$
begin
  update public.project_milestones m
     set status = 'invoiced'
   where m.id = new.milestone_id
     and m.status = 'approved'
     and (
       select coalesce(sum(a.amount), 0)
       from public.invoice_milestone_allocations a
       where a.milestone_id = m.id
     ) >= m.amount - 0.01;
  return new;
end $$;

drop trigger if exists trg_mark_milestone_invoiced on public.invoice_milestone_allocations;
create trigger trg_mark_milestone_invoiced
  after insert or update on public.invoice_milestone_allocations
  for each row execute function public.fn_mark_milestone_invoiced();

create or replace function public.fn_release_milestone()
returns trigger
language plpgsql
as $$
begin
  update public.project_milestones m
     set status = 'approved'
   where m.id = old.milestone_id
     and m.status = 'invoiced'
     and not exists (
       select 1 from public.invoice_milestone_allocations a
       where a.milestone_id = m.id
     );
  return old;
end $$;

drop trigger if exists trg_release_milestone on public.invoice_milestone_allocations;
create trigger trg_release_milestone
  after delete on public.invoice_milestone_allocations
  for each row execute function public.fn_release_milestone();

-- Una hoja de horas solo se factura si está aprobada y no supera su importe facturable.
create or replace function public.fn_validate_time_allocation()
returns trigger
language plpgsql
as $$
declare
  v_invoice_project uuid;
  v_timesheet_project uuid;
  v_timesheet_status text;
  v_billable boolean;
  v_expected numeric(14, 2);
begin
  select project_id into v_invoice_project from public.invoices where id = new.invoice_id;
  select project_id, status, billable, round(hours * bill_rate_snapshot, 2)
    into v_timesheet_project, v_timesheet_status, v_billable, v_expected
    from public.timesheets
   where id = new.timesheet_id;

  if v_invoice_project is null or v_timesheet_project is null then
    raise exception 'Factura o hoja de horas inexistente';
  end if;
  if v_invoice_project <> v_timesheet_project then
    raise exception 'La factura y la hoja de horas pertenecen a proyectos distintos';
  end if;
  if v_timesheet_status <> 'approved' then
    raise exception 'Solo se facturan horas aprobadas (estado actual: %)', v_timesheet_status;
  end if;
  if not v_billable then
    raise exception 'La hoja de horas no es facturable';
  end if;
  if new.amount > v_expected + 0.01 then
    raise exception 'El importe facturado % supera el valor de la hoja %', new.amount, v_expected;
  end if;
  return new;
end $$;

drop trigger if exists trg_validate_time_allocation on public.invoice_time_allocations;
create trigger trg_validate_time_allocation
  before insert or update on public.invoice_time_allocations
  for each row execute function public.fn_validate_time_allocation();

create or replace function public.fn_mark_timesheet_invoiced()
returns trigger
language plpgsql
as $$
begin
  update public.timesheets
     set status = 'invoiced'
   where id = new.timesheet_id
     and status = 'approved';
  return new;
end $$;

drop trigger if exists trg_mark_timesheet_invoiced on public.invoice_time_allocations;
create trigger trg_mark_timesheet_invoiced
  after insert on public.invoice_time_allocations
  for each row execute function public.fn_mark_timesheet_invoiced();

create or replace function public.fn_release_timesheet()
returns trigger
language plpgsql
as $$
begin
  update public.timesheets
     set status = 'approved'
   where id = old.timesheet_id
     and status = 'invoiced';
  return old;
end $$;

drop trigger if exists trg_release_timesheet on public.invoice_time_allocations;
create trigger trg_release_timesheet
  after delete on public.invoice_time_allocations
  for each row execute function public.fn_release_timesheet();

-- Anular una factura libera los hitos y horas que tenía asignados.
create or replace function public.fn_release_voided_invoice()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'void' and old.status <> 'void' then
    delete from public.invoice_time_allocations where invoice_id = new.id;
    delete from public.invoice_milestone_allocations where invoice_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists trg_release_voided_invoice on public.invoices;
create trigger trg_release_voided_invoice
  after update of status on public.invoices
  for each row execute function public.fn_release_voided_invoice();

-- Al emitir, las asignaciones de hitos/horas no pueden superar el total facturado.
create or replace function public.fn_validate_invoice_issue_allocations()
returns trigger
language plpgsql
as $$
declare
  v_total numeric(14, 2);
  v_allocated numeric(14, 2);
begin
  if new.status = 'issued' and old.status <> 'issued' then
    select coalesce(
             (
               select t.total
               from public.document_totals t
               where t.document_type = 'invoice' and t.document_id = new.id
             ),
             0
           )
      into v_total;

    select coalesce(sum(a.amount), 0)
      into v_allocated
      from (
        select amount from public.invoice_milestone_allocations where invoice_id = new.id
        union all
        select amount from public.invoice_time_allocations where invoice_id = new.id
      ) a;

    if v_allocated > v_total + 0.01 then
      raise exception 'Las asignaciones (%) superan el total de la factura (%)', v_allocated, v_total;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_validate_invoice_issue_allocations on public.invoices;
create trigger trg_validate_invoice_issue_allocations
  before update of status on public.invoices
  for each row execute function public.fn_validate_invoice_issue_allocations();

-- 14. Vistas de seguimiento y rentabilidad
create or replace view public.project_task_progress with (security_invoker = true) as
select
  t.project_id,
  count(*) as total_tasks,
  count(*) filter (where t.status = 'done') as done_tasks,
  count(*) filter (where t.status = 'in_progress') as in_progress_tasks,
  count(*) filter (where t.status = 'blocked') as blocked_tasks,
  round(
    100.0 * count(*) filter (where t.status = 'done') / nullif(count(*), 0),
    1
  ) as progress_pct
from public.project_tasks t
group by t.project_id;

create or replace view public.project_milestone_billing with (security_invoker = true) as
select
  m.id,
  m.project_id,
  m.name,
  m.status,
  m.amount,
  coalesce(sum(a.amount), 0) as invoiced_amount,
  round(m.amount - coalesce(sum(a.amount), 0), 2) as pending_amount,
  case
    when coalesce(sum(a.amount), 0) >= m.amount and m.amount > 0 then 'invoiced'
    when m.status = 'cancelled' then 'cancelled'
    else m.status
  end as billing_status
from public.project_milestones m
left join public.invoice_milestone_allocations a on a.milestone_id = m.id
group by m.id, m.project_id, m.name, m.status, m.amount;

create or replace view public.project_labor_costs with (security_invoker = true) as
select
  t.project_id,
  coalesce(sum(t.hours), 0) as approved_hours,
  coalesce(sum(t.hours * t.cost_rate_snapshot), 0) as labor_cost,
  coalesce(sum(t.hours * t.bill_rate_snapshot) filter (where t.billable), 0) as billable_value
from public.timesheets t
where t.status in ('approved', 'invoiced')
group by t.project_id;

create or replace view public.project_financials with (security_invoker = true) as
with budgets as (
  select project_id, sum(total_amount) as approved_budget
  from public.project_budgets
  where status = 'approved'
  group by project_id
),
invoiced as (
  select i.project_id,
         sum(b.total) as invoiced_amount,
         count(*) as invoice_count
  from public.invoices i
  join public.invoice_balances b on b.id = i.id
  where i.status = 'issued' and i.project_id is not null
  group by i.project_id
),
collected as (
  select i.project_id, sum(p.amount) as collected_amount
  from public.payments p
  join public.invoices i on i.id = p.invoice_id
  where i.status = 'issued' and i.project_id is not null
  group by i.project_id
),
expenses as (
  select e.project_id, sum(e.amount) as expense_cost
  from public.project_expenses e
  where e.status = 'approved'
  group by e.project_id
),
wip as (
  select t.project_id,
         sum(t.hours * t.bill_rate_snapshot) as unbilled_time_value
  from public.timesheets t
  where t.status = 'approved' and t.billable
  group by t.project_id
)
select
  p.id as project_id,
  p.name as project_name,
  p.status,
  p.billing_mode,
  p.currency,
  coalesce(b.approved_budget, p.budget_amount, 0) as budget_amount,
  coalesce(i.invoiced_amount, 0) as invoiced_amount,
  coalesce(c.collected_amount, 0) as collected_amount,
  round(greatest(coalesce(i.invoiced_amount, 0) - coalesce(c.collected_amount, 0), 0), 2) as receivable_amount,
  coalesce(l.labor_cost, 0) as labor_cost,
  coalesce(e.expense_cost, 0) as expense_cost,
  round(coalesce(l.labor_cost, 0) + coalesce(e.expense_cost, 0), 2) as direct_cost,
  round(coalesce(i.invoiced_amount, 0) - coalesce(l.labor_cost, 0) - coalesce(e.expense_cost, 0), 2) as gross_margin,
  case
    when coalesce(i.invoiced_amount, 0) > 0
      then round((coalesce(i.invoiced_amount, 0) - coalesce(l.labor_cost, 0) - coalesce(e.expense_cost, 0))
                 / coalesce(i.invoiced_amount, 0) * 100, 1)
    else 0
  end as margin_pct,
  coalesce(w.unbilled_time_value, 0) as wip_time_value,
  coalesce(l.approved_hours, 0) as approved_hours,
  coalesce(i.invoice_count, 0) as invoice_count
from public.projects p
left join budgets b on b.project_id = p.id
left join invoiced i on i.project_id = p.id
left join collected c on c.project_id = p.id
left join expenses e on e.project_id = p.id
left join wip w on w.project_id = p.id
left join public.project_labor_costs l on l.project_id = p.id;

-- 15. Row Level Security
alter table public.employee_cost_rates enable row level security;
alter table public.project_stages enable row level security;
alter table public.project_tasks enable row level security;
alter table public.project_subtasks enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_budgets enable row level security;
alter table public.project_budget_items enable row level security;
alter table public.timesheets enable row level security;
alter table public.invoice_milestone_allocations enable row level security;
alter table public.invoice_time_allocations enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array[
    'project_stages', 'project_tasks', 'project_milestones',
    'project_budgets', 'timesheets'
  ]
  loop
    execute format('drop policy if exists "Users access own %s" on public.%I', t, t);
    execute format(
      'create policy "Users access own %s" on public.%I for all using (public.fn_can_access_project(project_id)) with check (public.fn_can_access_project(project_id))',
      t, t
    );
  end loop;
end $$;

drop policy if exists "Users access own project_subtasks" on public.project_subtasks;
create policy "Users access own project_subtasks" on public.project_subtasks
  for all
  using (
    exists (
      select 1 from public.project_tasks t
      where t.id = task_id and public.fn_can_access_project(t.project_id)
    )
  )
  with check (
    exists (
      select 1 from public.project_tasks t
      where t.id = task_id and public.fn_can_access_project(t.project_id)
    )
  );

drop policy if exists "Users access own project_budget_items" on public.project_budget_items;
create policy "Users access own project_budget_items" on public.project_budget_items
  for all
  using (
    exists (
      select 1 from public.project_budgets b
      where b.id = budget_id and public.fn_can_access_project(b.project_id)
    )
  )
  with check (
    exists (
      select 1 from public.project_budgets b
      where b.id = budget_id and public.fn_can_access_project(b.project_id)
    )
  );

drop policy if exists "Users access own employee_cost_rates" on public.employee_cost_rates;
create policy "Users access own employee_cost_rates" on public.employee_cost_rates
  for all
  using (
    public.app_uid() = user_id
    or user_id = '00000000-0000-0000-0000-000000000000'::uuid
  )
  with check (
    public.app_uid() = user_id
    or user_id = '00000000-0000-0000-0000-000000000000'::uuid
  );

drop policy if exists "Users access own milestone allocations" on public.invoice_milestone_allocations;
create policy "Users access own milestone allocations" on public.invoice_milestone_allocations
  for all
  using (public.fn_can_access_invoice(invoice_id))
  with check (public.fn_can_access_invoice(invoice_id));

drop policy if exists "Users access own time allocations" on public.invoice_time_allocations;
create policy "Users access own time allocations" on public.invoice_time_allocations
  for all
  using (public.fn_can_access_invoice(invoice_id))
  with check (public.fn_can_access_invoice(invoice_id));

-- 16. Permisos de API
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant select, insert, update, delete on
      public.employee_cost_rates, public.project_stages, public.project_tasks,
      public.project_subtasks, public.project_milestones, public.project_budgets,
      public.project_budget_items, public.timesheets,
      public.invoice_milestone_allocations, public.invoice_time_allocations
      to anon;
    grant select on
      public.project_task_progress, public.project_milestone_billing,
      public.project_labor_costs, public.project_financials
      to anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant select, insert, update, delete on
      public.employee_cost_rates, public.project_stages, public.project_tasks,
      public.project_subtasks, public.project_milestones, public.project_budgets,
      public.project_budget_items, public.timesheets,
      public.invoice_milestone_allocations, public.invoice_time_allocations
      to authenticated;
    grant select on
      public.project_task_progress, public.project_milestone_billing,
      public.project_labor_costs, public.project_financials
      to authenticated;
  end if;
end $$;

-- 17. Documentación
comment on table public.project_stages is 'Etapas de ejecución del proyecto';
comment on table public.project_tasks is 'Tareas del proyecto; pueden vincularse a una etapa';
comment on table public.project_subtasks is 'Checklist de una tarea';
comment on table public.project_milestones is 'Hitos entregables; solo approved se puede facturar';
comment on table public.timesheets is 'Horas trabajadas con snapshot de tarifa de costo y venta';
comment on table public.project_budgets is 'Presupuesto versionado del proyecto';
comment on table public.project_budget_items is 'Líneas de presupuesto (mano de obra, gasto, hito, precio fijo)';
comment on table public.invoice_milestone_allocations is 'Importe de factura imputado a un hito';
comment on table public.invoice_time_allocations is 'Hoja de horas imputada a una factura';
comment on view public.project_financials is 'Facturado, cobrado, costo de mano de obra, gastos, margen y WIP por proyecto';
