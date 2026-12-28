# HouseControl

Carpeta: `C:\Users\Anderson\Desktop\TRABAJO\proyectos personales\HouseControl`
Proyecto personal de Anderson (no relacionado con WOM Colombia). Greenfield, sin git aún.

## 1. Objetivo y alcance

App full-stack para que las personas de un hogar controlen **todos los vencimientos de su
vida cotidiana** (casa, vehículos, suscripciones, finanzas personales) y reciban recordatorios
automáticos por **email y WhatsApp** a la persona dueña de cada ítem, con anticipación
configurable. Multi-usuario real: un hogar tiene un admin y miembros; cada quien ve y
gestiona lo suyo, el admin ve y gestiona todo el hogar.

### Dentro del alcance del MVP
- Registro/login multi-usuario con roles `ADMIN` / `MEMBER` (Auth.js v5, credenciales).
- Un hogar (`Household`) por cuenta admin; el admin invita miembros por email.
- Categorías de recordatorio **extensibles sin tocar código** (el admin agrega categorías
  propias desde la UI); se siembran 4 por defecto: Casa, Vehículos, Suscripciones/Vida
  cotidiana, Finanzas personales.
- CRUD de ítems de recordatorio: nombre, categoría, monto (opcional), fecha de vencimiento,
  recurrencia (única vez / mensual / anual / personalizada en días), días de anticipación,
  canal preferido (email / WhatsApp / ambos), estado (pendiente/pagado/vencido), dueño.
- Dashboard con resumen visual (conteo por categoría, línea de tiempo de próximos
  vencimientos).
- Notificación automática diaria (Vercel Cron) por **email (Resend, funcional desde el
  día 1)** y **WhatsApp (Meta Cloud API oficial, código completo pero requiere pasos
  manuales de Meta Business para activarse)**, con idempotencia (no reenviar el mismo
  aviso dos veces).
- Modo oscuro real, diseño con paleta e identidad propia, microinteracciones, estados
  vacíos diseñados (requisito explícito del usuario, no es un CRUD plano).
- Pruebas: Vitest (unit) + Playwright (e2e).
- Todo listo para desplegar en Vercel (variables documentadas, `vercel.json` con el cron),
  pero **sin ejecutar el despliegue ni crear cuentas reales**.

### Explícitamente fuera de alcance (MVP)
- Multi-hogar por usuario (un usuario pertenece a un solo hogar).
- Adjuntar comprobantes/facturas a un ítem.
- Notificaciones push nativas o app móvil (solo web responsive).
- Pasarela de pagos (la app recuerda vencimientos, no paga nada).
- Internacionalización (se construye en español, moneda por defecto COP).
- Crear cuentas reales de Neon/Vercel Postgres/Resend/Meta Business, y cualquier
  commit/push/merge/despliegue: son pasos manuales del usuario (ver sección 7).

## 2. Stack (decidido con el usuario, no renegociable)

- Next.js 16 (App Router, TypeScript, `src/`), React 19.
- Prisma 7 + `@prisma/adapter-pg` + `pg`, `prisma7.config.ts`, schema en
  `prisma/schema.prisma`, migraciones en `prisma/migrations/`, seed en `prisma/seed.ts` (tsx).
- Postgres: Neon o Vercel Postgres Marketplace en producción (`DATABASE_URL` parametrizado);
  en desarrollo local, `npx create-db` (base gratis instantánea, igual que AnderCVCom).
- Tailwind v4 (CSS-first, sin `tailwind.config.js`) + shadcn/ui sobre `radix-ui`,
  `class-variance-authority`, `tailwind-merge`, `tw-animate-css`, `next-themes`, `sonner`,
  `framer-motion`, `react-hook-form` + `zod` + `@hookform/resolvers`, `lucide-react`,
  `date-fns`.
- Auth.js v5 (`next-auth@beta`) + `@auth/prisma-adapter`, proveedor Credentials
  (email + password con `bcryptjs`), sesión JWT, roles `ADMIN`/`MEMBER`.
