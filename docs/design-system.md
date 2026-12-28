# Sistema de diseño de HouseControl

Guía de referencia para cualquier agente que construya pantallas nuevas (principalmente
`frontend-developer`). Si algo en una pantalla nueva no está cubierto aquí, que sea una
extensión consistente de estos tokens, no una decisión de color/tipografía ad hoc.

Archivos que materializan este sistema:
- `src/app/globals.css` — todos los tokens (Tailwind v4, CSS-first, sin `tailwind.config.*`).
- `src/app/layout.tsx` — fuentes (`next/font/google`), `ThemeProvider`, metadata.
- `src/components/theme-provider.tsx` — wrapper de `next-themes`.
- `src/components/layout/app-shell.tsx` — navegación (sidebar desktop / sheet mobile).
- `src/components/layout/theme-toggle.tsx` — switch de modo claro/oscuro/sistema.
- `src/lib/motion.ts` — variants de Framer Motion reutilizables.
- `src/components/ui/*` — primitivos shadcn (`style: "radix-nova"`, `baseColor: "neutral"`,
  pero con los valores de color reemplazados por la paleta de marca de abajo).

## 1. Dirección de diseño

HouseControl maneja dinero y vencimientos: tiene que sentirse **cálido y de confianza**, no
corporativo-frío ni un CRUD gris por defecto. Decisiones:

- **Paleta propia en OKLCH**, con un primario cálido (terracota/ember, no azul corporativo)
  y 4 acentos de categoría perceptualmente distintos para que el dashboard se lea de un
  vistazo sin tener que leer la etiqueta de cada tarjeta.
- **Neutros con tinte cálido** (familia "stone", hue 60°), nunca gris puro — evita la
  estética fría de los grises default de shadcn/Tailwind.
- **Tipografía con personalidad**: una serif cálida para headings (Fraunces) + una sans
  geométrica muy legible para cuerpo/datos (Plus Jakarta Sans) — ni Geist/Geist Mono
  (default de `create-next-app`) ni Inter (el "default" de facto del ecosistema).
- **Elevación por superficie, no por sombra, en modo oscuro**: las cards oscuras son más
  claras que el fondo (`--card` = `stone-900` sobre `--background` = `stone-950`) en vez de
  depender de sombras negras que casi no se ven sobre fondo oscuro.
- **Radios suaves (12px base)** y sombras tintadas con el neutro cálido (nunca negro puro),
  para una sensación premium pero no juguetona.

## 2. Paleta

### 2.1 Primitivos (escalas OKLCH 50→950)

No se usan directo en componentes — son la base de los tokens semánticos de la sección 2.2.
Todas están en `@theme` en `globals.css` y generan utilidades Tailwind (`bg-primary-100`,
`text-stone-600`, etc.) para casos puntuales que no tengan ya un semántico.

| Escala | Hue OKLCH | Uso |
|---|---|---|
| `primary` (Ember) | 38° | Marca / acción principal / categoría **Casa** |
| `vehiculos` (Steel) | 241° | Categoría **Vehículos** |
| `suscripciones` (Plum) | 305° | Categoría **Suscripciones / vida cotidiana** |
| `finanzas` (Moss) | 152° | Categoría **Finanzas personales** / estado "éxito" |
| `destructive` (Rose) | 25° | Estado de error / vencido |
| `warning` (Gold) | 85° | Estado de aviso / próximo a vencer |
| `stone` | 60°, croma muy bajo (0.004–0.011) | Neutros (fondo, texto, bordes) |

Un solo color de acción por pantalla: **`primary` es el único CTA de marca**; los colores de
categoría identifican, no invitan a hacer clic (no se usan para botones primarios).

### 2.2 Semánticos (los que usa el código)

Definidos en `:root` (claro) y `.dark` (oscuro) en `globals.css`, reexportados a
`--color-*` vía `@theme inline` para que Tailwind genere `bg-background`, `text-foreground`,
`bg-primary`, etc. **Los componentes solo deberían usar esta capa.**

| Semántico | Claro | Oscuro | Uso |
|---|---|---|---|
| `background` / `foreground` | `stone-50` / `stone-900` | `stone-950` / `stone-50` | Fondo y texto de página |
| `card` / `card-foreground` | blanco / `stone-900` | `stone-900` / `stone-50` | Superficie elevada |
| `muted` / `muted-foreground` | `stone-100` / `stone-600` | `stone-800` / `stone-400` | Fondos sutiles, texto secundario |
| `border` | `stone-200` | `stone-800` | Separadores (decorativo, no necesita 3:1) |
| `input` | `stone-450` | `stone-550` | Borde de campos/controles — **sí** cumple 3:1 (ver §3) |
| `ring` | `primary-600` | `primary-500` | Anillo de foco |
| `primary` / `primary-foreground` | `primary-600` / blanco | igual | Botón/acción principal |
| `destructive` | `destructive-600` | igual | Botón/acción destructiva |
| `success` / `warning` / `info` (+ `-bg`/`-border`/`-text`) | ver `globals.css` | ver `globals.css` | Alertas y badges de estado (fondo suave + borde + texto, **nunca solo color**) |
| `category-{casa,vehiculos,suscripciones,finanzas}-{dot,text,bg,border}` | `*-600/700/100/300` | `*-300/900/700` | Badge/dot de categoría en listas y dashboard |

