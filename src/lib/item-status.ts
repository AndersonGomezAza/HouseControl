/**
 * Cálculo de urgencia de un `ReminderItem` para mostrar el badge correcto
 * (vencido / esta semana / este mes / próximamente / pagado). Separado de
 * `mock-data.ts` porque es lógica de presentación, no de datos — cuando
 * `database-engineer` conecte Prisma, esta función sigue sirviendo igual
 * sobre el `ReminderItem` real.
 */
import { differenceInCalendarDays, startOfDay } from "date-fns";
import type { ReminderItem } from "@/lib/mock-data";

export type Urgency = "overdue" | "this-week" | "this-month" | "later" | "paid";

export function getUrgency(item: ReminderItem, now: Date = new Date()): Urgency {
  if (item.status === "PAID") return "paid";

  const days = differenceInCalendarDays(startOfDay(item.dueDate), startOfDay(now));
  if (days < 0) return "overdue";
  if (days <= 7) return "this-week";
  if (days <= 30) return "this-month";
  return "later";
}

export const URGENCY_LABEL: Record<Urgency, string> = {
  overdue: "Vencido",
  "this-week": "Esta semana",
  "this-month": "Este mes",
  later: "Próximamente",
  paid: "Pagado",
};

/** Clases de badge "fondo suave + borde + texto" (nunca solo color, ver §3). */
export const URGENCY_BADGE_CLASS: Record<Urgency, string> = {
  overdue: "bg-destructive/10 text-destructive border-destructive/30",
  "this-week": "bg-warning-bg text-warning-text border-warning-border",
  "this-month": "bg-info-bg text-info-text border-info-border",
  later: "bg-muted text-muted-foreground border-border",
  paid: "bg-success-bg text-success-text border-success-border",
};
