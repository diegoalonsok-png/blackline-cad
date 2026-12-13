# Protocolo maestro — Dibujo, revisión y aprobación de plantas CAD

**Versión 2.0 unificada: 13 de diciembre de 2026.** Proyecto de control de calidad de plantas arquitectónicas de Blackline CAD2D3D BIM, Blackline Plans y ArqAssist. Criterios establecidos por Diego Kurilo. Estado: activo; ninguna planta se considera aprobada sin revisión individual expresa.

## 1. Regla de trabajo
Trabajar una sola planta por vez. Conservar PDF, imagen y CAD originales. Convertir PDF vectoriales a DXF editable; si es raster, redibujar con geometría arquitectónica. No publicar un trazado automático deficiente. Mostrar planta completa y detalles a Diego, corregir y obtener aprobación antes de pasar a otra. No borrar originales; retirar de galerías los planos que incumplan los requisitos. No confundir formato CAD con calidad. Este documento es la referencia operativa única; los documentos anteriores se conservan como evidencia histórica. La revisión editorial no impide importar y editar directamente archivos originales. Estados: pendiente, en corrección, retenida, aprobada explícitamente y publicada. No equiparar aprobación gráfica con certificación constructiva.

## 2. Escala y dimensiones
Modelo en metros 1:1. Calibrar mediante cotas fiables o artefactos y puertas reconocibles; contrastar referencias independientes cuando sea posible. Puerta nominal de dormitorio 0,75 m; mesada de cocina mínima 0,60 m de profundidad; placard nominal 0,60 m. Referencias Neufert: inodoro 0,38 × 0,70 m, bidé 0,38 × 0,60 m, cama individual 0,95 × 1,95 m o 1 × 2 m, cama matrimonial según modelo (p. ej. 1,45 × 1,95 m), bañadera 0,75 × 1,70 m. Son patrones nominales, no valores universales. Distinguir hoja, luz libre y vano. Una vez corroborada la escala general, bloquearla: si una cama o inodoro tienen dimensiones incorrectas, corregir el objeto localmente con un bloque normalizado, no escalar todo el plano. Si no cabe, corregir distribución sin deformar artefactos. Registrar la escala estimada cuando no haya cotas fiables.


### Calibración reproducible
Medir entre extremos reales del objeto. Para cada referencia, k_i = dimensión nominal en metros / longitud medida en el dibujo. Contrastar al menos dos referencias independientes, preferentemente en ejes distintos; usar la mediana si concuerdan. Una diferencia mayor al 5% es umbral propuesto de revisión, no rechazo automático. No utilizar un objeto claramente deformado para recalibrar el conjunto. Solo reabrir el factor global si varias referencias fiables lo contradicen sistemáticamente. Una puerta de 15 unidades y una mesada de 12 unidades, tomando 0,75 m y 0,60 m respectivamente, dan k=0,05 m/unidad. En láminas NTS o raster, no asumir proporcionalidad; si no hay referencias concordantes, conservar como referencia. Registrar por objeto medida inicial, medida final, fuente, posición, orientación y motivo de corrección. Si existe una única referencia típica, la escala sigue siendo estimada.

### Referencias adicionales
Ducha 0,80 × 0,80 o 0,90 × 0,90 m; fregadero 0,60 × 1,00 m; cama matrimonial 1,45 × 2,00 m como variante de la cuarta edición inglesa. Neufert, *El arte de proyectar en arquitectura*, sección de simbología de planos, y *Architects’ Data*, 4.ª edición, p. 11, según el [registro de cotejo](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/docs/PDF-CAD-REVIEW-20261213.md). La puerta de 0,75 m y profundidad mínima de mesada de 0,60 m son criterios del titular; no presentarlos como mínimos legales ni atribuirlos al manual sin cotejo específico. Priorizar las cotas fiables y fichas de fabricante.

## 3. Muros y accesos
Todos los encuentros L/T/X y oblicuos deben estar unidos por sus caras, sin solapes ni líneas internas sobrantes; cerrar remates reales, mantener vanos. Comprobar contornos y espesores. En L, intersectar ambas caras; en T, terminar las caras del tabique en la cara receptora; en X, eliminar segmentos internos redundantes. Cerrar extremos libres y jambas sin clausurar vanos. Medir coordenadas y revisar a zoom de detalle: una miniatura no demuestra continuidad. Cada ambiente cerrado debe tener acceso funcional; verificar particularmente dormitorios, baños, estudio y vestidor. Las cocheras deben tener portón vehicular, no ventanas en el acceso.

## 4. Carpinterías y equipamiento
Puertas con marco, hoja, bisagra y arco de giro ajustados al vano. Ventanas con marco perimetral, hojas, vidrios y montantes si son de vidrio repartido. Comprobar interferencias. En baños completos de la biblioteca, prever bidé; un toilette puede justificar su ausencia. Inodoros y bidés con respaldo contra cara interior del muro según tipo; lavatorios, duchas y bañeras accesibles, circulación suficiente, puertas sin choque. Camas y mesas de luz dentro de la habitación sin invadir muros; placares contra pared, cocina con mesadas, bacha y electrodomésticos a tamaño real; vehículos y acceso compatibles.

