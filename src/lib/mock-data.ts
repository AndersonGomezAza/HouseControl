/**
 * Datos simulados de HouseControl (sin Prisma/Auth.js conectados todavía).
 *
 * Los tipos reproducen a propósito el modelo de datos acordado en
 * `PROYECTO.md` §3.2 (mismos nombres de enum/campo que el `schema.prisma`
 * planeado) para que, cuando `database-engineer` conecte Prisma de verdad,
 * cambiar de "mock-data" a "datos reales" sea sobre todo un cambio de origen
 * de los datos (fetch/server action) y no de forma — los componentes que
 * consumen estos tipos no deberían necesitar reescritura.
 *
 * Las fechas se calculan relativas a `new Date()` (vía date-fns) en vez de
 * quedar fijas, para que vencidos / próximos / al día sigan siendo
 * realistas sin importar cuándo se abra la app.
 */
import { addDays, addMonths, startOfDay } from "date-fns";

// ---------------------------------------------------------------------------
// Tipos (espejo de PROYECTO.md §3.2)
// ---------------------------------------------------------------------------

export type Role = "ADMIN" | "MEMBER";

/** Las 4 categorías de sistema (sembradas por defecto en todo hogar nuevo).
 * El modelo real (`Category.key`) permite además claves arbitrarias para las
 * categorías que cree un admin — por eso `Category.key` abajo es `string`,
 * no este tipo; `CategoryKey` queda para el puñado de sitios que sí razonan
 * específicamente sobre las 4 de sistema (p. ej. `app-shell.tsx`). */
export type CategoryKey = "casa" | "vehiculos" | "suscripciones" | "finanzas";

export type RecurrenceType = "NONE" | "MONTHLY" | "YEARLY" | "CUSTOM_DAYS";
export type NotifyChannel = "EMAIL" | "WHATSAPP" | "BOTH";
export type ItemStatus = "PENDING" | "PAID" | "OVERDUE";

export type Household = {
  id: string;
  name: string;
  createdAt: Date;
};

export type HouseholdMember = {
  id: string;
  householdId: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  initials: string;
};

export type Category = {
  id: string;
  householdId: string;
  /** Slug estable; en las 4 de sistema coincide con `CategoryKey`, en una
   * categoría creada por el admin es un slug libre derivado de su label. */
  key: string;
  label: string;
  /** Nombre de ícono lucide-react (ver `CATEGORY_ICON_OPTIONS` en
   * `category-styles.ts` para las opciones soportadas). */
  icon: string;
  /** Token/hex de color de marca; solo relevante para categorías NO
   * sembradas (las de sistema ya tienen su color fijo por `key`, ver
   * `category-styles.ts`). */
  color: string;
  isSystem: boolean;
  order: number;
};

export type ReminderItem = {
  id: string;
  householdId: string;
  ownerId: string;
  categoryId: string;
  name: string;
  notes?: string;
  amount: number | null;
  currency: "COP";
  dueDate: Date;
  recurrence: RecurrenceType;
  recurrenceIntervalDays?: number;
  notifyDaysBefore: number;
  notifyChannel: NotifyChannel;
  status: ItemStatus;
  paidAt?: Date;
  createdAt: Date;
};

export type HouseholdInvite = {
  id: string;
  householdId: string;
  email: string;
  role: Role;
  invitedByName: string;
  expiresAt: Date;
  createdAt: Date;
};

// ---------------------------------------------------------------------------
// Hogar y miembros
// ---------------------------------------------------------------------------

export const HOUSEHOLD: Household = {
  id: "household-1",
  name: "Hogar Gómez",
  // Fecha fija (no `new Date()`): es metadato histórico, no necesita ser
  // "relativa a hoy" — y Next (`cacheComponents`) marca `new Date()`/
  // `Date.now()` a nivel de módulo como no determinista durante el prerender.
  createdAt: new Date(2024, 1, 10),
};

export const MEMBERS: HouseholdMember[] = [
  {
    id: "member-anderson",
    householdId: HOUSEHOLD.id,
    name: "Anderson Gómez",
    email: "anderson@hogar.test",
    phone: "+57 300 123 4567",
    role: "ADMIN",
    initials: "AG",
  },
  {
    id: "member-laura",
    householdId: HOUSEHOLD.id,
    name: "Laura Gómez",
    email: "laura@hogar.test",
    phone: "+57 301 234 5678",
    role: "MEMBER",
    initials: "LG",
  },
  {
    id: "member-carlos",
    householdId: HOUSEHOLD.id,
    name: "Carlos Gómez",
    email: "carlos@hogar.test",
    phone: "+57 302 345 6789",
    role: "MEMBER",
    initials: "CG",
  },
];

