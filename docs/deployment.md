# Despliegue de HouseControl en Vercel

Guía paso a paso para desplegar HouseControl a producción. Está escrita para alguien
**sin experiencia previa en Vercel**: no asume que ya sabes dónde hacer clic.

Esta guía es solo documentación — ningún agente ejecutó `vercel deploy`, no se creó
ninguna cuenta ni proyecto. Todos los pasos de aquí en adelante los haces tú, cuando
quieras, a tu propio ritmo.

> Estado verificado al escribir esta guía: `npm run build` pasa limpio (Next.js 16.5.3,
> Turbopack, 11 páginas generadas, sin errores de TypeScript). `vercel.json` ya tiene
> el cron configurado. `.env.example` ya documenta todas las variables que el código
> usa en producción (verificado con `grep process.env` en `src/`).

---

## 0. Antes de empezar: subir el repo a GitHub

Hoy la carpeta `HouseControl` **no tiene git inicializado**. Vercel importa proyectos
desde un repositorio de GitHub (o GitLab/Bitbucket), así que este es un paso previo
tuyo, no de este documento:

```bash
cd "C:\Users\Anderson\Desktop\TRABAJO\proyectos personales\HouseControl"
git init
git add .
git commit -m "HouseControl: MVP completo"
# crea un repo vacío en github.com (puede ser privado) y luego:
git remote add origin https://github.com/<tu-usuario>/housecontrol.git
git branch -M main
git push -u origin main
```

Verifica antes de hacer `git add .` que `.gitignore` ya excluye `.env*` (sí lo hace,
confirmado) para no subir tus credenciales reales por accidente. Este paso lo decides
y ejecutas tú — ningún agente debe correr `git init`/`commit`/`push` por su cuenta.

---

## 1. Crear la base de datos de producción (Postgres)

Elige **una** de las dos opciones. Ambas te entregan un `DATABASE_URL` que es lo único
que necesitas copiar.

### Opción A — Neon (recomendada: gratis, independiente de Vercel)

1. Entra a [neon.tech](https://neon.tech) y crea una cuenta (puedes usar tu cuenta de
   GitHub para entrar más rápido).
2. Crea un proyecto nuevo (botón "Create a project" o similar). Elige una región
   cercana (p. ej. `aws-us-east-1` si no ves una en Sudamérica).
3. Neon crea automáticamente una base de datos llamada `neondb` y te muestra un panel
   de "Connection Details" / "Connection string".
4. Copia la cadena que empieza por `postgresql://...`. Importante: Neon suele mostrar
   dos variantes (con y sin `-pooler` en el host); para una app serverless como esta
   en Vercel, usa la que **incluye `-pooler`** en el hostname (modo *pooled connection*,
   necesario porque cada invocación de función serverless abre su propia conexión y
   sin pooler se agotan las conexiones de Postgres rápido).
5. Esa cadena completa (incluye usuario, password, host, `?sslmode=require` al final)
   es tu `DATABASE_URL`.

### Opción B — Vercel Postgres (Marketplace, vía Neon integrado)

1. Dentro del dashboard de Vercel, en tu proyecto (una vez creado en el paso 2) o desde
   la pestaña **Storage** del equipo, elige "Create Database" → busca "Postgres" en el
   Marketplace (hoy lo ofrece a través de Neon).
2. Sigue el asistente (nombre de la base, región). Al terminar, Vercel pregunta a qué
   proyecto conectarla: elige tu proyecto HouseControl.
3. Esta opción tiene una ventaja: Vercel **inyecta automáticamente** las variables de
   entorno de conexión en tu proyecto (puede llamarlas `DATABASE_URL` o un nombre
   propio como `POSTGRES_URL`/`PRISMA_DATABASE_URL` según la integración). Verifica el
   nombre exacto en Project Settings → Environment Variables después de conectarla, y
   si no coincide con `DATABASE_URL` (que es lo que lee `src/lib/prisma.ts` y
   `prisma7.config.ts`), copia su valor a una variable llamada `DATABASE_URL` o
   renómbrala, para no tener que tocar código.

