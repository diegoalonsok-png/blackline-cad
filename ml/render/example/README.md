# Render IA por ejemplo (PyTorch, se automejora)

Decisión del titular: el render trabaja **sobre la imagen**. Se le da una imagen de ejemplo (precargada o propia) y la IA pinta la vista de cámara imitando ese estilo. Sin geometría, sin vértices, sin C++ en la inferencia.

## Cómo aprende
- `scenes.cjs` genera edificios procedimentales originales (volúmenes, losas, ventanas, puertas, terrazas) con cámara y sol variados.
- `make_pairs.cjs` arma cada ejemplo de práctica: **cámara** (imagen común, con variaciones de exposición, balance y ruido), **ejemplo** (otro edificio pintado por el Estudio de croquis en un estilo al azar con colores, papel y trazo variados) y **objetivo** (el edificio de la cámara pintado en ese mismo estilo). Ninguna imagen de terceros.
- `train_example.py`: codificador de estilo (estadísticas por nivel → código de 64 valores) + U-Net pequeña modulada por el código (FiLM), ~400 mil parámetros. Pérdidas: L1, bordes, color a baja resolución, presencia de línea tolerante a 1–2 px y un crítico de parches (solo para entrenar).
- Exporta pesos int8 en `cad3d-example-model.js`.

## Automejora sin costo
`.github/workflows/render-example-ai.yml` corre cada 6 h en el runner público estándar (CPU): datos nuevos en cada tanda, retoma el último modelo aceptado y **solo acepta** si mejora el conjunto de control fijo. El modelo aceptado se publica en R2 (`assets/render-ai/v1/cad3d-example-model.js`, servido por `functions/assets/_middleware.js`); sin R2 sigue mejorando en la caché de Actions. El historial queda en `render-ai/train/history.json`.

## En el navegador
`assets/cad3d-example-worker.js` + `assets/cad3d-example-core.js`: TensorFlow.js con WebGL (placa de video) y respaldo en JavaScript puro a menor resolución. Archivos de TensorFlow.js alojados en `assets/vendor/tfjs/` (Apache 2.0). Ninguna imagen se sube.

## Siguiente nivel
Ejemplos reales del titular (acuarelas o croquis propios) como estilos extra y como pares de ajuste fino.
