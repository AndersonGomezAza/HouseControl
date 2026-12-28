/**
 * Formato de moneda y fechas reutilizable (cifras alineadas con
 * `.tabular-nums`, ver docs/design-system.md §4).
 */
import { differenceInCalendarDays, format, startOfDay } from "date-fns";
import { es } from "date-fns/locale";

const COP_FORMATTER = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export function formatCurrency(amount: number | null): string {
  if (amount === null) return "Sin monto";
  return COP_FORMATTER.format(amount);
}

/** "hoy", "mañana", "hace 3 días", "en 12 días" o fecha corta ("5 feb"). */
export function formatRelativeDueDate(date: Date, now: Date = new Date()): string {
  const days = differenceInCalendarDays(startOfDay(date), startOfDay(now));
  if (days === 0) return "hoy";
  if (days === 1) return "mañana";
  if (days === -1) return "ayer";
  if (days > 1 && days <= 30) return `en ${days} días`;
  if (days < -1 && days >= -30) return `hace ${Math.abs(days)} días`;
  return format(date, "d 'de' MMM", { locale: es });
}

export function formatShortDate(date: Date): string {
  return format(date, "d MMM yyyy", { locale: es });
}

/** "Vence en 3 días.", "Vence hoy.", "Vencido hace 2 días." — usado en los
 * correos de recordatorio y en el resumen por correo (ambos necesitan la
 * misma frase exacta, no solo el bucket de urgencia de `item-status.ts`). */
export function buildDueStatusLabel(
  dueDate: Date,
  now: Date = new Date(),
): { label: string; isOverdue: boolean } {
  const days = differenceInCalendarDays(startOfDay(dueDate), startOfDay(now));
  if (days < 0) {
    return { label: `Vencido hace ${Math.abs(days)} día${Math.abs(days) === 1 ? "" : "s"}.`, isOverdue: true };
  }
  if (days === 0) return { label: "Vence hoy.", isOverdue: false };
  return { label: `Vence en ${days} día${days === 1 ? "" : "s"}.`, isOverdue: false };
}

/** Valor para <input type="date"> (yyyy-MM-dd), sin desfase de zona horaria. */
export function toDateInputValue(date: Date): string {
  return format(date, "yyyy-MM-dd");
}
