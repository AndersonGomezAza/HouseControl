import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AcceptInviteForm } from "@/components/auth/accept-invite-form";
import { validateInviteToken } from "@/lib/data/invites";

export const metadata: Metadata = { title: "Aceptar invitación" };

type InvitePageProps = {
  params: Promise<{ token: string }>;
};

const STATUS_COPY: Record<"invalid" | "expired" | "accepted", { title: string; description: string }> = {
  invalid: {
    title: "Este enlace de invitación no es válido",
    description: "Revisa que copiaste el enlace completo, o pide al administrador de tu hogar que te invite de nuevo.",
  },
  expired: {
    title: "Esta invitación expiró",
    description: "Las invitaciones duran 7 días. Pide al administrador de tu hogar que te envíe una nueva.",
  },
  accepted: {
    title: "Esta invitación ya fue utilizada",
    description: "Si ya tienes cuenta, inicia sesión directamente.",
  },
};

/**
 * Lee el token (dinámico, vía `params`) y valida contra la base de datos —
 * ambos motivos sacan este segmento del prerender estático bajo
 * `cacheComponents: true` (PROYECTO.md §3.3.8), de ahí el `<Suspense>` en
 * `InvitePage` de abajo (mismo patrón que dashboard/items/household).
 */
async function DynamicInvite({ params }: InvitePageProps) {
  const { token } = await params;
  const validation = await validateInviteToken(token);

  if (validation.status !== "valid") {
    const copy = STATUS_COPY[validation.status];
    return (
      <AuthShell
        eyebrow="Invitación a un hogar"
        title={copy.title}
        description={copy.description}
        footer={
          <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Ir a iniciar sesión
          </Link>
        }
      >
        <div />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="Te invitaron a un hogar"
      title={`Únete a ${validation.householdName}`}
      description="Crea tu contraseña para empezar a ver y gestionar tus propios recordatorios."
      footer={
        <>
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Inicia sesión
          </Link>
        </>
      }
    >
      <AcceptInviteForm token={token} email={validation.email} />
    </AuthShell>
  );
}

function InviteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
    </div>
  );
}

export default function InvitePage(props: InvitePageProps) {
  return (
    <Suspense fallback={<InviteFallback />}>
      <DynamicInvite {...props} />
    </Suspense>
  );
}
