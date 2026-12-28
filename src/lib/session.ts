/**
 * Helpers de sesión para Server Components/Server Actions: envuelven `auth()`
 * y lanzan un error claro si no hay sesión (o si no es ADMIN), en vez de que
 * cada acción repita el mismo chequeo. El middleware (`src/middleware.ts`) ya
 * bloquea el acceso sin sesión a `(app)/*`, así que estos helpers son una
 * segunda capa (los Server Actions no pasan por el middleware de rutas).
 */
import { auth } from "@/lib/auth";
import type { ScopedUser } from "@/lib/scoped-queries";

export type SessionUser = ScopedUser & { name: string | null; email: string | null };

export async function requireUser(): Promise<SessionUser> {
  const session = await auth();
  if (!session?.user) {
    throw new Error("No autenticado");
  }
  return {
    id: session.user.id,
    householdId: session.user.householdId,
    role: session.user.role,
    name: session.user.name ?? null,
    email: session.user.email ?? null,
  };
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") {
    throw new Error("Solo un administrador del hogar puede realizar esta acción");
  }
  return user;
}
