"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ListX, PackageSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { ItemCard } from "@/components/items/item-card";
import { ItemFormDialog } from "@/components/items/item-form-dialog";
import { ItemsToolbar, type StatusFilter } from "@/components/items/items-toolbar";
import type { ItemPayload } from "@/components/items/item-form-schema";
import type { Category, HouseholdMember, ReminderItem, Role } from "@/lib/mock-data";
import { listContainer } from "@/lib/motion";
import {
  createItemAction,
  deleteItemAction,
  toggleItemPaidAction,
  updateItemAction,
} from "@/app/actions/items";

type ItemsPageClientProps = {
  items: ReminderItem[];
  categories: Category[];
  members: HouseholdMember[];
  currentUserId: string;
  currentUserRole: Role;
};

export function ItemsPageClient({
  items,
  categories,
  members,
  currentUserId,
  currentUserRole,
}: ItemsPageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("category");
  const initialCategory =
    categories.find((c) => c.key === categoryParam)?.id ?? "ALL";

  const categoryById = React.useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories]
  );
  const memberById = React.useMemo(
    () => new Map(members.map((member) => [member.id, member])),
    [members]
  );

  const [categoryFilter, setCategoryFilter] = React.useState(initialCategory);
  // `useState(initialCategory)` solo corre al montar: si el usuario navega
  // desde el dashboard a `/items?category=X` estando YA en `/items` (Next.js
  // reutiliza la instancia del componente, no la remonta), el filtro se
  // quedaba pegado en el valor viejo. Patrón "ajustar estado durante el
  // render" de React (no un efecto, para no disparar un render en cascada
  // ni un flash del filtro anterior): se detecta el cambio de
  // `categoryParam` comparándolo contra el valor del render anterior y se
  // corrige el filtro ahí mismo, antes de pintar.
  const [prevCategoryParam, setPrevCategoryParam] = React.useState(categoryParam);
  if (categoryParam !== prevCategoryParam) {
    setPrevCategoryParam(categoryParam);
    const match = categories.find((c) => c.key === categoryParam);
    setCategoryFilter(match ? match.id : "ALL");
  }
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("ALL");
  const [search, setSearch] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<ReminderItem | undefined>();
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  /** Ids ocultos optimistamente mientras su "Deshacer" sigue disponible (ver
   * `handleDelete`). `deleteTimers` guarda el `setTimeout` de cada uno para
   * poder cancelarlo si el usuario pulsa "Deshacer". Deliberadamente NO se
   * limpian en un cleanup de `useEffect`: si el usuario navega fuera de la
   * página antes de que expire el timeout, el borrado real debe completarse
   * igual (el timer sigue vivo en el runtime del navegador aunque este
   * componente se desmonte en una navegación client-side de Next.js). */
  const [pendingDeleteIds, setPendingDeleteIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const deleteTimers = React.useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const isAdmin = currentUserRole === "ADMIN";

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return items
      .filter((item) => !pendingDeleteIds.has(item.id))
      .filter(
        (item) => categoryFilter === "ALL" || item.categoryId === categoryFilter
      )
      .filter((item) => statusFilter === "ALL" || item.status === statusFilter)
      .filter((item) => !query || item.name.toLowerCase().includes(query))
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  }, [items, categoryFilter, statusFilter, search, pendingDeleteIds]);

  function openCreateDialog() {
    setEditingItem(undefined);
    setDialogOpen(true);
  }

  function openEditDialog(item: ReminderItem) {
    setEditingItem(item);
    setDialogOpen(true);
  }

  async function handleFormSubmit(payload: ItemPayload) {
    const result = editingItem
      ? await updateItemAction(editingItem.id, payload)
      : await createItemAction(payload);

    if (!result.ok) {
      toast.error("No se pudo guardar el recordatorio", { description: result.error });
      return;
    }

    toast.success(editingItem ? "Recordatorio actualizado" : "Recordatorio creado", {
      description: payload.name,
    });
    setDialogOpen(false);
    router.refresh();
  }

  /** Ejecuta el borrado real contra el Server Action. Se llama cuando expira
   * el timeout de "Deshacer" (ver `handleDelete`) — en ese punto el usuario
   * ya no puede arrepentirse, así que recién aquí se toca el servidor. */
  async function commitDelete(item: ReminderItem) {
    deleteTimers.current.delete(item.id);
    const result = await deleteItemAction(item.id);

    if (!result.ok) {
      toast.error("No se pudo eliminar", { description: result.error });
      // El borrado falló: vuelve a mostrar el ítem en vez de dejarlo oculto
      // para siempre por el ocultamiento optimista.
      setPendingDeleteIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      return;
    }
    router.refresh();
  }

  /** Borrado con "Deshacer" real: oculta el ítem de inmediato (optimista) y
   * programa el borrado del servidor unos segundos después en vez de llamar
   * a `deleteItemAction` de una vez. Si el usuario pulsa "Deshacer" antes de
   * que expire el timeout, se cancela y el ítem reaparece sin haber tocado
   * el servidor. */
  function handleDelete(item: ReminderItem) {
    setPendingDeleteIds((prev) => new Set(prev).add(item.id));

    const timer = setTimeout(() => {
      void commitDelete(item);
    }, 4500);
    deleteTimers.current.set(item.id, timer);

    toast("Recordatorio eliminado", {
      description: item.name,
      duration: 5000,
      action: {
        label: "Deshacer",
        onClick: () => {
          const pendingTimer = deleteTimers.current.get(item.id);
          if (pendingTimer) {
            clearTimeout(pendingTimer);
            deleteTimers.current.delete(item.id);
          }
          setPendingDeleteIds((prev) => {
            const next = new Set(prev);
            next.delete(item.id);
            return next;
          });
        },
      },
    });
  }

  async function handleTogglePaid(item: ReminderItem) {
    setPendingId(item.id);
    const result = await toggleItemPaidAction(item.id);
    setPendingId(null);

    if (!result.ok) {
      toast.error("No se pudo actualizar", { description: result.error });
      return;
    }

    toast.success(
      item.status === "PAID" ? "Marcado como pendiente" : "Marcado como pagado",
      {
        description:
          item.status === "PAID" || item.recurrence === "NONE"
            ? item.name
            : `${item.name} · próximo vencimiento calculado automáticamente`,
      }
    );
    router.refresh();
  }

  function clearFilters() {
    setCategoryFilter("ALL");
    setStatusFilter("ALL");
    setSearch("");
  }

  const hasActiveFilters =
    categoryFilter !== "ALL" || statusFilter !== "ALL" || search.trim() !== "";

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-3xl font-medium tracking-tight sm:text-4xl">
          Recordatorios
        </h1>
        <p className="max-w-prose text-muted-foreground">
          Todos los vencimientos de tu hogar, filtrados por categoría o estado.
        </p>
      </header>

      <ItemsToolbar
        categories={categories}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        search={search}
        onSearchChange={setSearch}
        onCreate={openCreateDialog}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={items.length === 0 ? PackageSearch : ListX}
          title={
            items.length === 0
              ? "Todavía no hay recordatorios"
              : "Sin resultados para estos filtros"
          }
          description={
            items.length === 0
              ? "Crea el primero para empezar a recibir avisos de tus vencimientos."
              : "Prueba con otra categoría, estado o término de búsqueda."
          }
          action={
            items.length === 0 ? (
              <Button size="sm" onClick={openCreateDialog}>
                Crear el primero
              </Button>
            ) : hasActiveFilters ? (
              <Button size="sm" variant="outline" onClick={clearFilters}>
                Limpiar filtros
              </Button>
            ) : undefined
          }
        />
      ) : (
        <motion.div
          variants={listContainer}
          initial="hidden"
          animate="show"
          className="flex flex-col gap-3"
        >
          {filtered.map((item) => {
            const category = categoryById.get(item.categoryId);
            const owner = memberById.get(item.ownerId);
            if (!category || !owner) return null;
            return (
              <ItemCard
                key={item.id}
                item={item}
                category={category}
                owner={owner}
                onEdit={() => openEditDialog(item)}
                onDelete={() => handleDelete(item)}
                onTogglePaid={() => handleTogglePaid(item)}
                pending={pendingId === item.id}
              />
            );
          })}
        </motion.div>
      )}

      <ItemFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingItem={editingItem}
        categories={categories}
        members={members}
        isAdmin={isAdmin}
        currentUserId={currentUserId}
        onSubmit={handleFormSubmit}
      />
    </div>
  );
}
