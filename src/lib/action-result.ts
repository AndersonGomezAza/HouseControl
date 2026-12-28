/**
 * Tipo de retorno común de los Server Actions (`src/app/actions/*.ts`).
 * Vive fuera de cualquier archivo `"use server"` a propósito: esos archivos
 * solo pueden exportar funciones async (regla de Next.js), así que el tipo
 * compartido necesita su propio módulo.
 */
export type ActionResult = { ok: true } | { ok: false; error: string };
