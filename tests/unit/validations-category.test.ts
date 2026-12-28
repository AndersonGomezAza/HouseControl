import { describe, expect, it } from "vitest";
import { createCategorySchema } from "@/lib/validations/category";
import { CATEGORY_ICON_VALUES } from "@/lib/category-styles";

describe("createCategorySchema", () => {
  it("acepta una etiqueta válida con un ícono soportado", () => {
    const result = createCategorySchema.safeParse({ label: "Mascotas", icon: "heart" });
    expect(result.success).toBe(true);
  });

  it("rechaza una etiqueta de menos de 2 caracteres", () => {
    expect(createCategorySchema.safeParse({ label: "M", icon: "heart" }).success).toBe(false);
  });

  it("rechaza una etiqueta de más de 40 caracteres", () => {
    expect(
      createCategorySchema.safeParse({ label: "M".repeat(41), icon: "heart" }).success,
    ).toBe(false);
  });

  it("rechaza un ícono que no está en el catálogo soportado", () => {
    expect(
      createCategorySchema.safeParse({ label: "Mascotas", icon: "rocket" }).success,
    ).toBe(false);
  });

  it("acepta todos los íconos del catálogo soportado", () => {
    for (const icon of CATEGORY_ICON_VALUES) {
      expect(createCategorySchema.safeParse({ label: "Categoría", icon }).success).toBe(true);
    }
  });
});