/**
 * Función (no constante) por la misma razón que `createMockItems`: calcula
 * fechas relativas a "ahora", así que debe evaluarse en el momento en que la
 * pantalla la pide, no quedar congelada en el módulo.
 */
export function createPendingInvites(): HouseholdInvite[] {
  return [
    {
      id: "invite-1",
      householdId: HOUSEHOLD.id,
      email: "maria@hogar.test",
      role: "MEMBER",
      invitedByName: "Anderson Gómez",
      expiresAt: addDays(new Date(), 5),
      createdAt: addDays(new Date(), -2),
    },
  ];
}

// ---------------------------------------------------------------------------
// Categorías (las 4 sembradas por defecto)
// ---------------------------------------------------------------------------

export const CATEGORIES: Category[] = [
  {
    id: "cat-casa",
    householdId: HOUSEHOLD.id,
    key: "casa",
    label: "Casa",
    icon: "home",
    color: "",
    isSystem: true,
    order: 0,
  },
  {
    id: "cat-vehiculos",
    householdId: HOUSEHOLD.id,
    key: "vehiculos",
    label: "Vehículos",
    icon: "car",
    color: "",
    isSystem: true,
    order: 1,
  },
  {
    id: "cat-suscripciones",
    householdId: HOUSEHOLD.id,
    key: "suscripciones",
    label: "Suscripciones",
    icon: "repeat",
    color: "",
    isSystem: true,
    order: 2,
  },
  {
    id: "cat-finanzas",
    householdId: HOUSEHOLD.id,
    key: "finanzas",
    label: "Finanzas",
    icon: "banknote",
    color: "",
    isSystem: true,
    order: 3,
  },
];

export function findCategory(categoryId: string): Category {
  const category = CATEGORIES.find((c) => c.id === categoryId);
  if (!category) {
    throw new Error(`Categoría desconocida en mock-data: ${categoryId}`);
  }
  return category;
}

export function findMember(memberId: string): HouseholdMember {
  const member = MEMBERS.find((m) => m.id === memberId);
  if (!member) {
    throw new Error(`Miembro desconocido en mock-data: ${memberId}`);
  }
  return member;
}

// ---------------------------------------------------------------------------
// Ítems de recordatorio — variados, con fechas relativas a "hoy"
// ---------------------------------------------------------------------------

/** Medianoche de hoy + offset en días, para comparaciones de fecha limpias. */
function dayOffset(offset: number): Date {
  return addDays(startOfDay(new Date()), offset);
}

type SeedItem = Omit<ReminderItem, "id" | "householdId" | "status" | "createdAt" | "currency"> & {
  paid?: boolean;
};

function buildStatus(dueDate: Date, paid: boolean): ItemStatus {
  if (paid) return "PAID";
  return dueDate.getTime() < startOfDay(new Date()).getTime() ? "OVERDUE" : "PENDING";
}

