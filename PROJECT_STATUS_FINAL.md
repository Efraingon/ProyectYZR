# ProyectYZR — Estado final

**Estado: APROBADO / listo para subir a GitHub.**

## Entregado

- Acceso obligatorio con cookie HttpOnly firmada y guardia en `src/proxy.ts`.
- Dashboard maximalista con paleta Monrys, KPIs, dos gráficas de torta y proyección mensual de actividades.
- Directorio de proyectos independiente en `/projects` con buscador, filtros, vista de tarjetas/lista e iconos.
- Módulo de facturación en `/billing`: KPIs, gráfica mensual, clientes, catálogo, cotizaciones, facturas, pagos y rentabilidad por proyecto.
- Integración facturación-proyecto por `project_id`, con métricas de facturado, cobrado y margen en el directorio.
- Modal flotante reutilizable para crear proyectos, con contraste accesible y cierre por `Escape`/backdrop.
- CRUD real sobre Supabase/PostgreSQL con RLS y usuario demo.
- Esquema financiero listo para Supabase en `supabase/billing_schema.sql`, con snapshots, vistas y RLS.
- Arquitectura de proyectos, hitos, tareas, subtareas, timesheets y presupuesto en `PROJECTS_BILLING_ARCHITECTURE.md` y `supabase/projects_module_schema.sql`.
- Factura con descripción del proyecto y selector **+ Agregar producto** desde el catálogo, tanto en el formulario como en el detalle.
- Documentación en `README.md` con objetivo, aporte organizacional, tecnologías, puesta en marcha y notas de producción.

## Verificación

- `npm run build`: correcto.
- `npx playwright test`: 12/12 pruebas en verde.
- Flujo crear → cambiar estado → eliminar probado y limpio en el directorio de proyectos.
- Flujo de facturación probado: crear factura, ver descripción del proyecto, agregar producto, registrar pago y convertir cotización aceptada.

## Nota de persistencia

El módulo de facturación del MVP persiste en `localStorage` porque el proyecto Supabase solo expone la anon key y aún no tiene las tablas financieras. La pantalla indica esta condición y permite restablecer los datos demo.

## Seguridad

`.env.local` no se versiona. Antes de producción deben cambiarse credenciales, `AUTH_SECRET` y las cláusulas demo de RLS, tal como se indica en el `README.md`.
