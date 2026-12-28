/**
 * Seed de desarrollo de HouseControl.
 *
 * Crea un hogar demo, un usuario ADMIN y dos MEMBER (login de prueba más
 * abajo), las 4 categorías por defecto (isSystem = true) y varios
 * `ReminderItem` variados con fechas RELATIVAS a hoy (vía date-fns, igual que
 * `src/lib/mock-data.ts`) para que se vea vencido / próximo / al día sin
 * importar cuándo se corra el seed.
 *
 * Credenciales de prueba (documentadas también en el resumen de la tarea):
 *   admin:  anderson@hogar.test   / Password123!
 *   miembro: laura@hogar.test     / Password123!
 *   miembro: carlos@hogar.test    / Password123!
 *
 * Correr con: `npx prisma db seed` (usa `tsx`, configurado en
 * prisma7.config.ts). Es re-ejecutable: usa upsert/deleteMany por hogar demo
 * en vez de asumir base vacía.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { addDays, addMonths, startOfDay } from "date-fns";
import { PrismaClient } from "../src/generated/prisma/client";
import type { NotifyChannel, RecurrenceType } from "../src/generated/prisma/enums";
import { DEFAULT_CATEGORIES } from "../src/lib/default-categories";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const DEMO_PASSWORD = "Password123!";
const HOUSEHOLD_NAME = "Hogar Gómez";

/** Medianoche de hoy + offset en días, igual que `mock-data.ts`. */
function dayOffset(offset: number): Date {
  return addDays(startOfDay(new Date()), offset);
}

type SeedMember = {
  key: "anderson" | "laura" | "carlos";
  name: string;
  email: string;
  phone: string;
  role: "ADMIN" | "MEMBER";
};

const SEED_MEMBERS: SeedMember[] = [
  {
    key: "anderson",
    name: "Anderson Gómez",
    email: "anderson@hogar.test",
    phone: "+57 300 123 4567",
    role: "ADMIN",
  },
  {
    key: "laura",
    name: "Laura Gómez",
    email: "laura@hogar.test",
    phone: "+57 301 234 5678",
    role: "MEMBER",
  },
  {
    key: "carlos",
    name: "Carlos Gómez",
    email: "carlos@hogar.test",
    phone: "+57 302 345 6789",
    role: "MEMBER",
  },
];

type SeedItem = {
  ownerKey: SeedMember["key"];
  categoryKey: string;
  name: string;
  notes?: string;
  amount: number | null;
  dueDate: Date;
  recurrence: RecurrenceType;
  recurrenceIntervalDays?: number;
  notifyDaysBefore: number;
  notifyChannel: NotifyChannel;
  paid?: boolean;
};

// Mismo set que `src/lib/mock-data.ts` (SEED_ITEMS), para que el dashboard se
// vea igual de variado con datos reales que con el mock que reemplaza.
const SEED_ITEMS: SeedItem[] = [
  {
    ownerKey: "anderson",
    categoryKey: "vehiculos",
    name: "SOAT moto",
    amount: 450000,
    dueDate: dayOffset(12),
    recurrence: "YEARLY",
    notifyDaysBefore: 15,
    notifyChannel: "BOTH",
  },
  {
    ownerKey: "anderson",
    categoryKey: "vehiculos",
    name: "Tecnomecánica",
    notes: "Centro de diagnóstico Autonorte",
    amount: 95000,
    dueDate: dayOffset(-3),
    recurrence: "YEARLY",
    notifyDaysBefore: 7,
    notifyChannel: "EMAIL",
  },
  {
    ownerKey: "anderson",
    categoryKey: "casa",
    name: "Predial",
    amount: 1250000,
    dueDate: dayOffset(25),
    recurrence: "YEARLY",
    notifyDaysBefore: 10,
    notifyChannel: "EMAIL",
  },
  {
    ownerKey: "laura",
    categoryKey: "casa",
    name: "Seguro de hogar",
    amount: 180000,
    dueDate: dayOffset(5),
    recurrence: "YEARLY",
    notifyDaysBefore: 5,
    notifyChannel: "BOTH",
  },
  {
    ownerKey: "carlos",
    categoryKey: "suscripciones",
    name: "Netflix",
    amount: 45900,
    dueDate: dayOffset(2),
    recurrence: "MONTHLY",
    notifyDaysBefore: 2,
    notifyChannel: "WHATSAPP",
  },
  {
    ownerKey: "anderson",
    categoryKey: "suscripciones",
    name: "Spotify Family",
    amount: 29900,
    dueDate: dayOffset(18),
    recurrence: "MONTHLY",
    notifyDaysBefore: 3,
    notifyChannel: "EMAIL",
  },
  {
    ownerKey: "laura",
    categoryKey: "suscripciones",
    name: "Disney+",
    amount: 23900,
    dueDate: dayOffset(-1),
    recurrence: "MONTHLY",
    notifyDaysBefore: 3,
    notifyChannel: "EMAIL",
  },
  {
    ownerKey: "anderson",
    categoryKey: "finanzas",
    name: "Tarjeta de crédito Bancolombia",
    amount: 2350000,
    dueDate: dayOffset(8),
    recurrence: "MONTHLY",
    notifyDaysBefore: 5,
    notifyChannel: "BOTH",
  },
  {
    ownerKey: "anderson",
    categoryKey: "finanzas",
    name: "Cuota préstamo vehículo",
    amount: 680000,
    dueDate: dayOffset(4),
    recurrence: "MONTHLY",
    notifyDaysBefore: 3,
    notifyChannel: "EMAIL",
  },
  {
    ownerKey: "carlos",
    categoryKey: "suscripciones",
    name: "Gimnasio Smartfit",
    amount: 69900,
    dueDate: dayOffset(40),
    recurrence: "MONTHLY",
    notifyDaysBefore: 3,
    notifyChannel: "WHATSAPP",
  },
  {
    ownerKey: "laura",
    categoryKey: "casa",
    name: "Internet + TV hogar",
    amount: 149900,
    dueDate: dayOffset(10),
    recurrence: "MONTHLY",
    notifyDaysBefore: 3,
    notifyChannel: "EMAIL",
    paid: true,
  },
  {
    ownerKey: "laura",
    categoryKey: "finanzas",
    name: "Matrícula colegio",
    amount: 3200000,
    dueDate: dayOffset(60),
    recurrence: "CUSTOM_DAYS",
    recurrenceIntervalDays: 180,
    notifyDaysBefore: 20,
    notifyChannel: "EMAIL",
  },
  {
    ownerKey: "carlos",
    categoryKey: "vehiculos",
    name: "Impuesto vehicular moto",
    amount: 180000,
    dueDate: dayOffset(2),
    recurrence: "YEARLY",
    notifyDaysBefore: 10,
    notifyChannel: "BOTH",
  },
  {
    ownerKey: "anderson",
    categoryKey: "finanzas",
    name: "Seguro de vida",
    amount: 95000,
    dueDate: dayOffset(1),
    recurrence: "MONTHLY",
    notifyDaysBefore: 2,
    notifyChannel: "EMAIL",
  },
  {
    ownerKey: "anderson",
    categoryKey: "casa",
    name: "Arriendo apartamento",
    amount: 2100000,
    dueDate: dayOffset(0),
    recurrence: "MONTHLY",
    notifyDaysBefore: 5,
    notifyChannel: "BOTH",
  },
  {
    ownerKey: "laura",
    categoryKey: "vehiculos",
    name: "Mantenimiento carro",
    notes: "Cambio de aceite y filtros",
    amount: 320000,
    dueDate: dayOffset(35),
    recurrence: "NONE",
    notifyDaysBefore: 7,
    notifyChannel: "EMAIL",
  },
];