- Notificaciones: `resend` + `@react-email/components` (email), cliente propio de WhatsApp
  Cloud API (fetch a `graph.facebook.com`, sin SDK de terceros no oficiales).
- Vitest + Testing Library + jsdom (unit), `@playwright/test` (e2e), ESLint (ya configurado
  por `create-next-app`).
- Despliegue previsto en Vercel (Cron Jobs para el job diario).

## 3. Arquitectura

### 3.1 Componentes
```
Next.js App Router (Vercel)
├─ Server Components / Server Actions  → leen/escriben Postgres vía Prisma
├─ Route Handlers (src/app/api/)
│   ├─ /api/auth/[...nextauth]         → Auth.js
│   └─ /api/cron/reminders              → disparado por Vercel Cron (diario)
├─ src/lib/
│   ├─ prisma.ts                       → cliente Prisma (adapter-pg), singleton
│   ├─ mail.ts                         → wrapper generico de envio (Resend)
│   ├─ auth.ts                         → config de Auth.js v5
│   ├─ recurrence.ts                   → cálculo de próxima fecha de vencimiento
│   ├─ scoped-queries.ts               → helper de autorización (admin ve todo el
│   │                                     hogar, miembro solo lo suyo)
│   ├─ validations/*.ts                → esquemas zod por dominio
│   └─ notifications/
│       ├─ whatsapp.ts                 → cliente Meta Cloud API
│       └─ scheduler.ts                → lógica diaria: qué avisar y a quién
├─ src/emails/*.tsx                    → plantillas React Email
└─ Postgres (Neon/Vercel Postgres)     → multi-tenant por householdId (sin RLS)
```

### 3.2 Modelo de datos (Prisma) - diseño acordado para `database-engineer`

```prisma
enum Role            { ADMIN MEMBER }
enum RecurrenceType  { NONE MONTHLY YEARLY CUSTOM_DAYS }
enum NotifyChannel   { EMAIL WHATSAPP BOTH }
enum ItemStatus      { PENDING PAID OVERDUE }
enum SentChannel     { EMAIL WHATSAPP }
enum NotificationStatus { SENT FAILED }

model Household {
  id         String   @id @default(cuid())
  name       String
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
  users       User[]
  categories  Category[]
  items       ReminderItem[]
  invites     HouseholdInvite[]
}

/// Modelos estandar de Auth.js (@auth/prisma-adapter): Account, Session,
/// VerificationToken - usar exactamente el shape que exige el adapter.
model User {
  id            String    @id @default(cuid())
  householdId   String
  household     Household @relation(fields: [householdId], references: [id], onDelete: Cascade)
  name          String
  email         String    @unique
  emailVerified DateTime?
  passwordHash  String
  phone         String    @default("")   // WhatsApp, formato E.164 (+57...)
  role          Role      @default(MEMBER)
  image         String?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  accounts          Account[]
  sessions          Session[]
  ownedItems        ReminderItem[]     @relation("ItemOwner")
  notificationLogs  NotificationLog[]
  @@index([householdId])
}

model Category {
  id          String   @id @default(cuid())
  householdId String
  household   Household @relation(fields: [householdId], references: [id], onDelete: Cascade)
  key         String   // slug, p.ej. "casa", "vehiculos"
  label       String   // p.ej. "Casa"
  icon        String   @default("home")   // nombre de icono lucide-react
  color       String   @default("")       // token/hex de color de marca
  isSystem    Boolean  @default(false)    // true = una de las 4 sembradas por defecto
  order       Int      @default(0)
  createdAt   DateTime @default(now())
  items       ReminderItem[]
  @@unique([householdId, key])
}

model ReminderItem {
  id                     String          @id @default(cuid())
  householdId            String
  household              Household       @relation(fields: [householdId], references: [id], onDelete: Cascade)
  ownerId                String
  owner                  User            @relation("ItemOwner", fields: [ownerId], references: [id])
  categoryId             String
  category               Category        @relation(fields: [categoryId], references: [id])
  name                   String
  notes                  String?         @db.Text
  amount                 Decimal?        @db.Decimal(12, 2)
  currency               String          @default("COP")
  dueDate                DateTime
  recurrence             RecurrenceType  @default(NONE)
  recurrenceIntervalDays Int?            // solo si recurrence = CUSTOM_DAYS
  // Ya no es configurable por ítem: todo ítem avisa en 3 hitos fijos antes
  // del vencimiento (7, 3 y 1 día) — ver src/lib/notifications/due-reminders.ts.
  notifyChannel          NotifyChannel   @default(BOTH)
  status                 ItemStatus      @default(PENDING)
  paidAt                 DateTime?
  createdAt              DateTime        @default(now())
  updatedAt              DateTime        @updatedAt
  notificationLogs       NotificationLog[]
  @@index([householdId])
  @@index([ownerId])
  @@index([dueDate])
}

/// Clave de idempotencia: (reminderItemId, channel, scheduledFor) único.
/// scheduledFor = el dueDate vigente en el momento del aviso (cada ciclo de
/// un recurrente genera su propia fila al avanzar dueDate).
model NotificationLog {
  id               String             @id @default(cuid())
  reminderItemId   String
  reminderItem     ReminderItem       @relation(fields: [reminderItemId], references: [id], onDelete: Cascade)
  userId           String
  user             User               @relation(fields: [userId], references: [id])
  channel          SentChannel
  scheduledFor     DateTime
  sentAt           DateTime           @default(now())
  status           NotificationStatus @default(SENT)
  providerMessageId String?
  error            String?            @db.Text
  @@unique([reminderItemId, channel, scheduledFor])
  @@index([userId])
}

/// Invitación de un miembro nuevo al hogar (independiente del VerificationToken
/// de Auth.js, porque necesita cargar householdId + role + expiración).
model HouseholdInvite {
  id          String    @id @default(cuid())
  householdId String
  household   Household @relation(fields: [householdId], references: [id], onDelete: Cascade)
  email       String
  token       String    @unique
  role        Role      @default(MEMBER)
  invitedById String
  expiresAt   DateTime
  acceptedAt  DateTime?
  createdAt   DateTime  @default(now())
  @@index([householdId])
}
```

