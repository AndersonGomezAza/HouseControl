import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ItemSkeletonList } from "@/components/items/item-skeleton";
import { ItemsPageClient } from "@/components/items/items-page-client";
import { getReminderItems } from "@/lib/data/items";
import { getCategories } from "@/lib/data/categories";
import { getHouseholdMembers } from "@/lib/data/household";

/**
 * `ItemsPageClient` usa `useSearchParams()` (preselecciona la categoría que
 * llega desde el sidebar, `/items?category=casa`) y ahora también datos
 * reales vía `auth()`/Prisma — ambos motivos ya dejan este segmento fuera
 * del prerender estático bajo `cacheComponents: true` (PROYECTO.md §3.3.8),
 * cubierto por el `<Suspense>` de abajo.
 */
async function DynamicItemsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const user = session.user;
  const [items, categories, members] = await Promise.all([
    getReminderItems(user),
    getCategories(user.householdId),
    getHouseholdMembers(user.householdId),
  ]);

  return (
    <ItemsPageClient
      items={items}
      categories={categories}
      members={members}
      currentUserId={user.id}
      currentUserRole={user.role}
    />
  );
}

export default function ItemsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-4xl flex-col gap-6">
          <div className="h-16" />
          <ItemSkeletonList count={5} />
        </div>
      }
    >
      <DynamicItemsPage />
    </Suspense>
  );
}
