-- ============================================================
-- ProyectYZR - Esquema de Facturación + Rentabilidad por proyecto
-- Ejecutar DESPUÉS de supabase/schema.sql en el SQL Editor de Supabase.
-- Idempotente: se puede ejecutar varias veces sin duplicar objetos.
--
-- El MVP actual persiste en localStorage (src/lib/billing/store.ts).
-- Este script es el destino natural cuando se conecte la persistencia
-- remota: mismas entidades, mismos estados y mismas reglas de negocio.
-- ============================================================

-- 0. Dependencias mínimas (schema.sql crea profiles y projects).
do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Ejecuta primero supabase/schema.sql: falta public.profiles';
  end if;
  if to_regclass('public.projects') is null then
    raise exception 'Ejecuta primero supabase/schema.sql: falta public.projects';
  end if;
end $$;

-- 1. Clientes
create table if not exists public.customers (
  id uuid primary key default public.app_uuid(),
  user_id uuid references public.profiles on delete cascade not null,
  name text not null,
  tax_id text,
  contact text,
  email text,
  phone text,
  address text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now()),
  constraint customers_name_check check (length(trim(name)) >= 2 and length(name) <= 160)
);

-- 2. Catálogo de productos / servicios
create table if not exists public.products (
  id uuid primary key default public.app_uuid(),
  user_id uuid references public.profiles on delete cascade not null,
  name text not null,
  description text,
  unit text not null default 'unidad',
  unit_price numeric(14, 2) not null default 0 check (unit_price >= 0),
  tax_rate numeric(5, 2) not null default 16 check (tax_rate >= 0 and tax_rate <= 100),
  active boolean not null default true,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now()),
  constraint products_name_check check (length(trim(name)) >= 2 and length(name) <= 160)
);

-- 3. Cotizaciones
create table if not exists public.quotes (
  id uuid primary key default public.app_uuid(),
  user_id uuid references public.profiles on delete cascade not null,
  number text not null,
  customer_id uuid references public.customers on delete restrict not null,
  project_id uuid references public.projects on delete set null,
  issue_date date not null default current_date,
  valid_until date,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'accepted', 'rejected', 'expired', 'converted')),
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now()),
  unique (user_id, number)
);

-- 4. Líneas de cotización.
-- Se guarda snapshot de descripción/precio/IVA: cambiar el producto después
-- no altera documentos ya emitidos.
create table if not exists public.quote_lines (
  id uuid primary key default public.app_uuid(),
  quote_id uuid references public.quotes on delete cascade not null,
  product_id uuid references public.products on delete set null,
  position integer not null default 0,
  description text not null,
  quantity numeric(14, 3) not null default 1 check (quantity > 0),
  unit_price numeric(14, 2) not null default 0 check (unit_price >= 0),
  tax_rate numeric(5, 2) not null default 16 check (tax_rate >= 0 and tax_rate <= 100)
);

-- 5. Facturas
create table if not exists public.invoices (
  id uuid primary key default public.app_uuid(),
  user_id uuid references public.profiles on delete cascade not null,
  number text not null,
  customer_id uuid references public.customers on delete restrict not null,
  project_id uuid references public.projects on delete set null,
  quote_id uuid references public.quotes on delete set null,
  issue_date date not null default current_date,
  due_date date,
  -- Estado base editable. El estado mostrado (partial/paid/overdue) se deriva
  -- de los pagos y del vencimiento en public.invoice_balances.
  status text not null default 'draft' check (status in ('draft', 'issued', 'void')),
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now()),
  unique (user_id, number)
);

-- 6. Líneas de factura (snapshot, igual que quote_lines)
create table if not exists public.invoice_lines (
  id uuid primary key default public.app_uuid(),
  invoice_id uuid references public.invoices on delete cascade not null,
  product_id uuid references public.products on delete set null,
  position integer not null default 0,
  description text not null,
  quantity numeric(14, 3) not null default 1 check (quantity > 0),
  unit_price numeric(14, 2) not null default 0 check (unit_price >= 0),
  tax_rate numeric(5, 2) not null default 16 check (tax_rate >= 0 and tax_rate <= 100)
);

