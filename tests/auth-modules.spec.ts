import { test, expect, type Page } from "@playwright/test";

const DEMO_USER = "demo";
const DEMO_PASSWORD = "proyectyzr2026";

async function login(page: Page, username = DEMO_USER, password = DEMO_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Usuario").fill(username);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

async function registerUser(page: Page, userData: { username: string; fullName: string; email: string; password: string }) {
  await page.goto("/register");
  await page.getByLabel("Usuario").fill(userData.username);
  await page.getByLabel("Nombre completo").fill(userData.fullName);
  await page.getByLabel("Correo electrónico").fill(userData.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(userData.password);
  await page.getByLabel("Confirmar contraseña").fill(userData.password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("ProyectYZR - Módulos de Usuarios y Navegación", () => {
  test("la página de login muestra enlace a registro", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("link", { name: "Crear cuenta" })).toBeVisible();
    await page.getByRole("link", { name: "Crear cuenta" }).click();
    await expect(page).toHaveURL("/register");
    await expect(page.getByRole("heading", { name: "Crear cuenta" })).toBeVisible();
  });

  test("registro de nuevo usuario funciona y redirige a dashboard", async ({ page }) => {
    const testUser = {
      username: `user${Date.now()}`,
      fullName: "Usuario Test",
      email: `test${Date.now()}@example.com`,
      password: "password123",
    };
    await registerUser(page, testUser);
    
    // Verificar que está en dashboard y puede navegar
    await expect(page.getByRole("heading", { name: "Centro de control" })).toBeVisible();
  });

  test("sidebar muestra navegación según rol", async ({ page }) => {
    // Login como demo
    await login(page);
    
    // Verificar items de navegación para usuario demo
    await expect(page.getByRole("link", { name: "Resumen" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Proyectos" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Facturación" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Analítica" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Mi perfil" })).toBeVisible();
    // Demo ahora SÍ ve admin (es superusuario de prueba)
    await expect(page.getByRole("link", { name: "Admin usuarios" })).toBeVisible();
  });

  test("acceso a perfil de usuario", async ({ page }) => {
    await login(page);
    
    // Navegar a perfil
    await page.getByRole("link", { name: "Mi perfil" }).click();
    await expect(page).toHaveURL("/profile");
    await expect(page.getByRole("heading", { name: "Mi perfil" })).toBeVisible();
    
    // Verificar secciones del perfil
    await expect(page.getByRole("heading", { name: "Información personal" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cambiar contraseña" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Verificación de email" })).toBeVisible();
  });

  test("cambio de contraseña en perfil", async ({ page }) => {
    await login(page);
    await page.goto("/profile");
    
    // Cambiar contraseña - usar el formulario de contraseña específicamente
    const passwordForm = page.locator("form").filter({ hasText: "Contraseña actual" });
    await passwordForm.getByLabel("Contraseña actual").fill("proyectyzr2026");
    await passwordForm.getByLabel("Nueva contraseña", { exact: true }).fill("nuevapass123");
    await passwordForm.getByLabel("Confirmar nueva contraseña").fill("nuevapass123");
    await passwordForm.getByRole("button", { name: "Guardar cambios" }).click();
    
    await expect(page.getByText("Contraseña actualizada correctamente")).toBeVisible();
  });

  test("acceso a admin usuarios para demo (superusuario)", async ({ page }) => {
    // Demo SÍ ve el link de admin
    await login(page);
    await expect(page.getByRole("link", { name: "Admin usuarios" })).toBeVisible();
    
    // Acceso directo funciona
    await page.goto("/admin/users");
    await expect(page).toHaveURL("/admin/users");
    await expect(page.getByRole("heading", { name: "Administración de usuarios" })).toBeVisible();
  });

  test("registro y login de nuevo usuario", async ({ page }) => {
    const testUser = {
      username: `user${Date.now()}`,
      fullName: "Nuevo Usuario",
      email: `nuevo${Date.now()}@test.com`,
      password: "password123",
    };
    
    // Registrar
    await registerUser(page, testUser);
    
    // Logout
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL("/login");
    
    // Login con nuevo usuario (usando username)
    await login(page, testUser.username, testUser.password);
    
    // Verificar que ve su dashboard
    await expect(page.getByRole("heading", { name: "Centro de control" })).toBeVisible();
  });

  test("solicitud de reset de contraseña", async ({ page }) => {
    await page.goto("/auth/request-reset");
    await expect(page.getByRole("heading", { name: "Restablecer contraseña" })).toBeVisible();
    
    // Enviar email (aunque no exista, no debe revelar si existe)
    await page.getByLabel("Correo electrónico").fill("demo@proyectos.com");
    await page.getByRole("button", { name: "Enviar enlace" }).click();
    
    await expect(page.getByText(/Si el correo existe, recibirás un enlace/)).toBeVisible();
  });

  test("verificación de email", async ({ page }) => {
    // Login como demo (ya verificado)
    await login(page);
    await page.goto("/profile");
    
    // Verificar que muestra sección de verificación
    await expect(page.getByRole("heading", { name: "Verificación de email" })).toBeVisible();
    // El estado puede variar, solo verificar que la sección existe
  });
});

test.describe("ProyectYZR - Admin Panel (requiere usuario admin)", () => {
  test("ruta admin usuarios existe pero protege acceso", async ({ page }) => {
    await page.goto("/admin/users");
    // Debe redirigir a login si no hay sesión
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("ProyectYZR - Flujo completo de autenticación", () => {
  test("login -> logout -> login", async ({ page }) => {
    await login(page);
    await expect(page).toHaveURL(/\/dashboard/);
    
    // Logout
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL("/login");
    
    // Login again
    await login(page);
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("acceso denegado a rutas protegidas sin sesión", async ({ page }) => {
    await page.goto("/projects");
    await expect(page).toHaveURL(/\/login/);
    
    await page.goto("/billing");
    await expect(page).toHaveURL(/\/login/);
    
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login/);
  });
});