import { prisma } from "@/lib/prisma";
import type { Category } from "@/lib/mock-data";

type CategoryRow = Awaited<ReturnType<typeof prisma.category.findFirstOrThrow>>;

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    householdId: row.householdId,
    key: row.key,
    label: row.label,
    icon: row.icon,
    color: row.color,
    isSystem: row.isSystem,
    order: row.order,
  };
}

/** Categorías del hogar (de sistema + las creadas por el admin), en el orden
 * en que deben listarse. */
export async function getCategories(householdId: string): Promise<Category[]> {
  const rows = await prisma.category.findMany({
    where: { householdId },
    orderBy: { order: "asc" },
  });
  return rows.map(toCategory);
}
