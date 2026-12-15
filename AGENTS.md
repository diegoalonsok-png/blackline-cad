# Reglas para agentes de IA (ChatGPT, Codex, Claude y otros)

Este repositorio es de Diego (blackline-cad.org). Antes de cambiar algo, respetá estas reglas fijas del dueño.

## 1. Diseño de la interfaz bloqueado (11 dic 2026)
- CAD2D3D muestra **una sola columna de paletas, a la derecha**. No hay paletas a la izquierda.
- El candado está en `workspace-upgrade.js` (`const LAYOUT_LOCK=true;`) y lo verifica `tests/layout-lock.test.cjs` (workflow `layout-lock.yml`).
- **Prohibido** desactivarlo, volver a mostrar la columna izquierda, los botones ◀ / ▣ de las paletas o el arrastre a flotante, salvo pedido explícito del dueño en el chat.
- No cambies la interfaz 2D/3D por iniciativa propia: el dueño quiere conservarla como está.

## 2. Otras reglas vigentes
- Cero menciones a AutoCAD, Autodesk u otras marcas comerciales de terceros en el sitio, guías y comparaciones.
- AdSense manual solo en las portadas de `/convert/`, `/blocks/` y `/plans/` (autorización del titular del 14 dic 2026). En Blocks y Plans, un único banner horizontal en el flujo del documento antes del pie, sin superponer controles. Lo verifica `convert/adsense-guard.cjs`. Nunca en CAD2D3D, Portal, Search ni fichas de detalle.
- No declarar funciones como "beta", "experimental" o "en desarrollo".
- No reponer el panel de render artístico/croquis que el dueño retiró.
- Antes de publicar, corré las pruebas del área que tocaste.

Ver también `PROJECT_MEMORY.md`.

## 3. Norma permanente del estudio para plantas arquitectónicas (13 dic 2026)
- Leer y aplicar [docs/architecture-plan-drawing-standard.md](docs/architecture-plan-drawing-standard.md) antes de generar, redibujar, corregir o publicar cualquier planta arquitectónica.
- Controlar escala por varias referencias reales, bloques, capas y vanos. Ventanas corredizas: marcos y perfiles 0,09 mm, vidrio 0,00 mm; puertas: marco y jambas 0,09 mm, hoja y arco 0,05 mm; artefactos de baño 0,15 mm. Cotas 0,00 mm. No hatch bajo carpinterías.
- Cotas interiores de filo interior de pared a filo interior de pared, líneas auxiliares en las caras o esquinas reales y entidades DIMENSION nativas. Baño completo con inodoro y bidé apoyados por detrás en pared, lavatorio y ducha o bañera. Cada puerta, ventana, portón, mueble y sanitario será un BLOCK/INSERT editable con su capa y espesor. No explotar objetos ni aprobar baños incompletos.
- Cumplir la auditoría del manual y no declarar una prueba ni aprobación que no se haya realizado.

## 4. Mejora incremental del CAD (12 dic 2026)
- Inventariar, comprobar, corregir, probar y fusionar. Reutilizar comandos, alias, módulos y motores ya existentes; no duplicar BIM, IFC, XREF, bloques dinámicos ni sus editores.
- Conservar la interfaz bloqueada, las asociaciones de geometría y el dibujo original ante errores. Comparar regresiones con la versión principal y registrar evidencia de pruebas interactivas y de intercambio DWG/DXF antes de afirmar equivalencia o publicar cambios que afecten esos flujos.
- Fusionar únicamente cambios verificados; distinguir rama, integración, despliegue y funcionamiento en producción. No ocultar pruebas fallidas.
