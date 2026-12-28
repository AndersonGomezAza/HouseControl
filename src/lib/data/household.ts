import { prisma } from "@/lib/prisma";
import type { Household, HouseholdInvite, HouseholdMember } from "@/lib/mock-data";

function toInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "");
  return initials.join("") || "?";
}

export async function getHousehold(householdId: string): Promise<Household> {
  const row = await prisma.household.findUniqueOrThrow({ where: { id: householdId } });
  return { id: row.id, name: row.name, createdAt: row.createdAt };
}

export async function getHouseholdMembers(householdId: string): Promise<HouseholdMember[]> {
  const rows = await prisma.user.findMany({
    where: { householdId },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    householdId: row.householdId,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    initials: toInitials(row.name),
  }));
}

/**
 * Invitaciones pendientes (ni aceptadas ni vencidas) del hogar. `invitedById`
 * no tiene relación de Prisma declarada hacia `User` en el schema (solo el FK
 * crudo) — en vez de pedirle a database-engineer una migración para esta
 * tarea, se resuelve con un segundo `findMany` por lote (nombres de quien
 * invitó), igual de barato que un `include` para esta cantidad de filas.
 */
export async function getPendingInvites(householdId: string): Promise<HouseholdInvite[]> {
  const rows = await prisma.householdInvite.findMany({
    where: { householdId, acceptedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (rows.length === 0) return [];

  const inviterIds = [...new Set(rows.map((row) => row.invitedById))];
  const inviters = await prisma.user.findMany({
    where: { id: { in: inviterIds } },
    select: { id: true, name: true },
  });
  const inviterNameById = new Map(inviters.map((u) => [u.id, u.name]));

  return rows.map((row) => ({
    id: row.id,
    householdId: row.householdId,
    email: row.email,
    role: row.role,
    invitedByName: inviterNameById.get(row.invitedById) ?? "Alguien del hogar",
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
  }));
}
