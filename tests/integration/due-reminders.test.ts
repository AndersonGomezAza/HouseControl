// @vitest-environment node
/**
 * Pruebas de integración de `src/lib/notifications/due-reminders.ts` contra
 * la base de datos REAL de desarrollo (`DATABASE_URL` del `.env`, ver
 * PROYECTO.md §4 / `npx create-db`). No usa mocks de Prisma: crea un hogar,
 * usuarios, categoría e ítems efímeros propios (prefijo "qa-due-reminders-")
 * y los borra en `afterEach`/`afterAll`, sin tocar los 3 usuarios sembrados
 * por `prisma/seed.ts` ni sus ítems.
 *
 * ADVERTENCIA IMPORTANTE DE DISEÑO: `processDueReminders`/`getDueReminderItems`
 * no reciben un filtro de hogar — son el cron real, que recorre TODA la tabla
 * `ReminderItem` del sistema. Eso significa que al llamar `processDueReminders`
 * en este test también se evalúan (y se intentan "enviar") los ítems reales
 * sembrados de Anderson/Laura/Carlos si su ventana de aviso ya se alcanzó
 * (cosa que pasa casi todos los días, por las fechas relativas del seed).
 * Para no crear NotificationLog reales contra esos ítems:
 *   - El mock de `sendEmail`/`sendWhatsAppReminder` resuelve `{ ok: false }`
 *     POR DEFECTO para cualquier destinatario (igual que en la app real sin
 *     RESEND_API_KEY/WHATSAPP_CLOUD_API_TOKEN configurados) — así ningún
 *     ítem ajeno a este test logra crear un log exitoso.
 *   - Solo cuando el destinatario (`to`) coincide EXACTAMENTE con el email o
 *     teléfono del usuario efímero de este test, el mock resuelve `{ ok: true }`
 *     para poder probar el camino "sent"/idempotencia.
 * Todas las aserciones de resultado también filtran `summary.results` por el
 * `itemId` del ítem creado en el propio test, nunca por el total de la
 * corrida (que sí incluye los ítems reales del hogar sembrado).
 */
import { addDays, startOfDay } from "date-fns";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/mail", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/whatsapp", () => ({ sendWhatsAppReminder: vi.fn() }));

import { sendEmail } from "@/lib/mail";
import { sendWhatsAppReminder } from "@/lib/whatsapp";
import { getDueReminderItems, processDueReminders } from "@/lib/notifications/due-reminders";

const mockedSendEmail = vi.mocked(sendEmail);
const mockedSendWhatsApp = vi.mocked(sendWhatsAppReminder);

const RUN_ID = Date.now();
const NOW = startOfDay(new Date());
const ITEMS_URL = "http://localhost:3000/items";

const OWNER_WITH_PHONE_EMAIL = `qa-owner-phone-${RUN_ID}@test.local`;
const OWNER_WITHOUT_PHONE_EMAIL = `qa-owner-nophone-${RUN_ID}@test.local`;
const OWNER_WITH_PHONE_NUMBER = "+57 300 000 0000";

