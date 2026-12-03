# QA integral CAD2D3D · vivienda piloto 120 m²
Fecha: 2026-12-03. Protocolo a partir de la propuesta del usuario y Gemini.
## Modelo
Dos plantas de 60 m² (10 × 6 m), planta baja y planta alta. Fixture sintético de regresión en mm con contornos, vano esquemático, cota, hatch y circuito esquemático; no es un proyecto constructivo ni valida distribución. Los dos niveles se dibujan separados en el fixture. El caso físico completo deberá incluir estructura, muros, carpinterías paramétricas, escalera, losa, instalaciones, mobiliario y capas.
## Matriz de pruebas
| ID | Paso | Esperado | Observado / estado | Prioridad |
|---|---|---|---|---|
| X1 | Vincular dos plantas en mm en modelo m y unir XREF | 120 m², capas individuales, cota y hatch a escala | Defecto por inspección: XBIND no activaba preserveLayers. Corrección y prueba integrada de lógica agregadas; CI pendiente | P0 |
| X2 | Recargar referencia después de ocultar/bloquear capa | Mantener ajustes locales y usar archivo del dibujo correcto | Se identificó asociación de handle por nombre solamente; se vincula a definición exacta. Prueba agregada | P0 |
| X3 | Posponer recarga de nube | Marca de versión cargada no cambia hasta recarga | Antes se avanzaba el sello sin cargar. Corregido y prueba estática | P0 |
| D1 | Cambiar regla de bloque dinámico y comparar | DWGCOMPARE señala referencia afectada | Antes omitía dyn y preserveLayers. Corrección y prueba agregadas | P1 |
| P1 | Guardar/reabrir proyecto nativo; editar puertas y ventanas | IDs, parámetros, capas, cotas y geometría iguales | Pendiente navegador E2E | P0 |
| P2 | Exportar DXF/DWG y reabrir en CAD de escritorio independiente | Geometría, escala y atributos auditados; pérdidas documentadas | Pendiente ejecución con CAD externo | P0 |
| P3 | Modificar espesor de muro, ancho y giro de vano; editar escalera/losa | Planta, alzados y 3D coherentes, sin residuos | Pendiente E2E 2D/3D | P0 |
| P4 | Exportar IFC y reimportar en lector independiente | Unidades, niveles, tipos, materiales y aberturas consistentes | Pendiente prueba externa | P1 |
| P5 | Repetir con referencias densas y recuperar sesión interrumpida | Medir tiempo, FPS, memoria y recuperación sin pérdida | Pendiente benchmark navegador | P0 |
| P6 | Estados de visibilidad, stretch, flip y atributos de bloque | Geometría predecible, datos persistentes | Pruebas unitarias existentes; pendiente recorrido combinado | P1 |
## Regla de aceptación
No declarar paridad con suites de escritorio ni asignar puntuación global a tests parciales. Registrar paso, esperado, real, archivos, commit y entorno; no omitir fallos o pruebas saltadas. La prueba sintética cubre lógica, no una sesión visual completa. Priorizar P0 antes de mejoras estéticas.