-- 7. Pagos
create table if not exists public.payments (
  id uuid primary key default public.app_uuid(),
  user_id uuid references public.profiles on delete cascade not null,
  invoice_id uuid references public.invoices on delete cascade not null,
  paid_on date not null default current_date,
  amount numeric(14, 2) not null check (amount > 0),
  method text not null default 'transfer'
    check (method in ('transfer', 'cash', 'card', 'check', 'other')),
  reference text,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 8. Costos imputados al proyecto (rentabilidad)
create table if not exists public.project_expenses (
  id uuid primary key default public.app_uuid(),
  user_id uuid references public.profiles on delete cascade not null,
  project_id uuid references public.projects on delete cascade not null,
  category text not null default 'otros',
  description text,
  amount numeric(14, 2) not null check (amount >= 0),
  spent_on date not null default current_date,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 9. updated_at automático
drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_quotes_updated_at on public.quotes;
create trigger trg_quotes_updated_at before update on public.quotes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_invoices_updated_at on public.invoices;
create trigger trg_invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

-- 10. Índices
create index if not exists idx_customers_user on public.customers (user_id);
create index if not exists idx_customers_status on public.customers (status);
create index if not exists idx_products_user on public.products (user_id);
create index if not exists idx_quotes_user on public.quotes (user_id);
create index if not exists idx_quotes_customer on public.quotes (customer_id);
create index if not exists idx_quotes_project on public.quotes (project_id);
create index if not exists idx_quote_lines_quote on public.quote_lines (quote_id);
create index if not exists idx_invoices_user on public.invoices (user_id);
create index if not exists idx_invoices_customer on public.invoices (customer_id);
create index if not exists idx_invoices_project on public.invoices (project_id);
create index if not exists idx_invoices_status on public.invoices (status);
create index if not exists idx_invoices_due on public.invoices (due_date);
create index if not exists idx_invoice_lines_invoice on public.invoice_lines (invoice_id);
create index if not exists idx_payments_invoice on public.payments (invoice_id);
create index if not exists idx_payments_user on public.payments (user_id);
create index if not exists idx_project_expenses_project on public.project_expenses (project_id);
create index if not exists idx_project_expenses_user on public.project_expenses (user_id);

-- 11. Vista de totales por documento
-- security_invoker hace que las RLS de las tablas base se apliquen al consultar la vista.
create or replace view public.document_totals with (security_invoker = true) as
select
  'quote'::text as document_type,
  ql.quote_id as document_id,
  round(sum(ql.quantity * ql.unit_price), 2) as subtotal,
  round(sum(ql.quantity * ql.unit_price * ql.tax_rate / 100), 2) as tax,
  round(sum(ql.quantity * ql.unit_price * (1 + ql.tax_rate / 100)), 2) as total
from public.quote_lines ql
group by ql.quote_id
union all
select
  'invoice'::text as document_type,
  il.invoice_id as document_id,
  round(sum(il.quantity * il.unit_price), 2) as subtotal,
  round(sum(il.quantity * il.unit_price * il.tax_rate / 100), 2) as tax,
  round(sum(il.quantity * il.unit_price * (1 + il.tax_rate / 100)), 2) as total
from public.invoice_lines il
group by il.invoice_id;

-- 12. Vista de saldo y estado calculado de cada factura
create or replace view public.invoice_balances with (security_invoker = true) as
select
  i.id,
  i.user_id,
  i.number,
  i.customer_id,
  i.project_id,
  i.issue_date,
  i.due_date,
  i.status as base_status,
  coalesce(t.total, 0) as total,
  coalesce(p.paid, 0) as paid,
  round(greatest(coalesce(t.total, 0) - coalesce(p.paid, 0), 0), 2) as balance,
  case
    when i.status = 'void' then 'void'
    when i.status = 'draft' then 'draft'
    when coalesce(p.paid, 0) >= coalesce(t.total, 0) and coalesce(t.total, 0) > 0 then 'paid'
    when coalesce(p.paid, 0) > 0 then 'partial'
    when i.due_date is not null and i.due_date < current_date then 'overdue'
    else 'issued'
  end as computed_status
from public.invoices i
left join public.document_totals t
  on t.document_type = 'invoice' and t.document_id = i.id
left join (
  select invoice_id, sum(amount) as paid
  from public.payments
  group by invoice_id
) p on p.invoice_id = i.id;

-- 13. Vista de rentabilidad por proyecto
-- Presupuesto = cotizaciones aceptadas o convertidas.
-- Facturado = facturas emitidas (no anuladas ni borradores).
-- Cobrado = pagos de esas facturas.
-- Costos = gastos imputados al proyecto.
create or replace view public.project_profitability with (security_invoker = true) as
with budgets as (
  select q.project_id, sum(t.total) as budget
  from public.quotes q
  join public.document_totals t
    on t.document_type = 'quote' and t.document_id = q.id
  where q.status in ('accepted', 'converted') and q.project_id is not null
  group by q.project_id
),
invoiced as (
  select i.project_id, sum(b.total) as invoiced, count(*) as invoice_count
  from public.invoices i
  join public.invoice_balances b on b.id = i.id
  where i.status = 'issued' and i.project_id is not null
  group by i.project_id
),
collected as (
  select i.project_id, sum(p.amount) as collected
  from public.payments p
  join public.invoices i on i.id = p.invoice_id
  where i.status = 'issued' and i.project_id is not null
  group by i.project_id
),
costs as (
  select e.project_id, sum(e.amount) as costs
  from public.project_expenses e
  group by e.project_id
)
select
  pr.id as project_id,
  pr.name as project_name,
  coalesce(b.budget, 0) as budget,
  coalesce(i.invoiced, 0) as invoiced,
  coalesce(c.collected, 0) as collected,
  round(greatest(coalesce(i.invoiced, 0) - coalesce(c.collected, 0), 0), 2) as pending,
  coalesce(co.costs, 0) as costs,
  round(coalesce(c.collected, 0) - coalesce(co.costs, 0), 2) as margin,
  case
    when coalesce(c.collected, 0) > 0
      then round((coalesce(c.collected, 0) - coalesce(co.costs, 0)) / coalesce(c.collected, 0) * 100, 1)
    else 0
  end as margin_pct,
  coalesce(i.invoice_count, 0) as invoice_count
from public.projects pr
left join budgets b on b.project_id = pr.id
left join invoiced i on i.project_id = pr.id
left join collected c on c.project_id = pr.id
left join costs co on co.project_id = pr.id;

-- 14. Row Level Security (modo demo, igual que projects/activities)
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_lines enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.payments enable row level security;
alter table public.project_expenses enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['customers', 'products', 'quotes', 'invoices', 'payments', 'project_expenses']
  loop
    execute format('drop policy if exists "Users manage own %s" on public.%I', t, t);
    execute format(
      'create policy "Users manage own %s" on public.%I for all using (public.app_uid() = user_id or user_id = ''00000000-0000-0000-0000-000000000000''::uuid) with check (public.app_uid() = user_id or user_id = ''00000000-0000-0000-0000-000000000000''::uuid)',
      t,
      t
    );
  end loop;
end $$;

-- Líneas: el acceso se deriva del documento padre.
drop policy if exists "Users manage quote lines" on public.quote_lines;
create policy "Users manage quote lines" on public.quote_lines
  for all
  using (
    exists (
      select 1 from public.quotes q
      where q.id = quote_id
        and (q.user_id = public.app_uid() or q.user_id = '00000000-0000-0000-0000-000000000000'::uuid)
    )
  )
  with check (
    exists (
      select 1 from public.quotes q
      where q.id = quote_id
        and (q.user_id = public.app_uid() or q.user_id = '00000000-0000-0000-0000-000000000000'::uuid)
    )
  );

drop policy if exists "Users manage invoice lines" on public.invoice_lines;
create policy "Users manage invoice lines" on public.invoice_lines
  for all
  using (
    exists (
      select 1 from public.invoices i
      where i.id = invoice_id
        and (i.user_id = public.app_uid() or i.user_id = '00000000-0000-0000-0000-000000000000'::uuid)
    )
  )
  with check (
    exists (
      select 1 from public.invoices i
      where i.id = invoice_id
        and (i.user_id = public.app_uid() or i.user_id = '00000000-0000-0000-0000-000000000000'::uuid)
    )
  );

-- 15. Permisos para los roles de la API
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant select, insert, update, delete on
      public.customers, public.products, public.quotes, public.quote_lines,
      public.invoices, public.invoice_lines, public.payments, public.project_expenses
      to anon;
    grant select on public.document_totals, public.invoice_balances, public.project_profitability to anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant select, insert, update, delete on
      public.customers, public.products, public.quotes, public.quote_lines,
      public.invoices, public.invoice_lines, public.payments, public.project_expenses
      to authenticated;
    grant select on public.document_totals, public.invoice_balances, public.project_profitability to authenticated;
  end if;
end $$;

-- 16. Documentación
comment on table public.customers is 'Clientes de facturación (no duplican datos de proyectos)';
comment on table public.products is 'Catálogo de productos/servicios con IVA por defecto';
comment on table public.quotes is 'Cotizaciones; aceptadas/convertidas alimentan el presupuesto del proyecto';
comment on table public.invoices is 'Facturas; se vinculan a proyectos por project_id. Estado mostrado en invoice_balances';
comment on table public.payments is 'Pagos conciliados contra facturas';
comment on table public.project_expenses is 'Costos imputados al proyecto para calcular rentabilidad';
comment on view public.invoice_balances is 'Total, pagado, saldo y estado derivado (draft/issued/partial/paid/overdue/void)';
comment on view public.project_profitability is 'Presupuesto, facturado, cobrado, costo y margen por proyecto';
