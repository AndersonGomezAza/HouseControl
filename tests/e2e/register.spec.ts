import { expect, test } from "@playwright/test";
import {
  countHouseholdsByNameContains,
  deleteHouseholdCascade,
  findCategories,
  findUserByEmail,
} from "../support/db-client";

test.describe("Registro de hogar nuevo", () => {
  let householdId: string | undefined;

  test.afterEach(() => {
    if (householdId) {
      deleteHouseholdCascade(householdId);
      householdId = undefined;
    }
  });

  test("crea un hogar con ADMIN y las 4 categorías default, y deja logueado", async ({ page }) => {
    const runId = Date.now();
    const email = `qa-register-${runId}@test.local`;
    const householdName = `QA Hogar ${runId}`;

    await page.goto("/register");
    await page.locator('input[name="name"]').fill("QA Persona Registro");
    await page.locator('input[name="householdName"]').fill(householdName);
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill("QaTest123!");
    await page.locator('input[name="confirmPassword"]').fill("QaTest123!");
    await page.getByRole("button", { name: "Crear cuenta" }).click();

    // Registro + login automático -> redirige a /dashboard.
    await expect(page).toHaveURL(/\/dashboard/);

    // Confirma en BD (no solo UI) que quedó ADMIN con las 4 categorías.
    const user = findUserByEmail(email);
    expect(user).not.toBeNull();
    householdId = user!.householdId as string;
    expect(user!.role).toBe("ADMIN");

    const categories = findCategories(householdId);
    expect(categories).toHaveLength(4);
    expect(categories.map((c) => c.key).sort()).toEqual(
      ["casa", "finanzas", "suscripciones", "vehiculos"].sort(),
    );
    expect(categories.every((c) => c.isSystem)).toBe(true);

    // La UI de /household también debe reflejarlo: 4 categorías visibles y
    // controles de administración (solo ADMIN los ve).
    await page.goto("/household");
    await expect(page.getByRole("heading", { name: householdName })).toBeVisible();
    await expect(page.getByRole("button", { name: "Invitar miembro" })).toBeVisible();
    const categoriesList = page.getByRole("list", { name: "Categorías del hogar" });
    for (const label of ["Casa", "Vehículos", "Suscripciones", "Finanzas"]) {
      await expect(categoriesList.getByText(label, { exact: true })).toBeVisible();
    }
  });

  test("un email ya registrado muestra error y no crea un segundo hogar", async ({ page }) => {
    const runId = Date.now();
    const email = `qa-register-dup-${runId}@test.local`;

    await page.goto("/register");
    await page.locator('input[name="name"]').fill("QA Persona Uno");
    await page.locator('input[name="householdName"]').fill(`QA Hogar Dup ${runId}`);
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill("QaTest123!");
    await page.locator('input[name="confirmPassword"]').fill("QaTest123!");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    const firstUser = findUserByEmail(email);
    householdId = firstUser!.householdId as string;

    // Segundo intento con el MISMO email, desde una sesión nueva.
    await page.context().clearCookies();
    await page.goto("/register");
    await page.locator('input[name="name"]').fill("QA Persona Dos");
    await page.locator('input[name="householdName"]').fill(`QA Hogar Dup Otro ${runId}`);
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill("QaTest123!");
    await page.locator('input[name="confirmPassword"]').fill("QaTest123!");
    await page.getByRole("button", { name: "Crear cuenta" }).click();

    await expect(page.getByRole("alert").getByText("Ya existe una cuenta con ese email")).toBeVisible();
    await expect(page).toHaveURL(/\/register/);

    const householdsCount = countHouseholdsByNameContains(`QA Hogar Dup Otro ${runId}`);
    expect(householdsCount).toBe(0);
  });
});
