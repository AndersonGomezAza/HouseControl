"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Category } from "@/lib/mock-data";
import {
  CATEGORY_ICON_BY_NAME,
  DEFAULT_CATEGORY_ICON,
  getCategoryBadgeClass,
  getCategoryDotClass,
  getCategoryIconWrapClass,
} from "@/lib/category-styles";
import { formatCurrency, formatRelativeDueDate } from "@/lib/format";
import { cardHover } from "@/lib/motion";

type CategorySummaryCardProps = {
  category: Category;
  pendingCount: number;
  pendingAmount: number;
  nextDueName?: string;
  nextDueDate?: Date;
};

export function CategorySummaryCard({
  category,
  pendingCount,
  pendingAmount,
  nextDueName,
  nextDueDate,
}: CategorySummaryCardProps) {
  const Icon = CATEGORY_ICON_BY_NAME[category.icon] ?? DEFAULT_CATEGORY_ICON;

  return (
    <motion.div
      variants={cardHover}
      initial="rest"
      whileHover="hover"
      whileTap="tap"
    >
      <Link
        href={`/items?category=${category.key}`}
        aria-label={`Ver recordatorios de ${category.label}`}
        className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <Card className="h-full cursor-pointer shadow-sm transition-shadow hover:shadow-md">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-md ${getCategoryIconWrapClass(category.key)}`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                {category.label}
              </CardTitle>
              <Badge variant="outline" className={getCategoryBadgeClass(category.key)}>
                <span
                  className={`size-1.5 rounded-full ${getCategoryDotClass(category.key)}`}
                  aria-hidden="true"
                />
                {pendingCount} pendiente{pendingCount === 1 ? "" : "s"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="font-heading text-2xl font-medium tabular-nums">
              {formatCurrency(pendingAmount)}
            </p>
            {nextDueName && nextDueDate ? (
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                Próximo: {nextDueName} · {formatRelativeDueDate(nextDueDate)}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Sin pendientes</p>
            )}
            <span className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-primary">
              Ver todos
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>
      </Link>
    </motion.div>
  );
}
