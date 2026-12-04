# ProyectYZR

Aplicación web para registrar, gestionar y proyectar proyectos, sus actividades y su facturación. Construida con **Next.js 16 (App Router)** y **Supabase/PostgreSQL**, con acceso obligatorio por usuario y contraseña.

Repositorio: <https://github.com/Efraingon/ProyectYZR>

---

## 1. Objetivo del proyecto

ProyectYZR nace para sustituir el seguimiento disperso de proyectos (correos, hojas de cálculo y listas informales) por una **única aplicación web** donde la organización pueda:

- Registrar proyectos con nombre, descripción, estado y fecha de inicio.
- Mantener una bitácora de actividades por proyecto.
- Visualizar el avance mediante indicadores, gráficas de torta y una proyección mensual de actividades.
- Gestionar el ciclo de vida del proyecto: pendiente → en curso → completado, además de archivado.
- Emitir cotizaciones y facturas, registrar pagos y consultar el saldo de cada documento.
- Medir la rentabilidad de cada proyecto cruzando presupuesto, facturado, cobrado y costos imputados.
- Acceder solo después de autenticarse, con datos persistidos en PostgreSQL y políticas de seguridad por fila.

En resumen: **centralizar la operación y dar visibilidad del estado real de los proyectos a la organización.**

---

## 2. Aporte a la organización

| Aporte | Descripción |
| --- | --- |
| **Visibilidad única** | Dashboard con KPIs, distribución de estados, avance de actividades y proyección del próximo mes. |
| **Trazabilidad** | Cada proyecto y actividad conserva `created_at` / `updated_at`, estado y descripción. |
| **Toma de decisiones** | La proyección por actividades se calcula con datos reales de los últimos 3 meses, no con valores inventados. |
| **Control de acceso** | Ruta protegida por cookie firmada HttpOnly; las consultas se repiten en el servidor antes de renderizar datos. |
| **Seguridad de datos** | Row Level Security (RLS) en Supabase: cada usuario solo gestiona sus proyectos y actividades. |
| **Eficiencia operativa** | CRUD completo desde el dashboard y desde un directorio dedicado, con búsqueda, filtros y vistas. |
| **Facturación conectada** | Cotizaciones, facturas, pagos y gastos vinculados por `project_id`, sin duplicar los datos del proyecto. |
| **Rentabilidad visible** | Cada proyecto muestra presupuesto, facturado, cobrado y margen real a partir de sus documentos y costos. |
| **Base para crecimiento** | Esquema idempotente, tipos compartidos y componentes separados para ampliar módulos o cambiar el diseño. |

---

## 3. Tecnologías utilizadas

| Capa | Tecnología | Uso en el proyecto |
| --- | --- | --- |
| Framework | **Next.js 16.4.6** (App Router, Turbopack) | Rutas, Server Components, Server Actions y `proxy.ts` para la guardia de rutas. |
| UI | **React 19** | Componentes interactivos del dashboard, directorio y modal flotante. |
| Lenguaje | **TypeScript 7** | Tipado de entidades, acciones y respuestas de Supabase. |
| Estilos | **Tailwind CSS 3.4** + CSS personalizado | Diseño maximalista con paleta Monrys e IBM Plex Sans/Mono. |
| Base de datos | **Supabase / PostgreSQL** | Tablas `profiles`, `projects`, `project_activities`, índices y RLS. Los esquemas de facturación y gestión de proyectos están en `supabase/billing_schema.sql` y `supabase/projects_module_schema.sql`. |
| Persistencia MVP | **localStorage** | El módulo de facturación guarda sus datos en el navegador mientras se habilitan las tablas remotas. |
| Cliente de datos | **@supabase/supabase-js** | Clientes para servidor y navegador. |
| Estado del servidor | **TanStack Query v5** | Caché e invalidación después de crear, actualizar o eliminar proyectos. |
| Autenticación | **Web Crypto API (HMAC-SHA256)** | Token de sesión firmado almacenado en cookie HttpOnly. |
| Gráficas | **SVG + CSS** | Donuts y barras de proyección, sin dependencias de charting. |
| Pruebas | **Playwright** | 12 pruebas de acceso, dashboard, gráficas, directorio, facturación, modal y contraste. |
| Tipografía | **IBM Plex Sans / IBM Plex Mono** | Identidad visual consistente con la paleta de referencia. |

> Zustand y el hook `useSupabase` quedan disponibles para futuras expansiones; el flujo activo usa TanStack Query y acciones de servidor.

---

## 4. Funcionalidades principales

