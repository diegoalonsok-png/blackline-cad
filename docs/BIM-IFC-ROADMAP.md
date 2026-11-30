# IFC4 y hoja de ruta BIM — 30 de noviembre de 2026

El lector admite archivos IFC4 externos compatibles con el subconjunto de geometría triangulada. La mejora admite m, cm y mm, colocaciones locales 3D anidadas, traslación y rotación en el caso externo. Se rechazan ciclos y geometría no admitida. No es un lector IFC general ni certificación buildingSMART. Límites: 18 MB, 1.000 objetos, 120.000 caras, 30.000 registros STEP. La geometría importada no es paramétrica.

| Bloque | Criterios pendientes de aceptación |
|---|---|
| Muros, materiales, niveles, aberturas | Validar edición, uniones, cantidades netas y persistencia |
| IFC | Sólidos extruidos, IFC2X3, clases y relaciones de aberturas, capas IFC, validación independiente y archivos externos reales |
| Modelo único 2D/3D | Sincronización bidireccional y UUID persistente |
| Planos derivados | Actualización asociativa y control de revisiones |
| Cómputos y 5D | Reconciliar netos y brutos sin duplicados, trazabilidad |
| Coordinación | Detección de interferencias reproducible, BCF, gestión de incidencias |
| Rendimiento | Medir navegador completo con 1k/10k/100k entidades, sin garantía hasta medir |
| Validación | Regresión, fixtures IFC externos, IfcOpenShell, round-trip, interfaz sin cambiar diseño |

No añadir comandos vacíos ni anunciar funcionalidades completas sin evidencias.
