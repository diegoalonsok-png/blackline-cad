# Blackline — Protocolo de validación integral

Objetivo: comprobar flujos reales, no equiparar número de comandos o tests a calidad ni superioridad competitiva.

## Matriz de aceptación

| Flujo | Secuencia | Comprobación |
|---|---|---|
| Dibujo | LINE, PLINE, OFFSET, TRIM, HATCH, DIM, TEXT | Coordenadas, medidas, contornos, capas, selección y undo/redo |
| Arquitectura | WALL, vanos, bloques, sustitución, ArqAssist | Uniones, huecos, instancias editables, escala y circulación |
| Terreno | Polilínea cerrada, SITEANALYZE, huellas, distribución futura | Superficie, contención, programa y restricciones explícitas; no confundir huella con vivienda |
| BIM | Clasificación, niveles, materiales, cómputos, BIMAUDIT | Identificadores, áreas y volúmenes, advertencias, preservación de datos |
| 3D | Perfiles, extrusión, losas, perforaciones, escaleras, barandas, booleanas | Geometría válida, dimensiones, volumen y ausencia de corrupción |
| Documentación | Corte 3D a 2D, planillas, cotas, láminas y PDF | Escalas, niveles, coherencia y actualización; verificar asociatividad solo cuando exista |
| Intercambio | DWG/DXF/IFC/GLB y archivos nativos, guardar y reabrir | Comparar entidades, bloques, capas, unidades, metadatos y pérdidas explícitas |
| Interfaz | Ctrl+0, Cmd+0, barra flotante, Voice Guide, ArqAssist | Misma geometría, estado recuperable, controles visibles y accesibles |
| Recuperación | AUTOSAVE, AUDIT, DUPCHECK, UNDO/REDO, fallo de importación | No perder geometrías válidas; cancelación y recuperación verificadas |
| Rendimiento | 10k, 100k, 500k, 1M entidades sintéticas y archivos autorizados | Tiempo, memoria, percentiles de interacción y fallos; declarar límites |
| Aprendizaje | Práctica ArqAssist, datos autorizados y evaluación reservada | Distinguir heurísticas, casos ejecutados y entrenamiento de pesos; no inventar métricas |

## Niveles de prueba

1. Unitaria: funciones puras, geometría, conversión de unidades, entrada inválida.
2. Integración: combinar operaciones sobre el mismo dibujo, comparar antes/después.
3. Navegador: Chromium real y revisión manual en Safari/macOS y móvil; audio real solo en entornos compatibles.
4. Producción: verificar versión servida en Cloudflare Pages, rutas, recursos R2 y Workers independientemente; no confundir preview con producción.
5. Competitiva: repetir mismos casos y archivos en versiones identificadas de los CAD comparados, con hardware, navegador y datos equivalentes.

## Reglas de aceptación

- Conservar el dibujo original en fixtures; no sobrescribir proyectos reales.
- Registrar commit, entorno, fecha, comandos, entrada, resultado esperado, observado, duración y evidencia de fallo.
- No omitir silenciosamente pruebas o limitaciones. Un test simulado no acredita audio real, compatibilidad universal ni rendimiento.
- Bloquear fusiones si fallan regresiones críticas o hay pérdida de datos, medidas incorrectas, bloqueo reproducible o inconsistencias.
- Cada fallo reproducible genera una regresión antes de corregirse.
- Registrar por separado funciones existentes, parciales, propuestas y no verificadas.
- No usar infraestructura paga sin autorización.

## Primer flujo combinado

`tests/browser-command-e2e.test.cjs` amplía el flujo existente de LINE, PLINE, WALL y ArqAssist con Ctrl+0, comprobación de controles ocultos, guía de 27 comandos en dos idiomas y comparación del dibujo antes/después. No verifica salida acústica ni todas las combinaciones. El resultado debe obtenerse de CI, no de este documento.