## 5. Cotas
Cotas interiores de filo interior a filo interior de pared, vinculadas a las caras y esquinas reales. Cotas exteriores de filo exterior a filo exterior cuando correspondan. Líneas auxiliares de cota hasta puntos arquitectónicos reales, no ejes arbitrarios. Verificar medidas de ambientes, superficie y perímetro; no confundir superficie de envolvente con cubierta.

## 6. Layers, colores y espesores
| Capa | Espesor de punta orientativo | Color de referencia en CAD oscuro |
|---|---:|---|
| Muros cortados | 0,40–0,50 mm | Blanco/gris claro |
| Marcos de puertas y ventanas | 0,25–0,30 mm | Ocre / celeste |
| Hojas de puertas | 0,25 mm | Ocre |
| Hojas de ventanas | 0,18 mm | Celeste |
| Vidrios y giros | 0,09 mm | Celeste / ocre |
| Sanitarios | 0,18 mm | Turquesa |
| Mobiliario y camas | 0,18 mm | Violeta |
| Placares | 0,18 mm | Verde claro |
| Cocina | 0,18 mm | Ocre |
| Cotas y textos | 0,09–0,13 mm | Claro |
| Solados y tramas | 0,09 mm | Neutro |
Separar portones, muros/hatch, puertas/marcos/hojas, ventanas/marcos/vidrios, sanitarios, muebles, cotas, textos y pisos. Usar capas efectivas y bloques editables; colores BYLAYER cuando proceda. Patrón gráfico: Pabellón compacto, trace-20261211-01.dxf, sin considerar aprobada su distribución sanitaria. Espesores ajustables a escala de impresión. Separar también herrajes (0,13 mm), rieles (0,09 mm) y muros secundarios (0,35 mm como objetivo gráfico). No basta declarar capas vacías: comprobar entidades y definiciones de bloque. No recolorear ni modificar archivos originales del usuario sin consentimiento.

## 7. Control y publicación
- [ ] Original identificado, atribución y derechos registrados.
- [ ] Escala y medidas revisadas.
- [ ] Muros unidos y aberturas correctas.
- [ ] Accesos y distribución de todos los ambientes.
- [ ] Artefactos, cocina, camas y autos comprobados.
- [ ] Capas, colores, espesores y bloques editables.
- [ ] Cotas interiores/exteriores verificadas.
- [ ] Apertura e inserción en CAD2D3D probadas; coincidencia de SVG/PNG y DXF; DWG solo si generado y verificado.
- [ ] Revisión visual y aprobación explícita de Diego.
- [ ] Publicación en Plans y ArqAssist tras pruebas y fusión segura.


### Publicación segura y trazabilidad
Una ficha aprobada debe enlazar a PDF original cuando exista, DXF y miniatura concordantes, atribución, licencia, escala, superficie y revisión. DWG solo si existe conversión real y verificada. Comprobar búsqueda e inserción en Plans y ArqAssist, edición, guardado y reapertura. Mantener originales y retirar selectivamente por ID/título exacto. No relajar pruebas para fusionar: rama aislada, PR, diff, suite de regresión, Chrome real, checks específicos y verificación de producción en sesión limpia y con caché previa; registrar SHA y evidencia. Ante fallo, conservar o recuperar último SHA realmente validado sin afectar datos ni cambios ajenos. La protección administrativa de main no se ha constatado. Ver [protocolo de estabilidad](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/docs/CAD-STABILITY-PROTOCOL.md).

## 8. Planta activa: vivienda en H, cuatro dormitorios
ID: trace-20261213-01. Estado: NO APROBADA. Ya se modificaron algunos encuentros exteriores, dos camas, 16 ventanas, 11 puertas y cotas exteriores en la rama de revisión. Diego detectó que persisten encuentros interiores incorrectos, habitaciones sin acceso, vestidor cerrado, falsas ventanas en cochera en lugar de portón, baños incompletos y cotas interiores mal ancladas. Terminar estas correcciones antes de cualquier segunda vivienda. No afirmar que ya están resueltas. No fusionar como definitiva antes de pruebas y aprobación.
[DXF de trabajo](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/assets/plans-vectorized/v1/trace-20261213-01.dxf) · [SVG de trabajo](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/assets/plans-vectorized/v1/trace-20261213-01.svg)

## 9. Documentación y continuidad
[Protocolo de revisión individual](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/docs/HOUSE-PLAN-REVIEW-20261213.md)

[Auditoría DXF y patrón gráfico](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/docs/HOUSE-DXF-AUDIT-20261213.md)

[Conversión PDF a CAD y Neufert](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/docs/PDF-CAD-REVIEW-20261213.md)

