# CAD2D · Modelo de pago después del período gratuito

**Estado: plantilla NO desplegada.** Hoy el sitio funciona como **beta abierta**: todo habilitado, sin cuentas ni cobros. Este directorio deja listo el camino para cobrar cuando el producto esté validado.

## Cómo funciona

| Etapa | Qué ve el usuario | Quién decide |
| --- | --- | --- |
| Beta abierta (hoy) | Todo habilitado. Insignia **BETA ABIERTA** en la barra superior. | Nadie (no hay servidor configurado) |
| Prueba de 90 días | Crea su cuenta con un enlace por correo (sin contraseña). Todo habilitado durante 90 días. | Servidor (`users.trial_ends_at`) |
| Plan Gratis (después de la prueba) | Sigue dibujando, abre y exporta sus dibujos en DXF, SVG, PNG y PDF A4. Se bloquean solo las funciones Pro. | Servidor |
| Pro / Estudio | Todo habilitado. | Webhook firmado de Stripe |

Principios:

- **Nunca se secuestra el trabajo del cliente.** El dibujo, abrir y exportar DXF son siempre gratis.
- **El navegador nunca decide quién pagó.** `cad-plan.js` solo muestra lo que responde `/api/status`. Un usuario que edite el JavaScript solo se engaña a sí mismo, porque el servidor es la fuente de verdad.
- **Si el servidor no responde, no se bloquea a nadie.** Es mejor perder un cobro que impedir que alguien abra un dibujo.
- **Ninguna clave secreta va al frontend.** `STRIPE_SECRET_KEY` vive solo como secreto del Worker. Hay una prueba que falla si aparece una clave `sk_` en el cliente.

## Precios (editables en `cad-plan.js` y en Stripe)

> **26 nov 2026: Pro pasa a 5,99 €/mes y 49,99 €/año** (IVA incluido). Precios nuevos creados en Stripe y cargados en el Worker `cad2d-billing`: `PRICE_PRO_MONTHLY` = `price_1UfqE3DY9yzl20JEmkgYK4i3` (5,99 €/mes), `PRICE_PRO_YEARLY` = `price_1UfqG7DY9yzl20JEUX8CpTq0` (49,99 €/año). Los de 3,99 € y 29,99 € quedan sin uso (no había suscriptores).
>
> **Histórico (20 nov 2026, no vigente): 3,99 €/mes y 29,99 €/año** (IVA incluido). Precios nuevos creados en Stripe y cargados en el Worker `cad2d-billing`: `PRICE_PRO_MONTHLY` = `price_1UdvJLDY9yzl20JEloIXAm7X` (3,99 €/mes), `PRICE_PRO_YEARLY` = `price_1UdvQBDY9yzl20JEmqGHOe5O` (29,99 €/año, predeterminado). Los anteriores (1,59 €, 12,99 €, 22,99 €) quedan archivados.

Período gratuito: **3 meses (90 días)** desde el alta (`TRIAL_DAYS=90`). Plan Estudio (producto «Blackline CAD Estudio»): `PRICE_STUDIO_MONTHLY` = `price_1UdvZpDY9yzl20JEHAjWcfqZ` (9,99 €/mes), `PRICE_STUDIO_YEARLY` = `price_1UdvaKDY9yzl20JEFEt5AG1S` (89,99 €/año). El titular invita hasta 4 correos desde el cuadro de planes (`/api/team`); esas cuentas tienen Pro mientras la suscripción del titular esté vigente. La tabla `team_members` la crea el Worker si falta.

| Plan | Precio (IVA incluido) | Te queda por cobro* |
| --- | --- | --- |
| Gratis | 0 € (dibujo, DXF, SVG, PNG, PDF A4, galería básica) | — |
| Pro mensual | **5,99 €** | ≈ 4,54 € |
| Pro anual | **49,99 €** (30 % menos que 12 meses) | ≈ 39,71 € |
| Estudio mensual (5 usuarios) | 9,99 € | ≈ 7,74 € |
| Estudio anual (5 usuarios) | 89,99 € | ≈ 71,69 € |

\* Estimación con IVA español del 21 %, tarjeta del EEE (1,5 % + 0,25 €), Billing 0,7 % y Stripe Tax 0,5 %. Con tarjetas de fuera del EEE la comisión es mayor (3,15 % + 0,25 €, más 2 % si hay conversión de moneda).

