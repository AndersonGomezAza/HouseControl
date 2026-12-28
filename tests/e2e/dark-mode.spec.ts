import { expect, test } from "@playwright/test";
import { loginAs } from "../support/auth";

/** Solo lee/cambia preferencia de tema con el usuario sembrado — no muta
 * ningún dato de dominio, así que no necesita limpieza. */
test.describe("Modo oscuro", () => {
  test("el toggle cambia el tema y persiste tras recargar", async ({ page }) => {
    await loginAs(page, "anderson@hogar.test", "Password123!");

    const html = page.locator("html");

    await page.getByRole("button", { name: "Cambiar tema" }).first().click();
    await page.getByRole("menuitem", { name: "Oscuro" }).click();
    await expect(html).toHaveClass(/dark/);

    await page.reload();
    await expect(html).toHaveClass(/dark/);

    // Vuelve a "Claro" para no dejar el storageState del navegador en un
    // estado inesperado para otras corridas locales del mismo perfil.
    await page.getByRole("button", { name: "Cambiar tema" }).first().click();
    await page.getByRole("menuitem", { name: "Claro" }).click();
    await expect(html).not.toHaveClass(/dark/);

    await page.reload();
    await expect(html).not.toHaveClass(/dark/);
  });
});
