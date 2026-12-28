/**
 * Lógica diaria de notificaciones: qué `ReminderItem` avisar hoy, por qué
 * canal(es), y el envío idempotente contra `NotificationLog`
 * (PROYECTO.md §3.3 punto 5). La invoca `src/app/api/cron/reminders/route.ts`.
 *
 * Selección de ítems "a punto de avisar" (requisito #3 de la tarea):
 * un ítem se avisa cuando `dueDate - notifyDaysBefore <= hoy` y su
 * `status !== PAID`. Esa resta de días varía por fila (`notifyDaysBefore` es
 * configurable por ítem), así que no es un solo `where` de Prisma expresable
 * sin SQL crudo con aritmética de intervalos — dado el volumen esperado de
 * esta app (un hogar, decenas de ítems, no miles), se trae TODO lo no pagado
 * con un filtro amplio por fecha (hasta ~120 días de anticipación posible) y
 * se filtra en memoria con `date-fns`. Si el volumen creciera mucho, esto
 * debería moverse a `prisma.$queryRaw` con
 * `due_date - (notify_days_before || ' days')::interval <= now()`.
 */
import { differenceInCalendarDays, startOfDay } from "date-fns";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { SentChannel, type NotifyChannel } from "@/generated/prisma/enums";
import { sendEmail } from "@/lib/mail";
import { ReminderNotificationEmail } from "@/emails/reminder-notification";
import { sendWhatsAppReminder } from "@/lib/whatsapp";
import { formatCurrency, formatShortDate } from "@/lib/format";

/** Límite superior razonable de `notifyDaysBefore` para acotar el `where` de
 * fecha antes de filtrar en memoria (ver comentario de cabecera). */
const MAX_LOOKAHEAD_DAYS = 120;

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

function buildStatusLabel(dueDate: Date, now: Date): { label: string; isOverdue: boolean } {
  const days = differenceInCalendarDays(startOfDay(dueDate), startOfDay(now));
  if (days < 0) return { label: `Vencido hace ${Math.abs(days)} día${Math.abs(days) === 1 ? "" : "s"}.`, isOverdue: true };
  if (days === 0) return { label: "Vence hoy.", isOverdue: false };
  return { label: `Vence en ${days} día${days === 1 ? "" : "s"}.`, isOverdue: false };
}

/** Trae todos los `ReminderItem` no pagados cuya ventana de aviso
 * (`dueDate - notifyDaysBefore`) ya se alcanzó, con dueño y categoría
 * incluidos (se necesitan para email/WhatsApp y para la idempotencia). */
export async function getDueReminderItems(now: Date = new Date()): Promise<DueReminderRow[]> {
  const today = startOfDay(now);
  const upperBoundDueDate = new Date(today);
  upperBoundDueDate.setDate(upperBoundDueDate.getDate() + MAX_LOOKAHEAD_DAYS);

  const candidates = await prisma.reminderItem.findMany({
    where: {
      status: { not: "PAID" },
      dueDate: { lte: upperBoundDueDate },
    },
    include: { owner: true, category: true },
    orderBy: { dueDate: "asc" },
  });

  return candidates.filter((item) => {
    const daysUntilDue = differenceInCalendarDays(startOfDay(item.dueDate), today);
    return daysUntilDue <= item.notifyDaysBefore;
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
  const { label: statusLabel, isOverdue } = buildStatusLabel(item.dueDate, now);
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
  const results: ReminderSendResult[] = [];

  for (const item of dueItems) {
    const channels = resolveChannels(item.notifyChannel, item.owner.phone);
    if (item.notifyChannel !== "EMAIL" && !channels.includes(SentChannel.WHATSAPP)) {
      console.warn(
        `[due-reminders] Ítem "${item.name}" (${item.id}) pide WhatsApp pero el dueño ` +
          `${item.owner.email} no tiene "phone" configurado; se degrada a solo email.`,
      );
    }

    for (const channel of channels) {
      const result = await sendChannelForItem(item, channel, item.dueDate, now, itemsUrl);
      results.push(result);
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
