# Facturación y rentabilidad — Arquitectura del MVP

Módulo financiero de ProyectYZR. Conecta clientes, cotizaciones, facturas, pagos y costos
con el directorio de proyectos existente **sin duplicar los datos del proyecto**: todos los
documentos guardan únicamente `project_id`.

## 1. Capas

| Capa | Archivo | Responsabilidad |
| --- | --- | --- |
| Dominio | `src/lib/billing/types.ts` | Entidades `Client`, `Product`, `Quote`, `Invoice`, `Payment`, `Expense` y estados. |
| Datos demo | `src/lib/billing/seed.ts` | Clientes, catálogo, documentos y pagos realistas vinculados al proyecto demo. |
| Reglas y cálculos | `src/lib/billing/store.ts` | Totales, IVA, saldos, estados derivados, numeración, series y hooks de persistencia. |
| Pantalla | `src/app/billing/page.tsx` | Server Component protegido por sesión; carga los proyectos desde Supabase. |
| Workspace | `src/components/billing/billing-workspace.tsx` | KPIs, pestañas, tablas, filtros y acciones CRUD. |
| Modales | `src/components/billing/billing-dialogs.tsx` | Formularios de cliente, producto, gasto, pago y documento, más el detalle de factura. |
| Gráficas | `src/components/billing/billing-charts.tsx` | Emitido vs. cobrado por mes y distribución de cartera. |
| Etiquetas | `src/components/billing/billing-meta.ts` | Colores y textos de estados y métodos de pago. |
| Esquema remoto | `supabase/billing_schema.sql` | Tablas, vistas, RLS y permisos para la futura persistencia en Supabase. |

## 2. Persistencia actual

- El MVP persiste en `localStorage` con la clave `proyectyzr.billing.v1`.
- La pantalla lo indica: **“MVP local · los cambios se guardan en este navegador”**.
- **Restablecer datos demo** vuelve al seed sin afectar proyectos ni actividades de Supabase.
- Motivo: el proyecto Supabase configurado solo expone la anon key; no hay credenciales para
  ejecutar DDL ni tablas financieras creadas todavía.
- La migración remota consiste en ejecutar `supabase/billing_schema.sql` y sustituir
  `readBillingState` / `writeBillingState` por consultas a las tablas equivalentes.

## 3. Modelo y vínculos

```text
Project (Supabase)
  ├── Quote.project_id
  ├── Invoice.project_id
  └── Expense.project_id

Client ──< Quote ──< QuoteLine
       └──< Invoice ──< InvoiceLine
                     └──< Payment

Product ──> QuoteLine / InvoiceLine (solo referencia)
```

- `Quote` e `Invoice` guardan un **snapshot** de descripción, cantidad, precio e IVA en sus
  líneas. Cambiar o desactivar un producto no altera documentos ya emitidos.
- Los datos del proyecto (nombre, estado, fechas) se leen del directorio; no se copian.
- Un documento puede no tener proyecto (`project_id = null`), pero la rentabilidad solo se
  calcula para documentos vinculados.

## 4. Estados

### Cotizaciones

`draft` → `sent` → `accepted` / `rejected` / `expired` → `converted`.

Solo una cotización `accepted` puede convertirse. Al convertirla:

1. Se crea una factura en borrador con las mismas líneas (snapshot).
2. La cotización pasa a `converted` y queda bloqueada para edición/eliminación.
3. La factura conserva `quote_id` para trazabilidad.
4. El total de cotizaciones aceptadas/convertidas forma el **presupuesto** del proyecto.

### Facturas

Estado base editable: `draft`, `issued`, `void`.

Estado mostrado, derivado de pagos y vencimiento:

| Estado | Regla |
| --- | --- |
| `draft` | Borrador; no suma a facturación ni cartera. |
| `issued` | Emitida, sin pagos y dentro del plazo. |
| `partial` | Tiene pagos, pero el saldo es mayor que cero. |
| `paid` | Pagos ≥ total (tolerancia de $0.01). |
| `overdue` | Emitida, con saldo y `dueDate` anterior a hoy. |
| `void` | Anulada; no suma a facturación ni cartera. |

