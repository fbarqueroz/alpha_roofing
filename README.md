# Alpha Roofing & Gutters — Next.js

Sitio de Alpha Roofing & Gutters con **Next.js 16 (App Router)**, **React 19** y **Motion**.

## Correr

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Idiomas (inglés / español)

- `/` redirige a `/en` o `/es` (`proxy.ts`): primero respeta el idioma que el visitante eligió a mano
  (cookie `lang`, dura 1 año); si no hay, usa el idioma del navegador (`Accept-Language`).
- Cada idioma se genera como página estática ya traducida (sin parpadeo de inglés → español).
- El selector **EN | ES** del menú cambia el idioma al instante, actualiza la URL y guarda la elección.
- Textos en `lib/content.ts`.

## Formulario → correo

El formulario envía a `app/api/contact/route.ts`, que valida los datos, filtra bots (campo trampa)
y manda un **correo HTML con formato** (encabezado de marca, tabla de datos, mensaje, botones de
"Llamar" y "Responder") más una versión de texto plano. "Responder" contesta directo al cliente.

1. Copia `.env.example` a `.env.local` y llena los datos SMTP (Gmail, Yahoo o Resend con contraseña de aplicación).
2. En desarrollo, si no hay SMTP configurado, el correo no se envía: se guarda una vista previa en
   `.email-previews/latest.html` para revisarlo.
3. En producción, configura las mismas variables en tu hosting (por ejemplo Vercel → Settings → Environment Variables).

> El sitio necesita un servidor Node (Vercel, Netlify, etc.) por la ruta de correo y el proxy de idioma; no sirve como exportación estática pura.

## Mapa de Illinois

`lib/illinois.ts` se genera con datos reales del US Census (paquete `us-atlas`):

```bash
node scripts/build-illinois.mjs
```

Para cambiar los condados resaltados o las ciudades, edita las listas `CENTRAL` y `CITIES` del script y vuelve a correrlo.
<<<<<<< HEAD

## Panel de dueños (`/admin`)

Sistema de gestión dentro del mismo sitio: **trabajos** (Pending → In progress → On hold → Completed / Cancelled),
**clientes**, **servicios y precios**, **pagos y saldos**, **reportes** con gráficos y exportación a CSV.
Todo vive en **MongoDB**, incluidos los usuarios y sus contraseñas (guardadas con hash, nunca en texto plano).
El botón **Owner login** del menú y del pie de página lleva a `/admin/login`.

### Puesta en marcha

1. **Base de datos (MongoDB Atlas, plan gratis).** Crea un cluster, un usuario de base de datos y en *Network Access*
   permite `0.0.0.0/0` (Netlify no tiene IP fija; la protección es el usuario y la clave de la base).
2. **Variables de entorno** (en `.env.local` y en Netlify → Environment variables, `MONGODB_URI` como secreta):
   `MONGODB_URI` y `MONGODB_DB` (ver `.env.example`).
3. **Crear el primer dueño** (y, si quieres, una lista inicial de servicios sin precios):
   ```bash
   npm install
   npm run admin:create
   ```
4. Opcional, para ver el panel con gráficos antes de tener datos reales:
   `npm run admin:demo` (crea clientes y trabajos de prueba) y `npm run admin:demo:remove` (los borra).
5. Entra en `/admin/login`. Desde **Users** el dueño crea las cuentas del resto del equipo.

> Usa `npm run dev` para probar en local. La cookie de sesión es `Secure` en producción (`__Host-`), así que
> `npm start` sobre `http://localhost` puede no guardarla en algunos navegadores.

### Cómo está protegido

- Contraseñas con **scrypt** (sal única por usuario). Mínimo 10 caracteres.
- Sesión con token aleatorio en cookie `HttpOnly` + `Secure` + `SameSite=Lax`; en la base solo se guarda su hash.
  Se cierra tras 24 h sin uso o 14 días como máximo, y al desactivar al usuario o cambiar su clave.
- **Bloqueo de intentos**: 5 fallos por correo o 20 por IP en 15 min. Mismo mensaje para "correo inexistente" y "clave mala".
- Cada página y cada acción comprueba la sesión y el rol en el servidor (no depende solo del `proxy`).
  Las acciones de formulario de Next.js verifican además el origen de la petición (protección CSRF).
- Roles: **Owner** (todo) y **Staff** (trabajos, clientes y pagos; no cambia precios, no borra, no gestiona usuarios).
  Siempre queda al menos un dueño activo.
- Los totales (subtotal, descuento, saldo) se recalculan **en el servidor**; el dinero se guarda en centavos.
- Edición con control de versión: si dos personas cambian el mismo trabajo a la vez, la segunda recibe un aviso.
- Cabeceras: `no-store`, `noindex`, anti-iframe, `nosniff`, HSTS. `/admin` queda fuera de `robots.txt`.

### Dónde está cada cosa

| Qué | Dónde |
| --- | --- |
| Pantallas | `app/admin/` (`login/`, `(panel)/…`) y `components/admin/` |
| Lógica de negocio | `lib/admin/jobs.ts`, `records.ts`, `users.ts`, `session.ts` |
| Números del panel (puros) | `lib/admin/stats.ts`, consultas en `lib/admin/queries.ts` |
| Conexión e índices | `lib/db.ts` |
| Estilos del panel | `app/admin/admin.css` |
| Scripts | `scripts/create-admin.mjs`, `scripts/seed-demo.mjs` |

Las fechas del negocio se interpretan en hora de **Chicago** (`lib/admin/dates.ts`).
=======
>>>>>>> 0d5536b1335fd21859754318f94759593b45e362
