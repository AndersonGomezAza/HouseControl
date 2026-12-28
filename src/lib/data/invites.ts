import { prisma } from "@/lib/prisma";

export type InviteValidation =
  | { status: "valid"; email: string; householdName: string }
  | { status: "invalid" }
  | { status: "expired" }
  | { status: "accepted" };

/** Valida un token de `/invite/[token]` sin exponer el hogar/email salvo que
 * el token sea válido (404-like: no distingue "no existe" de otros estados
 * ante un atacante que solo ve `status: "invalid"`). */
export async function validateInviteToken(token: string): Promise<InviteValidation> {
  const invite = await prisma.householdInvite.findUnique({
    where: { token },
    include: { household: true },
  });
  if (!invite) return { status: "invalid" };
  if (invite.acceptedAt) return { status: "accepted" };
  if (invite.expiresAt.getTime() < Date.now()) return { status: "expired" };
  return { status: "valid", email: invite.email, householdName: invite.household.name };
}