### 3.3 Decisiones clave y su porqué

1. **Multi-tenant por `householdId` + autorización en la capa de aplicación, no RLS de
   Postgres.** El usuario decidió explícitamente reemplazar el RLS de Supabase del proyecto
   de referencia por Prisma/Postgres plano. Se centraliza en
   `src/lib/scoped-queries.ts` un helper `scopedWhere(session)` que todo server action/query
   sobre `ReminderItem`/`Category` debe usar: admin → `{ householdId }`, miembro →
   `{ householdId, ownerId: session.user.id }`. Esto evita que cada pantalla reimplemente
   la regla de autorización y que alguna la olvide.
2. **Auth.js v5 Credentials (no el patrón password+cookie de AnderCVCom).** AnderCVCom es
   de un solo usuario; aquí se necesitan cuentas reales por persona del hogar, así que se
   usa Auth.js con `@auth/prisma-adapter` (Account/Session/VerificationToken estándar) y
   sesión JWT (Credentials no soporta sesiones de base de datos). El adapter queda cableado
   desde ya por si más adelante se agrega login social o magic link, sin volver a migrar.
3. **Invitaciones con tabla propia (`HouseholdInvite`), no el `VerificationToken` de
   Auth.js.** Una invitación carga `householdId`, `role` y expiración; forzar ese dato en
   el `VerificationToken` genérico del adapter sería un acople incorrecto.
4. **Categorías como filas por hogar, no un enum fijo.** Requisito explícito: el usuario
   quiere añadir categorías nuevas (dominios de recordatorio) sin tocar código. `isSystem`
   marca las 4 sembradas por defecto para poder distinguirlas en la UI (p. ej. no permitir
   borrarlas), pero el admin puede crear las que quiera.
