import { expect, test } from "@playwright/test";
import { createEphemeralHousehold, createInvite, deleteHouseholdCascade, type EphemeralHousehold } from "../support/db-client";

let household: EphemeralHousehold;

test.describe("Invitaciones inválidas no deben crashear /invite/[token]", () => {
  test.beforeAll(() => {
    household = createEphemeralHousehold("invite-invalid");
  });

  test.afterAll(() => {
    deleteHouseholdCascade(household.householdId);
  });

  test("token que no existe muestra 'enlace no válido'", async ({ page }) => {
    await page.goto("/invite/un-token-que-nunca-existio-123");
    await expect(
      page.getByText("Este enlace de invitación no es válido"),
    ).toBeVisible();
    // No debe crashear: la página sigue teniendo el layout normal de auth.
    await expect(page.getByRole("link", { name: "Ir a iniciar sesión" })).toBeVisible();
  });

  test("token expirado muestra 'esta invitación expiró'", async ({ page }) => {
    const invite = createInvite({
      householdId: household.householdId,
      email: `qa-expired-${Date.now()}@test.local`,
      token: `qa-expired-token-${Date.now()}`,
      role: "MEMBER",
      invitedById: household.adminId,
      expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    });

    await page.goto(`/invite/${invite.token}`);
    await expect(page.getByText("Esta invitación expiró")).toBeVisible();
  });

  test("token ya utilizado (acceptedAt) muestra 'ya fue utilizada'", async ({ page }) => {
    const invite = createInvite({
      householdId: household.householdId,
      email: `qa-accepted-${Date.now()}@test.local`,
      token: `qa-accepted-token-${Date.now()}`,
      role: "MEMBER",
      invitedById: household.adminId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      acceptedAt: new Date().toISOString(),
    });

    await page.goto(`/invite/${invite.token}`);
    await expect(page.getByText("Esta invitación ya fue utilizada")).toBeVisible();
  });
});
