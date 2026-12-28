import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export type ItemsSummaryRow = {
  itemName: string;
  /** Ya formateado, p. ej. "$1.200.000"; `null` si el ítem no tiene monto. */
  amountLabel: string | null;
  /** Ya formateada, p. ej. "5 ene 2027". */
  dueDateLabel: string;
  /** "Vence en 3 días.", "Vence hoy.", "Vencido hace 2 días." */
  statusLabel: string;
  isOverdue: boolean;
};

export type ItemsSummaryGroup = {
  /** Slug de categoría (p. ej. "casa"); decide el color vía `CATEGORY_EMAIL_COLORS`.
   * Una categoría propia del admin (no una de las 4 de sistema) cae en el
   * esquema neutro, igual que en la app (ver `category-styles.ts`). */
  categoryKey: string;
  categoryLabel: string;
  rows: ItemsSummaryRow[];
};

export type ItemsSummaryEmailProps = {
  /** Nombre de la persona dueña de los ítems (a quien va dirigido el resumen). */
  memberName: string;
  householdName: string;
  groups: ItemsSummaryGroup[];
  itemsUrl: string;
};

/**
 * Colores de categoría convertidos a hex a partir de los mismos OKLCH del
 * sistema de diseño (`src/app/globals.css`, escalas `--color-{casa,
 * vehiculos,suscripciones,finanzas}-{100,300,700}`, modo claro) — un correo
 * no puede usar `oklch()` ni variables CSS, así que quedan fijos acá.
 * Mantener en sync a mano si esas escalas cambian en globals.css.
 */
const CATEGORY_EMAIL_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  casa: { bg: "#ffeae3", border: "#f5b19c", text: "#93320f" },
  vehiculos: { bg: "#e0f3ff", border: "#92ccf6", text: "#005c9b" },
  suscripciones: { bg: "#f4ecff", border: "#d1b7f1", text: "#693e93" },
  finanzas: { bg: "#e3f6e7", border: "#9bd4a9", text: "#006b2c" },
};
const FALLBACK_CATEGORY_COLOR = { bg: "#f1f0ee", border: "#d9d5cf", text: "#52483d" };

function getCategoryColor(key: string) {
  return CATEGORY_EMAIL_COLORS[key] ?? FALLBACK_CATEGORY_COLOR;
}

/**
 * Resumen a demanda (no automático) de TODOS los recordatorios pendientes de
 * una persona, agrupados por categoría con su color, disparado por el admin
 * desde `/household` ("Enviar resumen"). Mismo patrón visual que
 * `reminder-notification.tsx`/`household-invite.tsx`: estilos en línea,
 * paleta "Ember" aproximada a mano.
 */
export function ItemsSummaryEmail({ memberName, householdName, groups, itemsUrl }: ItemsSummaryEmailProps) {
  const totalCount = groups.reduce((sum, group) => sum + group.rows.length, 0);

  return (
    <Html>
      <Head />
      <Preview>{`Resumen de ${totalCount} recordatorio${totalCount === 1 ? "" : "s"} de ${memberName}`}</Preview>
      <Body style={{ backgroundColor: "#f5efe9", fontFamily: "Helvetica, Arial, sans-serif" }}>
        <Container
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "16px",
            margin: "32px auto",
            maxWidth: "560px",
            padding: "32px",
          }}
        >
          <Heading style={{ fontSize: "20px", color: "#2b1c12", margin: "0 0 4px" }}>
            HouseControl
          </Heading>
          <Text style={{ fontSize: "13px", color: "#a79a8d", margin: "0 0 20px" }}>
            {householdName}
          </Text>

          <Text style={{ fontSize: "17px", fontWeight: 700, color: "#2b1c12", margin: "0 0 4px" }}>
            Resumen de recordatorios de {memberName}
          </Text>
          <Text style={{ fontSize: "14px", color: "#5c4f44", margin: "0 0 24px" }}>
            {totalCount === 0
              ? "No tiene recordatorios pendientes en este momento."
              : `${totalCount} recordatorio${totalCount === 1 ? "" : "s"} pendiente${totalCount === 1 ? "" : "s"} en ${groups.length} categoría${groups.length === 1 ? "" : "s"}.`}
          </Text>

          {groups.map((group, groupIndex) => {
            const color = getCategoryColor(group.categoryKey);
            return (
              <Section key={group.categoryKey} style={{ margin: groupIndex === 0 ? "0 0 24px" : "24px 0" }}>
                <Section
                  style={{
                    backgroundColor: color.bg,
                    border: `1px solid ${color.border}`,
                    borderRadius: "8px",
                    padding: "6px 14px",
                    display: "inline-block",
                    margin: "0 0 12px",
                  }}
                >
                  <Text
                    style={{
                      fontSize: "13px",
                      fontWeight: 700,
                      color: color.text,
                      margin: 0,
                      textTransform: "uppercase",
                      letterSpacing: "0.02em",
                    }}
                  >
                    {group.categoryLabel} · {group.rows.length}
                  </Text>
                </Section>

                {group.rows.map((row, rowIndex) => {
                  const statusColor = row.isOverdue
                    ? { bg: "#fbe7e4", text: "#9a3412", border: "#f3b8ac" }
                    : { bg: "#fdeedc", text: "#92400e", border: "#f6cf9b" };
                  return (
                    <Section
                      key={`${row.itemName}-${rowIndex}`}
                      style={{
                        borderLeft: `3px solid ${color.border}`,
                        padding: "2px 0 2px 14px",
                        margin: "0 0 14px",
                      }}
                    >
                      <Text style={{ fontSize: "16px", fontWeight: 700, color: "#2b1c12", margin: "0 0 6px" }}>
                        {row.itemName}
                      </Text>
                      <Section
                        style={{
                          backgroundColor: statusColor.bg,
                          border: `1px solid ${statusColor.border}`,
                          borderRadius: "10px",
                          padding: "5px 10px",
                          display: "inline-block",
                          margin: "0 0 6px",
                        }}
                      >
                        <Text style={{ fontSize: "12px", fontWeight: 600, color: statusColor.text, margin: 0 }}>
                          {row.statusLabel}
                        </Text>
                      </Section>
                      <Text style={{ fontSize: "13px", color: "#5c4f44", lineHeight: "20px", margin: 0 }}>
                        Vence: <strong>{row.dueDateLabel}</strong>
                        {row.amountLabel && (
                          <>
                            {" · "}Monto: <strong>{row.amountLabel}</strong>
                          </>
                        )}
                      </Text>
                    </Section>
                  );
                })}

                {groupIndex < groups.length - 1 && (
                  <Hr style={{ borderColor: "#eee2d8", margin: "20px 0 0" }} />
                )}
              </Section>
            );
          })}

          <Section style={{ textAlign: "center", margin: "28px 0 0" }}>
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
              Ver en HouseControl
            </Button>
          </Section>

          <Text style={{ fontSize: "13px", color: "#7a6b5e", lineHeight: "20px", margin: "20px 0 0" }}>
            Recibes este correo porque un administrador de tu hogar pidió enviarte este resumen
            desde HouseControl.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default ItemsSummaryEmail;
