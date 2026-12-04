import { test, expect, type Page } from "@playwright/test";

const DEMO_USER = "demo";
const DEMO_PASSWORD = "proyectyzr2026";

async function loginAndOpenBilling(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Usuario").fill(DEMO_USER);
  await page.getByLabel("Contraseña").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.getByRole("link", { name: /Facturación/ }).click();
  await expect(page).toHaveURL(/\/billing/);
  await expect(page.getByRole("heading", { level: 1, name: "Facturación" })).toBeVisible();
}

test.describe("ProyectYZR - Facturación", () => {
  test("el módulo muestra KPIs, pestañas y datos demo", async ({ page }) => {
    await loginAndOpenBilling(page);

    await expect(page.getByRole("region", { name: "Indicadores de facturación" })).toBeVisible();
    await expect(page.getByText("Facturado", { exact: true })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Facturas/ })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Cotizaciones/ })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Clientes/ })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Rentabilidad/ })).toBeVisible();
    await expect(page.getByText("MVP local", { exact: false })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Estado de facturas" })).toBeVisible();
  });

  test("la factura muestra la descripción del proyecto y agrega productos del catálogo", async ({ page }) => {
    await loginAndOpenBilling(page);

    await page.getByRole("button", { name: "Nueva factura" }).click();
    const dialog = page.getByRole("dialog", { name: "Nueva factura" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Sin proyecto: el documento se factura/)).toBeVisible();

    await dialog.getByLabel("Proyecto", { exact: true }).selectOption({ label: "Sistema de Registro" });
    await expect(dialog.getByText("Registro centralizado de proyectos")).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Ver proyecto" })).toBeVisible();

    await dialog
      .getByLabel("Agregar producto del catálogo")
      .selectOption({ label: "Consultoría estratégica · $45.00" });

    await expect(dialog.getByRole("textbox", { name: "Descripción", exact: true })).toHaveValue(
      "Consultoría estratégica"
    );
    await expect(dialog.getByRole("spinbutton", { name: "Cant." })).toHaveValue("1");
    await expect(dialog.getByText("$52.20", { exact: true })).toBeVisible();
  });

  test("crear una factura emite numeración y la lista en Facturas", async ({ page }) => {
    await loginAndOpenBilling(page);

    await page.getByRole("button", { name: "Nueva factura" }).click();
    const dialog = page.getByRole("dialog", { name: "Nueva factura" });
    await expect(dialog).toBeVisible();

    await dialog.getByLabel("Cliente").selectOption({ label: "Monrys Capital" });
    await dialog.getByLabel("Proyecto", { exact: true }).selectOption({ label: "Sistema de Registro" });
    await dialog.getByLabel("Estado", { exact: true }).selectOption({ label: "Emitida" });
    await dialog.getByLabel("Producto 1", { exact: true }).selectOption({ label: "Consultoría estratégica" });
    await dialog.getByRole("spinbutton", { name: "Cant." }).fill("2");
    await dialog.getByRole("button", { name: "Crear factura" }).click();

    await expect(page.getByRole("status").filter({ hasText: "creada" })).toBeVisible();
    await page.getByRole("tab", { name: /Facturas/ }).click();
    const row = page.getByRole("row", { name: /FAC-\d{4}-0008/ });
    await expect(row).toBeVisible();
    await expect(row.getByText("Monrys Capital")).toBeVisible();
    await expect(row.getByRole("button", { name: /^FAC-\d{4}-0008$/ })).toBeVisible();
  });

  test("registrar el saldo pendiente desde el detalle marca la factura como pagada", async ({ page }) => {
    await loginAndOpenBilling(page);
    await page.getByRole("tab", { name: /Facturas/ }).click();

    const row = page.getByRole("row", { name: /FAC-2026-0003/ });
    await row.getByRole("button", { name: /^FAC-2026-0003$/ }).click();

    const detail = page.getByRole("dialog", { name: "FAC-2026-0003" });
    await expect(detail).toBeVisible();
    await detail.getByRole("button", { name: "Registrar pago" }).click();

    const dialog = page.getByRole("dialog", { name: "Registrar pago" });
    await expect(dialog.getByRole("spinbutton", { name: "Monto" })).toHaveValue("810.8");
    await dialog.getByRole("button", { name: "Registrar pago" }).click();

    await expect(page.getByRole("status").filter({ hasText: "Pago de" })).toBeVisible();
    await expect(detail.getByText("Pagada", { exact: true })).toBeVisible();
  });

  test("convertir una cotización aceptada genera una factura borrador", async ({ page }) => {
    await loginAndOpenBilling(page);
    await page.getByRole("tab", { name: /Cotizaciones/ }).click();

    const quoteRow = page.getByRole("row", { name: /COT-2026-0001/ });
    await quoteRow.getByRole("button", { name: "Convertir" }).click();

    await expect(page.getByRole("status").filter({ hasText: "convertida" })).toBeVisible();
    const dialog = page.getByRole("dialog", { name: /FAC-\d{4}-0008/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Borrador", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Sistema de Registro")).toBeVisible();
    await expect(dialog.getByText("Registro centralizado de proyectos")).toBeVisible();
  });
});
