"use client";

/**
 * Layout propio de `/login` y `/register` (fuera del AppShell, pantalla
 * completa). Panel izquierdo con identidad de marca + una mini ilustración
 * (una "card" de recordatorio flotando, hecha con los mismos componentes
 * `Card`/`Badge` que el resto de la app, no una imagen externa) y panel
 * derecho con el formulario. Solo se ve en desktop (`lg:`); en mobile el
 * panel izquierdo se colapsa a una cabecera corta para no robarle espacio a
 * un formulario que ya es largo.
 */
import Link from "next/link";
import { motion } from "framer-motion";
import { CalendarClock, Home } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { fadeIn } from "@/lib/motion";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
  footer: React.ReactNode;
};

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: AuthShellProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      {/* Panel de marca — primitivos OKLCH directos (caso decorativo, no
          componente de UI genérico), ver docs/design-system.md §2.1. */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-primary-700 via-primary-800 to-stone-950 p-10 text-primary-50 lg:flex">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary-50/15">
            <Home className="size-4" aria-hidden="true" />
          </span>
          <span className="font-heading text-lg font-medium tracking-tight">
            HouseControl
          </span>
        </Link>

        <div className="flex flex-col gap-4">
          <h2 className="max-w-sm font-heading text-3xl font-medium tracking-tight text-balance">
            Controla cada vencimiento de tu hogar, sin sorpresas.
          </h2>
          <p className="max-w-sm text-primary-100/80">
            Casa, vehículos, suscripciones y finanzas en un solo lugar, con
            recordatorios automáticos para cada persona del hogar.
          </p>
        </div>

        <motion.div variants={fadeIn} initial="hidden" animate="show">
          <Card className="w-72 -rotate-2 border-none bg-card/95 shadow-lg backdrop-blur">
            <CardContent className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-category-vehiculos-bg text-category-vehiculos-text">
                <CalendarClock className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-card-foreground">
                  SOAT moto
                </p>
                <p className="text-xs text-muted-foreground">Vence en 3 días</p>
              </div>
              <Badge variant="outline" className="bg-warning-bg text-warning-text border-warning-border">
                Esta semana
              </Badge>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Panel de formulario */}
      <div className="flex flex-col gap-8 px-6 py-10 sm:px-10 lg:px-16 lg:py-16">
        <div className="flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Home className="size-4" aria-hidden="true" />
            </span>
            <span className="font-heading text-lg font-medium tracking-tight">
              HouseControl
            </span>
          </Link>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        <motion.div
          variants={fadeIn}
          initial="hidden"
          animate="show"
          className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6"
        >
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium text-primary">{eyebrow}</p>
            <h1 className="font-heading text-2xl font-medium tracking-tight sm:text-3xl">
              {title}
            </h1>
            <p className="text-muted-foreground">{description}</p>
          </div>

          {children}

          <div className="text-center text-sm text-muted-foreground">{footer}</div>
        </motion.div>
      </div>
    </div>
  );
}
