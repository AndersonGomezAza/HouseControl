import { addDays, startOfDay } from "date-fns";
import { describe, expect, it } from "vitest";
import { getUrgency, URGENCY_BADGE_CLASS, URGENCY_LABEL } from "@/lib/item-status";
import type { ReminderItem } from "@/lib/mock-data";

const NOW = new Date(2026, 5, 15); // 15 jun 2026, fecha de referencia fija

function buildItem(overrides: Partial<ReminderItem> = {}): ReminderItem {
  return {
    id: "item-1",
    householdId: "household-1",
    ownerId: "member-1",
    categoryId: "cat-1",
    name: "Ítem de prueba",
    amount: 1000,
    currency: "COP",
    dueDate: NOW,
    recurrence: "NONE",
    notifyDaysBefore: 3,
    notifyChannel: "EMAIL",
    status: "PENDING",
    createdAt: NOW,
    ...overrides,
  };
}

describe("getUrgency", () => {
  it("un ítem PAID siempre es 'paid', sin importar la fecha de vencimiento", () => {
    const item = buildItem({ status: "PAID", dueDate: addDays(NOW, -30) });
    expect(getUrgency(item, NOW)).toBe("paid");
  });

  it("dueDate en el pasado (no pagado) es 'overdue'", () => {
    const item = buildItem({ status: "OVERDUE", dueDate: addDays(NOW, -1) });
    expect(getUrgency(item, NOW)).toBe("overdue");
  });

  it("dueDate hoy mismo (0 días) es 'this-week' (borde inferior, no 'overdue')", () => {
    const item = buildItem({ dueDate: startOfDay(NOW) });
    expect(getUrgency(item, NOW)).toBe("this-week");
  });

  it("dueDate en 7 días es 'this-week' (borde superior inclusive)", () => {
    const item = buildItem({ dueDate: addDays(NOW, 7) });
    expect(getUrgency(item, NOW)).toBe("this-week");
  });

  it("dueDate en 8 días ya es 'this-month' (justo fuera del borde de this-week)", () => {
    const item = buildItem({ dueDate: addDays(NOW, 8) });
    expect(getUrgency(item, NOW)).toBe("this-month");
  });

  it("dueDate en 30 días es 'this-month' (borde superior inclusive)", () => {
    const item = buildItem({ dueDate: addDays(NOW, 30) });
    expect(getUrgency(item, NOW)).toBe("this-month");
  });

  it("dueDate en 31 días ya es 'later' (justo fuera del borde de this-month)", () => {
    const item = buildItem({ dueDate: addDays(NOW, 31) });
    expect(getUrgency(item, NOW)).toBe("later");
  });

  it("expone una etiqueta y una clase de badge para cada urgencia posible", () => {
    const urgencies = ["overdue", "this-week", "this-month", "later", "paid"] as const;
    for (const urgency of urgencies) {
      expect(URGENCY_LABEL[urgency]).toBeTruthy();
      expect(URGENCY_BADGE_CLASS[urgency]).toBeTruthy();
    }
  });
});
