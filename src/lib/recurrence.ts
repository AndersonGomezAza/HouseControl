/**
 * Cálculo puro de la próxima fecha de vencimiento de un `ReminderItem` al
 * marcarlo como pagado. Ver PROYECTO.md §3.3 punto 9: la recurrencia se
 * calcula, no se materializa en filas futuras — un ítem recurrente guarda un
 * único `dueDate` vigente y este helper decide el siguiente.
 */
import { addDays, addMonths, addYears } from "date-fns";
import type { RecurrenceType } from "@/generated/prisma/enums";

/**
 * Devuelve la siguiente fecha de vencimiento a partir de la actual, según el
 * tipo de recurrencia. `NONE` (ítem de única vez) no tiene siguiente ciclo:
 * retorna `null` y el server action que la invoque debe dejar el ítem como
 * `PAID` en vez de volverlo a `PENDING`.
 */
export function getNextDueDate(
  dueDate: Date,
  recurrence: RecurrenceType,
  recurrenceIntervalDays?: number | null,
): Date | null {
  switch (recurrence) {
    case "NONE":
      return null;
    case "MONTHLY":
      return addMonths(dueDate, 1);
    case "YEARLY":
      return addYears(dueDate, 1);
    case "CUSTOM_DAYS": {
      const interval = recurrenceIntervalDays ?? 0;
      if (interval <= 0) {
        throw new Error(
          "recurrenceIntervalDays debe ser un entero positivo cuando recurrence es CUSTOM_DAYS",
        );
      }
      return addDays(dueDate, interval);
    }
    default: {
      const exhaustiveCheck: never = recurrence;
      throw new Error(`RecurrenceType no soportado: ${exhaustiveCheck}`);
    }
  }
}