describe("due-reminders — integración contra BD real de desarrollo", () => {
  let householdId: string;
  let ownerWithPhoneId: string;
  let ownerWithoutPhoneId: string;
  let categoryId: string;
  let currentItemIds: string[] = [];

  beforeAll(async () => {
    const household = await prisma.household.create({
      data: { name: `qa-due-reminders-${RUN_ID}` },
    });
    householdId = household.id;

    const ownerWithPhone = await prisma.user.create({
      data: {
        householdId,
        name: "QA Owner Con Teléfono",
        email: OWNER_WITH_PHONE_EMAIL,
        passwordHash: "not-a-real-hash",
        phone: OWNER_WITH_PHONE_NUMBER,
        role: "MEMBER",
      },
    });
    ownerWithPhoneId = ownerWithPhone.id;

    const ownerWithoutPhone = await prisma.user.create({
      data: {
        householdId,
        name: "QA Owner Sin Teléfono",
        email: OWNER_WITHOUT_PHONE_EMAIL,
        passwordHash: "not-a-real-hash",
        role: "MEMBER",
      },
    });
    ownerWithoutPhoneId = ownerWithoutPhone.id;

    const category = await prisma.category.create({
      data: { householdId, key: `qa-test-${RUN_ID}`, label: "QA Test", isSystem: false },
    });
    categoryId = category.id;
  });

  afterAll(async () => {
    // Orden explícito para no chocar con las FK `ON DELETE RESTRICT` de
    // `ReminderItem.ownerId` y `NotificationLog.userId` (ver migration.sql):
    // logs -> ítems -> categoría -> usuarios -> hogar.
    await prisma.notificationLog.deleteMany({ where: { reminderItem: { householdId } } });
    await prisma.reminderItem.deleteMany({ where: { householdId } });
    await prisma.category.deleteMany({ where: { householdId } });
    await prisma.user.deleteMany({ where: { householdId } });
    await prisma.household.deleteMany({ where: { id: householdId } });
  });

  beforeEach(() => {
    mockedSendEmail.mockReset();
    mockedSendWhatsApp.mockReset();
    // Default seguro: CUALQUIER destinatario (incluidos los ítems reales
    // sembrados que el cron real también recorre) falla en silencio, igual
    // que en la app sin credenciales de Resend/Meta configuradas. Cada test
    // sobre-escribe esto con `mockImplementation` solo para SU destinatario
    // de prueba cuando necesita simular un envío exitoso.
    mockedSendEmail.mockResolvedValue({ ok: false, error: "QA: destinatario no es objetivo de este test" });
    mockedSendWhatsApp.mockResolvedValue({
      ok: false,
      error: "QA: destinatario no es objetivo de este test",
    });
    currentItemIds = [];
  });

  afterEach(async () => {
    if (currentItemIds.length === 0) return;
    await prisma.notificationLog.deleteMany({ where: { reminderItemId: { in: currentItemIds } } });
    await prisma.reminderItem.deleteMany({ where: { id: { in: currentItemIds } } });
  });

  type ItemOverrides = Partial<{
    ownerId: string;
    categoryId: string;
    name: string;
    amount: number | null;
    dueDate: Date;
    notifyChannel: "EMAIL" | "WHATSAPP" | "BOTH";
    status: "PENDING" | "PAID" | "OVERDUE";
  }>;

  /** Vence en 5 días: dentro de la ventana de [today+4, today+7] donde SOLO
   * el hito de "7 días antes" ya se alcanzó (los otros dos quedan en el
   * futuro) — útil para probar un único ciclo de envío sin que los 3 hitos
   * disparen a la vez (ver MILESTONE_DAYS en due-reminders.ts). */
  const SINGLE_MILESTONE_DUE_DATE = addDays(NOW, 5);

  async function createItem(overrides: ItemOverrides = {}) {
    const item = await prisma.reminderItem.create({
      data: {
        householdId,
        ownerId: ownerWithPhoneId,
        categoryId,
        name: `QA item ${RUN_ID}`,
        amount: 10000,
        dueDate: SINGLE_MILESTONE_DUE_DATE,
        notifyChannel: "EMAIL",
        status: "PENDING",
        ...overrides,
      },
    });
    currentItemIds.push(item.id);
    return item;
  }

  /** Hace que el mock de `sendEmail` resuelva éxito SOLO para `targetEmail`;
   * cualquier otro destinatario (p. ej. los ítems reales del hogar sembrado
   * que el cron también recorre) sigue fallando en silencio. */
  function allowEmailSuccessFor(targetEmail: string) {
    mockedSendEmail.mockImplementation(async ({ to }) => {
      if (to === targetEmail) return { ok: true, id: "qa-mock-email" };
      return { ok: false, error: "QA: destinatario no es objetivo de este test" };
    });
  }

  /** Mismo patrón que `allowEmailSuccessFor`, para WhatsApp. */
  function allowWhatsAppSuccessFor(targetPhone: string) {
    mockedSendWhatsApp.mockImplementation(async ({ to }) => {
      if (to === targetPhone) return { ok: true, id: "qa-mock-whatsapp" };
      return { ok: false, error: "QA: destinatario no es objetivo de este test" };
    });
  }

  describe("getDueReminderItems — ventana de aviso (hasta el hito más lejano: dueDate <= hoy + 7)", () => {
    it("incluye un ítem dentro de los 7 días (ya alcanzó al menos el hito de 7 días)", async () => {
      const item = await createItem({ dueDate: addDays(NOW, 2) });
      const due = await getDueReminderItems(NOW);
      expect(due.map((i) => i.id)).toContain(item.id);
    });

    it("excluye un ítem a más de 7 días (ningún hito alcanzado todavía)", async () => {
      const item = await createItem({ dueDate: addDays(NOW, 10) });
      const due = await getDueReminderItems(NOW);
      expect(due.map((i) => i.id)).not.toContain(item.id);
    });

    it("incluye un ítem que vence exactamente hoy (borde: daysUntilDue = 0)", async () => {
      const item = await createItem({ dueDate: NOW });
      const due = await getDueReminderItems(NOW);
      expect(due.map((i) => i.id)).toContain(item.id);
    });

    it("incluye un ítem ya vencido (daysUntilDue negativo) mientras no esté pagado", async () => {
      const item = await createItem({ dueDate: addDays(NOW, -5), status: "OVERDUE" });
      const due = await getDueReminderItems(NOW);
      expect(due.map((i) => i.id)).toContain(item.id);
    });

    it("excluye un ítem pagado aunque esté vencido", async () => {
      const item = await createItem({ dueDate: addDays(NOW, -5), status: "PAID" });
      const due = await getDueReminderItems(NOW);
      expect(due.map((i) => i.id)).not.toContain(item.id);
    });
  });

  describe("hitos fijos de aviso (7, 3 y 1 día antes)", () => {
    it("un ítem recién creado a 5 días dispara solo el hito de 7 días (los otros dos aún no llegan)", async () => {
      allowEmailSuccessFor(OWNER_WITH_PHONE_EMAIL);

      const item = await createItem({ dueDate: addDays(NOW, 5), notifyChannel: "EMAIL" });
      const summary = await processDueReminders(NOW, ITEMS_URL);
      const itemResults = summary.results.filter((r) => r.itemId === item.id);

      expect(itemResults).toHaveLength(1);
      expect(itemResults[0].outcome).toBe("sent");

      const logs = await prisma.notificationLog.findMany({ where: { reminderItemId: item.id } });
      expect(logs).toHaveLength(1);
      expect(logs[0].scheduledFor.getTime()).toBe(addDays(NOW, -2).getTime()); // dueDate - 7
    });

    it("un ítem que vence hoy dispara los 3 hitos a la vez (todos ya se cumplieron)", async () => {
      allowEmailSuccessFor(OWNER_WITH_PHONE_EMAIL);

      const item = await createItem({ dueDate: NOW, notifyChannel: "EMAIL" });
      const summary = await processDueReminders(NOW, ITEMS_URL);
      const itemResults = summary.results.filter((r) => r.itemId === item.id);

      expect(itemResults).toHaveLength(3);
      expect(itemResults.every((r) => r.outcome === "sent")).toBe(true);

      const logs = await prisma.notificationLog.findMany({ where: { reminderItemId: item.id } });
      expect(logs).toHaveLength(3);
      expect(logs.map((l) => l.scheduledFor.getTime()).sort()).toEqual(
        [addDays(NOW, -7), addDays(NOW, -3), addDays(NOW, -1)].map((d) => d.getTime()).sort(),
      );
    });

    it("una segunda corrida el mismo día no repite el hito ya enviado, pero si pasan 2 días dispara el siguiente hito", async () => {
      allowEmailSuccessFor(OWNER_WITH_PHONE_EMAIL);

      const item = await createItem({ dueDate: addDays(NOW, 5), notifyChannel: "EMAIL" });

      await processDueReminders(NOW, ITEMS_URL);
      const sameDay = await processDueReminders(NOW, ITEMS_URL);
      expect(sameDay.results.filter((r) => r.itemId === item.id)).toHaveLength(1);
      expect(sameDay.results.find((r) => r.itemId === item.id)?.outcome).toBe("already-logged");

      // 2 días después: dueDate - 3 = hoy -> se alcanza el hito de 3 días.
      const twoDaysLater = addDays(NOW, 2);
      const later = await processDueReminders(twoDaysLater, ITEMS_URL);
      const laterResults = later.results.filter((r) => r.itemId === item.id);
      expect(laterResults).toHaveLength(2); // hito de 7 (ya logueado) + hito de 3 (nuevo)
      expect(laterResults.find((r) => r.outcome === "sent")).toBeTruthy();
      expect(laterResults.find((r) => r.outcome === "already-logged")).toBeTruthy();

      const logs = await prisma.notificationLog.findMany({ where: { reminderItemId: item.id } });
      expect(logs).toHaveLength(2);
    });
  });

  describe("resolución de canal (degradación WhatsApp -> email sin teléfono)", () => {
    it("WHATSAPP sin teléfono del dueño degrada a email", async () => {
      allowEmailSuccessFor(OWNER_WITHOUT_PHONE_EMAIL);

      const item = await createItem({
        ownerId: ownerWithoutPhoneId,
        notifyChannel: "WHATSAPP",
      });

      const summary = await processDueReminders(NOW, ITEMS_URL);
      const itemResults = summary.results.filter((r) => r.itemId === item.id);

      // Solo un resultado para este ítem (EMAIL): si WhatsApp se hubiera
      // intentado igual, habría un segundo resultado con channel WHATSAPP.
      expect(itemResults).toHaveLength(1);
      expect(itemResults[0].channel).toBe("EMAIL");
      expect(itemResults[0].outcome).toBe("sent");

      const logs = await prisma.notificationLog.findMany({ where: { reminderItemId: item.id } });
      expect(logs).toHaveLength(1);
      expect(logs[0].channel).toBe("EMAIL");
    });

    it("BOTH con teléfono configurado envía por los dos canales", async () => {
      allowEmailSuccessFor(OWNER_WITH_PHONE_EMAIL);
      allowWhatsAppSuccessFor(OWNER_WITH_PHONE_NUMBER);

      const item = await createItem({
        ownerId: ownerWithPhoneId,
        notifyChannel: "BOTH",
      });

      const summary = await processDueReminders(NOW, ITEMS_URL);
      const itemResults = summary.results.filter((r) => r.itemId === item.id);

      expect(itemResults.map((r) => r.channel).sort()).toEqual(["EMAIL", "WHATSAPP"]);
      expect(itemResults.every((r) => r.outcome === "sent")).toBe(true);

      const logs = await prisma.notificationLog.findMany({ where: { reminderItemId: item.id } });
      expect(logs).toHaveLength(2);
      expect(logs.map((l) => l.channel).sort()).toEqual(["EMAIL", "WHATSAPP"]);
    });

    it("EMAIL con teléfono configurado NO llama a WhatsApp (no pidió ese canal)", async () => {
      allowEmailSuccessFor(OWNER_WITH_PHONE_EMAIL);

      const item = await createItem({
        ownerId: ownerWithPhoneId,
        notifyChannel: "EMAIL",
      });

      const summary = await processDueReminders(NOW, ITEMS_URL);
      const itemResults = summary.results.filter((r) => r.itemId === item.id);

      expect(itemResults).toHaveLength(1);
      expect(itemResults[0].channel).toBe("EMAIL");
    });
  });

  describe("envío fallido: no crea NotificationLog (permite reintentar mañana)", () => {
    it("si sendEmail falla, no se crea el log y el resultado es 'failed'", async () => {
      // Mock por defecto del beforeEach ya resuelve ok:false para todos.
      const item = await createItem({ notifyChannel: "EMAIL" });

      const summary = await processDueReminders(NOW, ITEMS_URL);
      const itemResults = summary.results.filter((r) => r.itemId === item.id);

      expect(itemResults).toHaveLength(1);
      expect(itemResults[0].outcome).toBe("failed");

      const logs = await prisma.notificationLog.findMany({ where: { reminderItemId: item.id } });
      expect(logs).toHaveLength(0);
    });
  });

  describe("idempotencia real: dos corridas seguidas del cron para el mismo ítem/fecha", () => {
    it("la segunda corrida no duplica el NotificationLog ni reintenta el envío ya logueado", async () => {
      allowEmailSuccessFor(OWNER_WITH_PHONE_EMAIL);

      const item = await createItem({
        ownerId: ownerWithPhoneId,
        notifyChannel: "EMAIL",
      });

      // --- Primera corrida: nada logueado todavía -> envía y loguea.
      const first = await processDueReminders(NOW, ITEMS_URL);
      const firstResult = first.results.find((r) => r.itemId === item.id);
      expect(firstResult?.outcome).toBe("sent");

      const callsForOwnerAfterFirst = mockedSendEmail.mock.calls.filter(
        ([args]) => args.to === OWNER_WITH_PHONE_EMAIL,
      );
      expect(callsForOwnerAfterFirst).toHaveLength(1);

      const logsAfterFirst = await prisma.notificationLog.findMany({
        where: { reminderItemId: item.id },
      });
      expect(logsAfterFirst).toHaveLength(1);
      expect(logsAfterFirst[0].status).toBe("SENT");

      // --- Segunda corrida (mismo `now`, mismo ítem, mismo dueDate/scheduledFor):
      // ya hay un NotificationLog -> debe detectarlo y NO reenviar.
      const second = await processDueReminders(NOW, ITEMS_URL);
      const secondResult = second.results.find((r) => r.itemId === item.id);
      expect(secondResult?.outcome).toBe("already-logged");

      // El envío a nuestro dueño se mantiene en 1 llamada total: la segunda
      // corrida no reintentó el envío ya logueado.
      const callsForOwnerAfterSecond = mockedSendEmail.mock.calls.filter(
        ([args]) => args.to === OWNER_WITH_PHONE_EMAIL,
      );
      expect(callsForOwnerAfterSecond).toHaveLength(1);

      // No hay fila duplicada en NotificationLog.
      const logsAfterSecond = await prisma.notificationLog.findMany({
        where: { reminderItemId: item.id },
      });
      expect(logsAfterSecond).toHaveLength(1);
      expect(logsAfterSecond[0].id).toBe(logsAfterFirst[0].id);
    });

    it("tras marcar el ítem como pagado (fuera de ventana), una corrida posterior ya no lo procesa", async () => {
      allowEmailSuccessFor(OWNER_WITH_PHONE_EMAIL);

      const item = await createItem({
        ownerId: ownerWithPhoneId,
        notifyChannel: "EMAIL",
      });
      await processDueReminders(NOW, ITEMS_URL);

      await prisma.reminderItem.update({ where: { id: item.id }, data: { status: "PAID" } });

      const summary = await processDueReminders(NOW, ITEMS_URL);
      expect(summary.results.some((r) => r.itemId === item.id)).toBe(false);
    });
  });
});
