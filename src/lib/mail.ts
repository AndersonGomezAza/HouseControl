import nodemailer from "nodemailer";
import { render } from "@react-email/render";
import type { ReactElement } from "react";

// Wrapper generico de envio de email (SMTP de Gmail via nodemailer). No
// contiene plantillas ni logica de negocio - eso vive en src/emails/*.tsx
// (React Email) y en quien llame a sendEmail (p. ej. la invitacion de un
// miembro del hogar, o el cron de recordatorios en src/lib/notifications/).
//
// Se usa Gmail en vez de Resend porque el usuario no tiene un dominio propio
// para verificar en Resend (sin dominio verificado, Resend solo deja enviar
// a la propia cuenta del remitente). Gmail no tiene esa restriccion: basta
// una cuenta + una "contrasena de aplicacion" (no la clave real de Google).
//
// Si GMAIL_USER/GMAIL_APP_PASSWORD no estan configurados (desarrollo sin
// credenciales aun), sendEmail no lanza: registra el intento en consola y
// retorna ok:false para que el llamador decida como manejarlo.

const gmailUser = process.env.GMAIL_USER;
const gmailAppPassword = process.env.GMAIL_APP_PASSWORD;

const transporter =
  gmailUser && gmailAppPassword
    ? nodemailer.createTransport({
        service: "gmail",
        auth: { user: gmailUser, pass: gmailAppPassword.replace(/\s+/g, "") },
      })
    : null;

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  react: ReactElement;
};

export type SendEmailResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export async function sendEmail({ to, subject, react }: SendEmailInput): Promise<SendEmailResult> {
  if (!transporter) {
    console.warn(
      `[mail] GMAIL_USER/GMAIL_APP_PASSWORD no configurados; se omite el envio a ${Array.isArray(to) ? to.join(", ") : to} (asunto: "${subject}").`,
    );
    return { ok: false, error: "GMAIL_USER/GMAIL_APP_PASSWORD no configurados" };
  }

  const from = process.env.EMAIL_FROM ?? `HouseControl <${gmailUser}>`;
  const html = await render(react);

  try {
    const info = await transporter.sendMail({ from, to, subject, html });
    return { ok: true, id: info.messageId ?? "" };
  } catch (error) {
    console.error("[mail] Error enviando email con Gmail SMTP:", error);
    const message = error instanceof Error ? error.message : "Error desconocido de Gmail SMTP";
    return { ok: false, error: message };
  }
}
