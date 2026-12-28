/**
 * Puente hacia `db-cli.ts` (que SÍ importa el cliente Prisma generado,
 * ejecutado siempre vía `tsx` en un proceso aparte — ver el comentario de
 * cabecera de ese archivo para el porqué). Este módulo es deliberadamente
 * "liviano": nunca importa `@prisma/client`/el cliente generado, así que el
 * transform de TypeScript de Playwright Test puede cargarlo sin problema.
 *
 * Todo dato que crean los specs de Playwright (hogares, usuarios, ítems,
 * invites) se limpia con `deleteHouseholdCascade` en su `afterAll`/`afterEach`
 * — nunca se toca a los 3 usuarios sembrados por `prisma/seed.ts` ni sus
 * ítems.
 */
import { execSync } from "node:child_process";
import path from "node:path";

// Deliberadamente NO se usa `import.meta.url`/`__dirname` para ubicar este
// archivo: el formato de módulo (CJS/ESM) que termina usando el transform de
// TypeScript de Playwright Test no es 100% predecible en este proyecto (ver
// cabecera de `db-cli.ts`), así que se evita cualquier API específica de un
// solo formato. Playwright siempre se invoca desde la raíz del repo
// (`npx playwright test`), así que `process.cwd()` es estable.
const PROJECT_ROOT = process.cwd();
const CLI_SCRIPT = path.resolve(PROJECT_ROOT, "tests/support/db-cli.ts");

export const QA_PASSWORD = "QaTest123!";

function runDbOp<T>(payload: Record<string, unknown>): T {
  // `execSync` (comando como un solo string, con el path entre comillas) en
  // vez de `execFileSync(..., { shell: true })`: con `shell: true` en
  // Windows, el array de argumentos NO se re-escapa de forma fiable para
  // `cmd.exe` — un path con espacios (como el de este propio repo, bajo
  // "proyectos personales") se partía en dos argumentos y `tsx` fallaba con
  // "Cannot find module ...\proyectos". Comillas explícitas alrededor del
  // path lo resuelven en Windows y en shells POSIX por igual.
  const output = execSync(`npx tsx "${CLI_SCRIPT}"`, {
    input: JSON.stringify(payload),
    cwd: PROJECT_ROOT,
    encoding: "utf-8",
    maxBuffer: 10 * 1024 * 1024,
  });
  const parsed = JSON.parse(output) as { ok: true; data: T } | { ok: false; error: string };
  if (!parsed.ok) {
    throw new Error(`db-cli op "${payload.op}" failed: ${parsed.error}`);
  }
  return parsed.data;
}

export type EphemeralHousehold = {
  householdId: string;
  householdName: string;
  adminId: string;
  adminEmail: string;
  password: string;
  categoryId: string;
};

export function createEphemeralHousehold(label: string): EphemeralHousehold {
  return runDbOp({ op: "createEphemeralHousehold", label });
}

export function deleteHouseholdCascade(householdId: string): void {
  runDbOp({ op: "deleteHouseholdCascade", householdId });
}

export function findUserByEmail(email: string): Record<string, unknown> | null {
  return runDbOp({ op: "findUserByEmail", email });
}

export function findCategories(householdId: string): Array<Record<string, unknown>> {
  return runDbOp({ op: "findCategories", householdId });
}

export function countHouseholdsByNameContains(search: string): number {
  return runDbOp({ op: "countHouseholdsByNameContains", search });
}

export function createReminderItem(data: Record<string, unknown>): Record<string, unknown> {
  return runDbOp({ op: "createReminderItem", data });
}

export function getReminderItem(id: string): Record<string, unknown> | null {
  return runDbOp({ op: "getReminderItem", id });
}

export function findItemByName(householdId: string, name: string): Record<string, unknown> | null {
  return runDbOp({ op: "findItemByName", householdId, name });
}

export function deleteItemByName(householdId: string, name: string): void {
  runDbOp({ op: "deleteItemByName", householdId, name });
}

export function updateReminderItem(id: string, data: Record<string, unknown>): Record<string, unknown> {
  return runDbOp({ op: "updateReminderItem", id, data });
}

export function createInvite(data: Record<string, unknown>): Record<string, unknown> {
  return runDbOp({ op: "createInvite", data });
}

export function findPendingInvite(householdId: string, email: string): Record<string, unknown> | null {
  return runDbOp({ op: "findPendingInvite", householdId, email });
}

export function getUser(id: string): Record<string, unknown> | null {
  return runDbOp({ op: "getUser", id });
}

export function getHouseholdMembers(householdId: string): Array<Record<string, unknown>> {
  return runDbOp({ op: "getHouseholdMembers", householdId });
}