Patrón de badge de categoría (igual al que usa `src/app/page.tsx` como referencia):

```tsx
<Badge
  variant="outline"
  className="bg-category-casa-bg text-category-casa-text border-category-casa-border"
>
  <span className="size-2 rounded-full bg-category-casa-dot" />
  Casa
</Badge>
```

No depender solo del color para distinguir categorías/estado: siempre acompañar con texto
(la etiqueta de la categoría) y, cuando sea un ítem individual, su ícono de `lucide-react`
(`Home`, `Car`, `Repeat`, `Banknote` — los mismos que usa `app-shell.tsx`).

### 2.3 Radios y sombras

```
--radius: 0.75rem        /* base = "lg" */
--radius-sm:  calc(var(--radius) - 4px)   /* 8px  — inputs pequeños, badges */
--radius-md:  calc(var(--radius) - 2px)   /* 10px — botones */
--radius-lg:  var(--radius)               /* 12px — cards, selects, dialogs */
--radius-xl:  calc(var(--radius) + 4px)   /* 16px — sheets, popovers grandes */
--radius-2xl: calc(var(--radius) + 8px)   /* 20px — ilustraciones de estado vacío */
```

Sombras (`--shadow-xs/sm/md/lg`) tintadas con `stone-900` en vez de negro puro; en `.dark`
se usan versiones negras muy atenuadas (0.2–0.5 de opacidad) porque la elevación principal
en oscuro la da la superficie (`card` más clara que `background`), no la sombra.

## 3. Contraste — checklist WCAG 2.2 AA verificado

Calculado con la fórmula de luminancia relativa de WCAG (script Python ad hoc, no estimado a
ojo). Umbrales: texto normal ≥ 4.5:1, texto grande ≥ 3:1, componentes UI/foco ≥ 3:1.

| Par | Modo | Ratio | Resultado |
|---|---|---|---|
| `foreground` / `background` | claro | 17.11:1 | AAA |
| `foreground` / `background` | oscuro | 18.91:1 | AAA |
| `muted-foreground` / `background` | claro | 7.00:1 | AAA |
| `muted-foreground` / `background` | oscuro | 6.87:1 | AAA |
| texto blanco / `primary-600` (botón) | ambos | 5.50:1 | AA (texto normal) |
| texto blanco / `primary-700` (hover/active) | ambos | 7.77:1 | AAA |
| texto blanco / `destructive-600` (botón) | ambos | 6.08:1 | AAA |
| `category-*-text` (700) / `category-*-bg` (100) — badge claro | claro | 5.93–6.75:1 | AAA |
| `category-*-text` (300) / `category-*-bg` (900) — badge oscuro | oscuro | 7.75–7.86:1 | AAA |
| `warning-text` (700) / `warning-bg` (100) | claro | 5.13:1 | AA |
| texto `stone-950` / `warning-600` (botón sobre ámbar) | ambos | 4.98:1 | AA |
| `input` (borde de campos) / `background` — no-text 3:1 | claro | 3.09:1 | AA (componente UI) |
| `input` (borde de campos) / `background` — no-text 3:1 | oscuro | 3.01:1 | AA (componente UI) |
| `ring` (foco) / `background` | claro | 5.25:1 | supera 3:1 |
| `ring` (foco) / `background` | oscuro | 7.52:1 | supera 3:1 |

**Decisión importante:** el botón primario usa `primary-600` (no `primary-500`) como fondo
en **ambos** modos porque `primary-500` + texto blanco da solo 3.93:1 (no pasa AA para texto
normal). Si se quiere un acento más claro en oscuro, debe ir con texto oscuro
(`stone-950`/`primary-400` da 7.52:1), nunca con texto blanco.

`border` (divisores decorativos, `stone-200`/`stone-800`) **no** se usó para contornos de
inputs — da solo ~1.3:1, insuficiente para el requisito de 3:1 de componentes UI (WCAG
1.4.11). Para eso existe el token `input`, calculado específicamente para cumplir 3:1.

Pendiente para `frontend-developer`/`qa-test-engineer`: correr un audit real (Lighthouse/axe)
sobre las pantallas finales una vez tengan contenido real, especialmente combinaciones no
cubiertas aquí (p. ej. texto sobre imágenes, estados `disabled`).

