# Arquitectura funcional — Proyectos + Facturación

Documento de diseño para integrar la gestión de proyectos con la facturación existente
(`src/lib/billing`, `supabase/billing_schema.sql`) **sin duplicar datos**.

- **Fuente única de verdad:** el proyecto vive en `projects`; facturación solo guarda `project_id`.
- **Importes históricos:** cotizaciones, facturas y horas guardan *snapshots* de precio/tarifa.
- **Costos reales:** horas aprobadas × tarifa de costo + gastos aprobados.
- **Cierre contable:** una factura emitida no se edita; se anula o se corrige con nota de crédito.

El DDL ejecutable está en [`supabase/projects_module_schema.sql`](./supabase/projects_module_schema.sql).

---

## 1. Modelo de datos y relaciones (ERD)

```text
profiles ──────────────┐
  │ manager_id          │ user_id (empleado)
  ▼                     ▼
projects ──────────── timesheets ────── employee_cost_rates
  │  │  │  │  │
  │  │  │  │  └── project_budgets ── project_budget_items
  │  │  │  └───── project_milestones ── invoice_milestone_allocations ── invoices
  │  │  └──────── project_tasks ── project_subtasks
  │  └─────────── project_stages
  └────────────── project_expenses ── suppliers (fase 2)

customers ──< quotes ──< quote_lines
     │           │
     │           └── projects.source_quote_id
     └──< invoices ──< invoice_lines
                 ├──< payments
                 ├──< invoice_milestone_allocations
                 └──< invoice_time_allocations ── timesheets

products ──> quote_lines / invoice_lines / project_budget_items
```

### 1.1 `projects` (extiende la tabla existente)

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid PK | ya existe |
| `user_id` | uuid FK `profiles` | dueño del proyecto |
| `code` | text | código legible, único por usuario (`PRY-2026-0001`) |
| `name` | text | obligatorio, 3–100 caracteres |
| `description` | text | alcance resumido |
| `client_id` | uuid FK `customers` | cliente facturable; puede ser null en proyectos internos |
| `source_quote_id` | uuid FK `quotes` | cotización que originó el proyecto |
| `manager_id` | uuid FK `profiles` | responsable del proyecto |
| `status` | text | `draft`, `active`, `paused`, `completed`, `cancelled` (+ legacy `pending`, `archived`) |
| `billing_mode` | text | `fixed_price`, `milestones`, `time_materials`, `mixed` |
| `currency` | text | ISO 4217, por defecto `USD` |
| `budget_amount` | numeric(14,2) | presupuesto aprobado vigente (cache de `project_budgets`) |
| `start_date` / `end_date` | date | planificado |
| `closed_at` | timestamptz | se llena al finalizar/cancelar |
| `created_at` / `updated_at` | timestamptz | auditoría |

> `projects.status` actual usa `pending/active/completed/archived`. La migración agrega
> `draft/paused/cancelled` sin romper los valores existentes. Mapeo sugerido:
> `pending → draft`, `active → active`, `completed → completed`, `archived → cancelled`
> (o se conserva `archived` como estado de solo lectura).

### 1.2 `project_stages` — etapas

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid PK | |
| `project_id` | uuid FK `projects` | `on delete cascade` |
| `name` | text | obligatorio |
| `description` | text | |
| `position` | integer | orden dentro del proyecto |
| `status` | text | `pending`, `in_progress`, `completed`, `blocked` |
| `planned_start` / `planned_end` | date | planificación |
| `actual_start` / `actual_end` | date | ejecución |
| `weight` | numeric(5,2) | peso para avance (suma 100 por proyecto) |
| `created_at` / `updated_at` | timestamptz | auditoría |

### 1.3 `project_tasks` — tareas

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid PK | |
| `project_id` | uuid FK `projects` | obligatorio |
| `stage_id` | uuid FK `project_stages` | `on delete set null` |
| `code` | text | opcional, único por proyecto |
| `title` | text | obligatorio |
| `description` | text | |
| `status` | text | `todo`, `in_progress`, `blocked`, `done`, `cancelled` |
| `priority` | text | `low`, `medium`, `high`, `critical` |
| `assignee_id` | uuid FK `profiles` | responsable |
| `estimated_hours` | numeric(8,2) | ≥ 0 |
| `billable` | boolean | por defecto `true` |
| `start_date` / `due_date` | date | |
| `completed_at` | timestamptz | |
| `position` | integer | orden |
| `created_at` / `updated_at` | timestamptz | auditoría |

