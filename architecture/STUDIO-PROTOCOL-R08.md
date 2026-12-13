# Protocolo de dibujo arquitectónico ArqAssist — revisión 08
Fuente verificable: assets/plans-vectorized/v1/trace-20261212-01.dxf y las tres plantas de la revisión 08 publicadas el 12/12/2026 (commit 9878af7b9a0580e06c0e94fb502359aca753cb67). Las plantas redibujadas son interpretaciones de referencia, no planos ejecutivos.

## Unidades y representación
- Modelo geométrico en metros, 1:1, independiente del zoom. Convertir al sistema de unidades del dibujo al insertar; no escalar artefactos para encajarlos.
- Lámina de referencia 1:100; verificar escala de salida y cotas generales antes de entregar.
- Acotado automático de viviendas: ancho y largo exteriores en A-DIMS; ancho y profundidad libres de dormitorios, estar, comedor, cocina y demás ambientes principales (desde 8 m² y 1,80 m de lado menor) en A-DIMS-INT. Usar cotas CAD nativas con precisión de dos decimales, punta 0,00 mm, en metros.
- Indicar superficie cubierta estimada cuando el motor la ha calculado; no confundir el área de la envolvente rectangular con la superficie cubierta de una planta irregular. Ubicar cotas interiores buscando minimizar cruces con mobiliario; revisar legibilidad en la lámina. No acotar juntas variantes independientes.
- Muros unidos y recortados en ambos lados de cada vano. Relleno de muros sin atravesar puertas o ventanas. Fondo CAD oscuro, papel blanco, jerarquía de puntas en mm de impresión.

## Tabla de capas comprobada en el DXF R08
| Layer | Color RGB en pantalla | Punta mm |
|---|---|---:|
| A-WALL | blanco/negro según fondo | 0.40 |
| A-WALL-HATCH | blanco/negro según fondo | 0.00 |
| A-DOOR | #f2bc79 | 0.09 |
| A-DOOR-LEAF | #f2bc79 | 0.05 |
| A-WIND | #82d5ff | 0.09 |
| A-WIND-GLASS | #82d5ff | 0.00 |
| A-FIXT | #8ae3df | 0.15 |
| A-FURN | #e1b5ff | 0.13 |
| A-CASE | #c9e28c | 0.13 |
| A-KITCH | #ffd17d | 0.13 |
| A-FLOR | blanco/negro según fondo | 0.05 |
| A-DECK | #d3c3a5 | 0.05 |
| A-DECK-HATCH | blanco/negro según fondo | 0.00 |
| A-ANNO | blanco/negro según fondo | 0.09 |
| A-DIMS | blanco/negro según fondo | 0.00 |
| A-SITE | #c1cfb6 | 0.09 |
| A-STAIR | #e2c7a3 | 0.13 |
| A-CAR | #b8cee8 | 0.13 |

## Reglas de proyecto
- Buscar plantas compatibles antes de generar una vivienda definida solo por superficie; mostrar cuatro y permitir elegir o generar una nueva.
- Mantener bloques editables, dimensiones reales, capas y propiedades de origen al importar. Distinguir referencia raster de CAD verificable.
- Puertas de dormitorios de al menos 0.75 m según protocolo de estudio; verificar paso libre y normativa aplicable.
- Camas de referencia de 2.00 m de largo, anchos según tipología; placares de 0.60 m de profundidad. Usar símbolos de biblioteca, no deformarlos.
- Inodoro y bidé con respaldo al muro, preferentemente juntos, control de giro de puerta y holguras. No omitir piezas solicitadas.
- Circulación entre caras terminadas: objetivo mínimo de diseño 0.90 m y preferente 1.10 m; no sustituye comprobación normativa o de accesibilidad.
- Cocina con mesadas y equipos de tamaño real; revisar continuidad y espacio de trabajo.
- Rechazar plantas con geometría incompatible en vez de ocultar fallos.

## Integración y límites
La generación nativa adopta las capas principales R08, colores y espesores; añade cotas generales en viviendas de una variante. La galería nativa usa familias cromáticas diferenciadas sobre papel blanco. Se mantienen los bloques de origen sin alterar definiciones existentes. La capa A-DIMS-INT se usa para separar cotas interiores; es una extensión operativa. POOL-WATER se conserva como capa específica.
Pendiente verificar en navegador y exportación DXF/PDF: herencia de propiedades de bloques, capas internas de hojas y vidrios, hatch persistente y ploteo 1:100. No se afirma que todas las plantas importadas o referencias estén normalizadas ni que la IA haya sido reentrenada.
