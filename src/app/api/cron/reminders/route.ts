/**
 * Endpoint de cron diario de notificaciones (Vercel Cron, ver `vercel.json`).
 * Protegido con `CRON_SECRET`: Vercel Cron envía automáticamente el header
 * `Authorization: Bearer <CRON_SECRET>` cuando esa variable está configurada
 * en el proyecto (Project Settings → Environment Variables); acá se verifica
 * contra la misma variable en el servidor y se responde 401 si no coincide
 * (o si `CRON_SECRET` no está configurado, para no dejar el endpoint abierto
 * por accidente en un entorno mal configurado).
 *
 * `GET` (no `POST`) porque así es como Vercel Cron invoca el path configurado
 * en `vercel.json`.
 *
 * Prueba manual (ver PROYECTO.md §6):
 *   curl -i http://localhost:3000/api/cron/reminders \
 *     -H "Authorization: Bearer <CRON_SECRET del .env>"
 */
import { NextResponse } from "next/server";
import { processDueReminders } from "@/lib/notifications/due-reminders";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const summary = await processDueReminders();
    console.log(
      `[cron/reminders] Revisados: ${summary.checkedItems} ítem(s) en ventana de aviso. ` +
        `Enviados: ${summary.totals.sent}, ya logueados: ${summary.totals["already-logged"]}, ` +
        `fallidos: ${summary.totals.failed}.`,
    );
    return NextResponse.json(summary);
  } catch (error) {
    console.error("[cron/reminders] Error inesperado procesando recordatorios:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error desconocido" },
      { status: 500 },
    );
  }
}
