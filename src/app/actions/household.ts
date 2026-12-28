"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { addDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { sendEmail } from "@/lib/mail";
import { HouseholdInviteEmail } from "@/emails/household-invite";
import { inviteMemberSchema } from "@/lib/validations/auth";
import type { ActionResult } from "@/lib/action-result";

function revalidateHouseholdPaths() {
  revalidatePath("/household");
}

/**
 * Crea un `HouseholdInvite` real (token aleatorio, expira en 7 días) y envía
 * el correo con Resend (`src/lib/mail.ts`). Si `RESEND_API_KEY` no está
 * configurado (esperable en desarrollo), `sendEmail` ya falla en silencio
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
