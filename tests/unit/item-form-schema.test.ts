import { describe, expect, it } from "vitest";
import { itemFormSchema, toItemPayload, type ItemFormValues } from "@/components/items/item-form-schema";

function buildValues(overrides: Partial<ItemFormValues> = {}): ItemFormValues {
  return {
    name: "Arriendo apartamento",
    categoryId: "cat-casa",
    ownerId: "member-anderson",
    amount: "1200000",
    dueDate: "2026-07-01",
    recurrence: "NONE",
    recurrenceIntervalDays: "",
    notifyDaysBefore: "3",
    notifyChannel: "EMAIL",
    notes: "",
    ...overrides,
  };
}

describe("itemFormSchema — camino feliz", () => {
  it("acepta un formulario completo y válido", () => {
    const result = itemFormSchema.safeParse(buildValues());
    expect(result.success).toBe(true);
  });

  it("acepta amount vacío (monto opcional)", () => {
    const result = itemFormSchema.safeParse(buildValues({ amount: "" }));
    expect(result.success).toBe(true);
  });

  it("acepta notes vacío (notas opcionales)", () => {
    const result = itemFormSchema.safeParse(buildValues({ notes: "" }));
    expect(result.success).toBe(true);
  });
});

describe("itemFormSchema — nombre", () => {
  it("rechaza nombre de menos de 2 caracteres", () => {
    const result = itemFormSchema.safeParse(buildValues({ name: "A" }));
    expect(result.success).toBe(false);
  });

  it("rechaza nombre de más de 80 caracteres", () => {
    const result = itemFormSchema.safeParse(buildValues({ name: "A".repeat(81) }));
    expect(result.success).toBe(false);
  });

  it("recorta espacios en blanco (trim) sin fallar por longitud al borde", () => {
    const result = itemFormSchema.safeParse(buildValues({ name: "  Netflix  " }));
    expect(result.success).toBe(true);
  });
});

describe("itemFormSchema — monto", () => {
  it("rechaza un monto negativo", () => {
    const result = itemFormSchema.safeParse(buildValues({ amount: "-1000" }));
    expect(result.success).toBe(false);
  });

  it("rechaza un monto no numérico", () => {
    const result = itemFormSchema.safeParse(buildValues({ amount: "abc" }));
    expect(result.success).toBe(false);
  });

  it("acepta un monto de 0 (límite inferior válido)", () => {
    const result = itemFormSchema.safeParse(buildValues({ amount: "0" }));
    expect(result.success).toBe(true);
  });
});

describe("itemFormSchema — fecha de vencimiento", () => {
  it("rechaza dueDate vacío (campo obligatorio)", () => {
    const result = itemFormSchema.safeParse(buildValues({ dueDate: "" }));
    expect(result.success).toBe(false);
  });
});

describe("itemFormSchema — recurrencia CUSTOM_DAYS", () => {
  it("exige recurrenceIntervalDays cuando recurrence = CUSTOM_DAYS", () => {
    const result = itemFormSchema.safeParse(
      buildValues({ recurrence: "CUSTOM_DAYS", recurrenceIntervalDays: "" }),
    );
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["recurrenceIntervalDays"]);
    }
  });

  it("rechaza recurrenceIntervalDays = 0 con CUSTOM_DAYS (debe ser positivo)", () => {
    const result = itemFormSchema.safeParse(
      buildValues({ recurrence: "CUSTOM_DAYS", recurrenceIntervalDays: "0" }),
    );
    expect(result.success).toBe(false);
  });

  it("acepta recurrenceIntervalDays positivo con CUSTOM_DAYS", () => {
    const result = itemFormSchema.safeParse(
      buildValues({ recurrence: "CUSTOM_DAYS", recurrenceIntervalDays: "180" }),
    );
    expect(result.success).toBe(true);
  });

  it("NO exige recurrenceIntervalDays cuando recurrence no es CUSTOM_DAYS", () => {
    const result = itemFormSchema.safeParse(
      buildValues({ recurrence: "MONTHLY", recurrenceIntervalDays: "" }),
    );
    expect(result.success).toBe(true);
  });
});

describe("itemFormSchema — selección obligatoria", () => {
  it("rechaza categoryId vacío", () => {
    const result = itemFormSchema.safeParse(buildValues({ categoryId: "" }));
    expect(result.success).toBe(false);
  });

  it("rechaza ownerId vacío", () => {
    const result = itemFormSchema.safeParse(buildValues({ ownerId: "" }));
    expect(result.success).toBe(false);
  });

  it("rechaza notifyDaysBefore vacío", () => {
    const result = itemFormSchema.safeParse(buildValues({ notifyDaysBefore: "" }));
    expect(result.success).toBe(false);
  });
});

describe("toItemPayload", () => {
  it("convierte amount string a number", () => {
    const payload = toItemPayload(buildValues({ amount: "45900" }));
    expect(payload.amount).toBe(45900);
  });

  it("convierte amount vacío a null", () => {
    const payload = toItemPayload(buildValues({ amount: "" }));
    expect(payload.amount).toBeNull();
  });

  it("parsea dueDate (yyyy-MM-dd) a un Date sin desfase de zona horaria", () => {
    const payload = toItemPayload(buildValues({ dueDate: "2026-07-01" }));
    expect(payload.dueDate.getFullYear()).toBe(2026);
    expect(payload.dueDate.getMonth()).toBe(6); // julio = índice 6
    expect(payload.dueDate.getDate()).toBe(1);
  });

  it("solo incluye recurrenceIntervalDays cuando recurrence es CUSTOM_DAYS", () => {
    const monthly = toItemPayload(buildValues({ recurrence: "MONTHLY", recurrenceIntervalDays: "15" }));
    expect(monthly.recurrenceIntervalDays).toBeUndefined();

    const custom = toItemPayload(
      buildValues({ recurrence: "CUSTOM_DAYS", recurrenceIntervalDays: "15" }),
    );
    expect(custom.recurrenceIntervalDays).toBe(15);
  });

  it("recorta notes y lo deja undefined si queda vacío tras el trim", () => {
    const payload = toItemPayload(buildValues({ notes: "   " }));
    expect(payload.notes).toBeUndefined();
  });

  it("convierte notifyDaysBefore a number", () => {
    const payload = toItemPayload(buildValues({ notifyDaysBefore: "7" }));
    expect(payload.notifyDaysBefore).toBe(7);
  });
});
