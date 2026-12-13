# PDF a CAD: revisión individual
13 diciembre 2026. Los originales se conservan; las derivaciones no aprobadas se guardan fuera de la galería editorial.

## Calibración dimensional por artefactos y aberturas (criterio del titular)
En ausencia de cotas fiables, utilizar objetos identificables del dibujo como patrones dimensionales, antes de redibujar. Referencias de proyecto: hoja nominal de puerta de dormitorio 0,75 m (distinguir hoja, luz libre y vano de obra); inodoro convencional aproximadamente 0,36–0,40 m de ancho por 0,65–0,75 m de profundidad, comprobando el modelo y si incluye depósito; mesada de cocina convencional de profundidad nominal 0,60 m como mínimo de diseño para esta biblioteca. Una mesada más profunda no equivale necesariamente a un error; no asumir 0,60 m exactos si se reconoce otro tipo. No confundir profundidad con longitud, ni medir islas como mesadas contra pared.
Para cada referencia medir la geometría PDF entre extremos identificables, no la caja de texto ni el espesor de la línea. Calcular k_i = dimensión real adoptada (m) / longitud medida (unidades PDF o dibujo). Contrastar al menos dos referencias independientes, preferiblemente en ejes distintos; usar la mediana si son concordantes. Umbral inicial de revisión propuesto: discrepancia relativa mayor al 5% obliga a inspeccionar referencias, escala no uniforme o deformación; no deformar ejes ni ajustar cada objeto por separado para forzar coincidencias. Si solo hay una referencia, etiquetar escala estimada, no certificada. Ejemplo: puerta de 15 unidades y mesada de 12 unidades dan k=0,05 m/unidad; escalar todo el plano una sola vez y dibujar en MODEL 1:1. Comparar luego artefactos, camas, vanos, espesores de muro y circulaciones; registrar medidas y fuentes por planta.
Una lámina NTS puede permitir estimar una escala si la geometría es proporcional y los patrones son concordantes; si es esquemática o deformada, conservar como referencia hasta obtener documentación más fiable. La escala nominal declarada en el PDF se contrasta con estos mismos patrones. No afirmar exactitud histórica o constructiva a partir de dimensiones típicas. El criterio de mesada >=0,60 m es una exigencia de diseño del titular para nuevas plantas o redibujos, no una afirmación de que todos los originales existentes tengan esa profundidad.

## 01 — Casa Kew, planta baja
Fuente: Williams Chien, [Kew Ground Floor.pdf](https://commons.wikimedia.org/wiki/File:Kew_Ground_Floor.pdf), CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/).
Original local: assets/plans-archive/v1/commons-19131954.pdf. SHA-256 del catálogo: fa15124a65f1d4af1d35d5c82967df11200bc39c59a6e685809d67c9cd0decec.
Escala de ploteo declarada por la fuente: 1:100; A4 595.22 x 842 pt. Factor de conversión 0.0352777778 m/pt. No hay cota independiente identificada en la lámina. La escala nominal no se certifica como medida levantada.
Extracción directa de los ocho streams FlateDecode de la página: 195 entidades (150 trayectorias de trazo y 45 contornos de relleno, principalmente rótulos convertidos a curvas). Coordenadas finitas, curvas cúbicas aproximadas a 12 segmentos, rectángulos conservados como polilíneas cerradas. Extensión total de la lámina dibujada 18.8743 × 22.6466 m, incluyendo calle y terreno, no superficie construida.
DXF preliminar: assets/pdf-cad-review/commons-19131954-kew-ground-floor-preliminary.dxf, AC1015, INSUNITS=6 (metros), capas PDF_TRAZOS y PDF_ROTULOS_CONTORNOS con espesores gráficos provisionales 0.18 y 0.09 mm. No se han reconstruido semánticamente muros, vanos, mobiliario ni bloques sanitarios. El original presenta geometría esquemática, no permite confirmar detalles de todos los artefactos. No inventar información de la obra.
Estado: borrador vectorial editable, no aprobado, fuera de galería. Se requiere revisión de apertura real en CAD, comparación visual con original, medida independiente, redibujo por capas y revisión por titular. DWG no generado. Derivación distribuida CC BY-SA 3.0, cambios indicados.

## 02 — Gottlieb House, planta baja
Original commons-19056788.pdf. Lámina marcada NTS (not to scale), dibujo esquemático sobre plano. Comprobar primero si hay artefactos o aberturas identificables y concordantes para estimar la escala; si la geometría no es proporcional o no hay referencias fiables, no publicar un CAD dimensional hasta conseguir documentación suficiente. Fuente: https://commons.wikimedia.org/wiki/File:Gottlieb_House_Ground_Floor_Plan.pdf.

## Pendientes (no inspeccionados en detalle)
- commons-19056807: Gottlieb, planta alta.
- commons-31682296: Gamble House, primera planta.
- commons-97632749: libro histórico de Shoppell, seleccionar página concreta antes de revisar.

## Incorporación tras aprobación
Mantener el PDF original y publicar el DXF revisado como ficha CAD con atribución y licencia, miniatura coherente, metadatos de escala, capas y espesores, y enlace de inserción en ArqAssist mediante el catálogo de Plans. No modificar el índice histórico para hacer pasar un borrador como plano certificado. PR #567 incorpora ruta PDF vectorial directa que aún requiere validación/fusión.
