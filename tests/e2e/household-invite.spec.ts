import { expect, test } from "@playwright/test";
import { loginAs } from "../support/auth";
import {
  createEphemeralHousehold,
  deleteHouseholdCascade,
  findPendingInvite,
  findUserByEmail,
  type EphemeralHousehold,
} from "../support/db-client";

let household: EphemeralHousehold;

test.describe("Invitar y aceptar un miembro del hogar", () => {
  test.beforeAll(() => {
    household = createEphemeralHousehold("invite");
  });

  test.afterAll(() => {
    deleteHouseholdCascade(household.householdId);
  });

  test("invitar un miembro crea el registro real en BD; aceptar la invitación lo deja como MEMBER", async ({
    page,
  }) => {
    const inviteeEmail = `qa-invitee-${Date.now()}@test.local`;

    await loginAs(page, household.adminEmail, household.password);
    await page.goto("/household");

    await page.getByRole("button", { name: "Invitar miembro" }).click();
    await page.locator('input[name="email"]').fill(inviteeEmail);
    // Rol por defecto ya es "Miembro" (MEMBER) — no hace falta tocar el Select.
    await page.getByRole("button", { name: "Enviar invitación" }).click();
    await expect(page.getByText("Invitación enviada")).toBeVisible();

    // El email real no se envía (sin RESEND_API_KEY en este entorno), pero el
    // registro en BD sí debe existir — la propia tarea autoriza consultarlo
    // directamente por Prisma cuando el correo no se puede leer.
    const invite = findPendingInvite(household.householdId, inviteeEmail);
    expect(invite).not.toBeNull();
    const token = invite!.token as string;
    expect(token).toBeTruthy();

    // La fila de invitación pendiente también debe verse en la UI del admin.
    await expect(page.getByText(inviteeEmail, { exact: true })).toBeVisible();

    // El invitado acepta desde una sesión limpia (no autenticada).
    await page.context().clearCookies();
    await page.goto(`/invite/${token}`);
    await expect(page.getByText(`Únete a ${household.householdName}`)).toBeVisible();

    await page.locator('input[name="name"]').fill("QA Invitado Aceptado");
    await page.locator('input[name="password"]').fill("QaInvitee123!");
    await page.locator('input[name="confirmPassword"]').fill("QaInvitee123!");
    await page.getByRole("button", { name: "Unirme al hogar" }).click();

    await expect(page).toHaveURL(/\/dashboard/);

    const newUser = findUserByEmail(inviteeEmail);
    expect(newUser).not.toBeNull();
    expect(newUser!.role).toBe("MEMBER");
    expect(newUser!.householdId).toBe(household.householdId);

    // Como MEMBER (no admin), /household no debe mostrar controles de
    // administración, pero sí debe listar al propio miembro con su rol.
    await page.goto("/household");
    await expect(page.getByRole("button", { name: "Invitar miembro" })).toHaveCount(0);
    // "(tú)" se concatena sin espacio al nombre en el mismo nodo de texto
    // (`{member.name}{isCurrentUser && <span>(tú)</span>}`), así que no se
    // puede matchear exacto contra solo el nombre. Se acota a `main` (el
    // contenido de la página) porque ahora el pie del sidebar también
    // muestra el nombre real de la sesión (bug de datos hardcodeados
    // corregido en app-shell.tsx/user-footer.tsx) y matchearía dos veces en
    // modo estricto si se busca en toda la página.
    const content = page.locator("main");
    await expect(content.getByText(/QA Invitado Aceptado/)).toBeVisible();
    await expect(content.getByText("Miembro", { exact: true })).toBeVisible();
  });
});