## 4. Tipografía

- **Heading**: [Fraunces](https://fonts.google.com/specimen/Fraunces) (variable, ejes
  `opsz`/`SOFT`/`WONK` activados) vía `next/font/google` — serif cálida y editorial, aporta
  la personalidad "premium y cálido" sin caer en lo corporativo. Clase utilitaria:
  `font-heading` (ya aplicada por defecto a `h1`–`h6` en `globals.css`).
- **Body/UI**: [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans)
  (variable) — geométrica, terminales redondeados, muy legible en cifras/tablas. Es el
  `font-sans` por defecto (aplicado al `body`).
- Pesos usados: 400/500 cuerpo, 600 énfasis, Fraunces 500/600 para headings. No usar pesos
  por debajo de 400 en texto de UI.
- Escala modular 1.25 (Major Third). Usar las utilidades de tamaño de Tailwind
  (`text-sm`…`text-4xl`); para hero/landing futuro, usar `clamp()` si se necesita fluidez.
  No bajar de `text-sm` (14px) para texto de cuerpo; 16px (`text-base`) es el mínimo para
  párrafos largos.
- Cifras monetarias y fechas en tablas/listas: añadir la clase `.tabular-nums` (definida en
  `globals.css`) para que los dígitos alineen verticalmente.

## 5. Modo oscuro

- `next-themes` montado en `src/components/theme-provider.tsx` con `attribute="class"`,
  `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange`.
- El `<html>` en `layout.tsx` lleva `suppressHydrationWarning` (requisito de next-themes:
  el script que fija la clase corre antes de hidratar).
- Tailwind lee `.dark` vía `@custom-variant dark (&:where(.dark, .dark *))` en
  `globals.css` — **no** se usa `prefers-color-scheme` directo en CSS, para que el toggle
  manual de `ThemeToggle` funcione independiente del SO.
- `ThemeToggle` (`src/components/layout/theme-toggle.tsx`) ofrece claro/oscuro/sistema vía
  `DropdownMenu`; usa `useSyncExternalStore` (no `useState`+`useEffect`) para detectar
  "ya montado en cliente" sin violar la regla de lint `react-hooks/set-state-in-effect`
  del proyecto — replicar ese patrón si se necesita de nuevo en otro componente.

## 6. Componentes shadcn instalados

Vía `npx shadcn add` (style `radix-nova`, `baseColor: neutral`, `cssVariables: true`) y luego
con los valores de color de `globals.css` sobrescritos manualmente con la paleta de marca
(los componentes generados por el CLI llegaron con el boilerplate de `create-next-app` sin
tocar — este agente fue quien definió los tokens reales por primera vez):

`button`, `card`, `input`, `label`, `select`, `dialog`, `dropdown-menu`, `avatar`, `badge`,
`separator`, `sheet`, `switch`, `tabs`, `tooltip`, `skeleton`, `sonner`, `popover`,
`textarea`, `input-group`, `command`.

**Pendiente:** `form` no generó archivos (el registro `radix-nova` lo lista pero sin
`files`, probablemente aún no portado a ese style). `react-hook-form` + `zod` +
`@hookform/resolvers` ya están instalados; `frontend-developer` puede construir el wrapper
`Form`/`FormField`/`FormItem` a mano (patrón clásico de shadcn) o reintentar
`npx shadcn add form` más adelante por si el registro se actualiza.

Todos los componentes usan `cn` del paquete `cn` (no `@/lib/utils`, que también existe con
una implementación equivalente) — seguir esa misma convención en componentes nuevos para no
mezclar dos fuentes de la misma utilidad.

`TooltipProvider` y `Toaster` (sonner) ya están montados globalmente en `layout.tsx`: no
hace falta volver a envolver cada pantalla.

## 7. AppShell

`src/components/layout/app-shell.tsx` exporta `<AppShell>{children}</AppShell>`:

- **Desktop (`md:` ≥768px)**: sidebar fijo de 256px (`w-64`) con marca, navegación y pie de
  usuario (avatar + nombre de hogar + `ThemeToggle`).
- **Mobile (`<768px`)**: topbar con botón de menú (`Sheet` desde la izquierda, mismo
  contenido que el sidebar) + `ThemeToggle` siempre visible.
- Ítem activo con **pill animado** (`layoutId="nav-active-pill"` de Framer Motion): al
  cambiar de sección, el fondo se desliza en vez de aparecer/desaparecer abruptamente.
- Cada ítem de categoría muestra su `category-*-dot` a la derecha, para que el sidebar
  funcione como leyenda de color del dashboard.
