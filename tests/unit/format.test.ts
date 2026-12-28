import { addDays } from "date-fns";
import { describe, expect, it } from "vitest";
import {
  formatCurrency,
  formatRelativeDueDate,
  formatShortDate,
  toDateInputValue,
} from "@/lib/format";

/** `Intl.NumberFormat` separa el símbolo del monto con un espacio "duro"
 * (U+00A0/U+202F según el motor ICU), no un espacio ASCII normal — se
 * normaliza antes de comparar para no acoplar el test a ese detalle de
 * representación invisible. */
function normalizeSpaces(value: string): string {
  return value.replace(/\s/g, " ");
}

describe("formatCurrency", () => {
  it("formatea un monto en pesos colombianos sin decimales", () => {
    expect(normalizeSpaces(formatCurrency(1200000))).toBe("$ 1.200.000");
  });

  it("formatea 0 como monto válido (no como 'sin monto')", () => {
    expect(normalizeSpaces(formatCurrency(0))).toBe("$ 0");
  });

  it("null se muestra como 'Sin monto'", () => {
    expect(formatCurrency(null)).toBe("Sin monto");
  });
});

describe("formatRelativeDueDate", () => {
  const NOW = new Date(2026, 5, 15);

  it("mismo día -> 'hoy'", () => {
    expect(formatRelativeDueDate(NOW, NOW)).toBe("hoy");
  });

  it("un día adelante -> 'mañana'", () => {
    expect(formatRelativeDueDate(addDays(NOW, 1), NOW)).toBe("mañana");
  });

  it("un día atrás -> 'ayer'", () => {
    expect(formatRelativeDueDate(addDays(NOW, -1), NOW)).toBe("ayer");
  });

  it("2 días adelante -> 'en 2 días'", () => {
    expect(formatRelativeDueDate(addDays(NOW, 2), NOW)).toBe("en 2 días");
  });

  it("30 días adelante (borde superior inclusive) -> 'en 30 días'", () => {
    expect(formatRelativeDueDate(addDays(NOW, 30), NOW)).toBe("en 30 días");
  });

  it("31 días adelante ya cae a fecha corta, no 'en N días'", () => {
    const result = formatRelativeDueDate(addDays(NOW, 31), NOW);
    expect(result).not.toMatch(/^en \d+ días$/);
  });

  it("2 días atrás -> 'hace 2 días'", () => {
    expect(formatRelativeDueDate(addDays(NOW, -2), NOW)).toBe("hace 2 días");
  });

  it("30 días atrás (borde inclusive) -> 'hace 30 días'", () => {
    expect(formatRelativeDueDate(addDays(NOW, -30), NOW)).toBe("hace 30 días");
  });

  it("31 días atrás ya cae a fecha corta, no 'hace N días'", () => {
    const result = formatRelativeDueDate(addDays(NOW, -31), NOW);
    expect(result).not.toMatch(/^hace \d+ días$/);
  });
});

describe("formatShortDate", () => {
  it("formatea como 'd MMM yyyy' en español", () => {
    expect(formatShortDate(new Date(2026, 1, 5))).toBe("5 feb 2026");
  });
});

describe("toDateInputValue", () => {
  it("formatea como yyyy-MM-dd para <input type=date>", () => {
    expect(toDateInputValue(new Date(2026, 1, 5))).toBe("2026-02-05");
  });

  it("rellena con ceros mes y día de un solo dígito", () => {
    expect(toDateInputValue(new Date(2026, 0, 1))).toBe("2026-01-01");
  });
});
