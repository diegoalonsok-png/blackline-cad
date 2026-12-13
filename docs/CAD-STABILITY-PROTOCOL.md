# CAD2D3D BIM — Protocolo de estabilidad y publicación
**Versión 1.0 · 13 diciembre 2026 · Estado: política técnica; la protección administrativa aún debe configurarse.**

Incidente de referencia: [#566](https://github.com/diegoalonsok-png/blackline-cad/issues/566). Un script de Convert dentro de una plantilla de impresión y la pérdida del puente de extensiones dejaron el shell visible sin motor operativo. No basta con una captura, un HTTP 200 ni una prueba de sintaxis.

## 1. Flujo obligatorio
1. Partir de main actualizado; aislar cada reparación en rama y PR. No sobrescribir cambios ajenos ni mezclar novedades con estabilización.
2. Revisar diff, especialmente index.html, registro de extensiones, importación/exportación, estado del documento y service worker. No incrustar etiquetas script crudas dentro de plantillas JS; no reemplazar bloques mediante coincidencias ambiguas.
3. Ejecutar la suite completa existente y la prueba de Chrome real. Registrar SHA, enlace de ejecución, aprobadas, fallos y omisiones. Una omisión necesita justificación y, si es una función de producción, un entorno alternativo de prueba.
4. Ejecutar inventario de comandos y alias EN/ES/PT, verificar resultados y no solo presencia. Completar matriz de la sección 2, incluir regresión reproducible para cada incidente.
5. Exigir revisión, check Blackline CAD regression checks exitoso y checks especializados afectados antes de fusionar. **No fusionar ni publicar con fallos no resueltos**. No relajar assertions ni convertir fallos a warnings.
6. Publicar únicamente SHA validado. Verificar el sitio servido en sesión limpia, sesión existente con caché antigua, recarga y documentos previos. Registrar SHA publicado, hora, navegador y resultados.
7. Registrar último SHA realmente estable y procedimiento de revert específico. Ante una caída detener nuevas funciones, restaurar versión validada sin destruir datos ni revertir trabajo independiente, comprobar navegador y documentar causa raíz.

## 2. Matriz mínima de aceptación
| Subsistema | Prueba funcional requerida |
|---|---|
| Arranque | Motor, canvas, capa activa, número de capas DOM, registro de comandos, seis pestañas Ribbon, ausencia de errores bloqueantes |
| Dibujo 2D | LINE, PLINE, RECTANG, CIRCLE, ARC, ELLIPSE, POLYGON, WALL; geometría, coordenadas, unidades, snaps |
| Edición | MOVE, COPY, ROTATE, SCALE, MIRROR, OFFSET, TRIM, EXTEND, FILLET, CHAMFER, ERASE, JOIN, EXPLODE; selección, cancelación, UNDO/REDO |
| Capas y precisión | Visibilidad, bloqueo, AISLAR/OCULTAR, restauración, grosor, color, OSNAP, ORTHO, POLAR |
| Anotación y salida | Cotas, texto, hatches, layouts, escala, impresión PDF |
| Documentos | Guardar, abrir, restaurar, idioma, fallo de almacenamiento, Split independiente y preservación de ambos archivos |
| Formatos | DXF round-trip con geometría/capas/bloques, DWG soportado y error explícito si no, JSON/CADJSON, JSON3D |
| Bloques/plantas | Búsqueda, galería, vista previa, inserción, referencias, escala, capas |
| ArqAssist | Texto, voz simulada y prueba manual real, rutas, biblioteca, planta editable, muros/aberturas, control dimensional |
| 3D/BIM | Carga diferida, sólido, transformaciones, vista, sol/sombra, IFC, inventario, persistencia |
| Convert/Search | Transferencia al CAD, nombres seguros, conversión real, cancelación, resultados locales, privacidad y fallos de proveedor |
| Navegación | Chrome y prueba manual Safari/Firefox; distintos tamaños; recarga y caché; sin borrar archivos del usuario |

### 2.1. Control arquitectónico de cada planta antes de exhibirla
- Encuentros L: las dos caras de cada muro deben prolongarse o recortarse hasta las intersecciones exactas correspondientes, interior y exterior. Sin huecos, solapes, extremos flotantes ni remates que sobresalgan. Aplicar también a encuentros oblicuos, no solo a 90°.
- Encuentros T: ambas caras del tabique deben llegar a la cara correspondiente del muro receptor; no atravesar el muro ni dejar separación. Encuentros X: resolver las intersecciones y eliminar segmentos internos redundantes.
- Cerrar con una cara transversal los extremos libres intencionales (p. ej., muretes) y jambas de vanos. Nunca cerrar un vano de puerta o ventana al reparar las esquinas.
- Puertas y ventanas: jambas, marco, hoja y arco de giro coinciden con el vano real; dimensiones y circulación comprobadas en unidades del modelo.
- Cotejar en zoom de detalle y medir las coordenadas del DXF original, verificar DWG y miniatura; una apariencia correcta a escala reducida no prueba continuidad. No modificar geometría importada automáticamente sin consentimiento.
- Los defectos de diseño en CAD existente no deben degradar el archivo a referencia raster ni impedir su edición. Retirar individualmente de la galería pública los planos señalados por el titular, conservar originales y restituir solo después de corregir y revisar.
- En revisión editorial desde el 13/12/2026: CASA-F824638467 (distribución y dibujo), CASA-6AE7CA8B21 (puertas no ajustadas al vano), CASA-F3DD905CC3 (puertas mal colocadas). No eliminar archivos fuente.

## 3. Cobertura y evidencias
La matriz es un criterio de aceptación, no certificación de que cada comando se haya probado ya. Mantener casos automatizados y manuales trazables por comando, idioma, entrada, resultado, SHA y estado. No contar un comando como aprobado por existir en el registro o el Ribbon.
La prueba browser-command-e2e incluye arranque, capa activa, seis pestañas, PL/LINE/WALL, ArqAssist, referencias, modo Simple, guía de voz y BIM/sitio. Las pruebas de sintaxis complementan, no sustituyen, estas verificaciones.

## 4. Controles administrativos necesarios
- En Settings → Rules/Rulesets (o Branches), proteger main, exigir PR y check de regresión, bloquear force push y eliminación. No permitir bypass de rutina.
- Configurar el despliegue de producción para depender de checks exitosos del mismo SHA; si la publicación directa actual no lo permite, migrar a un workflow de despliegue condicionado y validarlo antes de activarlo.
- Guardar etiqueta/SHA de última versión estable únicamente después de completar la matriz y validar producción.
- Los controles administrativos no están certificados por la existencia de este documento. Verificar configuración y permisos explícitamente.

## 5. Estado de referencia
[CI 49159833948](https://github.com/diegoalonsok-png/blackline-cad/actions/runs/49159833948): 1443 aprobadas, 16 fallidas, 2 omitidas; E2E Chrome aprobado. El estado global sigue NO CERTIFICADO. Incidentes y pendientes en #566. No declarar estabilidad total hasta completar este protocolo.
