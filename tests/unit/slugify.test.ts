import { describe, expect, it } from "vitest";
import { slugify } from "@/lib/slugify";

describe("slugify", () => {
  it("convierte a minúsculas y reemplaza espacios por guiones", () => {
    expect(slugify("Mascotas")).toBe("mascotas");
    expect(slugify("Seguro Medico")).toBe("seguro-medico");
  });

  it("quita tildes/acentos", () => {
    expect(slugify("Educación")).toBe("educacion");
  });

  it("colapsa caracteres no alfanuméricos consecutivos en un solo guion", () => {
    expect(slugify("Casa & Jardín!!")).toBe("casa-jardin");
  });

  it("recorta guiones al inicio/fin", () => {
    expect(slugify("  -Mascotas-  ")).toBe("mascotas");
  });

  it("cadena vacía o solo símbolos cae al slug de respaldo 'categoria'", () => {
    expect(slugify("")).toBe("categoria");
    expect(slugify("!!!")).toBe("categoria");
  });
});
