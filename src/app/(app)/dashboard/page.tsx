import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { getReminderItems } from "@/lib/data/items";
import { getCategories } from "@/lib/data/categories";
import { getHouseholdMembers } from "@/lib/data/household";

/**
 * Server Component: lee la sesión real y las 3 fuentes de datos del hogar en
 * paralelo, acotadas siempre por `scopedWhere` dentro de `getReminderItems`
 * (PROYECTO.md §3.3 punto 1). `auth()` ya usa `cookies()` internamente, así
 * que este segmento queda dinámico por sí solo bajo `cacheComponents: true`
 * (ver next.config.ts) — el `<Suspense>` cubre el hueco mientras resuelve.
 */
async function DynamicDashboard() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const user = session.user;
  const [items, categories, members] = await Promise.all([
    getReminderItems(user),
    getCategories(user.householdId),
    getHouseholdMembers(user.householdId),
  ]);

  return (
    <DashboardClient
      items={items}
      categories={categories}
      members={members}
      currentUserName={user.name ?? "Usuario"}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DynamicDashboard />
    </Suspense>
  );
}
