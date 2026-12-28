"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "framer-motion";
import { useForm, useWatch } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DURATION, EASE_OUT } from "@/lib/motion";
import type { Category, HouseholdMember, ReminderItem } from "@/lib/mock-data";
import {
  NOTIFY_CHANNEL_LABEL,
  NOTIFY_DAYS_OPTIONS,
  RECURRENCE_LABEL,
  itemFormSchema,
  toItemPayload,
  type ItemFormValues,
  type ItemPayload,
} from "@/components/items/item-form-schema";
import { toDateInputValue } from "@/lib/format";

type ItemFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem?: ReminderItem;
  categories: Category[];
  members: HouseholdMember[];
  /** MEMBER solo puede crear/editar ítems a su propio nombre: el selector de
   * dueño queda deshabilitado y fijo en sí mismo. */
  isAdmin: boolean;
  currentUserId: string;
  onSubmit: (payload: ItemPayload) => Promise<void> | void;
};

function buildDefaultValues(
  item: ReminderItem | undefined,
  categories: Category[],
  currentUserId: string,
): ItemFormValues {
  if (!item) {
    return {
      name: "",
      categoryId: categories[0]?.id ?? "",
      ownerId: currentUserId,
      amount: "",
      dueDate: toDateInputValue(new Date()),
      recurrence: "NONE",
      recurrenceIntervalDays: "",
      notifyDaysBefore: "3",
      notifyChannel: "EMAIL",
      notes: "",
    };
  }

  return {
    name: item.name,
    categoryId: item.categoryId,
    ownerId: item.ownerId,
    amount: item.amount !== null ? String(item.amount) : "",
    dueDate: toDateInputValue(item.dueDate),
    recurrence: item.recurrence,
    recurrenceIntervalDays: item.recurrenceIntervalDays
      ? String(item.recurrenceIntervalDays)
      : "",
    notifyDaysBefore: String(item.notifyDaysBefore),
    notifyChannel: item.notifyChannel,
    notes: item.notes ?? "",
  };
}

export function ItemFormDialog({
  open,
  onOpenChange,
  editingItem,
  categories,
  members,
  isAdmin,
  currentUserId,
  onSubmit,
}: ItemFormDialogProps) {
  const [submitting, setSubmitting] = React.useState(false);
  const isEditing = Boolean(editingItem);

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: buildDefaultValues(editingItem, categories, currentUserId),
  });

  // Recarga los valores cada vez que se abre el diálogo (crear limpio / o
  // precargado con el ítem a editar), sin depender de desmontar el form.
  React.useEffect(() => {
    if (open) {
      form.reset(buildDefaultValues(editingItem, categories, currentUserId));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingItem]);

  const recurrence = useWatch({ control: form.control, name: "recurrence" });

  async function handleSubmit(values: ItemFormValues) {
    setSubmitting(true);
    await onSubmit(toItemPayload(values));
    setSubmitting(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar recordatorio" : "Nuevo recordatorio"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Actualiza los datos de este vencimiento."
              : "Agrega un vencimiento nuevo para tu hogar."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="flex flex-col gap-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nombre</FormLabel>
                  <FormControl>
                    <Input placeholder="Ej. SOAT moto" autoFocus {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categoría</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Categoría" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {categories.map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            {category.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="ownerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Dueño</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={!isAdmin}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Dueño" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {members.map((member) => (
                          <SelectItem key={member.id} value={member.id}>
                            {member.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {!isAdmin && (
                      <FormDescription>
                        Solo un administrador puede asignar ítems a otra persona.
                      </FormDescription>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Monto (opcional)</FormLabel>
                    <FormControl>
                      <InputGroup>
                        <InputGroupAddon>$</InputGroupAddon>
                        <InputGroupInput
                          type="number"
                          inputMode="decimal"
                          min={0}
                          placeholder="0"
                          {...field}
                        />
                      </InputGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vence</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="recurrence"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Recurrencia</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(RECURRENCE_LABEL).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notifyChannel"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Canal de aviso</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(NOTIFY_CHANNEL_LABEL).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <AnimatePresence initial={false}>
              {recurrence === "CUSTOM_DAYS" && (
                <motion.div
                  key="custom-days"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: DURATION.sm, ease: EASE_OUT }}
                >
                  <FormField
                    control={form.control}
                    name="recurrenceIntervalDays"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Repetir cada (días)</FormLabel>
                        <FormControl>
                          <Input type="number" min={1} placeholder="Ej. 180" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <FormField
              control={form.control}
              name="notifyDaysBefore"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Avisar con anticipación</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {NOTIFY_DAYS_OPTIONS.map((days) => (
                        <SelectItem key={days} value={String(days)}>
                          {days} día{days === 1 ? "" : "s"} antes
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Cuántos días antes del vencimiento llega el recordatorio.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notas (opcional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Ej. Número de póliza, sucursal..."
                      rows={2}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                )}
                {isEditing ? "Guardar cambios" : "Crear recordatorio"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