### 1.4 `project_subtasks` — subtareas / checklist

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid PK | |
| `task_id` | uuid FK `project_tasks` | `on delete cascade` |
| `title` | text | obligatorio |
| `done` | boolean | por defecto `false` |
| `assignee_id` | uuid FK `profiles` | opcional |
| `estimated_hours` | numeric(8,2) | opcional |
| `completed_at` | timestamptz | |
| `position` | integer | orden |

### 1.5 `project_milestones` — hitos facturables

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid PK | |
| `project_id` | uuid FK `projects` | obligatorio |
| `stage_id` | uuid FK `project_stages` | opcional |
| `name` | text | obligatorio |
| `description` | text | entregable verificable |
| `due_date` | date | |
| `amount` | numeric(14,2) | importe facturable del hito |
| `billing_percentage` | numeric(5,2) | alternativa a `amount` para precio fijo |
| `status` | text | `pending`, `in_progress`, `completed`, `approved`, `invoiced`, `cancelled` |
| `completed_at` / `approved_at` | timestamptz | |
| `approved_by` | uuid FK `profiles` | quién acepta el entregable |
| `evidence_url` | text | acta, enlace o documento |
| `created_at` / `updated_at` | timestamptz | auditoría |

**Regla:** solo un hito `approved` puede facturarse. La suma de asignaciones a facturas
no puede superar `amount` (o `billing_percentage × presupuesto`).

### 1.6 `timesheets` — registro de horas

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid FK `profiles` | empleado que registra |
| `project_id` | uuid FK `projects` | imputación obligatoria |
| `task_id` | uuid FK `project_tasks` | opcional |
| `work_date` | date | no futura salvo permiso |
| `hours` | numeric(5,2) | `> 0` y `<= 24` |
| `description` | text | trabajo realizado |
| `cost_rate_snapshot` | numeric(12,2) | tarifa de costo al registrar |
| `bill_rate_snapshot` | numeric(12,2) | tarifa de venta al registrar |
| `billable` | boolean | si es facturable |
| `status` | text | `draft`, `submitted`, `approved`, `rejected`, `invoiced` |
| `submitted_at` / `approved_at` | timestamptz | |
| `approved_by` | uuid FK `profiles` | |
| `rejected_reason` | text | |
| `created_at` / `updated_at` | timestamptz | auditoría |

**Costo de mano de obra** = `sum(hours × cost_rate_snapshot)` de horas `approved` o `invoiced`.

### 1.7 `project_budgets` y `project_budget_items` — presupuesto

`project_budgets`:

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid PK | |
| `project_id` | uuid FK `projects` | |
| `version` | integer | consecutivo por proyecto |
| `status` | text | `draft`, `approved`, `superseded` |
| `currency` | text | |
| `total_amount` | numeric(14,2) | suma de ítems |
| `labor_amount` | numeric(14,2) | |
| `expense_amount` | numeric(14,2) | |
| `contingency_pct` | numeric(5,2) | |
| `approved_by` / `approved_at` | uuid / timestamptz | |
| `notes` | text | |
| `created_at` | timestamptz | |

`project_budget_items`:

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid PK | |
| `budget_id` | uuid FK `project_budgets` | `on delete cascade` |
| `kind` | text | `labor`, `expense`, `milestone`, `fixed_fee` |
| `description` | text | |
| `quantity` | numeric(14,3) | |
| `unit` | text | hora, día, servicio, etc. |
| `unit_cost` | numeric(14,2) | costo interno |
| `unit_price` | numeric(14,2) | precio de venta |
| `tax_rate` | numeric(5,2) | IVA |
| `stage_id` / `milestone_id` | uuid | imputación opcional |
| `position` | integer | |

Solo un presupuesto `approved` por proyecto; al aprobar una nueva versión, la anterior
pasa a `superseded`. El presupuesto aprobado alimenta `projects.budget_amount`.

### 1.8 Tablas puente de facturación

`invoice_milestone_allocations`:

