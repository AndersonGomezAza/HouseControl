import { expect, test } from "@playwright/test";
import { loginAs } from "../support/auth";
import {
  createEphemeralHousehold,
  deleteHouseholdCascade,
  deleteItemByName,
  findItemByName,
  type EphemeralHousehold,
} from "../support/db-client";

let household: EphemeralHousehold;

test.describe("Ítems de recordatorio", () => {
  test.beforeAll(() => {
    household = createEphemeralHousehold("items");
  });

  test.afterAll(() => {
    deleteHouseholdCascade(household.householdId);
  });

  test.beforeEach(async ({ page }) => {
    await loginAs(page, household.adminEmail, household.password);
    await page.goto("/items");
  });

  async function openItemMenu(page: import("@playwright/test").Page, itemName: string) {
    await page.getByRole("button", { name: `Acciones para ${itemName}` }).click();
  }

  test("crear un ítem recurrente (mensual), marcarlo pagado avanza el vencimiento y queda PENDING", async ({
    page,
  }) => {
    const itemName = `QA Item Mensual ${Date.now()}`;

    await page.getByRole("button", { name: "Nuevo recordatorio" }).click();
    await page.locator('input[name="name"]').fill(itemName);

    // Recurrencia -> Mensual (Select de Radix: abrir trigger, click opción).
    await page.getByLabel("Recurrencia").click();
    await page.getByRole("option", { name: "Mensual" }).click();

    await page.getByRole("button", { name: "Crear recordatorio" }).click();
    await expect(page.getByText("Recordatorio creado")).toBeVisible();
    await expect(page.getByText(itemName, { exact: true })).toBeVisible();

    const before = findItemByName(household.householdId, itemName);
    expect(before).not.toBeNull();

    // Marcar pagado: abre el menú de acciones de la tarjeta y hace click en
    // "Marcar pagado".
    await openItemMenu(page, itemName);
    await page.getByRole("menuitem", { name: "Marcar pagado" }).click();
    await expect(page.getByText("Marcado como pagado")).toBeVisible();
    await expect(page.getByText("próximo vencimiento calculado automáticamente")).toBeVisible();

    // Verificación robusta: contra la BD, no contra texto de la UI.
    const after = findItemByName(household.householdId, itemName);
    expect(after).not.toBeNull();
    expect(after!.status).toBe("PENDING");
    const newDueDate = new Date(after!.dueDate as string);
    const oldDueDate = new Date(before!.dueDate as string);
    const diffDays = Math.round((newDueDate.getTime() - oldDueDate.getTime()) / 86_400_000);
    // ~1 mes de diferencia (28 a 31 días según el mes, ver recurrence.test.ts).
    expect(diffDays).toBeGreaterThanOrEqual(27);
    expect(diffDays).toBeLessThanOrEqual(31);
    expect(after!.paidAt).not.toBeNull();

    deleteItemByName(household.householdId, itemName);
  });

  test("crear un ítem de única vez, marcarlo pagado lo deja en estado PAID (no avanza fecha)", async ({
    page,
  }) => {
    const itemName = `QA Item Unico ${Date.now()}`;

    await page.getByRole("button", { name: "Nuevo recordatorio" }).click();
    await page.locator('input[name="name"]').fill(itemName);
    // Recurrencia por defecto ya es "Única vez" (NONE) — no hace falta tocar el Select.
    await page.getByRole("button", { name: "Crear recordatorio" }).click();
    await expect(page.getByText("Recordatorio creado")).toBeVisible();
    await expect(page.getByText(itemName, { exact: true })).toBeVisible();

    const before = findItemByName(household.householdId, itemName);

    await openItemMenu(page, itemName);
    await page.getByRole("menuitem", { name: "Marcar pagado" }).click();
    await expect(page.getByText("Marcado como pagado")).toBeVisible();

    const after = findItemByName(household.householdId, itemName);
    expect(after!.status).toBe("PAID");
    expect(new Date(after!.dueDate as string).getTime()).toBe(
      new Date(before!.dueDate as string).getTime(),
    );
    expect(after!.paidAt).not.toBeNull();

    deleteItemByName(household.householdId, itemName);
  });

  test("eliminar un ítem lo oculta de inmediato y ofrece 'Deshacer'; pasado el tiempo de espera se borra de verdad", async ({
    page,
  }) => {
    const itemName = `QA Item Eliminar ${Date.now()}`;

    await page.getByRole("button", { name: "Nuevo recordatorio" }).click();
    await page.locator('input[name="name"]').fill(itemName);
    await page.getByRole("button", { name: "Crear recordatorio" }).click();
    await expect(page.getByText("Recordatorio creado")).toBeVisible();
    await expect(page.getByText(itemName, { exact: true })).toBeVisible();

    // Se acota a `main` (el contenido de la página, sin el toast): el toast
    // de "Recordatorio eliminado" usa `description: item.name`, es decir el
    // propio `itemName` — buscarlo en toda la página haría que esta
    // comprobación esperara a que el toast (con el mismo texto) desaparezca,
    // en vez de verificar el ocultamiento optimista inmediato de la tarjeta.
    const content = page.locator("main");

    await openItemMenu(page, itemName);
    await page.getByRole("menuitem", { name: "Eliminar" }).click();
    await expect(page.getByText("Recordatorio eliminado")).toBeVisible();
    // Se oculta de la lista de inmediato (borrado optimista)...
    await expect(content.getByText(itemName, { exact: true })).toHaveCount(0);
    // ...pero el toast ofrece "Deshacer" y el borrado real en BD se difiere
    // mientras esa opción sigue disponible (bug de regresión corregido en
    // items-page-client.tsx: handleDelete/commitDelete).
    await expect(page.getByRole("button", { name: "Deshacer" })).toBeVisible();
    expect(findItemByName(household.householdId, itemName)).not.toBeNull();

    // Sin pulsar "Deshacer", pasado el timeout el Server Action se ejecuta y
    // el ítem queda realmente borrado en BD.
    await expect(page.getByRole("button", { name: "Deshacer" })).toHaveCount(0, {
      timeout: 6_000,
    });
    await expect
      .poll(() => findItemByName(household.householdId, itemName), { timeout: 6_000 })
      .toBeNull();
  });
});