- **`/login`**: acceso obligatorio con `demo` / `proyectyzr2026`.
- **`/dashboard`**: KPIs, gráficas de torta, proyección de actividades y tabla resumida de proyectos.
- **`/projects`**: directorio propio con buscador, filtros por estado, vista de tarjetas/lista, iconos y acciones CRUD. Cada tarjeta muestra facturado, cobrado y margen, con enlace directo a su facturación y al detalle del proyecto.
- **`/projects/[id]`**: detalle operativo del proyecto con pestañas: Resumen, Etapas y tareas, Hitos, Tiempos, Presupuesto y Facturación. Permite gestionar etapas, tareas, subtareas (checklist), hitos facturables, registro de horas (timesheets) con flujo de aprobación y presupuesto versionado.
- **`/billing`**: módulo financiero con KPIs, gráfica mensual, distribución de cartera, clientes, catálogo, cotizaciones, facturas, cobros y rentabilidad por proyecto.
- **Factura con proyecto**: al seleccionar un proyecto se muestra su descripción, estado, fecha de inicio y enlace al proyecto; el selector **+ Agregar producto** incorpora una línea desde el catálogo sin salir de la factura.
- **Integración proyectos ↔ facturación**: los hitos aprobados y las horas aprobadas/facturables se pueden imputar a facturas desde el detalle del proyecto, sin duplicar datos del proyecto. El costo real se calcula como `horas × tarifa_costo` + gastos imputados, comparado contra lo facturado para obtener el margen en tiempo real.
- **Reglas de facturación**: no se edita una factura con pagos, solo se eliminan borradores, no se anula una factura con pagos y solo se convierten cotizaciones aceptadas. La numeración sigue `COT-YYYY-0001` / `FAC-YYYY-0001`.
- **Modal flotante**: formularios con `role="dialog"`, cierre por `Escape`/backdrop y campos con contraste accesible.
- **Datos reales**: proyectos y actividades se leen y escriben en Supabase. La gestión de actividades del proyecto y la facturación del MVP persisten en `localStorage` y pueden restablecerse a los datos demo desde la propia pantalla.

---

## 5. Estructura de datos

El script `supabase/schema.sql` crea:

- `profiles`: usuarios de la app; incluye el usuario demo `00000000-0000-0000-0000-000000000000`.
- `projects`: nombre, descripción, estado (`pending`, `active`, `completed`, `archived`), fecha de inicio y auditoría.
- `project_activities`: actividades por proyecto, con `completed` y fechas.
- Índices y políticas RLS para que un usuario solo maneje sus propios registros.

El script `supabase/billing_schema.sql` completa el modelo financiero (ejecutar después del anterior):

- `customers`, `products`, `quotes` / `quote_lines`, `invoices` / `invoice_lines`, `payments` y `project_expenses`.
- Snapshot de descripción, precio e IVA en las líneas: cambiar el catálogo no altera documentos ya emitidos.
- Vistas `invoice_balances` (total, pagado, saldo y estado derivado) y `project_profitability` (presupuesto, facturado, cobrado, costos y margen).
- RLS y permisos con el mismo modo demo que proyectos y actividades.

El script `supabase/projects_module_schema.sql` prepara la extensión de proyectos (ejecutar después de facturación):

- Etapas, tareas, subtareas, hitos, presupuesto versionado y registro de horas con snapshot de tarifas.
- Tablas puente `invoice_milestone_allocations` e `invoice_time_allocations` para facturar hitos y horas sin duplicar información.
- Vistas `project_task_progress`, `project_milestone_billing`, `project_labor_costs` y `project_financials` con margen y WIP.
- Triggers de bloqueo para proyectos cerrados, límite diario de horas y liberación de asignaciones al anular facturas.

Mientras no haya credenciales DDL para Supabase, el módulo de actividades del proyecto persiste en `localStorage` (clave `proyectyzr.projects.v1`) con la misma estrategia MVP que la facturación, incluyendo datos demo precargados.

La arquitectura, las reglas de negocio y los flujos del módulo están documentados en [`BILLING.md`](./BILLING.md) y [`PROJECTS_BILLING_ARCHITECTURE.md`](./PROJECTS_BILLING_ARCHITECTURE.md).

---

## 6. Puesta en marcha

```bash
# 1. Instalar dependencias
npm install

# 2. Copiar las variables de entorno
cp .env.example .env.local
# Edita .env.local con tu URL de Supabase, anon key y AUTH_SECRET

# 3. Ejecutar supabase/schema.sql en el SQL Editor de Supabase
#    y después supabase/billing_schema.sql
#    Opcional: supabase/projects_module_schema.sql para el módulo de proyectos

# 4. Levantar la aplicación
npm run dev
```

Abre <http://localhost:3000> e ingresa con:

- Usuario: `demo`
- Contraseña: `proyectyzr2026`

> `.env.local` está ignorado por Git. Nunca subas llaves reales al repositorio.

---

## 7. Verificación

```bash
npm run build
npx playwright test
```

Resultado esperado: compilación correcta y **12/12 pruebas en verde**.

---

## 8. Notas para producción

Antes de llevar la aplicación a producción se recomienda:

1. Cambiar las credenciales demo y `AUTH_SECRET`.
2. Eliminar las cláusulas `user_id = '00000000-...'` de las políticas RLS.
3. Usar Supabase Auth nativo si se requiere alta de usuarios reales (el proyecto actual usa sesión app-level porque el proyecto Supabase tiene confirmación de correo activa).
4. Servir bajo HTTPS para que la cookie de sesión tenga `secure: true`.
5. Ejecutar `supabase/billing_schema.sql` y sustituir la persistencia en `localStorage` por consultas a las tablas financieras cuando haya credenciales con permisos DDL.
6. Ejecutar `supabase/projects_module_schema.sql` y migrar los estados de proyecto (`pending → draft`, `archived → cancelled`) cuando la UI use el ciclo de vida completo.

---

**Estado:** aplicación funcional, verificada y lista para ser presentada o desplegada.
