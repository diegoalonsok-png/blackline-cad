# Entrega técnica · CAD2D3D BIM Desktop 0.3.0

## Novedad 0.3.0 · cuenta y prueba en la app de escritorio
- El correo de acceso trae, además del enlace, un **código de 8 cifras** (15 min, un solo uso, 5 errores lo anulan, solo se guarda su hash). Endpoint nuevo `POST /auth/code` en `billing/worker.js`; la tabla `login_codes` se crea sola.
- La app abre la página de acceso (`api.blackline-cad.org`) **dentro de su ventana**, así la cookie de sesión queda en la app. Stripe y Mercado Pago siguen abriéndose en el navegador del sistema.
- Al abrir la app sin cuenta, se ofrece una vez iniciar sesión para activar los 90 días (no bloquea el dibujo). Al volver a la ventana se vuelve a consultar el plan, así un pago hecho en el navegador se refleja solo.
- Misma cuenta = misma fecha de prueba en web y escritorio; reinstalar no la reinicia. Al vencer, el diálogo de planes ofrece Pro con los precios vigentes; el webhook sigue siendo la fuente de verdad.
- **Requiere volver a publicar el Worker** (`wrangler deploy` en `billing/`) para que el código aparezca en los correos.


## Estado comprobado
- Commit de preparación: c7876376737951245dad8a49bc67406dae4d4263.
- [Compilación 46545735936](https://github.com/diegoalonsok-png/blackline-cad/actions/runs/46545735936): cuatro paquetes exitosos (Mac Intel, Mac ARM64, Windows x64, Linux x64). Artefactos temporales; no publicación de binarios ni certificación de instalación.
- Guía web: https://blackline-cad.org/instalar-cad.html
- Electron carga https://blackline-cad.org/ al abrir; actualización del contenido web por despliegue normal. No hay actualizador automático del ejecutable Electron. No recargar durante una edición sin guardado.
- MacBook Pro mediados de 2015: priorizar instalación web con navegador compatible con su macOS. Electron 45 requiere verificar versión mínima de macOS; no distribuir un runtime antiguo sin soporte.
- Mantener costo adicional cero: no comprar certificados, planes ni infraestructura. Distribución web instalable primero; binarios de prueba solo tras validación de seguridad. No desactivar Gatekeeper ni SmartScreen.

## Integración final de cuentas y pagos — reservada al responsable del sistema
No modificar Stripe, Mercado Pago, precios, secretos, webhooks ni registros de usuarios en este traspaso. Archivos a revisar: cad-plan.js, cad2d-config.js, billing/worker.js, billing/schema.sql y desktop/main.cjs.

1. Cuenta única en web y escritorio. Usar trial_ends_at del servidor; 90 días desde la fecha autorizada, sin reiniciar por reinstalación, navegador, equipo o actualización. No requerir tarjeta para descargar o iniciar la prueba.
2. (Resuelto en 0.3.0 con el código por correo.) Antes Electron abría la autenticación en navegador externo y la sesión no se transfería. Implementar autorización explícita de dispositivo con secreto aleatorio, desafío criptográfico, caducidad, redención de un solo uso, protección CSRF, límites de frecuencia y cookies seguras. No copiar cookies entre perfiles, exponer tokens en URL ni relajar aislamiento del renderer. Revisar seguridad antes de desplegar.
3. Consultar estado al iniciar, volver al foco, recuperar conexión y periódicamente con límites razonables. La sesión actual tiene vencimiento de 30 días: prever renovación segura o reautenticación sin reiniciar la prueba.
4. Al vencer: ofrecer Pro de forma voluntaria, sin iniciar checkout ni cobro automático. Conservar dibujo básico y exportación según condiciones vigentes. Nunca perder archivos ante caída de red o falta de sesión. Webhook confirmado por servidor, no URL de retorno, determina suscripción.
5. Revisar flujos existentes de Stripe y Mercado Pago en entorno de prueba. No realizar pagos reales. Confirmar cancelación, retorno al CAD, expiración, renovación, cuenta ya paga y ausencia de doble cobro.
6. Diferenciar actualizaciones del CAD web y del runtime nativo. Para este último usar futura distribución verificable, hashes y firma según plataforma. No presentar binarios sin validar como producción.

## Prueba física sin gastos
- Mac Intel 2015: registrar versión de macOS y navegador; probar primero PWA.
- PC Windows: descargar artefacto de prueba desde GitHub Actions con sesión iniciada, solo si es compatible y las protecciones del sistema lo permiten. Probar inicio, WebGL, 2D, 3D, guardado local, DXF, IFC, PDF, cierre y reapertura.
- Repetir en otra PC con misma cuenta de prueba. Verificar que fecha de prueba y plan coincidan y que se mantenga la geometría.
- Probar expiración con cuenta de prueba controlada, no alterar usuarios reales.
- Bloqueantes de publicación: sesión de escritorio, vencimiento, actualizaciones del ejecutable, instalación física, revisión de seguridad y firma/notarización si se opta por distribución nativa. No afirmar funcionamiento offline completo.

No se han realizado cambios al servidor de pagos para este traspaso.