function buildStatus(dueDate: Date, paid: boolean): "PENDING" | "PAID" | "OVERDUE" {
  if (paid) return "PAID";
  return dueDate.getTime() < startOfDay(new Date()).getTime() ? "OVERDUE" : "PENDING";
}

async function main() {
  console.log(`Sembrando datos demo para "${HOUSEHOLD_NAME}"...`);

  // Idempotente: si el hogar demo ya existe (por nombre + email del admin),
  // bórralo en cascada y vuelve a crearlo, para que re-correr el seed no
  // duplique filas ni acumule ítems viejos con fechas desactualizadas.
  const existingAdmin = await prisma.user.findUnique({
    where: { email: SEED_MEMBERS[0].email },
    select: { householdId: true },
  });
  if (existingAdmin) {
    await prisma.household.delete({ where: { id: existingAdmin.householdId } });
    console.log("Hogar demo previo encontrado: eliminado antes de resembrar.");
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const household = await prisma.household.create({
    data: { name: HOUSEHOLD_NAME },
  });

  const userByKey = new Map<SeedMember["key"], { id: string }>();
  for (const member of SEED_MEMBERS) {
    const user = await prisma.user.create({
      data: {
        householdId: household.id,
        name: member.name,
        email: member.email,
        phone: member.phone,
        role: member.role,
        passwordHash,
        emailVerified: new Date(),
      },
      select: { id: true },
    });
    userByKey.set(member.key, user);
  }

  const categoryByKey = new Map<string, { id: string }>();
  for (const category of DEFAULT_CATEGORIES) {
    const created = await prisma.category.create({
      data: {
        householdId: household.id,
        key: category.key,
        label: category.label,
        icon: category.icon,
        order: category.order,
        isSystem: true,
      },
      select: { id: true },
    });
    categoryByKey.set(category.key, created);
  }

  for (const item of SEED_ITEMS) {
    const owner = userByKey.get(item.ownerKey);
    const category = categoryByKey.get(item.categoryKey);
    if (!owner || !category) {
      throw new Error(`Referencia de seed inválida en ítem "${item.name}"`);
    }
    const isPaid = Boolean(item.paid);
    await prisma.reminderItem.create({
      data: {
        householdId: household.id,
        ownerId: owner.id,
        categoryId: category.id,
        name: item.name,
        notes: item.notes,
        amount: item.amount,
        dueDate: item.dueDate,
        recurrence: item.recurrence,
        recurrenceIntervalDays: item.recurrenceIntervalDays,
        notifyDaysBefore: item.notifyDaysBefore,
        notifyChannel: item.notifyChannel,
        status: buildStatus(item.dueDate, isPaid),
        paidAt: isPaid ? dayOffset(-20) : null,
        createdAt: addMonths(new Date(), -6),
      },
    });
  }

  console.log("Seed completo:");
  console.log(`  Hogar: ${household.name} (${household.id})`);
  console.log(`  Usuarios: ${SEED_MEMBERS.map((m) => `${m.email} (${m.role})`).join(", ")}`);
  console.log(`  Password de prueba (todos): ${DEMO_PASSWORD}`);
  console.log(`  Categorías: ${DEFAULT_CATEGORIES.map((c) => c.label).join(", ")}`);
  console.log(`  Ítems de recordatorio: ${SEED_ITEMS.length}`);
}

main()
  .catch((error) => {
    console.error("Error al sembrar datos demo:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
