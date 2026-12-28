import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { UserFooterData, UserFooterSkeleton } from "@/components/layout/user-footer";

/**
 * Layout del grupo de rutas autenticadas (`/dashboard`, `/items`,
 * `/household`). Mover el `AppShell` acá (en vez de repetirlo en cada
 * `page.tsx`) es la opción recomendada por docs/design-system.md §7.
 *
 * Bug real corregido: el pie del sidebar mostraba nombre/hogar/rol
 * hardcodeados ("Hogar Gómez"/"Admin"/"AG") sin mirar la sesión. La solución
 * NO es llamar `auth()` directamente en este layout (lo rompe: ver el
 * comentario largo en `user-footer.tsx` — bajo `cacheComponents: true` una
 * API dinámica fuera de `<Suspense>` hace fallar el build, no solo pierde la
 * optimización) ni moverla dentro de `app-shell.tsx` (Client Component). En
 * cambio, `UserFooterData` (Server Component async) se envuelve aquí en su
 * propio `<Suspense>` y se pasa a `AppShell` como prop — el resto del shell
 * (marca, navegación) sigue prerenderizándose estático (PPR), solo este
 * fragmento queda como hueco dinámico, igual que ya hacen los `page.tsx` de
 * dashboard/items/household con sus propios datos.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      userFooter={
        <Suspense fallback={<UserFooterSkeleton />}>
          <UserFooterData />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
