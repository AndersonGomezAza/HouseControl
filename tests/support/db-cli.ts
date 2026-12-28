/**
 * Script ejecutado SOLO vía `tsx` (nunca importado por Playwright/Vitest
 * directamente) — ver `tests/support/db-client.ts` para el porqué: el
 * cliente de Prisma generado (`src/generated/prisma/client.ts`, generador
 * `prisma-client` de Prisma 7) usa `import.meta.url` y se genera en formato
 * ESM; el transform de TypeScript que usa Playwright Test asume CommonJS
 * cuando el `package.json` raíz no declara `"type": "module"` (que no se
 * cambia aquí a propósito, para no tocar configuración de la app), y falla
 * con `ReferenceError: exports is not defined`. `tsx` sí maneja ESM/CJS
 * mixto sin problema (igual que Vitest/Vite, que SÍ pueden importar el
 * cliente generado directamente — por eso `tests/unit` y `tests/integration`
 * no necesitan este rodeo).
 *
 * Protocolo: lee un JSON por stdin `{ op: string, ...args }`, ejecuta la
 * operación y escribe un JSON por stdout `{ ok: true, data } | { ok: false, error }`.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

export const QA_PASSWORD = "QaTest123!";

async function deleteHouseholdCascade(householdId: string) {
  await prisma.notificationLog.deleteMany({ where: { reminderItem: { householdId } } });
  await prisma.reminderItem.deleteMany({ where: { householdId } });
  await prisma.householdInvite.deleteMany({ where: { householdId } });
  await prisma.category.deleteMany({ where: { householdId } });
  await prisma.user.deleteMany({ where: { householdId } });
  await prisma.household.deleteMany({ where: { id: householdId } });
}

async function createEphemeralHousehold(label: string) {
  const runId = `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const household = await prisma.household.create({ data: { name: `qa-e2e-${runId}` } });

  const passwordHash = await bcrypt.hash(QA_PASSWORD, 10);
  const admin = await prisma.user.create({
    data: {
      householdId: household.id,
      name: "QA Admin E2E",
      email: `qa-e2e-admin-${runId}@test.local`,
      passwordHash,
      role: "ADMIN",
      emailVerified: new Date(),
    },
  });

  const categoryDefs = [
    { key: "casa", label: "Casa", icon: "home", order: 0 },
    { key: "vehiculos", label: "Vehículos", icon: "car", order: 1 },
    { key: "suscripciones", label: "Suscripciones", icon: "repeat", order: 2 },
    { key: "finanzas", label: "Finanzas", icon: "banknote", order: 3 },
  ];
  const categories = [];
  for (const def of categoryDefs) {
    categories.push(
      await prisma.category.create({
        data: { householdId: household.id, ...def, isSystem: true },
      }),
    );
  }

  return {
    householdId: household.id,
    householdName: household.name,
    adminId: admin.id,
    adminEmail: admin.email,
    password: QA_PASSWORD,
    categoryId: categories[0].id,
  };
}

async function main() {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf-8");
  const payload = JSON.parse(raw) as Record<string, unknown> & { op: string };

  let data: unknown;

  switch (payload.op) {
    case "createEphemeralHousehold": {
      data = await createEphemeralHousehold(String(payload.label));
      break;
    }
    case "deleteHouseholdCascade": {
      await deleteHouseholdCascade(String(payload.householdId));
      data = { deleted: true };
      break;
    }
    case "findUserByEmail": {
      data = await prisma.user.findUnique({ where: { email: String(payload.email) } });
      break;
    }
    case "findCategories": {
      data = await prisma.category.findMany({ where: { householdId: String(payload.householdId) } });
      break;
    }
    case "countHouseholdsByNameContains": {
      data = await prisma.household.count({
        where: { name: { contains: String(payload.search) } },
      });
      break;
    }
    case "updateReminderItem": {
      data = await prisma.reminderItem.update({
        where: { id: String(payload.id) },
        data: payload.data as Parameters<typeof prisma.reminderItem.update>[0]["data"],
      });
      break;
    }
    case "createReminderItem": {
      const item = await prisma.reminderItem.create({
        data: payload.data as Parameters<typeof prisma.reminderItem.create>[0]["data"],
      });
      data = item;
      break;
    }
    case "getReminderItem": {
      data = await prisma.reminderItem.findUnique({ where: { id: String(payload.id) } });
      break;
    }
    case "findItemByName": {
      data = await prisma.reminderItem.findFirst({
        where: { householdId: String(payload.householdId), name: String(payload.name) },
      });
      break;
    }
    case "deleteItemByName": {
      await prisma.notificationLog.deleteMany({
        where: { reminderItem: { householdId: String(payload.householdId), name: String(payload.name) } },
      });
      await prisma.reminderItem.deleteMany({
        where: { householdId: String(payload.householdId), name: String(payload.name) },
      });
      data = { deleted: true };
      break;
    }
    case "createInvite": {
      const invite = await prisma.householdInvite.create({
        data: payload.data as Parameters<typeof prisma.householdInvite.create>[0]["data"],
      });
      data = invite;
      break;
    }
    case "findPendingInvite": {
      data = await prisma.householdInvite.findFirst({
        where: {
          householdId: String(payload.householdId),
          email: String(payload.email),
          acceptedAt: null,
        },
        orderBy: { createdAt: "desc" },
      });
      break;
    }
    case "getUser": {
      data = await prisma.user.findUnique({ where: { id: String(payload.id) } });
      break;
    }
    case "getHouseholdMembers": {
      data = await prisma.user.findMany({ where: { householdId: String(payload.householdId) } });
      break;
    }
    default:
      throw new Error(`db-cli: operación desconocida "${payload.op}"`);
  }

  process.stdout.write(JSON.stringify({ ok: true, data }));
  await prisma.$disconnect();
}

main().catch(async (error) => {
  process.stdout.write(
    JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }),
  );
  await prisma.$disconnect();
  process.exitCode = 1;
});
