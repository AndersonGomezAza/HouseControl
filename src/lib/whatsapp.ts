/**
 * Cliente de WhatsApp Cloud API oficial de Meta (sin SDK de terceros, decisión
 * explícita del usuario — ver PROYECTO.md §3.3 punto 6). Mismo patrón de
 * "fallar en silencio si faltan credenciales" que `src/lib/mail.ts` con
 * `GMAIL_USER`/`GMAIL_APP_PASSWORD`: en este entorno de desarrollo el usuario aún no ha hecho
 * la verificación de Meta Business, así que `WHATSAPP_CLOUD_API_TOKEN` y
 * `WHATSAPP_PHONE_NUMBER_ID` están vacíos — la función debe registrar un log
 * claro y devolver `{ ok: false }` sin lanzar, para no romper el cron.
 *
 * Nota de nombres de variables: el `.env.example` de este proyecto ya traía
 * `WHATSAPP_CLOUD_API_TOKEN` (documentado también en PROYECTO.md §7) en vez de
 * `WHATSAPP_TOKEN`; se mantiene ese nombre por consistencia con lo ya escrito
 * en vez de duplicar la variable con otro nombre.
 *
 * ============================================================================
 * PLANTILLA (HSM) QUE EL USUARIO DEBE CREAR Y APROBAR EN META BUSINESS MANAGER
 * ============================================================================
 * Para que `sendWhatsAppReminder` funcione en producción, hay que crear la
 * plantilla en business.facebook.com → WhatsApp Manager → Administrar
 * plantillas de mensajes:
 *
 *   - Nombre exacto:  el valor de `WHATSAPP_TEMPLATE_NAME` (por defecto
 *     "recordatorio_vencimiento"). Si se cambia el nombre en Meta, hay que
 *     actualizar la variable de entorno para que coincida.
 *   - Categoría:      "Utility" (recordatorio transaccional, no marketing;
 *     categorías de marketing tienen ventanas de envío más restrictivas y
 *     Meta puede rechazar/journeyar distinto el aviso).
 *   - Idioma:         Español (CO) → código `es_CO`, igual al que este
 *     cliente envía en `"language": { "code": "es_CO" }`. Si se aprueba en
 *     otro idioma (p. ej. "es" genérico) hay que ajustar `TEMPLATE_LANGUAGE`
 *     más abajo para que coincida EXACTO con lo aprobado.
 *   - Cuerpo sugerido (4 variables posicionales {{1}}..{{4}}, en este orden
 *     exacto porque así se arma el array `components[0].parameters`):
 *
 *       "Hola! Tu recordatorio *{{1}}* vence el {{2}}{{3}}. {{4}}
 *        Revisa el detalle en HouseControl."
 *
 *     Variables, en el orden en que `sendWhatsAppReminder` las envía:
 *       {{1}} nombre del ítem                   ej. "Arriendo apartamento"
 *       {{2}} fecha de vencimiento (d MMM yyyy)  ej. "5 ene 2027"
 *       {{3}} monto, con " por " de prefijo, o cadena vacía si no aplica
 *                                                ej. " por $1.200.000" / ""
 *       {{4}} días restantes o vencido           ej. "Vence en 3 días." /
 *                                                     "Vencido hace 2 días."
 *
 *   Meta exige que la cantidad de parámetros enviados coincida EXACTO con la
 *   cantidad de variables `{{n}}` de la plantilla aprobada — si el usuario
 *   cambia el texto/orden en Meta Business, hay que reflejarlo también acá
 *   (en `sendWhatsAppReminder`) y no solo en Meta.
 */

const GRAPH_API_VERSION = "v21.0";
const TEMPLATE_LANGUAGE = "es_CO";
const FETCH_TIMEOUT_MS = 10_000;

export type SendWhatsAppTemplateInput = {
  /** Número del destinatario, cualquier formato razonable (se normaliza a
   * solo dígitos con indicativo de país, formato que exige la Graph API). */
  to: string;
  /** Parámetros posicionales del componente "body" de la plantilla, en el
   * orden exacto en que están declarados sus `{{n}}` en Meta Business. */
  bodyParams: string[];
};

export type SendWhatsAppResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

/** "+57 300 123 4567" → "573001234567" (lo que espera la Graph API en "to"). */
function normalizePhoneNumber(phone: string): string {
  return phone.replace(/\D/g, "");
}

/**
 * Envía un mensaje de plantilla (HSM) vía WhatsApp Cloud API. Es el cliente
 * de bajo nivel; `sendWhatsAppReminder` abajo arma los `bodyParams` para el
 * caso de uso de recordatorios de vencimiento.
 */
export async function sendWhatsAppTemplate({
  to,
  bodyParams,
}: SendWhatsAppTemplateInput): Promise<SendWhatsAppResult> {
  const token = process.env.WHATSAPP_CLOUD_API_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME || "recordatorio_vencimiento";

  if (!token || !phoneNumberId) {
    console.warn(
      `[whatsapp] WHATSAPP_CLOUD_API_TOKEN o WHATSAPP_PHONE_NUMBER_ID no configurados; ` +
        `se omite el envío a ${to} (plantilla "${templateName}"). Pendiente de verificación ` +
        `de Meta Business — ver comentario de cabecera de src/lib/whatsapp.ts y PROYECTO.md §7.`,
    );
    return { ok: false, error: "WhatsApp Cloud API no configurado (faltan credenciales de Meta)" };
  }

  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`;
  const body = {
    messaging_product: "whatsapp",
    to: normalizePhoneNumber(to),
    type: "template",
    template: {
      name: templateName,
      language: { code: TEMPLATE_LANGUAGE },
      components: [
        {
          type: "body",
          parameters: bodyParams.map((text) => ({ type: "text", text })),
        },
      ],
    },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as
      | { messages?: Array<{ id: string }>; error?: { message?: string } }
      | null;

    if (!response.ok) {
      const message = data?.error?.message ?? `HTTP ${response.status}`;
      console.error(`[whatsapp] Error enviando plantilla "${templateName}" a ${to}:`, message);
      return { ok: false, error: message };
    }

    const id = data?.messages?.[0]?.id ?? "";
    return { ok: true, id };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    console.error(`[whatsapp] Fallo de red enviando plantilla "${templateName}" a ${to}:`, message);
    return { ok: false, error: message };
  } finally {
    clearTimeout(timeout);
  }
}

export type SendWhatsAppReminderInput = {
  to: string;
  itemName: string;
  dueDateLabel: string;
  /** Ya formateado, p. ej. "$1.200.000"; `null` si el ítem no tiene monto. */
  amountLabel: string | null;
  /** "Vence en 3 días." / "Vence hoy." / "Vencido hace 2 días." */
  statusLabel: string;
};

/** Arma los parámetros posicionales del recordatorio y llama a la plantilla
 * documentada en la cabecera de este archivo. */
export async function sendWhatsAppReminder({
  to,
  itemName,
  dueDateLabel,
  amountLabel,
  statusLabel,
}: SendWhatsAppReminderInput): Promise<SendWhatsAppResult> {
  return sendWhatsAppTemplate({
    to,
    bodyParams: [itemName, dueDateLabel, amountLabel ? ` por ${amountLabel}` : "", statusLabel],
  });
}
