"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { springToggle } from "@/lib/motion";

const OPTIONS = [
  { value: "light", label: "Claro", icon: SunIcon },
  { value: "dark", label: "Oscuro", icon: MoonIcon },
  { value: "system", label: "Sistema", icon: MonitorIcon },
] as const;

/**
 * Switch de modo oscuro para el AppShell. Usa next-themes (ya montado en
 * ThemeProvider sobre `<html class="dark">`). Evita el salto de hidratación
 * mostrando un botón neutro hasta que el componente se monta en cliente.
 */
/** No hay forma correcta de leer "¿ya estamos en cliente?" vía useState+
 * useEffect sin disparar la regla set-state-in-effect; useSyncExternalStore
 * con un store que nunca cambia es el reemplazo recomendado para este caso
 * (sincronizar con el entorno, no con un efecto). */
function useHasMounted() {
  return React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const mounted = useHasMounted();

  const current = mounted ? (theme ?? "system") : "system";
  const ActiveIcon =
    OPTIONS.find((o) => o.value === current)?.icon ??
    (resolvedTheme === "dark" ? MoonIcon : SunIcon);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Cambiar tema"
          className={cn("relative overflow-hidden", className)}
        >
          <motion.span
            key={mounted ? current : "placeholder"}
            initial={{ opacity: 0, rotate: -90, scale: 0.6 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            transition={springToggle}
            className="flex"
          >
            <ActiveIcon className="size-4" aria-hidden="true" />
          </motion.span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => setTheme(option.value)}
            className={cn(current === option.value && "bg-accent")}
          >
            <option.icon className="size-4" aria-hidden="true" />
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
