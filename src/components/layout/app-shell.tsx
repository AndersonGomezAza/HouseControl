"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  Banknote,
  Car,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Repeat,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/theme-toggle";

/**
 * Navegación de HouseControl. Las 4 categorías de vencimientos son de
 * primer nivel (no un submenú) porque son el eje mental del usuario: cada
 * una lleva su color de marca para que el sidebar funcione como leyenda del
 * dashboard. Las rutas (`/dashboard`, `/items?...`, `/household`) siguen la
 * estructura de carpetas acordada en PROYECTO.md §3.4 para que
 * frontend-developer solo tenga que crear los `page.tsx`.
 */
type Category = "casa" | "vehiculos" | "suscripciones" | "finanzas";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  category?: Category;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Resumen", icon: LayoutDashboard },
  {
    href: "/items?category=casa",
    label: "Casa",
    icon: Home,
    category: "casa",
  },
  {
    href: "/items?category=vehiculos",
    label: "Vehículos",
    icon: Car,
    category: "vehiculos",
  },
  {
    href: "/items?category=suscripciones",
    label: "Suscripciones",
    icon: Repeat,
    category: "suscripciones",
  },
  {
    href: "/items?category=finanzas",
    label: "Finanzas",
    icon: Banknote,
    category: "finanzas",
  },
  { href: "/household", label: "Hogar", icon: Users },
];

const CATEGORY_DOT: Record<Category, string> = {
  casa: "bg-category-casa-dot",
  vehiculos: "bg-category-vehiculos-dot",
  suscripciones: "bg-category-suscripciones-dot",
  finanzas: "bg-category-finanzas-dot",
};

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2 px-1">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Home className="size-4" aria-hidden="true" />
      </span>
      <span className="font-heading text-lg font-medium tracking-tight">
        HouseControl
      </span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Principal" className="flex flex-col gap-0.5">
      {NAV_ITEMS.map((item) => {
        const isActive =
          pathname === item.href.split("?")[0] ||
          (item.href === "/dashboard" && pathname === "/");

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors duration-150",
              "hover:bg-muted hover:text-foreground",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              isActive && "text-foreground"
            )}
          >
            {isActive && (
              <motion.span
                layoutId="nav-active-pill"
                className="absolute inset-0 rounded-lg bg-muted"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <span className="relative flex size-5 items-center justify-center">
              <item.icon className="size-4" aria-hidden="true" />
            </span>
            <span className="relative">{item.label}</span>
            {item.category && (
              <span
                className={cn(
                  "relative ml-auto size-1.5 rounded-full",
                  CATEGORY_DOT[item.category]
                )}
                aria-hidden="true"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * `userInfo` es el fragmento (avatar + nombre + hogar/rol) que resuelve datos
 * reales de sesión — ver `src/components/layout/user-footer.tsx` para por qué
 * ese fragmento se arma fuera de este Client Component y llega como prop ya
 * envuelto en su propio `<Suspense>` desde `(app)/layout.tsx`.
 */
function UserFooter({ userInfo }: { userInfo: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-lg px-1 py-2">
      {userInfo}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Cerrar sesión"
        onClick={() => signOut({ callbackUrl: "/login" })}
      >
        <LogOut className="size-4" aria-hidden="true" />
      </Button>
      <ThemeToggle />
    </div>
  );
}

/**
 * Shell de navegación de la app (reemplaza al boilerplate de create-next-app
 * en `(app)/layout.tsx`). Desktop: sidebar fijo. Mobile: topbar + Sheet.
 *
 * `userFooter`: nodo con los datos reales de sesión (nombre, hogar, rol) que
 * `(app)/layout.tsx` arma vía `UserFooterData` (Server Component, ver
 * user-footer.tsx) envuelto en su propio `<Suspense>`. `AppShell` solo lo
 * posiciona dos veces (sidebar desktop y Sheet mobile); no sabe nada de
 * sesión ni hace `auth()` — mantiene este componente como Client Component
 * reutilizable y no rompe el prerender estático del resto del shell.
 */
export function AppShell({
  children,
  userFooter,
}: {
  children: React.ReactNode;
  userFooter: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-4 border-r border-border bg-card p-4 md:flex">
        <Brand />
        <Separator />
        <div className="flex-1">
          <NavList />
        </div>
        <Separator />
        <UserFooter userInfo={userFooter} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar mobile */}
        <header className="sticky top-0 z-40 flex items-center gap-2 border-b border-border bg-card/95 px-4 py-3 backdrop-blur supports-backdrop-filter:bg-card/80 md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Abrir menú">
                <Menu className="size-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-4">
              <SheetHeader className="p-0">
                <SheetTitle className="sr-only">Menú principal</SheetTitle>
                <Brand />
              </SheetHeader>
              <Separator className="my-2" />
              <div className="flex-1">
                <NavList onNavigate={() => setOpen(false)} />
              </div>
              <Separator className="my-2" />
              <UserFooter userInfo={userFooter} />
            </SheetContent>
          </Sheet>
          <span className="font-heading text-base font-medium">
            HouseControl
          </span>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
