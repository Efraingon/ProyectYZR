import { test, expect, type Page } from "@playwright/test";

const DEMO_USER = "demo";
const DEMO_PASSWORD = "proyectyzr2026";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Usuario").fill(DEMO_USER);
  await page.getByLabel("Contraseña").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("Creación de proyectos (sin Supabase)", () => {
  test("crear un proyecto desde el directorio lo guarda, lo muestra y persiste", async ({ page }) => {
    await login(page);
    await page.goto("/projects");
    await expect(page.getByRole("heading", { level: 1, name: "Proyectos" })).toBeVisible();

    const name = `Proyecto Test ${Date.now()}`;
    await page.getByRole("button", { name: /Nuevo proyecto/ }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByPlaceholder("Nombre del proyecto").fill(name);
    await dialog.getByRole("button", { name: "Guardar proyecto" }).click();

    // El diálogo se cierra y el proyecto aparece en el listado (guardado en localStorage)
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 8000 });
    await expect(page.getByText(name)).toBeVisible();

    // Persiste tras recargar (localStorage, sin Supabase)
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Proyectos" })).toBeVisible();
    await expect(page.getByText(name)).toBeVisible();
  });

  test("un usuario nuevo empieza vacío: no ve los proyectos del usuario demo", async ({ page }) => {
    const u = `iso${Date.now()}`;
    await page.goto("/register");
    await page.getByLabel("Usuario").fill(u);
    await page.getByLabel("Nombre completo").fill("Usuario Aislado");
    await page.getByLabel("Correo electrónico").fill(`${u}@test.com`);
    await page.getByLabel("Contraseña", { exact: true }).fill("password123");
    await page.getByLabel("Confirmar contraseña").fill("password123");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // El directorio del usuario nuevo NO debe mostrar el proyecto demo ("Sistema de Registro")
    await page.goto("/projects");
    await expect(page.getByRole("heading", { level: 1, name: "Proyectos" })).toBeVisible();
    await expect(page.getByText("Sistema de Registro")).toHaveCount(0);

    // Y el usuario demo SÍ lo ve (cada quién ve lo suyo)
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login/);
    await login(page);
    await page.goto("/projects");
    await expect(page.getByText("Sistema de Registro")).toBeVisible();
  });

  test("crear un proyecto desde el dashboard lo guarda y lo lista", async ({ page }) => {
    await login(page);
    await expect(page.getByRole("heading", { name: /Centro de control/ })).toBeVisible();

    const name = `Dash Project ${Date.now()}`;
    await page.getByRole("button", { name: /Nuevo proyecto/ }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByPlaceholder("Nombre del proyecto").fill(name);
    await dialog.getByRole("button", { name: "Guardar proyecto" }).click();

    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 8000 });
    await expect(page.getByText(name)).toBeVisible();
  });
});
