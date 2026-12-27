import { test, expect, type Page } from "@playwright/test";

const DEMO_USER = "demo";
const DEMO_PASSWORD = "proyectyzr2026";
const DEMO_ID = "00000000-0000-0000-0000-000000000000";
const ADMIN_ID = "11111111-1111-1111-1111-111111111111";

async function login(page: Page, username = DEMO_USER, password = DEMO_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Usuario").fill(username);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("ProyectYZR - Módulo de Usuarios y Perfiles", () => {
  test("ruta /users protegida redirige a login sin sesión", async ({ page }) => {
    await page.goto("/users");
    await expect(page).toHaveURL(/\/login/);
  });

  test("sidebar muestra enlace Usuarios para cualquier rol", async ({ page }) => {
    await login(page);
    // El nombre accesible incluye el índice numerado ("Usuarios 05"), por eso
    // se localiza por href en lugar de por nombre exacto.
    await expect(page.locator('a[href="/users"]')).toBeVisible();
    await expect(page.getByRole("link", { name: "Admin usuarios" })).toBeVisible();
  });

  test("directorio de usuarios lista cuentas y permite abrir un perfil", async ({ page }) => {
    await login(page);
    await page.locator('a[href="/users"]').click();
    await expect(page).toHaveURL("/users");
    await expect(page.getByRole("heading", { name: "Usuarios" })).toBeVisible();

    // Cuentas seed visibles
    await expect(page.getByText("@demo")).toBeVisible();
    await expect(page.getByText("@efraingon")).toBeVisible();

    // Abrir el perfil propio desde la fila del usuario demo
    const demoRow = page.locator("tr").filter({ hasText: "@demo" });
    await demoRow.getByRole("link", { name: "Ver perfil" }).click();
    await expect(page).toHaveURL(`/users/${DEMO_ID}`);
    await expect(page.getByRole("heading", { name: "Usuario Demo" })).toBeVisible();
    await expect(page.getByText("Tu perfil")).toBeVisible();
    await expect(page.getByRole("link", { name: "Editar mi perfil" })).toBeVisible();
    // Es su propio perfil: no muestra botón de gestión admin
    await expect(page.getByRole("link", { name: "Gestionar" })).toHaveCount(0);
  });

  test("detalle de perfil ajeno muestra datos y opción de gestión para admin", async ({ page }) => {
    await login(page);
    await page.goto(`/users/${ADMIN_ID}`);
    await expect(page.getByRole("heading", { name: "Efraingon" })).toBeVisible();
    // La miga de pan muestra @EFRAINGON (mayúsculas); el perfil muestra @efraingon.
    await expect(page.getByRole("main").getByText("@efraingon")).toBeVisible();
    await expect(page.getByText("efraingon@proyectyzr.com")).toBeVisible();
    await expect(page.getByText("Administrador")).toBeVisible();
    await expect(page.getByText("● Activo")).toBeVisible();
    await expect(page.getByText("Miembro desde")).toBeVisible();
    await expect(page.getByText("Último acceso")).toBeVisible();

    // El demo puede gestionar, pero no es su perfil
    await expect(page.getByRole("link", { name: "Gestionar" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Editar mi perfil" })).toHaveCount(0);
  });

  test("búsqueda en el directorio filtra resultados", async ({ page }) => {
    await login(page);
    await page.goto("/users");

    const search = page.getByPlaceholder("Buscar por nombre, usuario o email…");
    await search.fill("demo");
    await expect(page.getByText("@demo")).toBeVisible();
    await expect(page.getByText("@efraingon")).toHaveCount(0);

    await search.fill("usuarioquenoexiste");
    await expect(page.getByText(/Sin resultados para/)).toBeVisible();

    await search.fill("");
    await expect(page.getByText("@efraingon")).toBeVisible();
  });

  test("usuario recién registrado ve el módulo y su propio perfil", async ({ page }) => {
    const testUser = {
      username: `dir${Date.now()}`,
      fullName: "Usuario Directorio",
      email: `dir${Date.now()}@example.com`,
      password: "password123",
    };

    await page.goto("/register");
    await page.getByLabel("Usuario").fill(testUser.username);
    await page.getByLabel("Nombre completo").fill(testUser.fullName);
    await page.getByLabel("Correo electrónico").fill(testUser.email);
    await page.getByLabel("Contraseña", { exact: true }).fill(testUser.password);
    await page.getByLabel("Confirmar contraseña").fill(testUser.password);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Sin rol admin: no ve "Admin usuarios" pero sí "Usuarios"
    await expect(page.locator('a[href="/users"]')).toBeVisible();
    await expect(page.getByRole("link", { name: "Admin usuarios" })).toHaveCount(0);

    await page.locator('a[href="/users"]').click();
    await expect(page).toHaveURL("/users");
    await expect(page.getByText(`@${testUser.username}`)).toBeVisible();

    // Su perfil es de solo lectura con enlace a edición propia
    const myRow = page.locator("tr").filter({ hasText: `@${testUser.username}` });
    await myRow.getByRole("link", { name: "Ver perfil" }).click();
    await expect(page.getByRole("heading", { name: testUser.fullName })).toBeVisible();
    await expect(page.getByRole("link", { name: "Editar mi perfil" })).toBeVisible();
    await expect(page.getByText("Los perfiles del directorio son de solo lectura")).toBeVisible();
  });

  test("id inexistente responde 404", async ({ page }) => {
    await login(page);
    const response = await page.goto("/users/00000000-0000-0000-0000-0000000000ff");
    expect(response?.status()).toBe(404);
  });
});