- Rutas usadas (`/dashboard`, `/items?category=casa`, `/household`, …) siguen la estructura
  de carpetas acordada en `PROYECTO.md` §3.4 — son placeholders de navegación; crear esas
  `page.tsx` es trabajo de `frontend-developer`, no de este agente.
- `src/app/page.tsx` es **una vista previa del sistema de diseño**, no el dashboard — usa
  `AppShell` con datos de ejemplo fijos (marcado explícitamente en el propio archivo) para
  que se pueda ver/revisar el resultado. `frontend-developer` debe reemplazar su contenido
  por el dashboard real cuando cree `(app)/dashboard/page.tsx`, y decidir si el `AppShell`
  se mueve a `(app)/layout.tsx` (recomendado, según PROYECTO.md) dejando `app/page.tsx`
  como landing/redirect a `/dashboard` o a `/login`.

## 8. Convenciones de animación (Framer Motion)

Variants reutilizables en `src/lib/motion.ts` — importarlos en vez de redefinir
transiciones ad hoc:

| Export | Para qué | Patrón |
|---|---|---|
| `listContainer` + `listItem` | Entrada en stagger de listas/grids de cards | `motion.div variants={listContainer} initial="hidden" animate="show"` en el contenedor, `variants={listItem}` en cada hijo |
| `cardHover` | Hover/tap de una card clicable | `whileHover="hover" whileTap="tap" initial="rest"` |
| `pageTransition` | Transición entre secciones/páginas | usar con `AnimatePresence mode="wait"` |
| `fadeIn` | Toasts, apariciones puntuales | fade simple con salida más rápida que la entrada |
| `emptyStateIn` | Estados vacíos ilustrados | fade + scale muy leve (0.96→1) |
| `springToggle` | Transiciones tipo switch/toggle | `transition` spring (stiffness 500, damping 30) |

Reglas (verificadas contra la skill `animation-performance`):
- **Solo se anima `transform` y `opacity`** — nunca `width`/`height`/`top`/`left` (evita
  layout thrashing). Todas las variants de arriba cumplen esto.
- Entradas más lentas (`DURATION.md` 300ms, `ease-out`) que salidas (`DURATION.sm` 200ms,
  `ease-in`) — la convención estándar de "aparecer con calma, desaparecer rápido".
- `prefers-reduced-motion: reduce` está cubierto en dos capas: (1) `globals.css` lo fuerza
  globalmente para cualquier `animation`/`transition` CSS (incluidas las utilidades de
  `tw-animate-css` que usan los componentes shadcn); (2) para animaciones de Framer Motion
  hechas a mano, usar el hook `useReducedMotion()` de `framer-motion` (built-in, no hace
  falta reimplementarlo) para recortar `transform` a un cross-fade cuando el usuario lo pide.
- `tw-animate-css` está importado en `globals.css` (`@import "tw-animate-css";`) y ya es lo
  que usan los componentes shadcn instalados para sus estados `data-[state=open/closed]`
  (`animate-in fade-in-0 zoom-in-95 slide-in-from-*`, etc. — ver `dialog.tsx`, `sheet.tsx`,
  `select.tsx`, `dropdown-menu.tsx`). No hace falta configurar nada adicional para que
  dialogs/sheets/popovers entren y salgan con transición.
- Skeletons de carga: usar el componente `Skeleton` (ya usa `animate-pulse`, utilidad core
  de Tailwind) para cualquier estado de carga — no inventar un spinner nuevo salvo que el
  contexto lo pida explícitamente.

## 9. Pendientes / riesgos para frontend-developer

1. **`form` de shadcn no se generó** (ver §6) — construir el wrapper manualmente con
   `react-hook-form` + `zod`, o reintentar el CLI.
2. **`cacheComponents: true`** sigue activo en `next.config.ts` (heredado del scaffold): toda
   lectura dinámica (dashboard, listas) necesita `<Suspense>` o Next falla en build. No
   aplica a esta entrega (sin datos reales), pero sí a la siguiente.
3. El `AppShell` da por hecho rutas que **no existen todavía** (`/dashboard`, `/items`,
   `/household`) — son enlaces reales (`next/link`) que hoy devuelven 404 fuera de `/`.
   Crearlas resuelve esto automáticamente, no hace falta tocar `app-shell.tsx`.
4. Falta decidir/crear el logo definitivo: `src/app/icon.svg` es un ícono simple (casa +
   check) en los colores de marca, suficiente para favicon/dev, pero no se validó con el
   usuario como logo final de producto.
5. `npm run build` falla hoy por un error **no relacionado con este trabajo**:
   `src/lib/prisma.ts` importa `@/generated/prisma/client`, que no existe hasta que
   `database-engineer` corra `npx prisma generate` (tarea #1 de `PROYECTO.md`). `npm run
   lint` y la verificación manual en navegador (`npm run dev`) sí están limpios.