## 5. Reglas de negocio

- No se edita una factura que ya tiene pagos.
- Solo se eliminan facturas en borrador; las emitidas se anulan (`void`).
- No se anula una factura con pagos registrados.
- No se elimina un cliente o producto referenciado por documentos.
- Los pagos no pueden superar el saldo de la factura.
- El monto de un pago debe ser mayor que cero.
- El vencimiento no puede ser anterior a la emisión.
- La numeración es anual y consecutiva: `FAC-YYYY-0001`, `COT-YYYY-0001`.
- Los importes se redondean a dos decimales por línea, IVA y total.

## 6. Flujos principales

### Crear factura

1. Seleccionar cliente, proyecto (opcional), fechas y estado.
2. Añadir una o más líneas; elegir producto autocompleta descripción, precio e IVA.
3. Guardar: se asigna el siguiente número y se persiste el snapshot.
4. Si nace como `issued`, entra en KPIs, cartera y facturación del proyecto.

### Registrar pago

1. Abrir el detalle o la acción de pago de una factura emitida.
2. El formulario propone el saldo pendiente como monto.
3. Guardar: se crea el pago, se recalcula saldo, estado y KPIs.
4. Si el pago cubre el total, la factura pasa a `paid`.

### Convertir cotización

1. La cotización debe estar `accepted`.
2. Se pulsa **Convertir** en la tabla de cotizaciones.
3. Se crea una factura borrador, se abre su detalle y la cotización queda `converted`.
4. La factura puede revisarse y emitirse después.

### Rentabilidad por proyecto

Para cada proyecto:

```text
Presupuesto = Σ cotizaciones aceptadas/convertidas
Facturado   = Σ facturas emitidas (no borrador, no anuladas)
Cobrado     = Σ pagos de facturas emitidas
Pendiente   = Facturado − Cobrado (mínimo 0)
Costos      = Σ gastos imputados al proyecto
Margen      = Cobrado − Costos
Margen %    = Margen / Cobrado × 100
```

## 7. Integración con el directorio

- Cada tarjeta y fila de `/projects` muestra **facturado**, **cobrado** y **margen**.
- El enlace **Facturación** navega a `/billing?project=<id>`.
- La pantalla de facturación abre la pestaña **Facturas** con el filtro de proyecto aplicado.
- Los datos del proyecto siguen viviendo en Supabase; facturación solo guarda el id.

## 8. Migración a Supabase

1. Ejecutar `supabase/schema.sql` y después `supabase/billing_schema.sql`.
2. Revisar las políticas RLS demo antes de producción (quitar el usuario
   `00000000-0000-0000-0000-000000000000`).
3. Reemplazar el hook `useBillingStore` por consultas a:
   - `customers`, `products`
   - `quotes` + `quote_lines`
   - `invoices` + `invoice_lines`
   - `payments`, `project_expenses`
4. Usar las vistas `invoice_balances` y `project_profitability` para no duplicar la lógica
   de estados y márgenes en cliente.
5. Mantener la numeración con una función transaccional o secuencia por usuario/año para
   evitar colisiones concurrentes.

## 9. Gestión de proyectos y facturación por hitos/horas

La extensión del módulo de proyectos se documenta en
[`PROJECTS_BILLING_ARCHITECTURE.md`](./PROJECTS_BILLING_ARCHITECTURE.md) y su DDL en
[`supabase/projects_module_schema.sql`](./supabase/projects_module_schema.sql).

Puntos de integración que no duplican datos:

- `projects` sigue siendo la fuente del cliente, estado, modalidad y presupuesto.
- `project_milestones` y `timesheets` se asignan a facturas mediante
  `invoice_milestone_allocations` e `invoice_time_allocations`.
- La factura conserva sus líneas snapshot; las tablas puente permiten calcular qué hito u
  hora ya fue facturado y liberar asignaciones si la factura se anula.
- En el formulario de factura se muestra la descripción del proyecto seleccionado y el
  selector **+ Agregar producto** permite incorporar líneas del catálogo sin salir del modal.
