"use client";

import { PlusCircle, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Category } from "@/lib/mock-data";
import { getCategoryDotClass } from "@/lib/category-styles";

export type StatusFilter = "ALL" | "PENDING" | "OVERDUE" | "PAID";

const STATUS_LABEL: Record<StatusFilter, string> = {
  ALL: "Todos los estados",
  PENDING: "Pendientes",
  OVERDUE: "Vencidos",
  PAID: "Pagados",
};

type ItemsToolbarProps = {
  categories: Category[];
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  search: string;
  onSearchChange: (value: string) => void;
  onCreate: () => void;
};

export function ItemsToolbar({
  categories,
  categoryFilter,
  onCategoryFilterChange,
  statusFilter,
  onStatusFilterChange,
  search,
  onSearchChange,
  onCreate,
}: ItemsToolbarProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <Tabs value={categoryFilter} onValueChange={onCategoryFilterChange}>
            <TabsList className="w-max">
              <TabsTrigger value="ALL" className="shrink-0">
                Todas
              </TabsTrigger>
              {categories.map((category) => (
                <TabsTrigger key={category.id} value={category.id} className="shrink-0">
                  <span
                    className={`size-1.5 rounded-full ${getCategoryDotClass(category.key)}`}
                    aria-hidden="true"
                  />
                  {category.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <Button onClick={onCreate} size="sm" className="shrink-0 sm:w-auto">
          <PlusCircle className="size-4" aria-hidden="true" />
          Nuevo recordatorio
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <InputGroup className="sm:max-w-xs">
          <InputGroupAddon>
            <SearchIcon className="size-4" aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Buscar por nombre..."
            aria-label="Buscar recordatorios"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </InputGroup>

        <Select
          value={statusFilter}
          onValueChange={(value) => onStatusFilterChange(value as StatusFilter)}
        >
          <SelectTrigger className="w-full sm:w-48" aria-label="Filtrar por estado">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
