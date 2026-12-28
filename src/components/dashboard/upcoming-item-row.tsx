"use client";

import { motion } from "framer-motion";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { Category, HouseholdMember, ReminderItem } from "@/lib/mock-data";
import { CATEGORY_ICON_BY_NAME, DEFAULT_CATEGORY_ICON, getCategoryIconWrapClass } from "@/lib/category-styles";
import { formatCurrency, formatRelativeDueDate } from "@/lib/format";
import { getUrgency, URGENCY_BADGE_CLASS, URGENCY_LABEL } from "@/lib/item-status";
import { listItem } from "@/lib/motion";

type UpcomingItemRowProps = {
  item: ReminderItem;
  category: Category;
  owner: HouseholdMember;
};

export function UpcomingItemRow({ item, category, owner }: UpcomingItemRowProps) {
  const Icon = CATEGORY_ICON_BY_NAME[category.icon] ?? DEFAULT_CATEGORY_ICON;
  const urgency = getUrgency(item);

  return (
    <motion.li
      variants={listItem}
      className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60"
    >
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${getCategoryIconWrapClass(category.key)}`}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Avatar size="sm">
            <AvatarFallback>{owner.initials}</AvatarFallback>
          </Avatar>
          {owner.name.split(" ")[0]} · {formatRelativeDueDate(item.dueDate)}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="tabular-nums text-sm font-medium text-foreground">
          {formatCurrency(item.amount)}
        </span>
        <Badge variant="outline" className={URGENCY_BADGE_CLASS[urgency]}>
          {URGENCY_LABEL[urgency]}
        </Badge>
      </div>
    </motion.li>
  );
}
