# Entrega técnica · CAD2D3D BIM Desktop 0.2.0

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
2. Actualmente Electron abre la autenticación en navegador externo; la sesión no se transfiere automáticamente. Implementar autorización explícita de dispositivo con secreto aleatorio, desafío criptográfico, caducidad, redención de un solo uso, protección CSRF, límites de frecuencia y cookies seguras. No copiar cookies entre perfiles, exponer tokens en URL ni relajar aislamiento del renderer. Revisar seguridad antes de desplegar.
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
