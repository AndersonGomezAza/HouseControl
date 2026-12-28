import { describe, expect, it } from "vitest";
import { getNextDueDate } from "@/lib/recurrence";

describe("getNextDueDate", () => {
  it("NONE: no tiene siguiente ciclo, retorna null", () => {
    expect(getNextDueDate(new Date(2026, 0, 15), "NONE")).toBeNull();
  });

  it("MONTHLY: avanza un mes manteniendo el día cuando el mes destino lo tiene", () => {
    const next = getNextDueDate(new Date(2026, 0, 15), "MONTHLY"); // 15 ene 2026
    expect(next).toEqual(new Date(2026, 1, 15)); // 15 feb 2026
  });

  it("MONTHLY: 31 de enero + 1 mes -> date-fns recorta al último día de febrero (28/29), no se desborda a marzo", () => {
    // Este es el comportamiento REAL de date-fns `addMonths` (clamp de fin de
    // mes), no necesariamente el que "debería" tener el producto: se deja
    // documentado y probado tal cual para detectar si una futura actualización
    // de date-fns cambia esta semántica.
    const next = getNextDueDate(new Date(2026, 0, 31), "MONTHLY"); // 31 ene 2026 (no bisiesto)
    expect(next).toEqual(new Date(2026, 1, 28)); // 28 feb 2026, NO 1 marzo
  });

  it("MONTHLY: 31 de enero + 1 mes en año bisiesto recorta a 29 de febrero", () => {
    const next = getNextDueDate(new Date(2028, 0, 31), "MONTHLY"); // 2028 es bisiesto
    expect(next).toEqual(new Date(2028, 1, 29));
  });

  it("MONTHLY: 30 de abril + 1 mes -> 30 de mayo (ambos meses de 30/31 días, sin recorte)", () => {
    const next = getNextDueDate(new Date(2026, 3, 30), "MONTHLY");
    expect(next).toEqual(new Date(2026, 4, 30));
  });

  it("YEARLY: avanza un año manteniendo mes y día", () => {
    const next = getNextDueDate(new Date(2026, 5, 10), "YEARLY");
    expect(next).toEqual(new Date(2027, 5, 10));
  });

  it("YEARLY: 29 de febrero (bisiesto) + 1 año -> recorta a 28 de febrero del año no bisiesto", () => {
    const next = getNextDueDate(new Date(2028, 1, 29), "YEARLY"); // 2028 bisiesto
    expect(next).toEqual(new Date(2029, 1, 28)); // 2029 no bisiesto
  });

  it("CUSTOM_DAYS: suma exactamente el intervalo de días indicado", () => {
    const next = getNextDueDate(new Date(2026, 0, 1), "CUSTOM_DAYS", 180);
    expect(next).toEqual(new Date(2026, 5, 30));
  });

  it("CUSTOM_DAYS: con intervalo 1 avanza un solo día", () => {
    const next = getNextDueDate(new Date(2026, 0, 1), "CUSTOM_DAYS", 1);
    expect(next).toEqual(new Date(2026, 0, 2));
  });

  it("CUSTOM_DAYS: sin recurrenceIntervalDays (undefined) lanza error en vez de generar una fecha inválida", () => {
    expect(() => getNextDueDate(new Date(2026, 0, 1), "CUSTOM_DAYS")).toThrow(
      /recurrenceIntervalDays debe ser un entero positivo/,
    );
  });

  it("CUSTOM_DAYS: con recurrenceIntervalDays = 0 lanza error (límite inferior)", () => {
    expect(() => getNextDueDate(new Date(2026, 0, 1), "CUSTOM_DAYS", 0)).toThrow(
      /recurrenceIntervalDays debe ser un entero positivo/,
    );
  });

  it("CUSTOM_DAYS: con recurrenceIntervalDays negativo lanza error", () => {
    expect(() => getNextDueDate(new Date(2026, 0, 1), "CUSTOM_DAYS", -5)).toThrow(
      /recurrenceIntervalDays debe ser un entero positivo/,
    );
  });
});
