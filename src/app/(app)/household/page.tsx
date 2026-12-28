import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { HouseholdClient } from "@/components/household/household-client";
import { HouseholdSkeleton } from "@/components/household/household-skeleton";
import { getHousehold, getHouseholdMembers, getPendingInvites } from "@/lib/data/household";
import { getCategories } from "@/lib/data/categories";

async function DynamicHousehold() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const user = session.user;
  const [household, members, invites, categories] = await Promise.all([
    getHousehold(user.householdId),
    getHouseholdMembers(user.householdId),
    // Solo ADMIN gestiona invitaciones (`HouseholdClient` ya oculta esa
    // sección para MEMBER); evita traer esos datos si no se van a mostrar.
    user.role === "ADMIN" ? getPendingInvites(user.householdId) : Promise.resolve([]),
    getCategories(user.householdId),
  ]);

  return (
    <HouseholdClient
      household={household}
      members={members}
      invites={invites}
      categories={categories}
      currentUserId={user.id}
      currentUserRole={user.role}
    />
  );
}

export default function HouseholdPage() {
  return (
    <Suspense fallback={<HouseholdSkeleton />}>
      <DynamicHousehold />
    </Suspense>
  );
}