const SEED_ITEMS: SeedItem[] = [
  {
    ownerId: "member-anderson",
    categoryId: "cat-vehiculos",
    name: "SOAT moto",
    amount: 450000,
    dueDate: dayOffset(12),
    recurrence: "YEARLY",
    notifyDaysBefore: 15,
    notifyChannel: "BOTH",
  },
  {
    ownerId: "member-anderson",
    categoryId: "cat-vehiculos",
    name: "Tecnomecánica",
    notes: "Centro de diagnóstico Autonorte",
    amount: 95000,
    dueDate: dayOffset(-3),
    recurrence: "YEARLY",
    notifyDaysBefore: 7,
    notifyChannel: "EMAIL",
  },
  {
    ownerId: "member-anderson",
    categoryId: "cat-casa",
    name: "Predial",
    amount: 1250000,
    dueDate: dayOffset(25),
    recurrence: "YEARLY",
    notifyDaysBefore: 10,
    notifyChannel: "EMAIL",
  },
  {
    ownerId: "member-laura",
    categoryId: "cat-casa",
    name: "Seguro de hogar",
    amount: 180000,
    dueDate: dayOffset(5),
    recurrence: "YEARLY",
    notifyDaysBefore: 5,
    notifyChannel: "BOTH",
  },
  {
    ownerId: "member-carlos",
    categoryId: "cat-suscripciones",
    name: "Netflix",
    amount: 45900,
    dueDate: dayOffset(2),
    recurrence: "MONTHLY",
    notifyDaysBefore: 2,
    notifyChannel: "WHATSAPP",
  },
  {
    ownerId: "member-anderson",
    categoryId: "cat-suscripciones",
    name: "Spotify Family",
    amount: 29900,
    dueDate: dayOffset(18),
    recurrence: "MONTHLY",
    notifyDaysBefore: 3,
    notifyChannel: "EMAIL",
  },
  {
    ownerId: "member-laura",
    categoryId: "cat-suscripciones",
    name: "Disney+",
    amount: 23900,
    dueDate: dayOffset(-1),
    recurrence: "MONTHLY",
    notifyDaysBefore: 3,
    notifyChannel: "EMAIL",
  },
  {
    ownerId: "member-anderson",
    categoryId: "cat-finanzas",
    name: "Tarjeta de crédito Bancolombia",
    amount: 2350000,
    dueDate: dayOffset(8),
    recurrence: "MONTHLY",
    notifyDaysBefore: 5,
    notifyChannel: "BOTH",
  },
  {
    ownerId: "member-anderson",
    categoryId: "cat-finanzas",
    name: "Cuota préstamo vehículo",
    amount: 680000,
    dueDate: dayOffset(4),
    recurrence: "MONTHLY",
    notifyDaysBefore: 3,
    notifyChannel: "EMAIL",
  },
  {
    ownerId: "member-carlos",
    categoryId: "cat-suscripciones",
    name: "Gimnasio Smartfit",
    amount: 69900,
    dueDate: dayOffset(40),
    recurrence: "MONTHLY",
    notifyDaysBefore: 3,
    notifyChannel: "WHATSAPP",
  },
  {
    ownerId: "member-laura",
    categoryId: "cat-casa",
    name: "Internet + TV hogar",
    amount: 149900,
    dueDate: dayOffset(10),
    recurrence: "MONTHLY",
    notifyDaysBefore: 3,
    notifyChannel: "EMAIL",
    paid: true,
  },
  {
    ownerId: "member-laura",
    categoryId: "cat-finanzas",
    name: "Matrícula colegio",
    amount: 3200000,
    dueDate: dayOffset(60),
    recurrence: "CUSTOM_DAYS",
    recurrenceIntervalDays: 180,
    notifyDaysBefore: 20,
    notifyChannel: "EMAIL",
  },
  {
    ownerId: "member-carlos",
    categoryId: "cat-vehiculos",
    name: "Impuesto vehicular moto",
    amount: 180000,
    dueDate: dayOffset(2),
    recurrence: "YEARLY",
    notifyDaysBefore: 10,
    notifyChannel: "BOTH",
  },
  {
    ownerId: "member-anderson",
    categoryId: "cat-finanzas",
    name: "Seguro de vida",
    amount: 95000,
    dueDate: dayOffset(1),
    recurrence: "MONTHLY",
    notifyDaysBefore: 2,
    notifyChannel: "EMAIL",
  },
  {
    ownerId: "member-anderson",
    categoryId: "cat-casa",
    name: "Arriendo apartamento",
    amount: 2100000,
    dueDate: dayOffset(0),
    recurrence: "MONTHLY",
    notifyDaysBefore: 5,
    notifyChannel: "BOTH",
  },
  {
    ownerId: "member-laura",
    categoryId: "cat-vehiculos",
    name: "Mantenimiento carro",
    notes: "Cambio de aceite y filtros",
    amount: 320000,
    dueDate: dayOffset(35),
    recurrence: "NONE",
    notifyDaysBefore: 7,
    notifyChannel: "EMAIL",
  },
];

/**
 * Genera la lista inicial de ítems. Es una función (no una constante) para
 * que cada pantalla que la consuma (`useState(() => createMockItems())`)
 * reciba su propio arreglo independiente — evita que mutaciones en memoria
 * de una pantalla (marcar pagado, borrar) se filtren a otra sin querer.
 */
export function createMockItems(): ReminderItem[] {
  return SEED_ITEMS.map((seed, index) => {
    const { paid, ...rest } = seed;
    const isPaid = Boolean(paid);
    return {
      ...rest,
      id: `item-${index + 1}`,
      householdId: HOUSEHOLD.id,
      currency: "COP",
      status: buildStatus(seed.dueDate, isPaid),
      paidAt: isPaid ? dayOffset(-20) : undefined,
      createdAt: addMonths(new Date(), -6),
    };
  });
}
