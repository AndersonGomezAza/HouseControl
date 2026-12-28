"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { slugify } from "@/lib/slugify";
import { createCategorySchema } from "@/lib/validations/category";
import type { ActionResult } from "@/lib/action-result";

/**
 * Crea una categoría propia del hogar (PROYECTO.md: "categorías extensibles
 * sin tocar código"). Solo ADMIN (igual que gestión de miembros, ver
 * PROYECTO.md §3.3 "el admin ve y gestiona todo el hogar"). El color queda
 * siempre vacío: el design system solo define color de marca para las 4
 * categorías de sistema (ver `src/lib/category-styles.ts`) — inventar un
 * color nuevo por categoría estaría fuera de ese sistema, así que las
 * categorías creadas por el admin se distinguen por ícono y usan un estilo
 * neutro (documentado también en `category-styles.ts`).
 */
export async function createCategoryAction(input: unknown): Promise<ActionResult> {
  const user = await requireAdmin();

  const parsed = createCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const key = slugify(parsed.data.label);
  const existing = await prisma.category.findUnique({
    where: { householdId_key: { householdId: user.householdId, key } },
  });
  if (existing) {
    return { ok: false, error: "Ya existe una categoría con ese nombre" };
  }

  const order = await prisma.category.count({ where: { householdId: user.householdId } });

  await prisma.category.create({
    data: {
      householdId: user.householdId,
      key,
      label: parsed.data.label,
      icon: parsed.data.icon,
      isSystem: false,
      order,
    },
  });

  revalidatePath("/items");
  revalidatePath("/dashboard");
  revalidatePath("/household");
  return { ok: true };
}
