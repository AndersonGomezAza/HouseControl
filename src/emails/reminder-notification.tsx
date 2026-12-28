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

export type ReminderNotificationEmailProps = {
  itemName: string;
  categoryLabel: string;
  /** Ya formateada, p. ej. "5 ene 2027". */
  dueDateLabel: string;
  /** Ya formateado, p. ej. "$1.200.000"; `null` si el ítem no tiene monto. */
  amountLabel: string | null;
  /** "Vence en 3 días", "Vence hoy", "Vencido hace 2 días". */
  statusLabel: string;
  /** true cuando el ítem ya está vencido (cambia el color del badge). */
  isOverdue: boolean;
  itemsUrl: string;
};

/**
 * Plantilla de recordatorio de vencimiento (Resend + React Email). Mismo
 * patrón que `household-invite.tsx`: estilos en línea (un cliente de correo
 * no soporta variables CSS/OKLCH) con la paleta "Ember" de HouseControl
 * aproximada a mano (ver docs/design-system.md §2).
 */
export function ReminderNotificationEmail({
  itemName,
  categoryLabel,
  dueDateLabel,
  amountLabel,
  statusLabel,
  isOverdue,
  itemsUrl,
}: ReminderNotificationEmailProps) {
  const badgeColor = isOverdue
    ? { bg: "#fbe7e4", text: "#9a3412", border: "#f3b8ac" }
    : { bg: "#fdeedc", text: "#92400e", border: "#f6cf9b" };

  return (
    <Html>
      <Head />
      <Preview>
        {itemName} - {statusLabel}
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
          <Text style={{ fontSize: "13px", color: "#a79a8d", margin: "0 0 4px", textTransform: "uppercase" }}>
            {categoryLabel}
          </Text>
          <Text style={{ fontSize: "18px", fontWeight: 700, color: "#2b1c12", margin: "0 0 12px" }}>
            {itemName}
          </Text>

          <Section
            style={{
              backgroundColor: badgeColor.bg,
              border: `1px solid ${badgeColor.border}`,
              borderRadius: "10px",
              padding: "6px 12px",
              display: "inline-block",
              margin: "0 0 20px",
            }}
          >
            <Text style={{ fontSize: "13px", fontWeight: 600, color: badgeColor.text, margin: 0 }}>
              {statusLabel}
            </Text>
          </Section>

          <Text style={{ fontSize: "15px", color: "#2b1c12", lineHeight: "22px", margin: "0 0 4px" }}>
            Fecha de vencimiento: <strong>{dueDateLabel}</strong>
          </Text>
          {amountLabel && (
            <Text style={{ fontSize: "15px", color: "#2b1c12", lineHeight: "22px", margin: "0 0 4px" }}>
              Monto: <strong>{amountLabel}</strong>
            </Text>
          )}

          <Section style={{ textAlign: "center", margin: "28px 0" }}>
            <Button
              href={itemsUrl}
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
              Ver mis recordatorios
            </Button>
          </Section>

          <Text style={{ fontSize: "13px", color: "#7a6b5e", lineHeight: "20px" }}>
            Recibes este correo porque configuraste un aviso para este recordatorio en
            HouseControl. Marca el ítem como pagado desde la app para dejar de recibir avisos
            de este ciclo.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default ReminderNotificationEmail;
