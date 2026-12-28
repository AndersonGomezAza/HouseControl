"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { addDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { sendEmail } from "@/lib/mail";
import { HouseholdInviteEmail } from "@/emails/household-invite";
import { ItemsSummaryEmail, type ItemsSummaryGroup, type ItemsSummaryRow } from "@/emails/items-summary";
import { inviteMemberSchema } from "@/lib/validations/auth";
import { buildDueStatusLabel, formatCurrency, formatShortDate } from "@/lib/format";
import type { ActionResult } from "@/lib/action-result";

function revalidateHouseholdPaths() {
  revalidatePath("/household");
}

/**
 * Crea un `HouseholdInvite` real (token aleatorio, expira en 7 días) y envía
 * el correo con Gmail SMTP (`src/lib/mail.ts`). Si `GMAIL_USER`/`GMAIL_APP_PASSWORD`
 * no están configurados, `sendEmail` ya falla en silencio
 * (solo loguea) — acá se deja además el link en el log del servidor para
 * poder probar el flujo de aceptación sin cuenta de Resend.
 */
export async function inviteMemberAction(input: unknown): Promise<ActionResult> {
  const user = await requireAdmin();

  const parsed = inviteMemberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { email, role } = parsed.data;

  const [existingMember, existingInvite, household] = await Promise.all([
    prisma.user.findUnique({ where: { email } }),
    prisma.householdInvite.findFirst({
      where: { householdId: user.householdId, email, acceptedAt: null, expiresAt: { gt: new Date() } },
    }),
    prisma.household.findUniqueOrThrow({ where: { id: user.householdId } }),
  ]);
  if (existingMember) return { ok: false, error: "Ya existe una cuenta con ese email" };
  if (existingInvite) return { ok: false, error: "Ya hay una invitación pendiente para ese email" };

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = addDays(new Date(), 7);

  await prisma.householdInvite.create({
    data: { householdId: user.householdId, email, role, token, expiresAt, invitedById: user.id },
  });

  const appUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const inviteUrl = `${appUrl}/invite/${token}`;

  const result = await sendEmail({
    to: email,
    subject: `Invitación a "${household.name}" en HouseControl`,
    react: HouseholdInviteEmail({
      householdName: household.name,
      inviterName: user.name ?? "Un administrador",
      inviteUrl,
    }),
  });
  if (!result.ok) {
    console.warn(
      `[household] Invitación creada en BD pero el email no se envió (${result.error}). Link para probar manualmente: ${inviteUrl}`,
    );
  }

  revalidateHouseholdPaths();
  return { ok: true };
}

export async function cancelInviteAction(inviteId: string): Promise<ActionResult> {
  const user = await requireAdmin();

  const invite = await prisma.householdInvite.findFirst({
    where: { id: inviteId, householdId: user.householdId },
  });
  if (!invite) return { ok: false, error: "Invitación no encontrada" };

  await prisma.householdInvite.delete({ where: { id: inviteId } });

  revalidateHouseholdPaths();
  return { ok: true };
}

export async function toggleMemberRoleAction(memberId: string): Promise<ActionResult> {
  const user = await requireAdmin();
  if (memberId === user.id) {
    return { ok: false, error: "No puedes cambiar tu propio rol" };
  }

  const member = await prisma.user.findFirst({
    where: { id: memberId, householdId: user.householdId },
  });
  if (!member) return { ok: false, error: "Miembro no encontrado" };

  await prisma.user.update({
    where: { id: memberId },
    data: { role: member.role === "ADMIN" ? "MEMBER" : "ADMIN" },
  });

  revalidateHouseholdPaths();
  return { ok: true };
}

/**
 * Envía por correo (Gmail SMTP) un resumen a demanda de TODOS los
 * recordatorios pendientes (`status != PAID`) de un miembro del hogar — a
 * diferencia del cron de `due-reminders.ts`, esto no depende de ningún hito
 * de aviso: lo dispara el admin cuando quiera, para sí mismo o para
 * cualquier persona de su hogar (a diferencia de `toggleMemberRoleAction`/
 * `removeMemberAction`, aquí SÍ se permite apuntar a uno mismo).
 */
export async function sendMemberSummaryAction(memberId: string): Promise<ActionResult> {
  const user = await requireAdmin();

  const [member, household] = await Promise.all([
    prisma.user.findFirst({ where: { id: memberId, householdId: user.householdId } }),
    prisma.household.findUniqueOrThrow({ where: { id: user.householdId } }),
  ]);
  if (!member) return { ok: false, error: "Miembro no encontrado" };

  const items = await prisma.reminderItem.findMany({
    where: { householdId: user.householdId, ownerId: memberId, status: { not: "PAID" } },
    include: { category: true },
    // Orden primario por `category.order` (mismo orden que ve el admin en
    // `/household` → "Categorías") para que los grupos del correo salgan en
    // ese orden; dentro de cada grupo, por fecha de vencimiento.
    orderBy: [{ category: { order: "asc" } }, { dueDate: "asc" }],
  });

  const now = new Date();
  const groupsByCategory = new Map<string, ItemsSummaryGroup>();
  for (const item of items) {
    const { label: statusLabel, isOverdue } = buildDueStatusLabel(item.dueDate, now);
    const row: ItemsSummaryRow = {
      itemName: item.name,
      amountLabel: item.amount === null ? null : formatCurrency(Number(item.amount)),
      dueDateLabel: formatShortDate(item.dueDate),
      statusLabel,
      isOverdue,
    };

    const existingGroup = groupsByCategory.get(item.categoryId);
    if (existingGroup) {
      existingGroup.rows.push(row);
    } else {
      groupsByCategory.set(item.categoryId, {
        categoryKey: item.category.key,
        categoryLabel: item.category.label,
        rows: [row],
      });
    }
  }
  const groups = [...groupsByCategory.values()];

  const appUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const result = await sendEmail({
    to: member.email,
    subject: `Resumen de ${items.length} recordatorio${items.length === 1 ? "" : "s"} - HouseControl`,
    react: ItemsSummaryEmail({
      memberName: member.name ?? member.email,
      householdName: household.name,
      groups,
      itemsUrl: `${appUrl}/items`,
    }),
  });
  if (!result.ok) {
    return { ok: false, error: `No se pudo enviar el correo (${result.error})` };
  }

  return { ok: true };
}

/**
 * Quita un miembro del hogar. `ReminderItem.ownerId`/`NotificationLog.userId`
 * no tienen `onDelete: Cascade` hacia `User` (solo `householdId` lo tiene),
 * así que borrar a alguien con ítems asignados falla por la restricción de
 * llave foránea de Postgres — se captura y se responde con un mensaje claro
 * en vez de dejar que la acción reviente.
 */
export async function removeMemberAction(memberId: string): Promise<ActionResult> {
  const user = await requireAdmin();
  if (memberId === user.id) {
    return { ok: false, error: "No puedes quitarte a ti mismo del hogar" };
  }

  const member = await prisma.user.findFirst({
    where: { id: memberId, householdId: user.householdId },
  });
  if (!member) return { ok: false, error: "Miembro no encontrado" };

  try {
    await prisma.user.delete({ where: { id: memberId } });
  } catch (error) {
    console.error("[household] Error al quitar miembro:", error);
    return {
      ok: false,
      error:
        "No se pudo quitar: el miembro tiene recordatorios asignados. Reasígnalos o elimínalos primero.",
    };
  }

  revalidateHouseholdPaths();
  return { ok: true };
}
