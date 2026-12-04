# ProyectYZR — Resumen técnico

La documentación actualizada vive en [`README.md`](./README.md). Este archivo conserva un resumen rápido del estado del proyecto.

## Objetivo

Centralizar el registro, seguimiento y proyección de proyectos y actividades en una aplicación web con acceso controlado y datos persistentes en PostgreSQL.

## Stack activo

- Next.js 16.4.6 (App Router + Turbopack)
- React 19 y TypeScript 7
- Tailwind CSS 3.4 + IBM Plex Sans/Mono
- Supabase/PostgreSQL con RLS
- TanStack Query v5 para estado del servidor
- Cookie firmada con HMAC-SHA256 para la sesión
- Playwright para verificación E2E

## Rutas

- `/login`: acceso con `demo` / `proyectyzr2026`
- `/dashboard`: KPIs, gráficas de torta, proyección por actividades y tabla resumida
- `/projects`: directorio propio con búsqueda, filtros y vistas de tarjetas/lista
- `/billing`: facturación, cobros y rentabilidad por proyecto

## Datos

`supabase/schema.sql` define `profiles`, `projects` y `project_activities`, con índices, políticas RLS y el usuario demo `00000000-0000-0000-0000-000000000000`.

`supabase/billing_schema.sql` define clientes, productos, cotizaciones, facturas, pagos y gastos, más las vistas de saldo y rentabilidad. El MVP funciona con persistencia local en el navegador y ofrece un botón para restablecer los datos demo.

`supabase/projects_module_schema.sql` prepara etapas, tareas, subtareas, hitos, presupuesto y timesheets, con tablas puente para facturar hitos/horas y vistas de margen y WIP. El diseño funcional está en `PROJECTS_BILLING_ARCHITECTURE.md`.

## Verificación

`npm run build` y `npx playwright test` pasan correctamente (12/12 pruebas).
