import { expect, type Page } from "@playwright/test";

/**
 * Selectores por `getByLabel`: el bug de accesibilidad que obligaba a usar
 * `input[name=...]` (`InputGroup` no asociaba el `<label for=...>` con el
 * `<input>` real) se corrigió en `src/components/ui/input-group.tsx`
 * (reenvía `id`/`aria-describedby`/`aria-invalid` al control interno en vez
 * de dejarlos en el `<div role="group">` wrapper). `getByLabel` es la forma
 * idiomática de Playwright de ubicar un campo y ahora sí encuentra el input
 * real en login/registro/invitación/monto de ítem.
 */
export function emailInput(page: Page) {
  return page.getByLabel("Email");
}

export function passwordInput(page: Page) {
  return page.getByLabel("Contraseña", { exact: true });
}

/** Login real contra `/login` (Auth.js Credentials): espera a que la
 * navegación caiga en `/dashboard` para confirmar sesión creada. */
export async function loginAs(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await emailInput(page).fill(email);
  await passwordInput(page).fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

export async function logout(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/login/);
}
