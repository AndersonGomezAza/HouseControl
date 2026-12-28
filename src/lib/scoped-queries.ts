/**
 * Helper de autorización multi-tenant por `householdId` (PROYECTO.md §3.3
 * punto 1): se decidió explícitamente NO usar RLS de Postgres, sino filtrar
 * en la capa de aplicación. Todo server action / query sobre `ReminderItem`
 * (y, análogamente, `Category` cuando aplique un filtro por dueño) debe
 * construir su `where` con este helper como base, para que la regla
 * "ADMIN ve todo el hogar, MEMBER solo lo suyo" quede en un único lugar y no
 * se reimplemente (ni se olvide) pantalla por pantalla.
 */
import type { Role } from "@/generated/prisma/enums";

export type ScopedUser = {
  id: string;
  householdId: string;
  role: Role;
};

export type ScopedWhere = { householdId: string; ownerId?: string };

/**
 * ADMIN → `{ householdId }` (todo el hogar).
 * MEMBER → `{ householdId, ownerId: user.id }` (solo lo suyo).
 *
 * Uso típico:
 *   const items = await prisma.reminderItem.findMany({ where: scopedWhere(user) });
 */
export function scopedWhere(user: ScopedUser): ScopedWhere {
  if (user.role === "ADMIN") {
    return { householdId: user.householdId };
  }
  return { householdId: user.householdId, ownerId: user.id };
}
