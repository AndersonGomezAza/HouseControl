/**
 * Las 4 categorías sembradas por defecto en todo hogar nuevo (Casa,
 * Vehículos, Suscripciones, Finanzas). Única fuente de verdad: tanto
 * `prisma/seed.ts` (hogar demo) como `registerHouseholdAction`
 * (`src/app/actions/auth.ts`, hogar real de un registro) importan esta
 * lista en vez de duplicarla a mano (PROYECTO.md, tarea de autenticación).
 */
export type DefaultCategory = {
  key: string;
  label: string;
  icon: string;
  order: number;
};

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { key: "casa", label: "Casa", icon: "home", order: 0 },
  { key: "vehiculos", label: "Vehículos", icon: "car", order: 1 },
  { key: "suscripciones", label: "Suscripciones", icon: "repeat", order: 2 },
  { key: "finanzas", label: "Finanzas", icon: "banknote", order: 3 },
];