| Campo | Tipo | Regla |
| --- | --- | --- |
| `invoice_id` | uuid FK `invoices` | |
| `milestone_id` | uuid FK `project_milestones` | |
| `amount` | numeric(14,2) | > 0 |
| `created_at` | timestamptz | |
| PK | `(invoice_id, milestone_id)` | |

`invoice_time_allocations`:

| Campo | Tipo | Regla |
| --- | --- | --- |
| `invoice_id` | uuid FK `invoices` | |
| `timesheet_id` | uuid FK `timesheets` | único |
| `amount` | numeric(14,2) | `hours × bill_rate_snapshot` |
| `created_at` | timestamptz | |

Las tablas puente permiten facturar hitos u horas sin copiar sus datos en la factura.
La factura conserva además líneas snapshot para el documento legal.

### 1.9 `employee_cost_rates` — tarifas por empleado

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid FK `profiles` | |
| `role` | text | rol/categoría |
| `cost_per_hour` | numeric(12,2) | ≥ 0 |
| `bill_per_hour` | numeric(12,2) | ≥ 0 |
| `currency` | text | |
| `valid_from` / `valid_to` | date | vigencia |
| `created_at` | timestamptz | |

Al crear una hoja de horas se copian las tarifas vigentes en los campos `*_snapshot`.

---

## 2. Reglas de integración Proyectos ↔ Facturación

### 2.1 Origen del proyecto

**A. Manual**

1. Se crea desde `/projects` en estado `draft`.
2. Se define `billing_mode`, cliente, presupuesto y responsable.
3. Al aprobarse el presupuesto pasa a `active`.

**B. Desde cotización aceptada (recomendado)**

1. La cotización pasa a `accepted`.
2. El usuario pulsa **Crear proyecto desde cotización** (MVP) o se dispara automáticamente
   (Fase 2).
3. Si `quotes.project_id` ya existe, se reutiliza: **no se crea otro proyecto**.
4. Si no existe:
   - se crea `projects` con `source_quote_id = quote.id`, `client_id = quote.customer_id`,
     `billing_mode` sugerido y `status = draft`;
   - se copian las líneas de la cotización a `project_budgets` versión 1 (`draft`);
   - se vincula `quotes.project_id` al nuevo proyecto.
5. La cotización convertida en factura mantiene su `quote_id`; la factura mantiene
   `project_id` para imputar ingresos y costos.

### 2.2 Modalidades de facturación

| Modalidad | Qué se factura | Regla de corte |
| --- | --- | --- |
| **Precio fijo** (`fixed_price`) | El proyecto completo o % de avance | Total facturado ≤ presupuesto aprobado + change orders aprobadas. |
| **Por hitos** (`milestones`) | Hitos `approved` | Σ asignaciones por hito ≤ `milestone.amount`. Hito pasa a `invoiced` al cubrirse. |
| **Por horas** (`time_materials`) | Horas `approved`, `billable` y no facturadas | Se factura `hours × bill_rate_snapshot`. No se factura dos veces la misma hoja. |
| **Mixta** (`mixed`) | Hitos + horas + gastos facturables | Cada concepto respeta su propia regla y tope. |

**Precio fijo — avance:** se permite facturar un porcentaje del presupuesto con
`invoice.project_id` y una línea de concepto; el control se hace contra
`projects.budget_amount`. Para mayor trazabilidad se recomienda crear hitos internos
aunque el cliente vea “pago por avance”.

**Hitos:** flujo `pending → in_progress → completed → approved → invoiced`.
Solo `approved` es facturable. La aprobación debe registrar `approved_by`, fecha y evidencia.
Si una factura se anula, sus asignaciones se eliminan o revierten y los hitos vuelven a
`approved`.

**Horas:** flujo `draft → submitted → approved → invoiced`.
Solo `approved` es facturable. La factura crea `invoice_time_allocations` y marca las horas
como `invoiced` en la misma transacción. Si la factura se anula, las horas vuelven a
`approved` y quedan disponibles para refacturar.

### 2.3 Imputación de costos y rentabilidad