Al crear los precios en Stripe, marcá *Incluir impuestos en el precio* (`tax_behavior=inclusive`) para que el cliente pague exactamente esos importes. Con tickets tan chicos conviene **destacar el plan anual**: la comisión fija de 0,25 € se paga una vez por año en lugar de doce.

## Mercado Pago en pesos (Argentina) y descuento de estudiante (27 nov 2026)

> **27 nov 2026 · Activo en producción.** Aplicación «CAD2D3D» creada en Mercado Pago, con el webhook `https://api.blackline-cad.org/api/mp-webhook` (Planes y suscripciones). Los secretos ya están cargados en `cad2d-billing` y el Worker nuevo está publicado (versión 60e8a7ad).
> Precios en pesos (finales; decididos el 27/11 con el euro oficial a ≈ $1.770 y un descuento regional de ≈ 25 %):
>
> | Plan | Precio | Estudiante (50 %) |
> | --- | --- | --- |
> | Pro mensual (`MP_PRICE_PRO_MONTHLY`) | $ 7.990 | $ 3.995 |
> | Pro anual (`MP_PRICE_PRO_YEARLY`) | $ 69.990 | $ 34.995 |
> | Estudio mensual (`MP_PRICE_STUDIO_MONTHLY`) | $ 14.990 | $ 7.495 |
> | Estudio anual (`MP_PRICE_STUDIO_YEARLY`) | $ 129.990 | $ 64.995 |
>
> Para cambiarlos: Workers → cad2d-billing → Settings → Variables and Secrets → lápiz de cada `MP_PRICE_*` → Deploy. No hace falta tocar el código.

**Mercado Pago:**
- Se ofrece solo a quien se conecta desde Argentina, según el país que informa Cloudflare. Fuera de Argentina el cuadro de planes queda igual que antes.
- Es una **suscripción automática** (*preapproval*): Mercado Pago debita cada mes o cada año, con tarjeta o con dinero en cuenta.
- Si la persona todavía está en la prueba de 90 días, el primer débito se hace cuando la prueba termina.
- Al cancelar, la suscripción deja de renovarse y el plan sigue activo hasta el fin del período pagado.

**Puesta en marcha (la hace el titular, las claves nunca pasan por el repositorio):**

1. En Mercado Pago Developers, creá la aplicación «CAD2D3D» y copiá el *Access Token* de producción.
2. En Webhooks, cargá `https://api.blackline-cad.org/api/mp-webhook` con el evento **Planes y suscripciones** y copiá la clave secreta.
3. Cargá los dos secretos en el Worker `cad2d-billing`:
   ```
   wrangler secret put MP_ACCESS_TOKEN
   wrangler secret put MP_WEBHOOK_SECRET
   ```
   También se pueden cargar en el panel: Workers → cad2d-billing → Settings → Variables and Secrets, tipo *Secret*.
4. Cargá los precios en pesos con IVA incluido como variables: `MP_PRICE_PRO_MONTHLY`, `MP_PRICE_PRO_YEARLY`, `MP_PRICE_STUDIO_MONTHLY`, `MP_PRICE_STUDIO_YEARLY`. Un precio vacío oculta esa opción.
5. Publicá el Worker y la tabla `students` de `schema.sql`. El Worker también crea la tabla solo si falta.

**Estudiantes:**
- Descuento del 50 % durante 1 año para quien verifica un correo universitario.
- El Worker manda un código de 6 dígitos por correo (Resend). Se admiten 5 intentos y el código vence a los 15 minutos.
- Se aceptan dominios `.edu`, `.edu.ar`, `.ac.uk` y similares, subdominios de alumnos (`alumnos.`, `estudiantes.`…) y una lista de universidades (UBA, USP, UNICAMP, UCM…). `STUDENT_DOMAINS` agrega dominios.
- En Mercado Pago, el monto se calcula al 50 %.
- En Stripe se aplica el cupón `STRIPE_STUDENT_COUPON`: un cupón del 50 % con duración *forever*, creado por el titular. Si la variable está vacía, Stripe cobra el precio normal.

## Cuenta de Stripe: diagnóstico (18 nov 2026)

La cuenta conectada (`acct_…U61u`, país **ES**, moneda **EUR**, con **N26** vinculada e identidad verificada) **no está lista para CAD2D**:

