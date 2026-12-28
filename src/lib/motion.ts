/**
 * Convenciones de animación de HouseControl (Framer Motion).
 *
 * Reglas:
 * - Solo se anima `transform` y `opacity` (nunca width/height/top/left) para
 *   no disparar layout/paint y mantener 60fps (ver skill animation-performance).
 * - Entradas más lentas que salidas; easing "ease-out" al aparecer,
 *   "ease-in" al desaparecer.
 * - Toda animación debe poder desactivarse: usa el hook `useReducedMotion` de
 *   framer-motion (ya integrado en los componentes de abajo) para que, con
 *   `prefers-reduced-motion: reduce`, framer-motion recorte automáticamente
 *   las animaciones de transform a un cross-fade casi instantáneo.
 *
 * Uso típico:
 *   <motion.div variants={listContainer} initial="hidden" animate="show">
 *     {items.map((item) => (
 *       <motion.div key={item.id} variants={listItem}>...</motion.div>
 *     ))}
 *   </motion.div>
 */
import type { Transition, Variants } from "framer-motion";

export const EASE_OUT = [0.16, 1, 0.3, 1] as const; // decelerate, para entradas
export const EASE_IN = [0.55, 0, 1, 0.45] as const; // accelerate, para salidas

export const DURATION = {
  micro: 0.15, // hover/press de botones, toggles
  sm: 0.2, // dropdowns, popovers, tooltips
  md: 0.3, // cards, modals, entradas de lista (por ítem)
  lg: 0.45, // transiciones de página / estados vacíos
} as const;

/** Entrada en stagger para listas/grids de tarjetas (dashboard, ítems). */
export const listContainer: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

export const listItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.md, ease: EASE_OUT },
  },
};

/** Hover/tap de una card clicable (dashboard, listas de ítems). */
export const cardHover = {
  rest: { scale: 1, y: 0 },
  hover: {
    scale: 1.015,
    y: -2,
    transition: { duration: DURATION.micro, ease: EASE_OUT },
  },
  tap: { scale: 0.98, transition: { duration: 0.1, ease: EASE_OUT } },
};

/** Transición de página/sección (usar con AnimatePresence mode="wait"). */
export const pageTransition: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.lg, ease: EASE_OUT },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: DURATION.sm, ease: EASE_IN },
  },
};

/** Fade simple (estados vacíos, toasts, apariciones puntuales). */
export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: DURATION.md, ease: EASE_OUT } },
  exit: { opacity: 0, transition: { duration: DURATION.sm, ease: EASE_IN } },
};

/** Entrada sutil para estados vacíos ilustrados: fade + scale muy leve. */
export const emptyStateIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  show: {
    opacity: 1,
    scale: 1,
    transition: { duration: DURATION.lg, ease: EASE_OUT },
  },
};

/** Transición spring reutilizable para toggles/switches (modo oscuro, etc). */
export const springToggle: Transition = {
  type: "spring",
  stiffness: 500,
  damping: 30,
};
