"use client";

/**
 * Estado vacío ilustrado reutilizable (dashboard, items, household). Usa el
 * patrón de `src/app/page.tsx` (vista previa del sistema de diseño): ícono en
 * círculo muted + título + descripción + acción opcional, con la animación
 * `emptyStateIn` de `src/lib/motion.ts`.
 */
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { emptyStateIn } from "@/lib/motion";
import { cn } from "cn";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <motion.div
      variants={emptyStateIn}
      initial="hidden"
      animate="show"
      className={cn(
        "flex flex-col items-center gap-3 py-10 text-center",
        className
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <div>
        <p className="font-medium text-foreground">{title}</p>
        {description && (
          <p className="max-w-sm text-sm text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action}
    </motion.div>
  );
}
