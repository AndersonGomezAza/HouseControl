import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const BASE_URL = `http://localhost:${PORT}`;

/**
 * Config de Playwright para HouseControl.
 *
 * - `webServer` levanta `npm run dev` si no hay nada ya sirviendo en el
 *   puerto 3000 (`reuseExistingServer`); si el usuario ya tiene `npm run dev`
 *   corriendo, Playwright lo reutiliza en vez de levantar un segundo proceso.
 * - `workers: 1` / `fullyParallel: false`: las specs comparten la MISMA base
 *   de datos real de desarrollo (`DATABASE_URL`) y, en varios casos, también
 *   usuarios/hogares efímeros creados en `beforeAll`/`afterAll` vía Prisma —
 *   correr specs en paralelo arriesgaría condiciones de carrera al leer/
 *   limpiar esos datos. El dashboard/items/household sembrados (Anderson/
 *   Laura/Carlos) nunca se modifican, pero igual se prefiere serialidad.
 * - No se usa `storageState` global: cada spec hace login real (Auth.js
 *   Credentials) con la persona que necesita (sembrada o efímera), porque los
 *   distintos casos requieren roles/usuarios distintos y algunos mutan datos
 *   de sesión (aceptar invitación, cambiar de rol).
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