[PR de trabajo #567](https://github.com/diegoalonsok-png/blackline-cad/pull/567) · [Blackline Plans](https://blackline-cad.org/plans/). Registrar nuevas correcciones, fecha, archivos, pruebas y decisión de aprobación.

## 10. Registro histórico de revisión editorial
| Planta | Estado editorial | Motivo |
|---|---|---|
| CASA-F824638467 | Retirar temporalmente | Distribución y dibujo observados por titular |
| CASA-6AE7CA8B21 | Retirar hasta corregir | Puertas no llegan al vano |
| CASA-F3DD905CC3 | Retirar hasta corregir | Puertas mal colocadas |
| CASA-7A316F1103 | Retirar | Dibujo rechazado |
| CASA-52D75D7D0B | Retirar | Dibujo rechazado |
| CASA-E4BB3511F2 | Retirar | Dibujo rechazado |
| CASA-29CF7B4BBB | Retirar | Dibujo rechazado |
| Casa angular with two cocheras and terraza | Retirar | Dibujo rechazado; ya incluida en exclusiones previas |
| Casa with two patios and garaje triple | Retirar temporalmente | Revisión visual pendiente de corrección |
| Casa en V con terraza y sala integrada | Retirar temporalmente | Revisión visual pendiente de corrección |
| CASA-B2CB8ACEFA | Pendiente de revisión individual | Revisar encuentros de muros; no retirar automáticamente |

## 11. Auditoría inicial de los 16 DXF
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

La auditoría es histórica: diez retenciones reversibles y seis pendientes, ninguna aprobación. Las retenciones de esta tanda se aplicaron en Plans en la rama de trabajo; no se certifica su efecto en ambos sitios hasta verificarlo. No confundir el inventario de 441 de la captura con una auditoría completa. No se inspeccionó la totalidad de tipologías, nativas y archivos R2. El estado actualizado de trace-20261213-01 figura en la sección 8.

## 12. Registro de conversiones PDF
### 01 — Casa Kew, planta baja
Fuente: Williams Chien, [Kew Ground Floor.pdf](https://commons.wikimedia.org/wiki/File:Kew_Ground_Floor.pdf), CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/).
Original local: assets/plans-archive/v1/commons-19131954.pdf. SHA-256 del catálogo: fa15124a65f1d4af1d35d5c82967df11200bc39c59a6e685809d67c9cd0decec.
Escala de ploteo declarada por la fuente: 1:100; A4 595.22 x 842 pt. Factor de conversión 0.0352777778 m/pt. No hay cota independiente identificada en la lámina. La escala nominal no se certifica como medida levantada.
Extracción directa de los ocho streams FlateDecode de la página: 195 entidades (150 trayectorias de trazo y 45 contornos de relleno, principalmente rótulos convertidos a curvas). Coordenadas finitas, curvas cúbicas aproximadas a 12 segmentos, rectángulos conservados como polilíneas cerradas. Extensión total de la lámina dibujada 18.8743 × 22.6466 m, incluyendo calle y terreno, no superficie construida.
DXF preliminar: assets/pdf-cad-review/commons-19131954-kew-ground-floor-preliminary.dxf, AC1015, INSUNITS=6 (metros), capas PDF_TRAZOS y PDF_ROTULOS_CONTORNOS con espesores gráficos provisionales 0.18 y 0.09 mm. No se han reconstruido semánticamente muros, vanos, mobiliario ni bloques sanitarios. El original presenta geometría esquemática, no permite confirmar detalles de todos los artefactos. No inventar información de la obra.
Estado: borrador vectorial editable, no aprobado, fuera de galería. Se requiere revisión de apertura real en CAD, comparación visual con original, medida independiente, redibujo por capas y revisión por titular. DWG no generado. Derivación distribuida CC BY-SA 3.0, cambios indicados.

### 02 — Gottlieb House, planta baja
Original commons-19056788.pdf. Lámina marcada NTS (not to scale), dibujo esquemático sobre plano. Comprobar primero si hay artefactos o aberturas identificables y concordantes para estimar la escala; si la geometría no es proporcional o no hay referencias fiables, no publicar un CAD dimensional hasta conseguir documentación suficiente. Fuente: https://commons.wikimedia.org/wiki/File:Gottlieb_House_Ground_Floor_Plan.pdf.

### Pendientes (no inspeccionados en detalle)
- commons-19056807: Gottlieb, planta alta.
- commons-31682296: Gamble House, primera planta.
- commons-97632749: libro histórico de Shoppell, seleccionar página concreta antes de revisar.

## 13. Estado y continuidad
El registro de estabilidad anterior conserva un CI con 1443 aprobadas, 16 fallidas, 2 omitidas y E2E Chrome aprobado (ejecución 49159833948); es histórico, no la última ejecución comprobada ni certificación de estabilidad. Este protocolo no implementa por sí solo los controles del motor ni aprueba la primera vivienda. Mantener una sola fuente normativa y actualizar el registro de trabajo al completar cada revisión.
