"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Loader2, Mail, MessageCircle, MoreVertical, Pencil, Trash2, Undo2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Category, HouseholdMember, ReminderItem } from "@/lib/mock-data";
import { CATEGORY_ICON_BY_NAME, DEFAULT_CATEGORY_ICON, getCategoryBadgeClass } from "@/lib/category-styles";
import { formatCurrency, formatRelativeDueDate } from "@/lib/format";
import { getUrgency, URGENCY_BADGE_CLASS, URGENCY_LABEL } from "@/lib/item-status";
import { cardHover, listItem } from "@/lib/motion";

type ItemCardProps = {
  item: ReminderItem;
  category: Category;
  owner: HouseholdMember;
  onEdit: () => void;
  onDelete: () => void;
  onTogglePaid: () => void;
  /** true mientras una mutación de este ítem (eliminar/marcar pagado) está en
   * vuelo — deshabilita el menú de acciones para evitar dobles clics. */
  pending?: boolean;
};

export function ItemCard({
  item,
  category,
  owner,
  onEdit,
  onDelete,
  onTogglePaid,
  pending = false,
}: ItemCardProps) {
  const Icon = CATEGORY_ICON_BY_NAME[category.icon] ?? DEFAULT_CATEGORY_ICON;
  const urgency = getUrgency(item);
  const isPaid = item.status === "PAID";

  return (
    <motion.div variants={listItem}>
      <motion.div variants={cardHover} initial="rest" whileHover="hover">
        <Card className="shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-start gap-3 px-4">
            <span
              className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg ${getCategoryBadgeClass(category.key)}`}
            >
              <Icon className="size-4" aria-hidden="true" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate font-medium text-foreground">
                  {item.name}
                </p>
                <Badge variant="outline" className={URGENCY_BADGE_CLASS[urgency]}>
                  {URGENCY_LABEL[urgency]}
                </Badge>
              </div>
              {item.notes && (
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {item.notes}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Avatar size="sm">
                    <AvatarFallback>{owner.initials}</AvatarFallback>
                  </Avatar>
                  {owner.name}
                </span>
                <span>Vence {formatRelativeDueDate(item.dueDate)}</span>
                <span className="flex items-center gap-1" title={`Canal: ${item.notifyChannel}`}>
                  {item.notifyChannel !== "WHATSAPP" && (
                    <Mail className="size-3.5" aria-hidden="true" />
                  )}
                  {item.notifyChannel !== "EMAIL" && (
                    <MessageCircle className="size-3.5" aria-hidden="true" />
                  )}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-2">
              <span className="tabular-nums font-medium text-foreground">
                {formatCurrency(item.amount)}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Acciones para ${item.name}`}
                    disabled={pending}
                  >
                    {pending ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <MoreVertical className="size-4" aria-hidden="true" />
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={onEdit}>
                    <Pencil aria-hidden="true" />
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={onTogglePaid}>
                    {isPaid ? (
                      <>
                        <Undo2 aria-hidden="true" />
                        Marcar pendiente
                      </>
                    ) : (
                      <>
                        <CheckCircle2 aria-hidden="true" />
                        Marcar pagado
                      </>
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                    <Trash2 aria-hidden="true" />
                    Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}
