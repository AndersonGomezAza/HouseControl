/**
 * Validación server-side del payload de `ReminderItem` (defensa en profundidad
 * además de `item-form-schema.ts`, que valida en el cliente). Recibe el
 * payload ya tipado (`ItemPayload` de `item-form-schema.ts`, con `dueDate`
 * como `Date`), no los strings crudos del formulario.
 */
import { z } from "zod";

export const itemActionSchema = z.object({
  name: z.string().trim().min(2, "Mínimo 2 caracteres").max(80, "Máximo 80 caracteres"),
  categoryId: z.string().min(1, "Selecciona una categoría"),
  ownerId: z.string().min(1, "Selecciona un dueño"),
  amount: z.number().min(0).nullable(),
  dueDate: z.coerce.date(),
  recurrence: z.enum(["NONE", "MONTHLY", "YEARLY", "CUSTOM_DAYS"]),
  recurrenceIntervalDays: z.number().int().positive().optional().nullable(),
  notifyDaysBefore: z.number().int().min(1).max(60),
  notifyChannel: z.enum(["EMAIL", "WHATSAPP", "BOTH"]),
  notes: z.string().max(300, "Máximo 300 caracteres").optional().nullable(),
});

export type ItemActionInput = z.infer<typeof itemActionSchema>;
