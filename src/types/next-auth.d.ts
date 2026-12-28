/**
 * Aumenta los tipos de Auth.js v5 para incluir los campos propios de
 * HouseControl (`role`, `householdId`) en `Session.user`, `User` y el JWT.
 * Necesario porque el adapter de Prisma no conoce estos campos por defecto
 * (ver `src/lib/auth.ts`, callbacks `jwt`/`session`).
 */
import type { Role } from "@/generated/prisma/enums";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      householdId: string;
    } & DefaultSession["user"];
  }

  interface User {
    id?: string;
    role: Role;
    householdId: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    householdId: string;
  }
}

// `next-auth/jwt` solo re-exporta `@auth/core/jwt` (`export * from ...`); la
// resolución de tipos de `src/lib/auth.ts` (callback `session`) termina
// apuntando al `JWT` declarado ahí, así que se aumenta también ese módulo
// directamente para que `token.id`/`token.role`/`token.householdId` no caigan
// en el índice `Record<string, unknown>` de la interfaz base.
declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
    householdId: string;
  }
}

export {};
