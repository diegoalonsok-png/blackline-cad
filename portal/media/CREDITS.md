# Imágenes del portal
- `photogrammetry.webp`: captura de REALITY con 18 fotos de https://github.com/pierotofy/drone_dataset_sheffield_cross (dominio público, Unlicense).
- `editor-front.webp`, `3d-cubo.webp`, `3d-barrio.webp`: capturas propias de CAD2D3D.

## Recorrido de arquitectura

Videos sin audio en H.264 a 24 fps (1008 × 672), con fotogramas de portada WebP.
Se usaron los ejemplos y los motores de Blackline del commit `92b3ddd`.

- `tour.mp4` (14 s) muestra los 28 elementos de `assets/pabellon.3djson`. La cubierta y el cielorraso se elevan solo para explicar el modelo.
- `plan.mp4` (12 s) usa el lector DXF y el dibujo de CAD2D3D sobre `examples/plantas/vivienda-planta-baja.dxf`, con colores de presentación, zoom y cambios de visibilidad de capas.
- `bim.mp4` (16,92 s) combina la planta y el modelo 3D del mismo archivo `examples/dormitorio-doble-bim/dormitorio-doble.cadjson`. Se ocultan la planilla y la cubierta para ver el interior.

Son animaciones de presentación. Las vistas 2D se dibujaron con el motor del editor. En 3D se procesaron las mallas de `buildObject` del módulo CAD3D con cámara, iluminación y materiales para el video. No son capturas de pantalla ni mediciones del rendimiento en vivo. El visor interactivo simplifica las carpinterías y usa los registros originales para exportar.
