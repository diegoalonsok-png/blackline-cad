# PDF a CAD: revisión individual
13 diciembre 2026. Los originales se conservan; las derivaciones no aprobadas se guardan fuera de la galería editorial.

## 01 — Casa Kew, planta baja
Fuente: Williams Chien, [Kew Ground Floor.pdf](https://commons.wikimedia.org/wiki/File:Kew_Ground_Floor.pdf), CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/).
Original local: assets/plans-archive/v1/commons-19131954.pdf. SHA-256 del catálogo: fa15124a65f1d4af1d35d5c82967df11200bc39c59a6e685809d67c9cd0decec.
Escala de ploteo declarada por la fuente: 1:100; A4 595.22 x 842 pt. Factor de conversión 0.0352777778 m/pt. No hay cota independiente identificada en la lámina. La escala nominal no se certifica como medida levantada.
Extracción directa de los ocho streams FlateDecode de la página: 195 entidades (150 trayectorias de trazo y 45 contornos de relleno, principalmente rótulos convertidos a curvas). Coordenadas finitas, curvas cúbicas aproximadas a 12 segmentos, rectángulos conservados como polilíneas cerradas. Extensión total de la lámina dibujada 18.8743 × 22.6466 m, incluyendo calle y terreno, no superficie construida.
DXF preliminar: assets/pdf-cad-review/commons-19131954-kew-ground-floor-preliminary.dxf, AC1015, INSUNITS=6 (metros), capas PDF_TRAZOS y PDF_ROTULOS_CONTORNOS con espesores gráficos provisionales 0.18 y 0.09 mm. No se han reconstruido semánticamente muros, vanos, mobiliario ni bloques sanitarios. El original presenta geometría esquemática, no permite confirmar detalles de todos los artefactos. No inventar información de la obra.
Estado: borrador vectorial editable, no aprobado, fuera de galería. Se requiere revisión de apertura real en CAD, comparación visual con original, medida independiente, redibujo por capas y revisión por titular. DWG no generado. Derivación distribuida CC BY-SA 3.0, cambios indicados.

## 02 — Gottlieb House, planta baja
Original commons-19056788.pdf. Lámina marcada NTS (not to scale), dibujo esquemático sobre plano. No asignar escala ni convertir en CAD dimensional hasta conseguir documentación acotada. Fuente: https://commons.wikimedia.org/wiki/File:Gottlieb_House_Ground_Floor_Plan.pdf.

## Pendientes (no inspeccionados en detalle)
- commons-19056807: Gottlieb, planta alta.
- commons-31682296: Gamble House, primera planta.
- commons-97632749: libro histórico de Shoppell, seleccionar página concreta antes de revisar.

## Incorporación tras aprobación
Mantener el PDF original y publicar el DXF revisado como ficha CAD con atribución y licencia, miniatura coherente, metadatos de escala, capas y espesores, y enlace de inserción en ArqAssist mediante el catálogo de Plans. No modificar el índice histórico para hacer pasar un borrador como plano certificado. PR #567 incorpora ruta PDF vectorial directa que aún requiere validación/fusión.
