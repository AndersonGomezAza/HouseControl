import { Resend } from "resend";
import type { ReactElement } from "react";

// Wrapper generico de envio de email (Resend). No contiene plantillas ni
// logica de negocio - eso vive en src/emails/*.tsx (React Email) y en quien
// llame a sendEmail (p. ej. la invitacion de un miembro del hogar, o el cron
// de recordatorios en src/lib/notifications/).
//
// Si RESEND_API_KEY no esta configurado (desarrollo sin cuenta creada aun),
// sendEmail no lanza: registra el intento en consola y retorna ok:false para
// que el llamador decida como manejarlo (reintentar, loguear, etc.).

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  react: ReactElement;
};

export type SendEmailResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export async function sendEmail({ to, subject, react }: SendEmailInput): Promise<SendEmailResult> {
  if (!resend) {
    console.warn(
      `[mail] RESEND_API_KEY no configurado; se omite el envio a ${Array.isArray(to) ? to.join(", ") : to} (asunto: "${subject}").`,
    );
    return { ok: false, error: "RESEND_API_KEY no configurado" };
  }

  const from = process.env.EMAIL_FROM ?? "HouseControl <onboarding@resend.dev>";

  const { data, error } = await resend.emails.send({ from, to, subject, react });

  if (error) {
    console.error("[mail] Error enviando email con Resend:", error);
    return { ok: false, error: error.message ?? "Error desconocido de Resend" };
  }

  return { ok: true, id: data?.id ?? "" };
}
