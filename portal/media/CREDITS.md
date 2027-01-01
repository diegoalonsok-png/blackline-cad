# Imágenes del portal
- `photogrammetry.webp`: captura de REALITY con 18 fotos de https://github.com/pierotofy/drone_dataset_sheffield_cross (dominio público, Unlicense).
- `fotogrametria-casa-es.mp4`, `fotogrametria-casa-en.mp4` y sus `.webp`: grabación de REALITY con 16 cuadros del video `House.mp4` de Piero Toffanin, https://github.com/pierotofy/dataset_house (CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/). Los videos se comparten con la misma licencia.
- `editor-front.webp`, `3d-cubo.webp`, `3d-barrio.webp`: capturas propias de CAD2D3D.

## Recorrido de arquitectura

Videos sin audio en H.264 a 24 fps (1008 × 672), con fotogramas de portada WebP.
Se usaron los ejemplos y los motores de Blackline (el recorrido del pabellón, del commit `92b3ddd`).

- `hero.mp4` (14,4 s), el video de portada, muestra el modelo `examples/casa-dos-plantas/casa-dos-plantas.3djson` desde la calle con luz de atardecer. La cubierta y la planta alta se elevan solo para mostrar los ambientes; al final el modelo pasa a una vista de líneas. `hero.webp` es su portada.
- `tour.mp4` (14 s) muestra los 28 elementos de `assets/pabellon.3djson`. La cubierta y el cielorraso se elevan solo para explicar el modelo. Ya no está en la portada; `tour.webp` sigue como imagen de la sección del pabellón.
- `plan.mp4` (21,5 s) dibuja las dos plantas de `examples/plantas/casa-dos-plantas.dxf` (casa de 323 m², escala 1:1, bloques editables) con su misma geometría, capas, rayados y cotas; tiene zooms, cambios de visibilidad de capas y vista en papel. Se genera con `python3 scripts/render-portal-plan-film.py`.
- `bim.mp4` (16,6 s) muestra el modelo `examples/casa-dos-plantas/casa-dos-plantas.3djson` exportado a GLB por el motor CAD3D, con materiales e iluminación de presentación. La planta alta y las cubiertas se separan solo para explicar los niveles.
- `casa-papel.webp`, `casa-3d.webp` y `casa-niveles.webp` son cuadros de esos dos videos.

Son animaciones de presentación. En el pabellón se procesaron las mallas de `buildObject` del módulo CAD3D, y en la casa el GLB que exporta ese mismo motor, con cámara, iluminación y materiales para el video. La planta de la casa abre en el editor 2D con 319 entidades. No son capturas de pantalla ni mediciones del rendimiento en vivo. El visor interactivo simplifica las carpinterías y usa los registros originales para exportar.

## Insertar bloques y plantas (22 dic 2026)

`insert-blocks-*.mp4`, `insert-plans-*.mp4` e `insert-arq-*.mp4` (17 a 19 s, en español e inglés) son grabaciones del programa real en Chrome: búsqueda, botón de inserción, clic en el dibujo y resultado. Se agregaron el cursor, los rótulos y los movimientos de cámara, y se abreviaron las esperas. La planta filmada en Blackline Plans es la tipología propia `T-3D-120a`. Se regraban con `scripts/portal-films/film.py`.

## Sombreados y láminas (24 dic 2026)

`hatch-*.mp4` (29 s, en español e inglés) muestra el programa real: biblioteca de sombreados dentro del dibujo, búsqueda, inserción y clic en la pileta, el estar y el jardín. Se agregaron el cursor y los movimientos de cámara, y se abreviaron las esperas. `lamina-patio.webp`, `lamina-pilar-en.webp` y `lamina-pilar-es.webp` son las láminas que arma el corte del CAD3D con las dos casas de ejemplo; la armadura dibujada es esquemática.

## Tutorial de bloques 2D (30 dic 2026)

`insert-blocks-palette-es/en.mp4` y sus portadas WebP se vuelven a grabar desde el editor CAD real y su galería lateral. Se usa la vivienda pública `examples/plantas/casa-dos-plantas.dxf`; se busca un sofá, se elige su miniatura y se inserta con un clic en el espacio de trabajo. La prueba verifica un nuevo `blockRef` nativo a escala 1:1, su definición editable y que no se eliminó ninguna entidad previa. Grabación sin audio, con cursor, rótulos y zoom de presentación, vía `scripts/portal-films/film.py blocks-palette es|en`.

## De un DWG a las láminas (31 dic 2026)

`dwg-axo-es/en.mp4` (42 s) y sus portadas WebP graban el programa real en Chrome con la vivienda pública `assets/ambientes/v1/amb-casa-2p-02.dwg`: apertura en CAD2D3D, paso a Axo, láminas, lámina eléctrica y una toma agregada. Se sumaron el cursor, los rótulos y los movimientos de cámara, y se abreviaron las esperas. Guion: `scripts/portal-films/dxf-axo.py`.

`foto-dwg-es/en.mp4` (28 s) y sus portadas graban el conversor real con una foto de costado del plano de ejemplo del propio sitio. Guion: `scripts/portal-films/foto.py`. `mind-casa-es/en.mp4` (44 s) graba Mind real: programa, planta, libro de Excel, bloques y carátula, todo resuelto en la computadora. Guion: `scripts/portal-films/mind-casa.py`. Sin imágenes de terceros.
