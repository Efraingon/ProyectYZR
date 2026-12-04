import { test, expect, type Page } from "@playwright/test";

const DEMO_USER = "demo";
const DEMO_PASSWORD = "proyectyzr2026";
const DEMO_PROJECT_ID = "d5f4f143-caa1-4b38-afda-2eba1ae90c75";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Usuario").fill(DEMO_USER);
  await page.getByLabel("Contraseña").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

async function goToProjectDetail(page: Page) {
  await login(page);
  await page.goto(`/projects/${DEMO_PROJECT_ID}`);
  await expect(page.getByRole("heading", { level: 1, name: "Sistema de Registro" })).toBeVisible();
}

test.describe("ProyectYZR - Módulos de actividades del proyecto", () => {
  test("muestra todas las pestañas de actividades en el detalle del proyecto", async ({ page }) => {
    await goToProjectDetail(page);

    // Verificar que aparecen todas las pestañas de módulos de actividades
    await expect(page.getByRole("tab", { name: /Resumen/ })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Etapas y tareas/ })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Hitos/ })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Tiempos/ })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Presupuesto/ })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Facturación/ })).toBeVisible();
  });

  test("muestra etapas y tareas en la pestaña Etapas y tareas", async ({ page }) => {
    await goToProjectDetail(page);
    await page.getByRole("tab", { name: /Etapas y tareas/ }).click();

    // Verificar que aparecen las etapas del proyecto demo
    await expect(page.getByText("Planeación y requisitos")).toBeVisible();
    await expect(page.getByText("Diseño de interfaz")).toBeVisible();
    await expect(page.getByText("Desarrollo")).toBeVisible();
    await expect(page.getByText("Pruebas y calidad")).toBeVisible();
    await expect(page.getByText("Despliegue y cierre")).toBeVisible();

    // Verificar que aparecen las tareas
    await expect(page.getByText("Entrevistas de requisitos con el cliente")).toBeVisible();
    await expect(page.getByText("Especificación funcional aprobada")).toBeVisible();
    await expect(page.getByText("Diseño de wireframes y maquetas")).toBeVisible();
    await expect(page.getByText("Guía de estilo y componentes")).toBeVisible();
    await expect(page.getByText("Módulo de facturación y cotizaciones")).toBeVisible();

    // Verificar botones de acción
    await expect(page.getByRole("button", { name: /Nueva etapa/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Nueva tarea/ }).first()).toBeVisible();
  });

  test("muestra hitos facturables en la pestaña Hitos", async ({ page }) => {
    await goToProjectDetail(page);
    await page.getByRole("tab", { name: /Hitos/ }).click();

    // Verificar que aparecen los hitos del proyecto demo
    await expect(page.getByText("Especificación funcional entregada y aprobada")).toBeVisible();
    await expect(page.getByText("Diseño de interfaz validado")).toBeVisible();
    await expect(page.getByText("Módulo de facturación operativo")).toBeVisible();
    await expect(page.getByText("Pruebas de calidad aprobadas")).toBeVisible();

    // Verificar botón de nuevo hito
    await expect(page.getByRole("button", { name: /Nuevo hito/ })).toBeVisible();
  });

  test("muestra registro de horas en la pestaña Tiempos", async ({ page }) => {
    await goToProjectDetail(page);
    await page.getByRole("tab", { name: /Tiempos/ }).click();

    // Verificar que aparecen los registros de horas del proyecto demo
    await expect(page.getByText("Reunión de descubrimiento con Monrys Capital")).toBeVisible();
    await expect(page.getByText("Wireframes de dashboard")).toBeVisible();
    await expect(page.getByText("Endpoints de creación de factura")).toBeVisible();

    // Verificar métricas de tiempo
    await expect(page.getByText(/Horas aprobadas/)).toBeVisible();
    await expect(page.getByText(/Valor facturable/)).toBeVisible();

    // Verificar botón de nueva hora
    await expect(page.getByRole("button", { name: /Nueva hora/ })).toBeVisible();
  });

  test("muestra presupuesto en la pestaña Presupuesto", async ({ page }) => {
    await goToProjectDetail(page);
    await page.getByRole("tab", { name: /Presupuesto/ }).click();

    // Verificar que aparece el presupuesto del proyecto demo
    await expect(page.getByText(/Versión 1/)).toBeVisible();
    await expect(page.getByText(/Aprobada/)).toBeVisible();
    await expect(page.getByText(/\$9,850\.00/).first()).toBeVisible();

    // Verificar botón de nueva versión
    await expect(page.getByRole("button", { name: /Nueva versión/ })).toBeVisible();
  });

  test("muestra enlace a facturación del proyecto", async ({ page }) => {
    await goToProjectDetail(page);
    await page.getByRole("tab", { name: /Facturación/ }).click();

    // Verificar enlace a facturación con el proyecto seleccionado
    await expect(page.getByRole("link", { name: /Ir a facturación del proyecto/ })).toBeVisible();
  });

  test("el directorio de proyectos muestra el proyecto con métricas de facturación", async ({ page }) => {
    await login(page);
    await page.goto("/projects");
    await expect(page.getByRole("heading", { level: 1, name: "Proyectos" })).toBeVisible();

    // Verificar que el proyecto demo aparece en el directorio
    await expect(page.getByText("Sistema de Registro")).toBeVisible();

    // Verificar que muestra métricas de facturación
    await expect(page.getByText(/Facturado/).first()).toBeVisible();
    await expect(page.getByText(/Margen/).first()).toBeVisible();

    // Verificar enlace a facturación del proyecto
    await expect(page.getByRole("link", { name: /Facturación/ }).first()).toBeVisible();
  });
});
