# Render IA: laboratorio tonal PyTorch aislado

Entrena una CNN de 11 canales con la misma disposición de tensores del prototipo sketch-cnn-11 de PR #340. Genera fachadas raster sintéticas propias, iluminación, máscaras de objeto y borde, cuatro estilos tonales y referencias analíticas. 128 escenas de entrenamiento, 32 de selección y 48 de test por semillas separadas; las familias procedimentales son compartidas. Evalúa MAE antes/después de un ajuste limitado, protección exacta de píxeles de fondo, bordes, puertas y ventanas, y efecto de cuantización int8. No mide fotorrealismo ni preferencia humana y no prueba el G-buffer real del CAD.

El laboratorio puede reanudar pesos locales confiables mediante --reanudar. No recupera automáticamente pesos entre ejecuciones, no cambia la interfaz ni integra el modelo en producción. No reemplaza el trabajo anterior #263/#340. Prioridad siguiente: validar con escenas G-buffer reales autorizadas, evaluar visualmente y comparar con render local existente antes de cualquier integración. CI usa solo runner estándar público Linux CPU; sin claves ni servicios de pago. Retención experimental tres días.

## Ciclo recurrente con control de regresiones

La ejecución horaria programada usa CPU estándar, sin servicios externos de inferencia. Reanuda el último checkpoint experimental aceptado de la rama principal si la caché está disponible, cambia semillas de entrenamiento y control, y conserva el anterior si no mejora la selección o empeora los controles cuantizados. La caché puede expirar; el artefacto por ejecución es temporal. No se despliegan pesos automáticamente al CAD. Los benchmarks son sintéticos de tono y no demuestran realismo fotográfico. La prueba visual con escenas reales autorizadas y un pipeline PBR sigue pendiente.

## Evaluación adaptativa v3

El entrenamiento incluye 256 escenas sintéticas de ocho familias, sobremuestreo de escenas con error alto, pérdida tonal combinada y una prueba de desafío fija de 96 escenas. Se conserva la prueba histórica original y se añade un control por estilo (tolerancia MAE 0,0005). El artefacto diagnostic.png presenta cuatro columnas (base, modelo seleccionado, referencia analítica y error absoluto amplificado ×4) para inspección humana. La ejecución se dispara también al modificar el laboratorio en main. El modelo no aprende fotorrealismo ni se autopublica; no modifica código de producción por sí mismo.

## Ciclo adaptativo v4

Se reordena la dificultad de las escenas en cada época respecto del objetivo tonal alcanzable con el límite de corrección del navegador. La selección de pesos se realiza en int8, no solamente con pesos flotantes. Al reanudar, se reduce la tasa de aprendizaje inicial y se aplica una reducción adicional cuando la validación se estanca; se limitan gradientes y se rechazan valores no finitos. El informe registra el límite de error alcanzable y la distancia residual respecto de él para distinguir estancamiento real de saturación de la corrección tonal. Se mantienen los controles anteriores y el checkpoint compatible v2. No se cambia el renderer de producción ni se presupone que una mejora sintética equivalga a fotorrealismo.

## Puente experimental v5 hacia geometría 3D

`gbuffer_scenes.cjs` genera escenas propias con intersección de rayos y cajas en 3D, sombras direccionales, materiales, vidrio, suelo, profundidad y normales. Ejecuta `prepare` y `paint` del motor JavaScript real (no captura WebGL). `evaluate_gbuffer.py` mide la transferencia del checkpoint cuantizado a 32 imágenes (4 familias, 2 cámaras, 4 estilos). Compara tres límites de mezcla, registra errores por estilo y protege exactamente fondo, bordes, vidrio y suelo. Es una prueba de transferencia fuera del dataset original, no una evaluación humana de calidad. No cambia la mezcla en producción ni acepta un candidato por estos resultados. El workflow conserva el informe `gbuffer-report.json` como artefacto. Siguiente paso: capturas G-buffer WebGL autorizadas y referencias visuales independientes.

## RGB-only artistic finish (v1)

User-directed image-only research: the network receives three RGB channels and four constant style codes. No CAD, C++, edge buffers, geometry or scene data are provided to it. Existing procedural render images supply original RGB fixtures. A separate residual CNN learns four original image-space recipes for graphite, watercolor, ink and clear color; no image warping, bounded per-channel corrections, family-separated train/validation/guard, fresh augmentation seeds and structure preservation checks. The hourly workflow restores/saves the accepted checkpoint separately and produces rgb-report.json and rgb-comparison.png. Synthetic teacher fidelity is not proof of real artist quality; use independently licensed or user-supplied real image pairs in future and visually approve before any production integration. No additional paid service or change to the public renderer.

## Puente al botón Render (beta local explícita)

El panel incorpora Cargar modelo PyTorch RGB y Retocar IA PyTorch (beta). El modelo seleccionado debe ser JSON de tensores int8, exportado por export_rgb.py; se valida y conserva en almacenamiento local. La inferencia usa un worker del navegador, sin servidor Python, claves, imágenes enviadas ni cambios geométricos. Se predice un campo residual en una copia reducida (máximo 192 px) y se aplica a la imagen original sin cambiar resolución o alfa. El botón estable Swin2SR y el render original permanecen intactos. El laboratorio sigue en Python/PyTorch en GitHub Actions cada hora; el artefacto incluye el JSON de prueba, no lo publica ni sustituye automáticamente. La beta es voluntaria y no constituye fotorrealismo validado. Se requiere comparación visual y prueba navegador antes de promoción.
