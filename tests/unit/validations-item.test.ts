import { describe, expect, it } from "vitest";
import { itemActionSchema, type ItemActionInput } from "@/lib/validations/item";

function buildInput(overrides: Partial<ItemActionInput> = {}): ItemActionInput {
  return {
    name: "SOAT moto",
    categoryId: "cat-vehiculos",
    ownerId: "member-anderson",
    amount: 450000,
    dueDate: new Date(2026, 6, 1),
    recurrence: "YEARLY",
    recurrenceIntervalDays: null,
    notifyDaysBefore: 15,
    notifyChannel: "BOTH",
    notes: null,
    ...overrides,
  };
}

describe("itemActionSchema (validación server-side de ReminderItem)", () => {
  it("acepta un payload completo y válido", () => {
    expect(itemActionSchema.safeParse(buildInput()).success).toBe(true);
  });

  it("acepta amount null (sin monto)", () => {
    expect(itemActionSchema.safeParse(buildInput({ amount: null })).success).toBe(true);
  });

  it("rechaza un amount negativo", () => {
    expect(itemActionSchema.safeParse(buildInput({ amount: -100 })).success).toBe(false);
  });

  it("acepta amount en 0 (límite inferior válido)", () => {
    expect(itemActionSchema.safeParse(buildInput({ amount: 0 })).success).toBe(true);
  });

  it("coacciona una fecha en formato string ISO a Date (z.coerce.date)", () => {
    const result = itemActionSchema.safeParse(buildInput({ dueDate: "2026-07-01" as unknown as Date }));
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.dueDate).toBeInstanceOf(Date);
    }
  });

  it("rechaza una fecha inválida", () => {
    const result = itemActionSchema.safeParse(buildInput({ dueDate: "no-es-una-fecha" as unknown as Date }));
    expect(result.success).toBe(false);
  });

  it("rechaza nombre de menos de 2 caracteres", () => {
    expect(itemActionSchema.safeParse(buildInput({ name: "A" })).success).toBe(false);
  });

  it("rechaza categoryId vacío", () => {
    expect(itemActionSchema.safeParse(buildInput({ categoryId: "" })).success).toBe(false);
  });

  it("rechaza ownerId vacío", () => {
    expect(itemActionSchema.safeParse(buildInput({ ownerId: "" })).success).toBe(false);
  });

  it("acepta recurrenceIntervalDays positivo", () => {
    expect(
      itemActionSchema.safeParse(
        buildInput({ recurrence: "CUSTOM_DAYS", recurrenceIntervalDays: 90 }),
      ).success,
    ).toBe(true);
  });

  it("rechaza recurrenceIntervalDays no positivo cuando se envía explícitamente", () => {
    expect(
      itemActionSchema.safeParse(
        buildInput({ recurrence: "CUSTOM_DAYS", recurrenceIntervalDays: 0 }),
      ).success,
    ).toBe(false);
    expect(
      itemActionSchema.safeParse(
        buildInput({ recurrence: "CUSTOM_DAYS", recurrenceIntervalDays: -5 }),
      ).success,
    ).toBe(false);
  });

  it("notifyDaysBefore fuera de [1, 60] es rechazado", () => {
    expect(itemActionSchema.safeParse(buildInput({ notifyDaysBefore: 0 })).success).toBe(false);
    expect(itemActionSchema.safeParse(buildInput({ notifyDaysBefore: 61 })).success).toBe(false);
  });

  it("notifyDaysBefore en los límites [1, 60] es aceptado", () => {
    expect(itemActionSchema.safeParse(buildInput({ notifyDaysBefore: 1 })).success).toBe(true);
    expect(itemActionSchema.safeParse(buildInput({ notifyDaysBefore: 60 })).success).toBe(true);
  });

  it("rechaza un recurrence o notifyChannel fuera del enum permitido", () => {
    expect(
      itemActionSchema.safeParse(buildInput({ recurrence: "WEEKLY" as unknown as "NONE" })).success,
    ).toBe(false);
    expect(
      itemActionSchema.safeParse(buildInput({ notifyChannel: "SMS" as unknown as "EMAIL" })).success,
    ).toBe(false);
  });

  it("rechaza notes de más de 300 caracteres", () => {
    expect(itemActionSchema.safeParse(buildInput({ notes: "a".repeat(301) })).success).toBe(false);
  });
});