```text
costo_mano_obra   = Σ (timesheets.hours × timesheets.cost_rate_snapshot)
                    donde status IN ('approved', 'invoiced')

costo_gastos      = Σ (project_expenses.amount)
                    donde status = 'approved' (o 'registrado' en el MVP)

costo_directo     = costo_mano_obra + costo_gastos

ingreso_facturado = Σ (invoice_balances.total)
                    donde invoice.status = 'issued' y project_id = proyecto

ingreso_cobrado   = Σ (payments.amount) de esas facturas

margen_bruto      = ingreso_facturado − costo_directo
margen_cobrado    = ingreso_cobrado − costo_directo
margen_pct        = margen_bruto / ingreso_facturado × 100

WIP (trabajo en curso) = horas aprobadas no facturadas × bill_rate_snapshot
                       + hitos aprobados no facturados
```

- Las tarifas se congelan en la hoja de horas: cambiar una tarifa después no altera
  la rentabilidad histórica.
- Los gastos deben tener `project_id`; un gasto sin proyecto es gasto operativo y no
  afecta el margen del proyecto.
- El MVP puede mostrar costo con horas `approved`; Fase 2 incorpora `invoiced`, WIP y
  reconocimiento de ingresos por devengo.

---

## 3. Flujos de estado y validaciones

### 3.1 Proyecto

```text
draft ──► active ──► completed
  │         │  ▲
  │         ▼  │
  └──────► paused
  │
  └──────► cancelled
```

| Transición | Condición |
| --- | --- |
| `draft → active` | presupuesto aprobado, cliente y modalidad definidos. |
| `active → paused` | motivo registrado; no se bloquean consultas ni facturas ya emitidas. |
| `paused → active` | se reanuda; se validan fechas. |
| `active/paused → completed` | sin timesheets en `draft`/`submitted`, hitos en estado no cancelado, presupuesto aprobado. |
| `draft/active/paused → cancelled` | motivo obligatorio; no se permiten nuevas horas/gastos. |
| `completed/cancelled` | solo lectura para horas, gastos, tareas e hitos. Se permiten facturas de cierre y pagos. |

**Bloqueos duros**

- No crear/editar timesheets, tareas, subtareas, hitos ni gastos en proyectos
  `completed` o `cancelled`.
- No modificar el presupuesto aprobado de un proyecto cerrado.
- No borrar un proyecto con facturas, pagos u horas aprobadas; se cancela/archiva.
- No imputar una tarea, hito, hora o gasto a un proyecto distinto del documento padre.

### 3.2 Hoja de horas (aprobación antes de facturar)

```text
draft ──► submitted ──► approved ──► invoiced
  ▲            │
  └── rejected ┘
```

| Regla | Detalle |
| --- | --- |
| `hours > 0` y `hours <= 24` | validación por registro. |
| Suma diaria | un empleado no puede superar 24 h por fecha (trigger). |
| Edición | solo `draft` y `rejected` pueden editarse. |
| Envío | `submitted` congela horas, fecha y tarifas. |
| Aprobación | solo rol manager/admin; registra `approved_by` y `approved_at`. |
| Rechazo | exige `rejected_reason`; vuelve a `draft`. |
| Facturación | solo `approved` y `billable = true`; pasa a `invoiced` al asignarse a factura. |
| Anulación de factura | libera las horas a `approved` para refacturar. |

### 3.3 Hito

| Regla | Detalle |
| --- | --- |
| `completed → approved` | requiere evidencia y aprobador; no se aprueba solo por fecha. |
| Facturación | solo `approved`; importe acumulado ≤ `amount`. |
| Sobre-facturación | bloqueada salvo `change_order` aprobada que incremente el importe. |
| Cierre | un hito `cancelled` libera su importe del presupuesto facturable. |

### 3.4 Factura

Se mantienen las reglas actuales:

- No editar una factura con pagos.
- Solo eliminar borradores; emitidas se anulan.
- No anular con pagos registrados.
- Vencimiento ≥ fecha de emisión.
- Pago ≤ saldo.

Reglas nuevas:

- Una factura emitida con `project_id` debe tener al menos una línea o asignación
  (hito, hora o concepto) que justifique el importe.
- La suma de asignaciones de hitos/horas no puede superar el total de la factura.
- Anular una factura revierte las asignaciones y libera hitos/horas.

### 3.5 Validaciones de integridad

