/**
 * Lógica diaria de notificaciones: qué `ReminderItem` avisar hoy, por qué
 * canal(es), y el envío idempotente contra `NotificationLog`
 * (PROYECTO.md §3.3 punto 5). La invoca `src/app/api/cron/reminders/route.ts`.
 *
 * Selección de ítems "a punto de avisar": ya NO es configurable por ítem
 * (se quitó `notifyDaysBefore`) — todo ítem no pagado avisa en 3 hitos fijos
 * antes de su `dueDate`: 7, 3 y 1 día (`MILESTONE_DAYS`). Cada hito es un
 * `scheduledFor` distinto (`dueDate - N días`), así que la idempotencia por
 * `@@unique([reminderItemId, channel, scheduledFor])` ya los distingue sin
 * cambios de schema: un ítem puede tener hasta 3 `NotificationLog` por canal
 * a lo largo de su ciclo (uno por hito), nunca duplicados dentro del mismo.
 * Si el cron no corrió un día, "se pone al día" la próxima corrida: se
 * envían todos los hitos cuya fecha ya haya pasado y que no tengan log aún.
 */
import { startOfDay, subDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { SentChannel, type NotifyChannel } from "@/generated/prisma/enums";
import { sendEmail } from "@/lib/mail";
import { ReminderNotificationEmail } from "@/emails/reminder-notification";
import { sendWhatsAppReminder } from "@/lib/whatsapp";
import { buildDueStatusLabel, formatCurrency, formatShortDate } from "@/lib/format";

/** Hitos fijos de aviso: días antes del vencimiento. El orden no importa
 * para la lógica (se evalúan todos), solo para la legibilidad. */
export const MILESTONE_DAYS = [7, 3, 1] as const;
const MAX_LOOKAHEAD_DAYS = Math.max(...MILESTONE_DAYS);

type DueReminderRow = Prisma.ReminderItemGetPayload<{
  include: { owner: true; category: true };
}>;

export type ReminderSendOutcome = "sent" | "already-logged" | "failed";

export type ReminderSendResult = {
  itemId: string;
  itemName: string;
  ownerId: string;
  channel: (typeof SentChannel)[keyof typeof SentChannel];
  outcome: ReminderSendOutcome;
  error?: string;
};

export type ProcessRemindersSummary = {
  checkedItems: number;
  results: ReminderSendResult[];
  totals: Record<ReminderSendOutcome, number>;
};

/** Canales a intentar para un ítem, con degradación si falta el dato de
 * contacto necesario (requisito #3: WhatsApp sin `phone` → degrada a EMAIL).
 * El email del dueño es obligatorio en el modelo (`User.email` único y
 * requerido), así que EMAIL nunca se degrada. */
function resolveChannels(
  notifyChannel: NotifyChannel,
  ownerPhone: string,
): Array<(typeof SentChannel)[keyof typeof SentChannel]> {
  const wantsEmail = notifyChannel === "EMAIL" || notifyChannel === "BOTH";
  const wantsWhatsApp = notifyChannel === "WHATSAPP" || notifyChannel === "BOTH";
  const hasPhone = ownerPhone.trim().length > 0;

  const channels: Array<(typeof SentChannel)[keyof typeof SentChannel]> = [];
  if (wantsWhatsApp && hasPhone) channels.push(SentChannel.WHATSAPP);
  if (wantsEmail || (wantsWhatsApp && !hasPhone)) {
    // Degradación: si se pidió WhatsApp (solo o junto con BOTH) y el dueño no
    // tiene teléfono configurado, cae a email en su lugar. Si ya se había
    // pedido email igual, no se duplica (el array no se repite por EMAIL).
    if (!channels.includes(SentChannel.EMAIL)) channels.push(SentChannel.EMAIL);
  }
  return channels;
}

/** Trae todos los `ReminderItem` no pagados cuyo hito de aviso más lejano
 * (`dueDate - max(MILESTONE_DAYS)`) ya se alcanzó, con dueño y categoría
 * incluidos (se necesitan para email/WhatsApp y para la idempotencia). Un
 * ítem con `dueDate <= hoy + 7` ya tiene al menos el hito de 7 días
 * disponible; cuáles de los 3 hitos realmente disparan se decide después,
 * por ítem, en `processDueReminders`. */
export async function getDueReminderItems(now: Date = new Date()): Promise<DueReminderRow[]> {
  const today = startOfDay(now);
  const upperBoundDueDate = new Date(today);
  upperBoundDueDate.setDate(upperBoundDueDate.getDate() + MAX_LOOKAHEAD_DAYS);

  return prisma.reminderItem.findMany({
    where: {
      status: { not: "PAID" },
      dueDate: { lte: upperBoundDueDate },
    },
    include: { owner: true, category: true },
    orderBy: { dueDate: "asc" },
  });
}

/**
 * Envía (de forma idempotente) un canal puntual para un ítem. Patrón
 * "verifica antes de enviar, crea el log solo si el envío fue exitoso"
 * (requisito #4):
 *   1. `findFirst` por `(reminderItemId, channel, scheduledFor)` — si ya
 *      existe, no se reenvía (idempotencia "normal", cron corrido dos veces).
 *   2. Si no existe, se intenta el envío real (email o WhatsApp).
 *   3. Si el envío fue exitoso, se crea el `NotificationLog` con
 *      `status: SENT`. Si falló, NO se crea el log — así el próximo cron
 *      (mañana) lo reintenta en vez de darlo por perdido.
 *   4. El `create` del paso 3 va envuelto en try/catch de `P2002` (choque
 *      contra el `@@unique`) por si dos corridas del cron se solaparan en el
 *      tiempo exacto entre el `findFirst` y el `create` — en ese caso raro
 *      se trata como "ya logueado", no como error.
 */
async function sendChannelForItem(
  item: DueReminderRow,
  channel: (typeof SentChannel)[keyof typeof SentChannel],
  scheduledFor: Date,
  now: Date,
  itemsUrl: string,
): Promise<ReminderSendResult> {
  const base = { itemId: item.id, itemName: item.name, ownerId: item.ownerId, channel };

  const existing = await prisma.notificationLog.findFirst({
    where: { reminderItemId: item.id, channel, scheduledFor },
    select: { id: true },
  });
  if (existing) {
    return { ...base, outcome: "already-logged" };
  }

  const amountLabel = item.amount === null ? null : formatCurrency(Number(item.amount));
  const { label: statusLabel, isOverdue } = buildDueStatusLabel(item.dueDate, now);
  const dueDateLabel = formatShortDate(item.dueDate);

  let sendResult: { ok: true; id: string } | { ok: false; error: string };

  if (channel === SentChannel.EMAIL) {
    sendResult = await sendEmail({
      to: item.owner.email,
      subject: `${item.name} - ${statusLabel}`,
      react: ReminderNotificationEmail({
        itemName: item.name,
        categoryLabel: item.category.label,
        dueDateLabel,
        amountLabel,
        statusLabel,
        isOverdue,
        itemsUrl,
      }),
    });
  } else {
    sendResult = await sendWhatsAppReminder({
      to: item.owner.phone,
      itemName: item.name,
      dueDateLabel,
      amountLabel,
      statusLabel,
    });
  }

  if (!sendResult.ok) {
    return { ...base, outcome: "failed", error: sendResult.error };
  }

  try {
    await prisma.notificationLog.create({
      data: {
        reminderItemId: item.id,
        userId: item.ownerId,
        channel,
        scheduledFor,
        status: "SENT",
        providerMessageId: sendResult.id || null,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      // Otra corrida del cron ganó la carrera entre el findFirst de arriba y
      // este create: el mensaje ya se envió (posible duplicado en el peor
      // caso), pero el log de idempotencia queda consistente igual.
      return { ...base, outcome: "already-logged" };
    }
    throw error;
  }

  return { ...base, outcome: "sent" };
}

/**
 * Punto de entrada del cron: procesa todos los ítems en ventana de aviso,
 * respetando degradación de canal y idempotencia, y devuelve un resumen apto
 * para loguear/responder en el endpoint.
 */
export async function processDueReminders(
  now: Date = new Date(),
  itemsUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/items`,
): Promise<ProcessRemindersSummary> {
  const dueItems = await getDueReminderItems(now);
  const today = startOfDay(now);
  const results: ReminderSendResult[] = [];

  for (const item of dueItems) {
    const channels = resolveChannels(item.notifyChannel, item.owner.phone);
    if (item.notifyChannel !== "EMAIL" && !channels.includes(SentChannel.WHATSAPP)) {
      console.warn(
        `[due-reminders] Ítem "${item.name}" (${item.id}) pide WhatsApp pero el dueño ` +
          `${item.owner.email} no tiene "phone" configurado; se degrada a solo email.`,
      );
    }

    for (const milestoneDays of MILESTONE_DAYS) {
      const scheduledFor = startOfDay(subDays(item.dueDate, milestoneDays));
      if (scheduledFor > today) continue; // este hito todavía no llega

      for (const channel of channels) {
        const result = await sendChannelForItem(item, channel, scheduledFor, now, itemsUrl);
        results.push(result);
      }
    }
  }

  const totals: Record<ReminderSendOutcome, number> = {
    sent: 0,
    "already-logged": 0,
    failed: 0,
  };
  for (const result of results) {
    totals[result.outcome] += 1;
  }

  return { checkedItems: dueItems.length, results, totals };
}
