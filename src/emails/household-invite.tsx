import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export type HouseholdInviteEmailProps = {
  householdName: string;
  inviterName: string;
  inviteUrl: string;
};

/**
 * Plantilla de invitación a un hogar (Resend + React Email). Estilos en
 * línea (requisito de email HTML, no puede leer `globals.css`); colores
 * aproximados a la paleta "Ember" de HouseControl (ver docs/design-system.md
 * §2) a mano, ya que un cliente de correo no soporta variables CSS/OKLCH.
 */
export function HouseholdInviteEmail({
  householdName,
  inviterName,
  inviteUrl,
}: HouseholdInviteEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>
        {inviterName} te invitó a {householdName} en HouseControl
      </Preview>
      <Body style={{ backgroundColor: "#f5efe9", fontFamily: "Helvetica, Arial, sans-serif" }}>
        <Container
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "16px",
            margin: "32px auto",
            maxWidth: "480px",
            padding: "32px",
          }}
        >
          <Heading style={{ fontSize: "20px", color: "#2b1c12", margin: "0 0 16px" }}>
            HouseControl
          </Heading>
          <Text style={{ fontSize: "16px", color: "#2b1c12", lineHeight: "24px" }}>
            <strong>{inviterName}</strong> te invitó a unirte a{" "}
            <strong>{householdName}</strong> para gestionar juntos los vencimientos del hogar:
            casa, vehículos, suscripciones y finanzas, con recordatorios automáticos.
          </Text>
          <Section style={{ textAlign: "center", margin: "28px 0" }}>
            <Button
              href={inviteUrl}
              style={{
                backgroundColor: "#b4530f",
                borderRadius: "10px",
                color: "#ffffff",
                fontSize: "15px",
                fontWeight: 600,
                padding: "12px 28px",
                textDecoration: "none",
              }}
            >
              Aceptar invitación
            </Button>
          </Section>
          <Text style={{ fontSize: "13px", color: "#7a6b5e", lineHeight: "20px" }}>
            Este enlace expira en 7 días. Si no esperabas esta invitación, puedes ignorar
            este correo sin problema.
          </Text>
          <Text style={{ fontSize: "12px", color: "#a79a8d", wordBreak: "break-all" }}>
            {inviteUrl}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default HouseholdInviteEmail;