En ambos casos, el resultado que necesitas es: **una variable `DATABASE_URL` con una
cadena de conexión Postgres válida**, accesible desde internet (ambas opciones lo son
por defecto).

---

## 2. Importar el repo en Vercel

1. Entra a [vercel.com](https://vercel.com) y crea una cuenta (recomendado: con tu
   cuenta de GitHub, así el paso de autorización queda hecho de una vez).
2. En el dashboard, botón **"Add New..." → "Project"**.
3. Autoriza a Vercel a leer tus repos de GitHub si te lo pide, y busca `housecontrol`
   (o el nombre que le hayas dado) en la lista. Click **"Import"**.
4. Vercel va a detectar automáticamente **"Next.js"** como framework preset (lee
   `package.json` y ve `next` como dependencia) — no necesitas tocar nada ahí.
5. **Build and Output Settings**: déjalos todos en los valores por defecto que Vercel
   propone:
   - Build Command: `next build` (detectado automáticamente desde el script `build`
     de `package.json` — no hace falta sobreescribirlo).
   - Install Command: `npm install` (por defecto, correcto; el proyecto no necesita
     flags especiales).
   - Output Directory: lo gestiona el framework preset de Next.js automáticamente.
   - **No actives** ningún "override" manual salvo que algo falle (ver sección de
     troubleshooting al final).
6. **Antes de darle "Deploy"**, baja a la sección "Environment Variables" de esta misma
   pantalla de importación y configura las variables (sección 3 de esta guía) — puedes
   hacerlo aquí mismo o después en Project Settings. Si el deploy falla por falta de
   `DATABASE_URL`, no pasa nada: puedes agregar las variables después y volver a
   desplegar ("Redeploy") desde la pestaña Deployments.

---

## 3. Variables de entorno en el dashboard de Vercel