5. **Idempotencia de notificaciones vía `@@unique([reminderItemId, channel,
   scheduledFor])` en `NotificationLog`**, en vez de un booleano "ya se avisó" en el ítem.
   Así un ítem recurrente obtiene una ventana de aviso nueva en cada ciclo (al avanzar
   `dueDate`) sin lógica adicional: el cron intenta insertar el log antes de enviar: si ya
   existe para ese `(item, canal, dueDate)`, no reenvía.
6. **WhatsApp con la Meta Cloud API oficial**, decisión explícita del usuario sobre
   alternativas no oficiales (más baratas pero inestables/contra ToS). El código queda
   completo y funcional (`src/lib/notifications/whatsapp.ts`), pero activarlo requiere
   pasos manuales de Meta Business (ver sección 7) que ningún agente puede hacer por el
   usuario.
7. **Email con Resend + React Email desde el MVP** porque no requiere aprobación previa
   (a diferencia de WhatsApp) y tiene capa gratuita; así el usuario tiene recordatorios
   funcionando de inmediato aunque WhatsApp tarde en aprobarse.
8. **`cacheComponents: true` queda activo en `next.config.ts`** (heredado del scaffold de
   Next 16). Esto implica que cualquier lectura dinámica (dashboard, listas de ítems) debe
   envolverse en `<Suspense>` o marcarse explícitamente, o Next lanzará error de build/
   render. Se deja como nota explícita a los agentes de frontend para que no choquen con
   esto a mitad de implementación.
9. **Recurrencia como cálculo, no como filas pre-generadas.** `ReminderItem` guarda un solo
   `dueDate` vigente; al marcarlo como pagado, el server action usa
   `src/lib/recurrence.ts` para calcular el siguiente vencimiento (mensual/anual/días
   personalizados) y vuelve el ítem a `PENDING` con el nuevo `dueDate`. Evita generar y
   mantener N filas futuras por cada ítem recurrente.

### 3.4 Estructura de carpetas esperada (para que las tareas en paralelo no choquen archivos)
```
src/
  app/
    (auth)/login/page.tsx
    (auth)/invite/[token]/page.tsx
    (app)/layout.tsx              ← usa AppShell de web-ui-designer
    (app)/dashboard/page.tsx
    (app)/items/page.tsx, items/[id]/page.tsx
    (app)/categories/page.tsx
    (app)/household/page.tsx
    layout.tsx, globals.css
    actions/{auth,items,categories,household}.ts
    api/auth/[...nextauth]/route.ts
    api/cron/reminders/route.ts
  components/
    ui/*                          ← shadcn (web-ui-designer)
    layout/app-shell.tsx, theme-provider.tsx  ← web-ui-designer
    dashboard/*  items/*  categories/*  household/*  ← cada frontend-developer, su carpeta
  emails/
    household-invite.tsx          ← tarea de household
    reminder-due.tsx              ← tarea de notificaciones
  lib/
    prisma.ts, mail.ts, utils.ts  ← ya creados en el scaffold
    auth.ts, recurrence.ts, scoped-queries.ts
    validations/{auth,item,category,household}.ts
    notifications/{whatsapp,scheduler}.ts
  generated/prisma                ← autogenerado por `npx prisma generate`
prisma/schema.prisma, seed.ts, migrations/
vercel.json, docs/deployment.md   ← devops-engineer
vitest.config.ts, playwright.config.ts, tests/**  ← qa-test-engineer
```

## 4. Cómo iniciar el proyecto

```bash
cd "C:\Users\Anderson\Desktop\TRABAJO\proyectos personales\HouseControl"
npm install                      # ya ejecutado en el scaffold; re-ejecutar si se agregan deps
cp .env.example .env             # y completar DATABASE_URL, AUTH_SECRET, etc.
npx create-db                    # opcional: Postgres gratis instantáneo para desarrollo
npx prisma generate              # genera src/generated/prisma (requerido para que compile)
npx prisma migrate dev --name init
npx prisma db seed               # crea un hogar demo + 4 categorías por defecto
```

## 5. Cómo ejecutarlo

```bash
npm run dev     # http://localhost:3000
npm run build && npm start   # build de producción local
```

