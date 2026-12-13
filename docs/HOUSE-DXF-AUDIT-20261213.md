# Auditoría de DXF — 13 diciembre 2026
Inspección de los 16 DXF de assets/plans-vectorized/v1 que aún no estaban en qualityHold: tablas LAYER (grupo 370), ENTITIES por capa, BLOCK e INSERT. No certifica continuidad geométrica ni dimensiones.
| ID | Hallazgo | Decisión |
|---|---|---|
| trace-20261211-01 | MUROS 0.50 mm, marcos separados 0.30 mm, sanitarios en polilíneas | Pendiente de revisión geométrica |
| trace-20261211-02 | Igual estructura de capas y espesores | Pendiente |
| trace-20261211-03 | Igual estructura de capas y espesores | Pendiente |
| trace-20261211-04 | Igual estructura de capas y espesores | Pendiente |
| trace-20261211-05 | Igual estructura de capas y espesores | Pendiente |
| trace-20261211-07 | ABERTURAS única para puertas y ventanas, sin INSERT | Retirar temporalmente |
| trace-20261211-10 | ABERTURAS única, sin INSERT | Retirar temporalmente |
| trace-20261211-11 | ABERTURAS única, sin INSERT | Retirar temporalmente |
| trace-20261212-01 | A-DOOR/A-WIND separados; A-FIXT: 1 WC, 0 bidé identificado | Retirar hasta revisar baño |
| trace-20261212-02 | A-DOOR/A-WIND separados; A-FIXT: 2 WC, 0 bidé identificado | Retirar hasta revisar baños |
| trace-20261212-03 | A-DOOR/A-WIND separados; A-FIXT: 2 WC, 1 bidé | Pendiente: verificar si otro es toilette |
| trace-20261213-01 | A-WALL 0.40 mm; 3 WC, 0 bidé identificado en A-FIXT | Retirar hasta revisar baños |
| trace-20261213-02 | A-WALL 0.40 mm; 4 WC, 0 bidé identificado en A-FIXT | Retirar hasta revisar baños |
| trace-20261213-03 | A-WALL 0.40 mm; 3 WC, 0 bidé identificado en A-FIXT | Retirar hasta revisar baños |
| trace-20261213-04 | A-WALL 0.40 mm; 3 WC, 0 bidé identificado en A-FIXT | Retirar hasta revisar baños |
| trace-20261213-05 | A-WALL 0.40 mm; 1 WC, 0 bidé identificado en A-FIXT | Retirar hasta revisar baño |

Diez retiros reversibles mediante qualityHold en plans/index.html, cuyo catálogo alimenta ArqAssist. No se borran archivos originales. Los siete casos sanitarios contienen únicamente INSERT en A-FIXT; no se identificaron bloques de bidé. Es una retención provisional, no una conclusión normativa ni verificación de objetos fuera de A-FIXT. Un toilette puede justificar excepción.

Seis pendientes, ninguna aprobada. El resto del catálogo (tipologías, nativas y originales R2) no se auditó en este lote. El índice R2 assets/user-cad/v1/catalog.json no está disponible mediante API de GitHub. No inferir capas ni espesores por una miniatura.

## Estándar gráfico y técnico
Modelo 1:1; muros cerrados en esquinas L/T/X; aberturas con marcos, hojas, giros y vidrios ajustados al vano; sanitarios contra pared con circulación libre; mobiliario en medidas reales; capas independientes; cotas y textos legibles; miniatura coherente con DXF. Jerarquía sugerida de plumas: muros cortados 0.40–0.50 mm, marcos 0.25–0.30 mm, mobiliario y sanitarios 0.13–0.18 mm, cotas y líneas auxiliares 0.09–0.13 mm, según escala de impresión. Los espesores son objetivos gráficos, no una normativa legal. Verificar en escala, incluyendo apertura y exportación CAD. La apariencia no reemplaza la aprobación individual por el titular.

## Patrón visual aprobado como referencia de estilo por el titular (no aprobación integral de la planta)
Captura del 13/12/2026, 17:53:03. La consola identifica "Compact pavilion · 2 bedrooms insertado · 197 objetos · 13 blocks". Coincide por título con trace-20261211-01, Pabellón compacto · 2 dormitorios. Fuente: assets/plans-vectorized/v1/trace-20261211-01.dxf. La identidad exacta del archivo cargado se infiere del título y no de un hash de sesión.

Todas las viviendas deben alcanzar un nivel comparable de detalle y legibilidad en el espacio MODEL 1:1: muros blancos/gris claro, puertas cálidas (ocre), ventanas celestes, sanitarios turquesa, camas y mobiliario violeta, placares verde claro, cotas y etiquetas legibles, solados con tramas finas. Estos son colores visuales de referencia para fondo oscuro, no los valores exactos de la tabla de colores del DXF. Conservar colores por capa (BYLAYER) donde proceda; no recolorear indiscriminadamente archivos de usuarios ni alterar el núcleo CAD.

El DXF de referencia contiene 26 capas declaradas, entre ellas MUROS 0.50 mm, PUERTAS_MARCOS 0.30, PUERTAS_HOJAS 0.25, PUERTAS_BATIENTES 0.09, PUERTAS_HERRAJES 0.13, VENTANAS_MARCOS 0.30, VENTANAS_HOJAS 0.18, VENTANAS_VIDRIOS 0.09, VENTANAS_RIELES 0.09, SANITARIOS/MOBILIARIO/COCINA 0.18, COTAS 0.13 y solados 0.09. Incluye INSERT, DIMENSION, TEXT, LWPOLYLINE y HATCH. Las capas de objetos deben utilizarse efectivamente en el modelo o definiciones de bloque; no basta declararlas vacías.

Antes de publicar cada planta: cotejar miniatura y espacio CAD, verificar geometría, esquinas, marcos y sanitarios; mostrar planta completa y detalle de baños y aberturas al titular. La captura es un patrón gráfico, no una validación de todas las dimensiones ni de los artefactos. En el baño visible se distingue inodoro, ducha y lavatorio, pero no se constata un bidé. Revisar fuente y corregir si corresponde. Mantener registro individual y retirar solo las viviendas rechazadas, sin impedir editar los originales por importación directa.