1. **No puede cobrar ni transferir pagos** (`charges_enabled=false`, `payouts_enabled=false`, estado *en revisión*). Tiene vencido un formulario de **verificación del modelo de negocio** y una **apelación** pendiente por un rechazo previo.
2. **La creó Buy Me a Coffee** como cuenta conectada, con la descripción "creador que recibe pagos por buymeacoffee.com". En los resúmenes de tarjeta los clientes verían `BUYMEACOFFEE.COM`. Conviene no mezclar el negocio de software con esa cuenta.

**Recomendación:** crear una **cuenta nueva de Stripe propia para CAD2D** en dashboard.stripe.com (menú de la cuenta → *Nueva cuenta*). Configurala así:

- País España, persona física (o la sociedad, si la creás).
- Nombre comercial **CAD2D**.
- Descripción: *software de dibujo 2D en línea por suscripción*.
- Sitio web: la URL de GitHub Pages o tu dominio.
- Descriptor de los resúmenes de tarjeta: `CAD2D`.
- Cuenta bancaria: la misma N26, que es un IBAN español en EUR.

Después:

- Conectá la cuenta nueva al conector de Stripe de Claude con permisos de **modo de prueba**. Desde ahí se pueden crear los productos y precios y probar todo el circuito sin dinero real.
- **PayPal:** con una cuenta española, Stripe procesa PayPal dentro de Checkout. Se activa en *Configuración → Métodos de pago → PayPal* y, para suscripciones, hay que pedir los *pagos recurrentes* de PayPal. El código no fija métodos de pago, así que PayPal, tarjeta, SEPA, Apple Pay y Google Pay aparecen solos cuando los activás.
- **IVA:** activá Stripe Tax con la dirección de origen en España y la variable `STRIPE_TAX=1`. Para vender a consumidores de otros países de la UE suele ser necesario el régimen de ventanilla única (OSS).

Antes de cobrar, consultá con un gestor:

- Para vender como persona física en España normalmente hay que darse de alta como autónomo y facturar.
- Si vivís en Argentina, también importa dónde tributás.

## Puesta en marcha (cuando decidas cobrar)

1. Cuenta en Cloudflare (Workers + D1) y en Stripe. En Stripe, creá los productos **Pro** y **Estudio**, con los precios mensual y anual (`price_…`).
2. Base de datos: `wrangler d1 create cad2d` y luego `wrangler d1 execute cad2d --file=billing/schema.sql`.
3. Copiá `wrangler.toml.example` como `wrangler.toml` y completá los orígenes, los precios y el id de D1.
4. Cargá los secretos: `wrangler secret put STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SESSION_SECRET` (64 o más caracteres aleatorios) y `RESEND_API_KEY` (correo del enlace de acceso).
5. Publicá con `wrangler deploy`. En Stripe, agregá el webhook `https://api.blackline-cad.org/api/stripe-webhook` con los eventos `checkout.session.completed` y `customer.subscription.*`.
6. En `index.html`, **antes** de `workspace-upgrade.js`, agregá:

   ```html
   <script>window.CAD2D_AUTH_CONFIG={loginUrl:'https://api.blackline-cad.org/auth/login',statusUrl:'https://api.tu-dominio.com/api/status',checkoutUrl:'https://api.tu-dominio.com/api/checkout',portalUrl:'https://api.tu-dominio.com/api/portal',enforce:true};</script>
   ```

7. Probá todo en modo de prueba de Stripe (tarjeta 4242 4242 4242 4242): alta, prueba, pago, cancelación, pago vencido y webhook repetido.
8. Recomendado: migrar el frontend a Cloudflare Pages con un dominio propio, para que la app y la API compartan dominio y la cookie de sesión sea de primera parte. Con GitHub Pages y una API en otro dominio, algunos navegadores con bloqueo estricto de cookies de terceros pueden no conservar la sesión.

## Antes de cobrar (no técnico)

- Términos y condiciones, política de privacidad (RGPD) y de reembolsos o desistimiento (14 días en la UE para consumidores, salvo renuncia expresa al empezar a usar el servicio).
- Alta fiscal en España y emisión de facturas. Stripe Invoicing o una herramienta compatible con VERI*FACTU pueden automatizarlas.
- No soy abogado ni gestor: estas notas son técnicas, no asesoramiento legal o fiscal.

## Suite anual

El plan anual del CAD incluye Blackline OS Pro. `GET /api/suite-license` (con sesión) informa si corresponde y entrega la licencia; al cobrarse un plan anual se manda por correo una sola vez.
