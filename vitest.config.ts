import path from "node:path";
// Carga `.env` (DATABASE_URL, etc.) ANTES de que cualquier módulo de test
// importe `@/lib/prisma`: a diferencia de Next.js, Vitest no carga `.env`
// automáticamente. Los workers (threads/forks) heredan `process.env` del
// proceso donde se evalúa este archivo de config.
import "dotenv/config";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/**
 * Config de Vitest para HouseControl.
 * - jsdom por defecto (hay algún componente/validación que podría tocar DOM),
 *   pero las pruebas de integración contra la BD real (tests/integration/**)
 *   fuerzan `// @vitest-environment node` en su propio archivo porque no
 *   necesitan DOM y así evitan el overhead de jsdom.
 * - Alias `@/*` idéntico al de `tsconfig.json` (`paths`), para que los tests
 *   puedan importar con el mismo path que usa el código de la app.
 * - `tests/e2e/**` queda excluido: esas specs las corre Playwright, no Vitest.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/unit/**/*.test.{ts,tsx}", "tests/integration/**/*.test.{ts,tsx}"],
    exclude: ["tests/e2e/**", "node_modules/**"],
    // Las pruebas de integración de due-reminders hacen varias idas y vueltas
    // reales a Postgres (create-db remoto); el timeout por defecto (5s) se
    // queda corto en una conexión fría.
    testTimeout: 20_000,
  },
});
