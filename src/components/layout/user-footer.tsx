import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { getHousehold } from "@/lib/data/household";
import { requireUser } from "@/lib/session";
import type { Role } from "@/generated/prisma/enums";

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  MEMBER: "Miembro",
};

function toInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "");
  return initials.join("") || "?";
}

/**
 * Server Component async: resuelve la sesión real (`requireUser()`, que
 * internamente usa `auth()`/`cookies()`) y el nombre del hogar para mostrarlos
 * en el pie del sidebar (`UserFooter` en app-shell.tsx).
 *
 * Por qué vive aquí y no dentro de `app-shell.tsx`: `AppShell` es un Client
 * Component ("use client", usa `useState`/`usePathname`) montado por
 * `(app)/layout.tsx` en TODAS las rutas autenticadas, y ese layout no envuelve
 * nada en `<Suspense>` por sí mismo. `cookies()`/`auth()` es una API dinámica;
 * bajo `cacheComponents: true` (next.config.ts) acceder a ella fuera de un
 * `<Suspense>` impide prerenderizar la ruta (de hecho, Next directamente
 * lanza error de build, no solo pierde la optimización: se verificó
 * añadiendo temporalmente `await requireUser()` en el layout sin boundary
 * propio y `npm run build` falló con "uncached or runtime data during
 * prerendering" en /dashboard).
 *
 * La solución: aislar la llamada dinámica en este Server Component dedicado,
 * que `(app)/layout.tsx` monta envuelto en su PROPIO `<Suspense>` (con
 * `UserFooterSkeleton` como fallback) y pasa a `AppShell` como el prop
 * `userFooter` (un `ReactNode`, no auth() dentro de app-shell.tsx). Así el
 * resto del shell (marca, navegación, estructura del sidebar) sigue
 * prerenderizándose como HTML estático (PPR) — solo este fragmento pequeño
 * queda como hueco dinámico, igual que ya hacían los `page.tsx` de
 * dashboard/items/household con sus propios datos.
 */
export async function UserFooterData() {
  const user = await requireUser();
  const household = await getHousehold(user.householdId);
  const displayName = user.name?.trim() || user.email || "Usuario";

  return (
    <>
      <Avatar>
        <AvatarFallback>{toInitials(displayName)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {displayName}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {household.name} · {ROLE_LABEL[user.role]}
        </p>
      </div>
    </>
  );
}

/** Fallback del `<Suspense>` que envuelve `UserFooterData` mientras resuelve. */
export function UserFooterSkeleton() {
  return (
    <>
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3 w-32" />
      </div>
    </>
  );
}
