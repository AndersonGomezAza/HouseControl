"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { CategorySummaryCard } from "@/components/dashboard/category-summary-card";
import { CategoryAmountChart } from "@/components/dashboard/category-amount-chart";
import { UpcomingList } from "@/components/dashboard/upcoming-list";
import { listContainer, listItem } from "@/lib/motion";
import type { Category, HouseholdMember, ReminderItem } from "@/lib/mock-data";

type DashboardClientProps = {
  items: ReminderItem[];
  categories: Category[];
  members: HouseholdMember[];
  currentUserName: string;
};

export function DashboardClient({
  items,
  categories,
  members,
  currentUserName,
}: DashboardClientProps) {
  const today = React.useMemo(
    () => format(new Date(), "EEEE d 'de' MMMM", { locale: es }),
    []
  );

  const categoriesById = React.useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories]
  );
  const membersById = React.useMemo(
    () => new Map(members.map((member) => [member.id, member])),
    [members]
  );

  const findCategory = React.useCallback(
    (id: string): Category => {
      const category = categoriesById.get(id);
      if (!category) throw new Error(`Categoría desconocida: ${id}`);
      return category;
    },
    [categoriesById]
  );
  const findMember = React.useCallback(
    (id: string): HouseholdMember => {
      const member = membersById.get(id);
      if (!member) throw new Error(`Miembro desconocido: ${id}`);
      return member;
    },
    [membersById]
  );

  const perCategory = React.useMemo(() => {
    return categories.map((category) => {
      const categoryItems = items.filter(
        (item) => item.categoryId === category.id && item.status !== "PAID"
      );
      const pendingAmount = categoryItems.reduce(
        (sum, item) => sum + (item.amount ?? 0),
        0
      );
      const next = [...categoryItems].sort(
        (a, b) => a.dueDate.getTime() - b.dueDate.getTime()
      )[0];

      return {
        category,
        pendingCount: categoryItems.length,
        pendingAmount,
        nextDueName: next?.name,
        nextDueDate: next?.dueDate,
      };
    });
  }, [items, categories]);

  const upcoming = React.useMemo(() => {
    return [...items]
      .filter((item) => item.status !== "PAID")
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
      .slice(0, 8);
  }, [items]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-muted-foreground first-letter:uppercase">
          {today}
        </p>
        <h1 className="font-heading text-3xl font-medium tracking-tight sm:text-4xl">
          Hola, {currentUserName.split(" ")[0]}
        </h1>
        <p className="max-w-prose text-muted-foreground">
          Esto es lo que tiene pendiente tu hogar. Toca una categoría para ver
          el detalle de sus recordatorios.
        </p>
      </header>

      <motion.div
        variants={listContainer}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {perCategory.map((data) => (
          <motion.div key={data.category.id} variants={listItem}>
            <CategorySummaryCard {...data} />
          </motion.div>
        ))}
      </motion.div>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <CategoryAmountChart
            data={perCategory.map(({ category, pendingAmount }) => ({
              category,
              amount: pendingAmount,
            }))}
          />
        </div>
        <div className="lg:col-span-2">
          <UpcomingList
            items={upcoming}
            getCategory={findCategory}
            getOwner={findMember}
          />
        </div>
      </section>
    </div>
  );
}
