"use server";

import { revalidatePath } from "next/cache";
import { startOfDay } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { scopedWhere } from "@/lib/scoped-queries";
import { getNextDueDate } from "@/lib/recurrence";
import { itemActionSchema } from "@/lib/validations/item";
import type { ActionResult } from "@/lib/action-result";

function revalidateItemPaths() {
  revalidatePath("/items");
  revalidatePath("/dashboard");
}

function deriveStatus(dueDate: Date): "PENDING" | "OVERDUE" {
  return dueDate.getTime() < startOfDay(new Date()).getTime() ? "OVERDUE" : "PENDING";
}

/**
 * Crea un `ReminderItem`. Un MEMBER solo puede crear ítems para sí mismo
 * (PROYECTO.md: "cada quien ve y gestiona lo suyo") — se ignora el `ownerId`
 * que mande el formulario si no es ADMIN, en vez de confiar en el cliente.
 */
export async function createItemAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = itemActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const data = parsed.data;
  const ownerId = user.role === "ADMIN" ? data.ownerId : user.id;

  const [category, owner] = await Promise.all([
    prisma.category.findFirst({ where: { id: data.categoryId, householdId: user.householdId } }),
    prisma.user.findFirst({ where: { id: ownerId, householdId: user.householdId } }),
  ]);
  if (!category) return { ok: false, error: "Categoría inválida" };
  if (!owner) return { ok: false, error: "Dueño inválido" };

  await prisma.reminderItem.create({
    data: {
      householdId: user.householdId,
      ownerId,
      categoryId: data.categoryId,
      name: data.name,
      notes: data.notes ?? null,
      amount: data.amount,
      dueDate: data.dueDate,
      recurrence: data.recurrence,
      recurrenceIntervalDays: data.recurrenceIntervalDays ?? null,
      notifyDaysBefore: data.notifyDaysBefore,
      notifyChannel: data.notifyChannel,
      status: deriveStatus(data.dueDate),
    },
  });

  revalidateItemPaths();
  return { ok: true };
}

/** Actualiza un ítem ya existente; `scopedWhere` decide si `itemId` es
 * visible/editable para `user` (admin: cualquiera del hogar, miembro: solo el
 * suyo) — si no aparece, se responde como "no encontrado" sin distinguir
 * "no existe" de "no te pertenece". */
export async function updateItemAction(itemId: string, input: unknown): Promise<ActionResult> {
  const user = await requireUser();

  const existing = await prisma.reminderItem.findFirst({
    where: { id: itemId, ...scopedWhere(user) },
  });
  if (!existing) return { ok: false, error: "Recordatorio no encontrado" };

  const parsed = itemActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const data = parsed.data;
  const ownerId = user.role === "ADMIN" ? data.ownerId : existing.ownerId;

  const [category, owner] = await Promise.all([
    prisma.category.findFirst({ where: { id: data.categoryId, householdId: user.householdId } }),
    prisma.user.findFirst({ where: { id: ownerId, householdId: user.householdId } }),
  ]);
  if (!category) return { ok: false, error: "Categoría inválida" };
  if (!owner) return { ok: false, error: "Dueño inválido" };

  const status = existing.status === "PAID" ? "PAID" : deriveStatus(data.dueDate);

  await prisma.reminderItem.update({
    where: { id: itemId },
    data: {
      ownerId,
      categoryId: data.categoryId,
      name: data.name,
      notes: data.notes ?? null,
      amount: data.amount,
      dueDate: data.dueDate,
      recurrence: data.recurrence,
      recurrenceIntervalDays: data.recurrenceIntervalDays ?? null,
      notifyDaysBefore: data.notifyDaysBefore,
      notifyChannel: data.notifyChannel,
      status,
    },
  });

  revalidateItemPaths();
  return { ok: true };
}

export async function deleteItemAction(itemId: string): Promise<ActionResult> {
  const user = await requireUser();

  const existing = await prisma.reminderItem.findFirst({
    where: { id: itemId, ...scopedWhere(user) },
  });
  if (!existing) return { ok: false, error: "Recordatorio no encontrado" };

  await prisma.reminderItem.delete({ where: { id: itemId } });

  revalidateItemPaths();
  return { ok: true };
}

/**
 * Alterna pagado/pendiente. Al marcar pagado un ítem recurrente, usa
 * `getNextDueDate` (PROYECTO.md §3.3 punto 9) para avanzar `dueDate` y lo
 * vuelve a dejar `PENDING` en vez de `PAID`; un ítem de única vez (`NONE`)
 * sí queda `PAID`. Al desmarcarlo, recalcula el estado (`PENDING`/`OVERDUE`)
 * según la fecha vigente.
 */
export async function toggleItemPaidAction(itemId: string): Promise<ActionResult> {
  const user = await requireUser();

  const existing = await prisma.reminderItem.findFirst({
    where: { id: itemId, ...scopedWhere(user) },
  });
  if (!existing) return { ok: false, error: "Recordatorio no encontrado" };

  if (existing.status === "PAID") {
    await prisma.reminderItem.update({
      where: { id: itemId },
      data: { status: deriveStatus(existing.dueDate), paidAt: null },
    });
  } else {
    const nextDueDate = getNextDueDate(
      existing.dueDate,
      existing.recurrence,
      existing.recurrenceIntervalDays,
    );
    await prisma.reminderItem.update({
      where: { id: itemId },
      data: nextDueDate
        ? { status: "PENDING", paidAt: new Date(), dueDate: nextDueDate }
        : { status: "PAID", paidAt: new Date() },
    });
  }

  revalidateItemPaths();
  return { ok: true };
}
