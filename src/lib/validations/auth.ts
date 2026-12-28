/**
 * Esquemas zod de autenticación/hogar, compartidos entre el provider
 * Credentials (`src/lib/auth.ts`) y los Server Actions de registro/invitación
 * (`src/app/actions/auth.ts`, `src/app/actions/household.ts`).
 */
import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().min(1, "El email es obligatorio").email("Ingresa un email válido"),
  password: z.string().min(1, "La contraseña es obligatoria"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Mínimo 2 caracteres").max(80),
  householdName: z.string().trim().min(2, "Mínimo 2 caracteres").max(80),
  email: z.string().trim().min(1, "El email es obligatorio").email("Ingresa un email válido"),
  password: z.string().min(8, "Mínimo 8 caracteres").max(72),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const acceptInviteSchema = z.object({
  name: z.string().trim().min(2, "Mínimo 2 caracteres").max(80),
  password: z.string().min(8, "Mínimo 8 caracteres").max(72),
});

export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;

export const inviteMemberSchema = z.object({
  email: z.string().trim().min(1, "El email es obligatorio").email("Ingresa un email válido"),
  role: z.enum(["ADMIN", "MEMBER"]),
});

export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
