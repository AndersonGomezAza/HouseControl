/**
 * Mapas de estilo por categoría, compartidos entre dashboard/items/household.
 * Usan siempre los tokens semánticos de `globals.css` (nunca color crudo) —
 * ver docs/design-system.md §2.2. Centralizarlos aquí evita que cada
 * pantalla repita las mismas clases (y se desincronicen con el tiempo).
 *
 * Categorías extensibles (PROYECTO.md, "Categorías extensibles sin tocar
 * código"): el design system solo define color de marca para las 4
 * categorías de sistema (casa/vehiculos/suscripciones/finanzas — los únicos
 * `category-*-{dot,text,bg,border}` que existen en `globals.css`). Una
 * categoría que crea el admin usa un `key` arbitrario que NO está en esa
 * lista, así que las funciones de abajo devuelven un estilo neutro
 * ("muted") de respaldo en vez de inventar un token de color nuevo fuera del
 * sistema. El ícono sí es libre dentro de `CATEGORY_ICON_OPTIONS` (son
 * nombres de lucide-react, no tokens de color).
 */
import {
  Banknote,
  Briefcase,
  Car,
  GraduationCap,
  Heart,
  Home,
  Repeat,
  ShoppingBag,
  Tag,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const SYSTEM_CATEGORY_KEYS = ["casa", "vehiculos", "suscripciones", "finanzas"] as const;
type SystemCategoryKey = (typeof SYSTEM_CATEGORY_KEYS)[number];

function isSystemCategoryKey(key: string): key is SystemCategoryKey {
  return (SYSTEM_CATEGORY_KEYS as readonly string[]).includes(key);
}

/** Opciones de ícono disponibles al crear una categoría (sistema + libres).
 * `value` es lo que se guarda en `Category.icon`. */
export const CATEGORY_ICON_OPTIONS = [
  { value: "home", label: "Casa", icon: Home },
  { value: "car", label: "Auto", icon: Car },
  { value: "repeat", label: "Suscripción", icon: Repeat },
  { value: "banknote", label: "Dinero", icon: Banknote },
  { value: "tag", label: "Etiqueta", icon: Tag },
  { value: "wrench", label: "Mantenimiento", icon: Wrench },
  { value: "shopping-bag", label: "Compras", icon: ShoppingBag },
  { value: "heart", label: "Salud", icon: Heart },
  { value: "graduation-cap", label: "Educación", icon: GraduationCap },
  { value: "briefcase", label: "Trabajo", icon: Briefcase },
] as const;

export const CATEGORY_ICON_VALUES = CATEGORY_ICON_OPTIONS.map((o) => o.value) as [
  (typeof CATEGORY_ICON_OPTIONS)[number]["value"],
  ...(typeof CATEGORY_ICON_OPTIONS)[number]["value"][],
];

/**
 * Mapa de ícono por nombre (`Category.icon`) + respaldo genérico. Se exponen
 * como valores (no como función `getCategoryIcon(name)`) a propósito: la
 * regla de lint `react-hooks/static-components` marca como "componente
 * creado durante el render" cualquier valor usado como tag JSX que venga de
 * una *llamada* a función, aunque internamente solo sea una consulta a una
 * tabla estática — un acceso a objeto (`CATEGORY_ICON_BY_NAME[x] ?? Tag`) sí
 * cuenta como estático para esa regla.
 */
export const CATEGORY_ICON_BY_NAME: Record<string, LucideIcon> = Object.fromEntries(
  CATEGORY_ICON_OPTIONS.map((option) => [option.value, option.icon]),
);
export const DEFAULT_CATEGORY_ICON: LucideIcon = Tag;

const SYSTEM_DOT_CLASS: Record<SystemCategoryKey, string> = {
  casa: "bg-category-casa-dot",
  vehiculos: "bg-category-vehiculos-dot",
  suscripciones: "bg-category-suscripciones-dot",
  finanzas: "bg-category-finanzas-dot",
};

const SYSTEM_BADGE_CLASS: Record<SystemCategoryKey, string> = {
  casa: "bg-category-casa-bg text-category-casa-text border-category-casa-border",
  vehiculos:
    "bg-category-vehiculos-bg text-category-vehiculos-text border-category-vehiculos-border",
  suscripciones:
    "bg-category-suscripciones-bg text-category-suscripciones-text border-category-suscripciones-border",
  finanzas:
    "bg-category-finanzas-bg text-category-finanzas-text border-category-finanzas-border",
};

/** Fondo suave + texto de color (círculo de ícono en tarjetas de resumen).
 * Clases completas y literales a propósito: Tailwind v4 solo genera las
 * utilidades que aparecen como texto exacto en el código fuente, así que
 * concatenar `/15` u otro sufijo en runtime no funcionaría. */
const SYSTEM_ICON_WRAP_CLASS: Record<SystemCategoryKey, string> = {
  casa: "bg-category-casa-bg text-category-casa-text",
  vehiculos: "bg-category-vehiculos-bg text-category-vehiculos-text",
  suscripciones: "bg-category-suscripciones-bg text-category-suscripciones-text",
  finanzas: "bg-category-finanzas-bg text-category-finanzas-text",
};

const FALLBACK_DOT_CLASS = "bg-muted-foreground/50";
const FALLBACK_BADGE_CLASS = "bg-muted text-muted-foreground border-border";
const FALLBACK_ICON_WRAP_CLASS = "bg-muted text-muted-foreground";

/** Punto de color sólido (leyenda, barras de gráfico). */
export function getCategoryDotClass(key: string): string {
  return isSystemCategoryKey(key) ? SYSTEM_DOT_CLASS[key] : FALLBACK_DOT_CLASS;
}

/** Badge "fondo suave + borde + texto" (nunca solo color, ver §3 del design system). */
export function getCategoryBadgeClass(key: string): string {
  return isSystemCategoryKey(key) ? SYSTEM_BADGE_CLASS[key] : FALLBACK_BADGE_CLASS;
}

/** Círculo de ícono de las tarjetas de resumen/listas. */
export function getCategoryIconWrapClass(key: string): string {
  return isSystemCategoryKey(key) ? SYSTEM_ICON_WRAP_CLASS[key] : FALLBACK_ICON_WRAP_CLASS;
}
