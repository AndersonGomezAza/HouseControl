"use client";

/**
 * Barra horizontal simple de "monto pendiente por categoría". Se construye a
 * mano (sin librería de charts nueva) porque el valor que aporta acá es bajo
 * en complejidad: 4 categorías, una sola serie. Reglas seguidas de la skill
 * `dataviz`: una sola paleta consistente (los 4 colores de categoría ya
 * definidos), el valor siempre acompañado de texto (nunca solo la barra), y
 * se anima `scaleX` (transform) en vez de `width` para no disparar layout.
 */
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Category } from "@/lib/mock-data";
import { getCategoryDotClass } from "@/lib/category-styles";
import { formatCurrency } from "@/lib/format";
import { DURATION, EASE_OUT } from "@/lib/motion";

type CategoryAmountChartProps = {
  data: { category: Category; amount: number }[];
};

export function CategoryAmountChart({ data }: CategoryAmountChartProps) {
  const max = Math.max(1, ...data.map((d) => d.amount));

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Pendiente por categoría</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-4" aria-label="Monto pendiente por categoría">
          {data.map(({ category, amount }) => {
            const ratio = amount / max;
            return (
              <li key={category.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    <span
                      className={`size-2 rounded-full ${getCategoryDotClass(category.key)}`}
                      aria-hidden="true"
                    />
                    {category.label}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatCurrency(amount)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <motion.div
                    className={`h-full origin-left rounded-full ${getCategoryDotClass(category.key)}`}
                    style={{ width: "100%" }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: ratio }}
                    transition={{ duration: DURATION.lg, ease: EASE_OUT }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