| Validación | Implementación sugerida |
| --- | --- |
| Proyecto cerrado | trigger `BEFORE INSERT/UPDATE` en timesheets, tasks, milestones, expenses. |
| Tarea pertenece al proyecto | FK compuesta o trigger. |
| Hito pertenece al proyecto de la factura | trigger en `invoice_milestone_allocations`. |
| Horas del mes | trigger `BEFORE INSERT/UPDATE` con `sum(hours)` por usuario/fecha. |
| No facturar dos veces una hora | `UNIQUE(timesheet_id)` en `invoice_time_allocations`. |
| No facturar dos veces un hito | suma de asignaciones ≤ `amount`; estado `invoiced` al 100 %. |
| Tarifas históricas | snapshots en `timesheets`; no recalcular con tarifas actuales. |
| Cierre de proyecto | función `fn_can_close_project(project_id)` usada por la acción de cierre. |

---

## 4. MVP vs. Fase 2

### MVP (salida rápida, 2–4 semanas)

**Proyectos**

- Extender `projects` con `code`, `client_id`, `manager_id`, `billing_mode`,
  `budget_amount`, `start_date`, `end_date`.
- Estados nuevos `draft`, `paused`, `cancelled` manteniendo compatibilidad con los actuales.
- CRUD de etapas, tareas y subtareas simples.
- Checklist de subtareas dentro de la tarea.

**Tiempo y costos**

- Timesheets con `draft/submitted/approved/rejected`.
- Tarifa de costo/venta por empleado con snapshot al registrar.
- Aprobación manual por manager.
- Gastos existentes (`project_expenses`) imputados al proyecto.
- Vista de rentabilidad: facturado, cobrado, costo mano de obra, gastos y margen.

**Facturación**

- Hitos con importe y aprobación.
- Vincular factura ↔ hitos (`invoice_milestone_allocations`).
- Vincular factura ↔ horas aprobadas (`invoice_time_allocations`).
- Facturación a precio fijo por concepto/proyecto.
- Reglas de bloqueo de proyectos cerrados y de doble facturación.

**Origen**

- Botón **Crear proyecto desde cotización aceptada** (manual).
- Si la cotización ya tiene `project_id`, se reutiliza.

**Presupuesto**

- Versión 1 del presupuesto, editable en `draft`, aprobable una vez.
- Ítems de mano de obra, gastos, hitos y precio fijo.

### Fase 2

- Creación automática de proyecto al aprobar cotización (evento/trigger).
- Plantillas de proyecto, etapas y tareas por tipo de servicio.
- Change orders y control de alcance con impacto en presupuesto.
- Facturación automática de hitos/horas y programación de recurrencias.
- WIP, reconocimiento de ingresos, notas de crédito y multi-moneda.
- Compras/proveedores, órdenes de compra y cuentas por pagar.
- Capacidad y planificación de recursos; forecast de margen.
- Flujos de aprobación configurables y matriz de permisos.
- Portal del cliente, integraciones contables y API pública.
- Presupuesto por escenarios y comparación plan vs. real.

---

## 5. Plan de implementación sobre el código actual

1. **SQL:** ejecutar `billing_schema.sql` y después `projects_module_schema.sql`.
2. **Tipos:** ampliar `src/lib/types.ts` con `ProjectLifecycleStatus`, `BillingMode`,
   `Timesheet`, `Milestone`, `Task`, `Stage` y `ProjectBudget`.
3. **Datos:** crear `src/lib/projects/store.ts` y `seed.ts` con la misma estrategia del MVP
   de facturación (localStorage) mientras no haya DDL remoto.
4. **Pantalla:** `/projects/[id]` con pestañas Resumen, Etapas/Tareas, Hitos, Horas,
   Presupuesto y Facturación.
5. **Integración:** en el detalle del proyecto, botón **Facturar hito** y **Facturar horas**
   que abren la factura con asignaciones.
6. **Facturación:** conservar `project_id` en facturas; añadir las tablas puente al modelo
   de lectura de rentabilidad.
7. **Migración:** cuando existan credenciales DDL, reemplazar localStorage por Supabase y
   mover las validaciones críticas a triggers/transacciones.

> El principio se mantiene: **proyecto una sola vez, factura por referencia**. Los datos
> descriptivos del proyecto no se copian en la factura; solo se congelan importes,
> descripciones de línea y tarifas necesarias para el documento legal.
