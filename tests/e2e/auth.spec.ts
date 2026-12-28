import { expect, test } from "@playwright/test";
import { emailInput, loginAs, passwordInput } from "../support/auth";

/** Login con las credenciales sembradas por `prisma/seed.ts` — no muta nada,
 * así que no necesita limpieza. */
test.describe("Login", () => {
  test("login con credenciales sembradas accede a /dashboard", async ({ page }) => {
    await loginAs(page, "anderson@hogar.test", "Password123!");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("credenciales incorrectas muestran un error y no navegan", async ({ page }) => {
    await page.goto("/login");
    await emailInput(page).fill("anderson@hogar.test");
    await passwordInput(page).fill("contraseña-incorrecta");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page.getByText("Email o contraseña incorrectos")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});
