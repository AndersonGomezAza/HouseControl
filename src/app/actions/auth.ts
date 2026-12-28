"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { prisma } from "@/lib/prisma";
import { signIn } from "@/lib/auth";
import { registerSchema, acceptInviteSchema } from "@/lib/validations/auth";
import { DEFAULT_CATEGORIES } from "@/lib/default-categories";
import type { ActionResult } from "@/lib/action-result";

/** `signIn` con `redirect: false` igual lanza `AuthError` si las credenciales
 * no sirven (ver tipos de `next-auth`); acá nunca debería fallar porque el
 * usuario se acaba de crear en la misma transacción, pero se captura para no
 * reventar la acción ante una condición de carrera rara. */
async function signInSilently(email: string, password: string): Promise<ActionResult> {
  try {
    await signIn("credentials", { email, password, redirect: false });
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        ok: false,
        error:
          "La cuenta se creó, pero no se pudo iniciar sesión automáticamente. Intenta iniciar sesión.",
      };
    }
    throw error;
  }
}

/**
 * Crea el hogar + usuario ADMIN de un registro nuevo, siembra las 4
 * categorías por defecto (misma lista que `prisma/seed.ts`, ver
 * `src/lib/default-categories.ts`) e inicia sesión automáticamente.
 * `signIn(..., { redirect: false })` en vez de dejar que redirija: así este
 * Server Action puede devolver `{ ok: false, error }` al formulario (p. ej.
 * email duplicado) en vez de que un `redirect()` interrumpa la respuesta.
 */
export async function registerHouseholdAction(input: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { name, householdName, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { ok: false, error: "Ya existe una cuenta con ese email" };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.$transaction(async (tx) => {
    const household = await tx.household.create({ data: { name: householdName } });
    await tx.user.create({
      data: {
        householdId: household.id,
        name,
        email,
        passwordHash,
        role: "ADMIN",
        emailVerified: new Date(),
      },
    });
    await tx.category.createMany({
      data: DEFAULT_CATEGORIES.map((category) => ({
        householdId: household.id,
        key: category.key,
        label: category.label,
        icon: category.icon,
        order: category.order,
        isSystem: true,
      })),
    });
  });

  return signInSilently(email, password);
}

/**
 * Acepta una invitación (`/invite/[token]`): crea el `User` MEMBER/ADMIN
 * (según `HouseholdInvite.role`) del hogar del invite, marca `acceptedAt` e
 * inicia sesión. Revalida el token server-side otra vez (no confía en que el
 * cliente ya lo haya validado al renderizar la página).
 */
export async function acceptInviteAction(token: string, input: unknown): Promise<ActionResult> {
  const parsed = acceptInviteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const invite = await prisma.householdInvite.findUnique({ where: { token } });
  if (!invite) return { ok: false, error: "Esta invitación no existe" };
  if (invite.acceptedAt) return { ok: false, error: "Esta invitación ya fue utilizada" };
  if (invite.expiresAt.getTime() < Date.now()) {
    return { ok: false, error: "Esta invitación expiró" };
  }

  const existingUser = await prisma.user.findUnique({ where: { email: invite.email } });
  if (existingUser) {
    return { ok: false, error: "Ya existe una cuenta con ese email" };
  }

  const { name, password } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.$transaction([
    prisma.user.create({
      data: {
        householdId: invite.householdId,
        name,
        email: invite.email,
        passwordHash,
        role: invite.role,
        emailVerified: new Date(),
      },
    }),
    prisma.householdInvite.update({
      where: { id: invite.id },
      data: { acceptedAt: new Date() },
    }),
  ]);

  return signInSilently(invite.email, password);
}
