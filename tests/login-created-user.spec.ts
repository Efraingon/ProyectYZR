import { test, expect, type Page } from "@playwright/test";

const DEMO_USER = "demo";
const DEMO_PASSWORD = "proyectyzr2026";

async function login(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Usuario").fill(username);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test.describe("Login de usuario creado", () => {
  test("usuario creado desde el panel admin puede iniciar sesión", async ({ page }) => {
    const newUser = {
      username: `admlog${Date.now()}`,
      fullName: "Login Test",
      email: `admlog${Date.now()}@test.com`,
      password: "TestPass123*",
    };

    // 1) Entrar como demo (admin)
    await login(page, DEMO_USER, DEMO_PASSWORD);
    await expect(page).toHaveURL(/\/dashboard/);

    // 2) Crear usuario desde el panel admin
    await page.goto("/admin/users");
    await page.getByRole("button", { name: "+ Crear usuario" }).click();
    const form = page.locator("form").filter({ hasText: "Nombre completo" });
    await form.getByLabel("Usuario *").fill(newUser.username);
    await form.getByLabel("Nombre completo *").fill(newUser.fullName);
    await form.getByLabel("Email *").fill(newUser.email);
    await form.getByLabel(/Contraseña/).fill(newUser.password);
    await form.getByRole("button", { name: "Crear usuario" }).click();
    // Esperar a que el formulario se cierre (creación exitosa)
    await expect(page.getByRole("button", { name: "+ Crear usuario" })).toBeVisible({ timeout: 10000 });

    // 3) Cerrar sesión (el panel /admin/users no tiene sidebar; vamos al dashboard)
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login/);

    // 4) Entrar con el usuario recién creado (usuario en minúsculas, como se almacena)
    await login(page, newUser.username, newUser.password);
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });

    // 5) Probar también con la primera letra en mayúscula (como lo escribiría el usuario)
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login/);
    const capitalized = newUser.username.charAt(0).toUpperCase() + newUser.username.slice(1);
    await login(page, capitalized, newUser.password);
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
  });
});
