/**
 * Protege `(app)` (`/dashboard`, `/items`, `/household`) redirigiendo a
 * `/login` sin sesión, y redirige `/login`/`/register` a `/dashboard` si ya
 * hay sesión (lógica en el callback `authorized` de `src/auth.config.ts`).
 * Convención de Next.js 16: este archivo reemplaza al antiguo
 * `middleware.ts` ("proxy", ver next.config.ts/aviso de build).
 *
 * Importa `authConfig` (sin adapter de Prisma ni bcrypt) en vez de
 * `src/lib/auth.ts` a propósito: ese archivo solo tiene lo necesario para
 * decodificar el JWT de sesión, así el proxy no arrastra Prisma/bcrypt a un
 * runtime que no los necesita (patrón recomendado por Auth.js v5, válido
 * igual aunque "proxy" corra siempre en Node.js).
 */
import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

const { auth: proxy } = NextAuth(authConfig);

export default proxy;

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