Ve a **Project Settings → Environment Variables** (o configúralas en el paso de
importación). Agrégalas una por una, con el entorno **Production** marcado (y también
**Preview**/**Development** si vas a usar esos ambientes de Vercel). Esta tabla sigue
exactamente lo que ya documenta `.env.example` en la raíz del proyecto.

### Obligatorias para el MVP funcional (login + CRUD + email)

| Variable | Valor / de dónde sale | Notas |
|---|---|---|
| `DATABASE_URL` | La cadena de conexión de Neon o Vercel Postgres (sección 1). | Usa la variante con `-pooler` si es Neon. |
| `AUTH_SECRET` | Genera uno localmente con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` y pega el resultado. | Secreto de firma de sesión/JWT de Auth.js. No lo reutilices entre entornos. |
| `NEXTAUTH_URL` | La URL pública que Vercel te asigna al proyecto, p. ej. `https://housecontrol.vercel.app` (o tu dominio propio si lo conectas). | Requerido por Auth.js en producción; también lo usa `src/app/actions/household.ts` y `src/lib/notifications/due-reminders.ts` para armar enlaces en los emails de invitación y recordatorio. Actualízalo si luego cambias de dominio. |
| `GMAIL_USER` | Tu cuenta de Gmail completa. | Se usa Gmail SMTP en vez de Resend porque Resend exige un dominio propio verificado para enviar a terceros. |
| `GMAIL_APP_PASSWORD` | Genera una "contraseña de aplicación" en [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) (requiere verificación en 2 pasos activada). NO es tu clave normal de Google. | Sin esta variable, `src/lib/mail.ts` detecta que falta y **no envía nada** (falla en silencio, no rompe la app). |
| `EMAIL_FROM` | Debe coincidir con `GMAIL_USER` (Gmail rechaza/reescribe un remitente distinto al autenticado), p. ej. `HouseControl <tucorreo@gmail.com>`. | Tiene default en código (`src/lib/mail.ts`) pero se recomienda configurarlo explícito. |
| `CRON_SECRET` | Genera cualquier cadena aleatoria larga, p. ej. con el mismo comando de `AUTH_SECRET`. | La verifica `src/app/api/cron/reminders/route.ts`; sin esta variable el endpoint del cron responde 401 siempre (por diseño, para no quedar abierto). |

### Opcionales (WhatsApp) — la app funciona sin ellas, solo con email

| Variable | Valor / de dónde sale | Notas |
|---|---|---|
| `WHATSAPP_CLOUD_API_TOKEN` | Token permanente que entrega Meta al dar de alta el número en developers.facebook.com (ver sección 6). | Si queda vacía, `src/lib/whatsapp.ts` loguea una advertencia y devuelve `{ ok: false }` sin lanzar error — el cron de email sigue funcionando normal. |
| `WHATSAPP_PHONE_NUMBER_ID` | Lo entrega Meta al configurar el número de WhatsApp Business (Graph API → WhatsApp → API Setup). | Igual que arriba, opcional hasta tener Meta Business verificado. |
| `WHATSAPP_BUSINESS_ACCOUNT_ID` | Lo entrega Meta al crear la cuenta de WhatsApp Business (WABA). | No lo usa directamente el código de envío, pero lo necesitas para administrar la plantilla en WhatsApp Manager; se deja documentado/configurado por si se usa en el futuro para consultar estado de plantillas vía API. |
| `WHATSAPP_TEMPLATE_NAME` | `recordatorio_vencimiento` (ya es el default en código si la dejas vacía). | Debe coincidir carácter por carácter con el nombre de la plantilla aprobada en Meta Business Manager (sección 6). |

No hay ninguna variable que el código use y no esté en esta lista: se verificó con
`grep -rn "process.env\." src/` que todas las lecturas de `process.env` en el proyecto
(`DATABASE_URL`, `NEXTAUTH_URL`, `CRON_SECRET`, `WHATSAPP_CLOUD_API_TOKEN`,
`WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`, `RESEND_API_KEY`, `EMAIL_FROM`)
están cubiertas arriba o en `.env.example`. `AUTH_SECRET` no aparece en un
`process.env.AUTH_SECRET` explícito porque Auth.js v5 lo lee automáticamente del
entorno por convención (así está documentado en su guía oficial de despliegue); de
todas formas es obligatorio configurarlo.

---

## 4. Migrar la base de datos de producción (Prisma)

El repo ya trae una migración generada (`prisma/migrations/20261227230345_init/`).
**No vuelvas a correr `prisma migrate dev`** contra producción — ese comando es solo
para desarrollo local, porque puede generar una migración nueva interactivamente y
asume que puede resetear/ajustar libremente la base. Contra producción se usa:

```bash
npx prisma migrate deploy
```

Esto aplica las migraciones ya existentes en `prisma/migrations/` tal cual están,
sin generar ninguna nueva ni pedir confirmación — es el comando pensado para CI/CD y
entornos de producción.

### Cuándo correrlo

Dos formas válidas, elige una:

- **Manual, antes del primer deploy** (más simple de entender): desde tu máquina,
  con el `DATABASE_URL` de producción en tu variable de entorno local (no en tu
  `.env` de desarrollo — usa una terminal aparte o exporta la variable solo para ese
  comando):

  ```bash
  # PowerShell
  $env:DATABASE_URL = "postgresql://...tu-cadena-de-produccion..."
  npx prisma migrate deploy
  ```

  Hazlo una vez antes de que el primer deploy reciba tráfico real, y de nuevo cada vez
  que agregues una migración nueva al proyecto en el futuro.

- **Automático, como parte del build** (más robusto a largo plazo, opcional): cambiar
  el Build Command en Vercel (Project Settings → Build & Development Settings) a:

  ```
  npx prisma migrate deploy && next build
  ```

  Así cada deploy aplica migraciones pendientes antes de compilar. Es un cambio a
  futuro, no obligatorio para el primer despliegue — si lo haces, verifica que
  `DATABASE_URL` ya esté configurada como variable de entorno de build (lo está, si
  seguiste la sección 3).

### Sobre el seed — no lo corras en producción

`prisma/seed.ts` crea un hogar de demostración con usuarios y contraseña fija
(`anderson@hogar.test` / `Password123!`, documentado en el propio archivo). Es
exclusivamente para desarrollo local. **No ejecutes `npx prisma db seed` contra la
base de producción**: en su lugar, una vez el deploy esté arriba, crea tu usuario
admin real desde la pantalla `/register` de la app (la ruta existe y quedó verificada
en el build: `/register` aparece en la lista de rutas generadas).

---

## 5. Verificar que el Vercel Cron quedó activo

`vercel.json` ya define:

```json
{
  "crons": [
    { "path": "/api/cron/reminders", "schedule": "0 13 * * *" }
  ]
}
```

Esto corre todos los días a las 13:00 UTC (8:00 a.m. hora de Colombia, UTC-5). Es
sintaxis cron estándar de 5 campos, compatible con Vercel Cron Jobs para Next.js App
Router — no necesita nada adicional en el código más allá del route handler `GET` que
ya existe en `src/app/api/cron/reminders/route.ts`.

### Dónde verlo en el dashboard

1. Entra a tu proyecto en Vercel → pestaña **"Cron Jobs"** (aparece en el menú lateral
   del proyecto una vez que detecta el `vercel.json` con `crons` en el deploy).
2. Deberías ver una fila con el path `/api/cron/reminders`, el schedule `0 13 * * *` y
   el historial de ejecuciones (status, duración) después de que corra al menos una
   vez.

> Nota si usas el plan **Hobby** (gratis) de Vercel: los Cron Jobs en ese plan están
> limitados a **una ejecución al día** (cumple, este proyecto solo define una) y
> Vercel puede demorar la hora exacta de disparo unos minutos; no afecta la lógica de
> idempotencia del cron porque `src/lib/notifications/due-reminders.ts` ya está
> diseñado para no reenviar un aviso ya logueado ese día, sin importar a qué hora
> exacta se dispare.

### Cómo probarlo manualmente en producción

Una vez desplegado y con `CRON_SECRET` configurado, prueba el endpoint directamente
(reemplaza la URL y el secreto reales):

```bash
curl -i https://housecontrol.vercel.app/api/cron/reminders \
  -H "Authorization: Bearer <tu-CRON_SECRET-real>"
```

- Respuesta esperada: `200 OK` con un JSON tipo
  `{"checkedItems": N, "totals": {"sent": X, "already-logged": Y, "failed": Z}}`.
- Si responde `401`, revisa que `CRON_SECRET` esté configurado en Vercel **y** que el
  header que mandas coincida exactamente (`Bearer <valor>`, con un solo espacio).
- Correrlo dos veces seguidas el mismo día debe dar `sent: 0` y subir el contador de
  `already-logged` la segunda vez, confirmando la idempotencia (mismo comportamiento
  que en desarrollo, documentado en `PROYECTO.md` §6).

---

## 6. WhatsApp: verificación de Meta Business + plantilla aprobada

Esta parte es manual, depende de Meta y puede tardar desde minutos hasta 1-2 días
hábiles en aprobarse la plantilla. La app funciona perfectamente sin esto (solo con
email); hazlo cuando quieras activar el canal de WhatsApp. Traducido del comentario de
cabecera de `src/lib/whatsapp.ts` a pasos de UI:

### 6.1 Verificar el Meta Business Account

1. Entra a [business.facebook.com](https://business.facebook.com) y crea o entra a tu
   cuenta de empresa (Meta Business Suite / Business Manager).
2. Ve a **Configuración del negocio** (ícono de engranaje) → **Información de la
   empresa** y completa/verifica los datos de tu negocio. Para volumen bajo de
   mensajes (uso personal/familiar como este) normalmente no exige verificación legal
   de empresa extensa, pero sí un negocio creado.

### 6.2 Dar de alta el número de WhatsApp Business (Cloud API)

1. Ve a [developers.facebook.com](https://developers.facebook.com) → **Mis Apps** →
   **Crear app** → tipo "Negocios" (Business) → sigue el asistente.
2. Dentro de la app creada, en el panel lateral busca **"WhatsApp" → "Primeros pasos"
   / "API Setup"**.
3. Meta te da automáticamente un **número de prueba** (test number) con el que puedes
   probar de inmediato sin esperar aprobación — útil para validar que el código
   funciona antes de dar de alta tu número real.
4. En esa misma pantalla de "API Setup" vas a ver:
   - **Phone number ID**: cópialo → es tu `WHATSAPP_PHONE_NUMBER_ID`.
   - **WhatsApp Business Account ID**: normalmente visible en la misma pantalla o en
     Configuración de la app → cópialo → es tu `WHATSAPP_BUSINESS_ACCOUNT_ID`.
   - **Token temporal**: Meta muestra un token de acceso de corta duración (24h) para
     pruebas. Para producción necesitas un **token permanente**: ve a
     **Configuración del negocio → Usuarios del sistema**, crea un "System User" con
     rol Admin, asígnale la app y el activo de WhatsApp, y genera un token con permiso
     `whatsapp_business_messaging` sin fecha de expiración → ese es tu
     `WHATSAPP_CLOUD_API_TOKEN`.
5. Cuando quieras usar tu propio número real (no el de pruebas de Meta), en esa misma
   sección "API Setup" hay un botón para agregar/migrar un número de teléfono.

### 6.3 Crear y aprobar la plantilla de mensaje (HSM)

1. Dentro de la misma app, ve a **WhatsApp Manager** (o desde
   business.facebook.com → WhatsApp Manager) → **Administrar plantillas de mensajes**.
2. Click **"Crear plantilla"**.
3. Completa el formulario exactamente así (estos valores están cableados en el código
   de `src/lib/whatsapp.ts`, si cambias algo aquí debes reflejarlo también en el
   código o en las variables de entorno):
   - **Nombre**: `recordatorio_vencimiento` (debe coincidir carácter por carácter con
     la variable de entorno `WHATSAPP_TEMPLATE_NAME`; si prefieres otro nombre,
     créalo con ese nombre y actualiza la variable para que coincida).
   - **Categoría**: `Utility` (recordatorio transaccional, no marketing — las
     plantillas de marketing tienen ventanas de envío más restrictivas).
   - **Idioma**: Español (CO) → en el selector de Meta elige "Spanish (COL)", que
     corresponde al código `es_CO` que el cliente envía en el campo
     `language.code`. Si Meta solo te deja aprobar en "Spanish" genérico (`es`), avisa
     para ajustar la constante `TEMPLATE_LANGUAGE` en `src/lib/whatsapp.ts` para que
     coincida exacto con lo aprobado (si no coincide, Meta rechaza el envío).
   - **Cuerpo del mensaje** (sección "Body"), con 4 variables posicionales
     `{{1}}`..`{{4}}` en este orden exacto:

     ```
     Hola! Tu recordatorio *{{1}}* vence el {{2}}{{3}}. {{4}}
     Revisa el detalle en HouseControl.
     ```

     Donde, en el orden en que el código las envía:
     - `{{1}}` nombre del ítem, ej. `Arriendo apartamento`.
     - `{{2}}` fecha de vencimiento, ej. `5 ene 2027`.
     - `{{3}}` monto con el prefijo `" por "` ya incluido, o vacío si el ítem no
       tiene monto, ej. ` por $1.200.000` / (vacío).
     - `{{4}}` días restantes o vencido, ej. `Vence en 3 días.` /
       `Vencido hace 2 días.`
   - Meta te pedirá "valores de ejemplo" para cada variable al momento de enviar a
     revisión: usa los ejemplos de arriba.
4. Envía a revisión ("Submit"). Meta normalmente aprueba plantillas de categoría
   Utility en minutos a pocas horas, pero puede tardar hasta 1-2 días hábiles. El
   estado pasa de "En revisión" a "Aprobada" (o "Rechazada", en cuyo caso Meta explica
   el motivo y puedes editarla y reenviar).
5. Una vez aprobada, no necesitas hacer nada más en el código: con
   `WHATSAPP_CLOUD_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` y `WHATSAPP_TEMPLATE_NAME`
   configurados en Vercel, el próximo disparo del cron ya intentará enviar por
   WhatsApp a los ítems con `notifyChannel` en `WHATSAPP` o `BOTH`.

> Importante: si cambias el texto o el orden de las variables de la plantilla en Meta
> respecto a lo de arriba, debes reflejarlo también en `sendWhatsAppReminder` dentro de
> `src/lib/whatsapp.ts` (el array `bodyParams`) — Meta exige que la cantidad de
> parámetros enviados coincida exacto con la cantidad de `{{n}}` de la plantilla
> aprobada, o el envío falla.

---

## 7. Checklist final: ¿ya quedó funcionando?

Marca cada punto contra tu deploy real en producción (no en local):

- [ ] El deploy en Vercel terminó en estado **"Ready"** (no "Error") en la pestaña
      Deployments.
- [ ] `npx prisma migrate deploy` corrió sin errores contra la base de producción
      (sección 4) — puedes confirmarlo también viendo que las tablas existen desde el
      panel SQL de Neon ("SQL Editor" → `\dt` o `select * from "User" limit 1;`).
- [ ] Entrar a la URL pública (`https://tu-proyecto.vercel.app`) carga la pantalla de
      login sin error 500.
- [ ] **Login real**: crear una cuenta nueva desde `/register` (esto reemplaza al seed
      en producción) y loguearse con ella funciona.
- [ ] **Crear un ítem**: desde el dashboard/`/items`, crear un recordatorio nuevo con
      una fecha de vencimiento dentro de los próximos 7 días, para que ya caiga en el
      primer hito fijo de aviso (7/3/1 días antes) sin esperar.
- [ ] **Cron responde 200**: la prueba manual con `curl` de la sección 5 devuelve
      `200` y un JSON con `checkedItems` > 0 si creaste el ítem de prueba.
- [ ] **Email de invitación/recordatorio llega**: revisa la bandeja (o spam) del
      correo usado. El envío es por SMTP de Gmail (`GMAIL_USER`/`GMAIL_APP_PASSWORD`),
      no Resend — si falla, revisa `vercel logs` buscando `[mail]` para el error exacto.
- [ ] **Idempotencia**: correr el `curl` del cron una segunda vez el mismo día no
      vuelve a enviar el mismo email (el JSON de respuesta debe subir
      `already-logged` en vez de `sent`).
- [ ] **Cron Jobs visible en el dashboard**: aparece la fila con el schedule
      `0 13 * * *` y, tras la primera ejecución automática, un registro de "Invoked"
      con status 200 en el historial.
- [ ] (Opcional, solo si ya activaste WhatsApp) Un ítem con `notifyChannel: WHATSAPP`
      o `BOTH` genera un mensaje real recibido en el número de prueba o real
      configurado, y el `NotificationLog` correspondiente queda con
      `channel: WHATSAPP`, `status: SENT`.

Si algún punto falla, revisa primero los **Logs** del deploy (pestaña "Logs" o
"Runtime Logs" del proyecto en Vercel) — tanto `src/app/api/cron/reminders/route.ts`
como `src/lib/mail.ts` y `src/lib/whatsapp.ts` loguean con `console.error`/
`console.warn` mensajes descriptivos de qué variable falta o qué llamada falló.

---

## Troubleshooting rápido

- **Build falla en Vercel pero pasa local**: compara la versión de Node que usa Vercel
  (Project Settings → General → Node.js Version) contra tu Node local; fija la misma
  mayor si hay diferencia.
- **Error de Prisma "Can't reach database server" en build**: Prisma no necesita
  `DATABASE_URL` en tiempo de build para este proyecto (no usa `output` con conexión
  en build time más allá de generar el cliente), pero si agregaste
  `prisma migrate deploy` al Build Command (sección 4, opción automática), confirma
  que `DATABASE_URL` esté marcada también para el entorno de **Build** en Vercel
  (algunas variables se pueden restringir a Runtime únicamente).
- **401 en el cron en producción pero funcionaba en local**: `CRON_SECRET` debe
  configurarse en Vercel para el entorno **Production** específicamente, no solo en
  tu `.env` local.
- **WhatsApp responde error de Meta sobre "número de parámetros"**: revisa la sección
  6.3 — la plantilla aprobada en Meta y el array `bodyParams` de
  `sendWhatsAppReminder` en `src/lib/whatsapp.ts` deben tener la misma cantidad de
  variables.
