/**
 * Validación del formulario de crear/editar ítem (react-hook-form + zod,
 * construido a mano porque `form` de shadcn no está disponible — ver
 * docs/design-system.md §6/§9). Los campos viven como `string` en el
 * formulario (igual que los inputs HTML nativos que los producen) y se
 * convierten a los tipos reales de `ReminderItem` en `toItemPayload`, para no
 * mezclar reglas de validación con reglas de conversión.
 */
import { parse } from "date-fns";
import { z } from "zod";
import type { NotifyChannel, RecurrenceType } from "@/lib/mock-data";

export const itemFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Mínimo 2 caracteres")
      .max(80, "Máximo 80 caracteres"),
    categoryId: z.string().min(1, "Selecciona una categoría"),
    ownerId: z.string().min(1, "Selecciona un dueño"),
    amount: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || (!Number.isNaN(Number(v)) && Number(v) >= 0), {
        message: "Ingresa un monto válido",
      }),
    dueDate: z.string().min(1, "La fecha de vencimiento es obligatoria"),
    recurrence: z.enum(["NONE", "MONTHLY", "YEARLY", "CUSTOM_DAYS"]),
    recurrenceIntervalDays: z.string().trim().optional(),
    notifyDaysBefore: z.string().min(1, "Obligatorio"),
    notifyChannel: z.enum(["EMAIL", "WHATSAPP", "BOTH"]),
    notes: z.string().max(300, "Máximo 300 caracteres").optional(),
  })
  .refine(
    (data) =>
      data.recurrence !== "CUSTOM_DAYS" ||
      (!!data.recurrenceIntervalDays && Number(data.recurrenceIntervalDays) > 0),
    {
      message: "Indica cada cuántos días se repite",
      path: ["recurrenceIntervalDays"],
    }
  );

export type ItemFormValues = z.infer<typeof itemFormSchema>;

export type ItemPayload = {
  name: string;
  categoryId: string;
  ownerId: string;
  amount: number | null;
  dueDate: Date;
  recurrence: RecurrenceType;
  recurrenceIntervalDays?: number;
  notifyDaysBefore: number;
  notifyChannel: NotifyChannel;
  notes?: string;
};

export function toItemPayload(values: ItemFormValues): ItemPayload {
  return {
    name: values.name.trim(),
    categoryId: values.categoryId,
    ownerId: values.ownerId,
    amount: values.amount ? Number(values.amount) : null,
    dueDate: parse(values.dueDate, "yyyy-MM-dd", new Date()),
    recurrence: values.recurrence as RecurrenceType,
    recurrenceIntervalDays:
      values.recurrence === "CUSTOM_DAYS" && values.recurrenceIntervalDays
        ? Number(values.recurrenceIntervalDays)
        : undefined,
    notifyDaysBefore: Number(values.notifyDaysBefore),
    notifyChannel: values.notifyChannel as NotifyChannel,
    notes: values.notes?.trim() || undefined,
  };
}

export const NOTIFY_DAYS_OPTIONS = [1, 2, 3, 5, 7, 10, 15, 30] as const;

export const RECURRENCE_LABEL: Record<RecurrenceType, string> = {
  NONE: "Única vez",
  MONTHLY: "Mensual",
  YEARLY: "Anual",
  CUSTOM_DAYS: "Días personalizados",
};

export const NOTIFY_CHANNEL_LABEL: Record<NotifyChannel, string> = {
  EMAIL: "Email",
  WHATSAPP: "WhatsApp",
  BOTH: "Email y WhatsApp",
};
