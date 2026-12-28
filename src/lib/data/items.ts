/**
 * Capa de acceso a datos de `ReminderItem`: adapta el shape de Prisma (Decimal,
 * `null` en vez de `undefined`) al shape que ya consumen los componentes
 * (`@/lib/mock-data`'s `ReminderItem`), para no tocar la UI. Toda consulta usa
 * `scopedWhere` (PROYECTO.md §3.3 punto 1): nunca una query de ítems sin ese
 * filtro.
 */
import { prisma } from "@/lib/prisma";
import { scopedWhere, type ScopedUser } from "@/lib/scoped-queries";
import type { ReminderItem } from "@/lib/mock-data";

type ReminderItemRow = Awaited<ReturnType<typeof prisma.reminderItem.findFirstOrThrow>>;

function toReminderItem(row: ReminderItemRow): ReminderItem {
  return {
    id: row.id,
    householdId: row.householdId,
    ownerId: row.ownerId,
    categoryId: row.categoryId,
    name: row.name,
    notes: row.notes ?? undefined,
    amount: row.amount === null ? null : Number(row.amount),
    currency: "COP",
    dueDate: row.dueDate,
    recurrence: row.recurrence,
    recurrenceIntervalDays: row.recurrenceIntervalDays ?? undefined,
    notifyDaysBefore: row.notifyDaysBefore,
    notifyChannel: row.notifyChannel,
    status: row.status,
    paidAt: row.paidAt ?? undefined,
    createdAt: row.createdAt,
  };
}

/** Todos los ítems visibles para `user` (admin: todo el hogar; miembro: los
 * suyos), ordenados por fecha de vencimiento ascendente. */
export async function getReminderItems(user: ScopedUser): Promise<ReminderItem[]> {
  const rows = await prisma.reminderItem.findMany({
    where: scopedWhere(user),
    orderBy: { dueDate: "asc" },
  });
  return rows.map(toReminderItem);
}

/** Un ítem puntual, ya acotado a lo que `user` puede ver; `null` si no existe
 * o no le pertenece (para que el caller responda 404/403 sin distinguir). */
export async function getReminderItemById(
  id: string,
  user: ScopedUser,
): Promise<ReminderItem | null> {
  const row = await prisma.reminderItem.findFirst({
    where: { id, ...scopedWhere(user) },
  });
  return row ? toReminderItem(row) : null;
}
