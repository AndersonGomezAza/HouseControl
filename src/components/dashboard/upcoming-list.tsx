"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { CalendarCheck2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import type { Category, HouseholdMember, ReminderItem } from "@/lib/mock-data";
import { listContainer } from "@/lib/motion";
import { UpcomingItemRow } from "@/components/dashboard/upcoming-item-row";

type UpcomingListProps = {
  items: ReminderItem[];
  getCategory: (id: string) => Category;
  getOwner: (id: string) => HouseholdMember;
};

export function UpcomingList({ items, getCategory, getOwner }: UpcomingListProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Próximos vencimientos</CardTitle>
        <CardDescription>Ordenados por fecha, lo más urgente primero.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <EmptyState
            icon={CalendarCheck2}
            title="Sin vencimientos pendientes"
            description="Cuando agregues un recordatorio, aparecerá aquí ordenado por fecha."
            action={
              <Button asChild size="sm">
                <Link href="/items">
                  <PlusCircle className="size-4" aria-hidden="true" />
                  Agregar ítem
                </Link>
              </Button>
            }
          />
        ) : (
          <motion.ul
            variants={listContainer}
            initial="hidden"
            animate="show"
            className="flex flex-col gap-1"
          >
            {items.map((item) => (
              <UpcomingItemRow
                key={item.id}
                item={item}
                category={getCategory(item.categoryId)}
                owner={getOwner(item.ownerId)}
              />
            ))}
          </motion.ul>
        )}
      </CardContent>
      {items.length > 0 && (
        <div className="px-4 pt-1 pb-4">
          <Button asChild variant="ghost" size="sm" className="w-full justify-center">
            <Link href="/items">Ver todos los ítems</Link>
          </Button>
        </div>
      )}
    </Card>
  );
}