## 6. Cómo verificarlo

- `npm run lint` — ESLint sin errores.
- `npx vitest run` — unit tests (recurrencia, idempotencia de notificaciones, validaciones zod).
- `npx playwright test` — e2e (login, crear ítem, marcar pagado, ver dashboard).
- Manual: registrar hogar → invitar un miembro → crear un ítem con vencimiento dentro de
  7 días (así ya cae en el primer hito fijo de aviso) → confirmar que aparece en el
  dashboard → llamar manualmente `GET /api/cron/reminders` con el header
  `Authorization: Bearer <CRON_SECRET>` →
  confirmar que llega el email (con `GMAIL_USER`/`GMAIL_APP_PASSWORD` configurados) y que una segunda
  llamada el mismo día no reenvía (revisar `NotificationLog`).

## 7. Pendientes manuales del usuario (fuera del alcance de los agentes)

- Crear la base de datos real: cuenta en [Neon](https://neon.tech) o *Vercel Postgres* desde
  el Marketplace, y pegar el `DATABASE_URL` real (en desarrollo, `npx create-db` cubre esto
  sin cuenta).
- Crear cuenta en [Resend](https://resend.com), generar `RESEND_API_KEY` y, si se quiere
  usar un dominio propio como remitente, verificarlo ahí.
- WhatsApp (Meta Cloud API) - el código ya queda completo en
  `src/lib/notifications/whatsapp.ts`, pero para que funcione el usuario debe:
  1. Verificar un **Meta Business Account** en business.facebook.com.
  2. Dar de alta un **número de WhatsApp Business** en developers.facebook.com (Cloud API)
     y obtener `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID` y un token
     permanente (`WHATSAPP_CLOUD_API_TOKEN`).
  3. Crear y esperar la **aprobación de las plantillas de mensaje (HSM)** usadas por el
     cliente (nombre y variables documentados en los comentarios de `whatsapp.ts` una vez
     que la tarea de notificaciones lo implemente).
- Despliegue real en Vercel: conectar el repo, pegar las variables de entorno, y configurar
  el *Cron Job* según `vercel.json` (lo deja listo `devops-engineer`, pero el `vercel link`/
  `vercel deploy` y la creación del proyecto en Vercel los hace el usuario).
- Cualquier `git init`, commit, push o creación de repo remoto: el usuario lo pide cuando
  quiera.

## 8. Tareas repartidas en la pizarra

| # | Título | Agente | Prioridad |
|---|---|---|---|
| 1 | Modelo de datos Prisma de HouseControl (schema completo, migraciones, seed, recurrencia y helper de autorización) | `database-engineer` | alta |
| 2 | Sistema de diseño y tokens de marca (paleta, tipografía, modo oscuro, AppShell, componentes base) | `web-ui-designer` | alta |
| 3 | Autenticación multi-usuario (Auth.js v5): login, invitación de miembros, roles | `frontend-developer` | normal |
| 4 | Dashboard con resumen visual de vencimientos | `frontend-developer` | normal |
| 5 | CRUD de ítems de recordatorio y categorías extensibles | `frontend-developer` | normal |
| 6 | Gestión de hogar y miembros (invitar, roles, perfil) | `frontend-developer` | normal |
| 7 | Notificaciones automáticas: WhatsApp Cloud API + cron diario idempotente (email ya resuelto por `src/lib/mail.ts`) | `frontend-developer` | normal |
| 8 | Pruebas unitarias y e2e de HouseControl | `qa-test-engineer` | baja |
| 9 | Documentar despliegue en Vercel (cron, variables, CI) sin ejecutarlo | `devops-engineer` | baja |

Ya creados por el planeador (scaffold, no cuentan como tarea de equipo): proyecto Next.js
16 + TS + Tailwind v4 (`create-next-app`), dependencias instaladas (ver `package.json`),
`components.json`, `prisma7.config.ts`, `prisma/schema.prisma` (esqueleto), `.env.example`,
`src/lib/utils.ts`, `src/lib/prisma.ts`, `src/lib/mail.ts`.
