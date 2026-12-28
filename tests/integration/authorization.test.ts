// @vitest-environment node
/**
 * Autorización negativa de los Server Actions de ítems
 * (`src/app/actions/items.ts`), probados llamando las acciones DIRECTAMENTE
 * (no vía UI/Playwright): la regla "un MEMBER no puede ver/editar/eliminar
 * un ítem de otro usuario del mismo hogar" (PROYECTO.md §3.3 punto 1,
 * `scopedWhere`) no tiene ninguna superficie de UI que la viole a propósito
 * (el listado de `/items` ya filtra por `scopedWhere` en el data layer, así
 * que la UI nunca muestra el botón de editar/eliminar un ítem ajeno) — para
 * probar que el Server Action en sí mismo (no solo la UI) rechaza el intento,
 * hay que invocarlo fuera de la UI, como permite la consigna de la tarea.
 *
 * Se hace con Vitest en vez de Playwright porque invocar un Server Action
 * real de Next.js desde fuera de un request HTTP requiere su hash de acción
 * interno (no estable entre builds); en cambio, importar el módulo
 * `"use server"` directamente y mockear sus únicas dos dependencias externas
 * a un request real (`@/lib/auth`'s `auth()` y `next/cache`'s
 * `revalidatePath`, que no funciona fuera del runtime de Next) permite
 * llamarlo como una función async cualquiera, contra la BD real, igual que
 * lo haría el propio Server Action en producción.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import type { ScopedUser } from "@/lib/scoped-queries";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { auth } from "@/lib/auth";
import {
  createItemAction,
  deleteItemAction,
  toggleItemPaidAction,
  updateItemAction,
} from "@/app/actions/items";

const mockedAuth = vi.mocked(auth);

const RUN_ID = Date.now();

function sessionFor(user: ScopedUser & { name?: string; email?: string }) {
  return {
    user: {
      id: user.id,
      householdId: user.householdId,
      role: user.role,
      name: user.name ?? "QA",
      email: user.email ?? "qa@test.local",
    },
    // `expires` no lo usa `requireUser`, pero el tipo de next-auth lo exige.
    expires: new Date(Date.now() + 86_400_000).toISOString(),
  } as unknown as Awaited<ReturnType<typeof auth>>;
}

describe("Autorización negativa — Server Actions de ítems (scopedWhere)", () => {
  let householdId: string;
  let adminId: string;
  let memberAId: string;
  let memberBId: string;
  let categoryId: string;
  let adminsItemId: string;
  let memberAsItemId: string;

  beforeAll(async () => {
    const household = await prisma.household.create({
      data: { name: `qa-authz-${RUN_ID}` },
    });
    householdId = household.id;

    const admin = await prisma.user.create({
      data: {
        householdId,
        name: "QA Admin",
        email: `qa-authz-admin-${RUN_ID}@test.local`,
        passwordHash: "not-a-real-hash",
        role: "ADMIN",
      },
    });
    adminId = admin.id;

    const memberA = await prisma.user.create({
      data: {
        householdId,
        name: "QA Member A",
        email: `qa-authz-member-a-${RUN_ID}@test.local`,
        passwordHash: "not-a-real-hash",
        role: "MEMBER",
      },
    });
    memberAId = memberA.id;

    const memberB = await prisma.user.create({
      data: {
        householdId,
        name: "QA Member B",
        email: `qa-authz-member-b-${RUN_ID}@test.local`,
        passwordHash: "not-a-real-hash",
        role: "MEMBER",
      },
    });
    memberBId = memberB.id;

    const category = await prisma.category.create({
      data: { householdId, key: `qa-authz-${RUN_ID}`, label: "QA Authz", isSystem: false },
    });
    categoryId = category.id;

    const adminsItem = await prisma.reminderItem.create({
      data: {
        householdId,
        ownerId: adminId,
        categoryId,
        name: "Ítem del admin",
        dueDate: new Date(),
        status: "PENDING",
      },
    });
    adminsItemId = adminsItem.id;

    const memberAsItem = await prisma.reminderItem.create({
      data: {
        householdId,
        ownerId: memberAId,
        categoryId,
        name: "Ítem de Member A",
        dueDate: new Date(),
        status: "PENDING",
      },
    });
    memberAsItemId = memberAsItem.id;
  });

  afterAll(async () => {
    await prisma.notificationLog.deleteMany({ where: { reminderItem: { householdId } } });
    await prisma.reminderItem.deleteMany({ where: { householdId } });
    await prisma.category.deleteMany({ where: { householdId } });
    await prisma.user.deleteMany({ where: { householdId } });
    await prisma.household.deleteMany({ where: { id: householdId } });
  });

  beforeEach(() => {
    mockedAuth.mockReset();
  });

  function validPayload(overrides: Record<string, unknown> = {}) {
    return {
      name: "Ítem editado",
      categoryId,
      ownerId: memberBId,
      amount: null,
      dueDate: new Date().toISOString(),
      recurrence: "NONE",
      recurrenceIntervalDays: null,
      notifyDaysBefore: 3,
      notifyChannel: "EMAIL",
      notes: null,
      ...overrides,
    };
  }

  it("un MEMBER (Member B) no puede EDITAR un ítem de otro usuario del mismo hogar (Member A)", async () => {
    mockedAuth.mockResolvedValue(sessionFor({ id: memberBId, householdId, role: "MEMBER" }));

    const result = await updateItemAction(memberAsItemId, validPayload());
    expect(result).toEqual({ ok: false, error: "Recordatorio no encontrado" });

    // El ítem de Member A queda intacto (no se filtró el nombre nuevo).
    const unchanged = await prisma.reminderItem.findUniqueOrThrow({ where: { id: memberAsItemId } });
    expect(unchanged.name).toBe("Ítem de Member A");
  });

  it("un MEMBER (Member B) no puede ELIMINAR un ítem de otro usuario del mismo hogar", async () => {
    mockedAuth.mockResolvedValue(sessionFor({ id: memberBId, householdId, role: "MEMBER" }));

    const result = await deleteItemAction(memberAsItemId);
    expect(result).toEqual({ ok: false, error: "Recordatorio no encontrado" });

    const stillExists = await prisma.reminderItem.findUnique({ where: { id: memberAsItemId } });
    expect(stillExists).not.toBeNull();
  });

  it("un MEMBER (Member B) no puede marcar como pagado un ítem de otro usuario (Member A)", async () => {
    mockedAuth.mockResolvedValue(sessionFor({ id: memberBId, householdId, role: "MEMBER" }));

    const result = await toggleItemPaidAction(memberAsItemId);
    expect(result).toEqual({ ok: false, error: "Recordatorio no encontrado" });

    const unchanged = await prisma.reminderItem.findUniqueOrThrow({ where: { id: memberAsItemId } });
    expect(unchanged.status).toBe("PENDING");
  });

  it("un MEMBER (Member B) tampoco puede editar el ítem del ADMIN", async () => {
    mockedAuth.mockResolvedValue(sessionFor({ id: memberBId, householdId, role: "MEMBER" }));

    const result = await updateItemAction(adminsItemId, validPayload());
    expect(result).toEqual({ ok: false, error: "Recordatorio no encontrado" });
  });

  it("control positivo: un MEMBER SÍ puede editar y eliminar su PROPIO ítem", async () => {
    const ownItem = await prisma.reminderItem.create({
      data: {
        householdId,
        ownerId: memberBId,
        categoryId,
        name: "Ítem propio de Member B",
        dueDate: new Date(),
        status: "PENDING",
      },
    });

    mockedAuth.mockResolvedValue(sessionFor({ id: memberBId, householdId, role: "MEMBER" }));

    const updateResult = await updateItemAction(
      ownItem.id,
      validPayload({ name: "Ítem propio editado", ownerId: memberBId }),
    );
    expect(updateResult).toEqual({ ok: true });

    const deleteResult = await deleteItemAction(ownItem.id);
    expect(deleteResult).toEqual({ ok: true });

    const gone = await prisma.reminderItem.findUnique({ where: { id: ownItem.id } });
    expect(gone).toBeNull();
  });

  it("control positivo: el ADMIN SÍ puede editar el ítem de un MEMBER (ve y gestiona todo el hogar)", async () => {
    mockedAuth.mockResolvedValue(sessionFor({ id: adminId, householdId, role: "ADMIN" }));

    const result = await updateItemAction(
      memberAsItemId,
      validPayload({ name: "Editado por el admin", ownerId: memberAId }),
    );
    expect(result).toEqual({ ok: true });

    const updated = await prisma.reminderItem.findUniqueOrThrow({ where: { id: memberAsItemId } });
    expect(updated.name).toBe("Editado por el admin");
  });

  it("un MEMBER que crea un ítem no puede asignárselo a otro usuario: el ownerId del cliente se ignora", async () => {
    mockedAuth.mockResolvedValue(sessionFor({ id: memberBId, householdId, role: "MEMBER" }));

    const result = await createItemAction(
      validPayload({ name: "Intento de asignar a otro", ownerId: memberAId }),
    );
    expect(result).toEqual({ ok: true });

    const created = await prisma.reminderItem.findFirstOrThrow({
      where: { householdId, name: "Intento de asignar a otro" },
    });
    // A pesar de que el payload pedía ownerId = memberA, el action fuerza el
    // dueño al propio usuario autenticado cuando no es ADMIN.
    expect(created.ownerId).toBe(memberBId);

    await prisma.reminderItem.delete({ where: { id: created.id } });
  });
});
