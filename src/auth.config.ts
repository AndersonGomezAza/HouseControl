import type { NextAuthConfig } from "next-auth";

/**
 * Config "edge-safe" de Auth.js v5: sin adapter de Prisma ni proveedores
 * (esos solo viven en `src/lib/auth.ts`, que corre en Node por el hash
 * bcrypt y las queries de Prisma). `src/middleware.ts` importa SOLO este
 * archivo para poder decidir redirecciones sin cargar Prisma/bcrypt en el
 * runtime del middleware — patrón recomendado por la documentación de
 * Auth.js v5 para Next.js Middleware.
 */
const PROTECTED_PREFIXES = ["/dashboard", "/items", "/household"];
const AUTH_ONLY_PREFIXES = ["/login", "/register"];

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = Boolean(auth?.user);
      const { pathname } = request.nextUrl;

      const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
      const isAuthOnly = AUTH_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix));

      if (isProtected) {
        return isLoggedIn;
      }
      if (isAuthOnly && isLoggedIn) {
        return Response.redirect(new URL("/dashboard", request.url));
      }
      return true;
    },
  },
} satisfies NextAuthConfig;
