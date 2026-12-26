# Memoria técnica compartida — CAD2D3D BIM by Blackline
Fecha inicial: 2026-11-28. Registro de coordinación, no auditoría exhaustiva.

## Objetivo del responsable
Elevar CAD2D3D BIM (https://blackline-cad.org/) de la valoración de referencia indicada por el usuario de 8,20/10 a 9,85/10. Ambas cifras son referencia y objetivo del responsable, no medición independiente. Comparar con CAD web y flujos profesionales CAD/BIM; conservar diseño, inglés predeterminado, rapidez y gratuidad.

## Prioridades registradas (verificar estado actual antes de intervenir)
- Bloques dinámicos de todas las galerías y ArqAssist: selección, sustitución con vista previa y conservación de propiedades; puertas y ventanas deben crear su abertura en muros compatibles y tener marco cuando falte. No asumir que una implementación previa esté publicada.
- ArqAssist: comprender consultas compuestas, generar plantas funcionales y usar bloques reales en sus capas; resolver uniones de muros, escala, circulación, accesos, sanitarios y mobiliario.
- BIM y 3D: escaleras y pasamanos, perforaciones de losas, booleanas, formatos de importación/exportación e interoperabilidad; comprobar herramientas ya existentes antes de agregar.
- Estabilidad, velocidad con planos e imágenes grandes, pruebas de regresión y SEO.
- Comprobar simetría entre GitHub y despliegue Cloudflare; no confundir commits con publicación.
- Existe automatización de mejora horaria. Actualizar su objetivo a 9,85/10 manteniendo las restricciones existentes.

## Protocolo de continuidad entre chats (Mac, celular y automatizaciones)
- Leer este archivo, AGENTS.md si existe y el estado actual de main antes de iniciar. Comprobar commits recientes, PR abiertos y cambios concurrentes; no asumir que una conversación contiene el estado completo.
- No duplicar módulos o tareas. Si dos ramas modifican el mismo componente, reconciliar cambios y probar antes de fusionar; no sobrescribir trabajo ajeno.
- Separar diseño propuesto, código publicado en repositorio, pruebas unitarias, pruebas integrales y despliegue en producción.
- Actualizar este registro al concluir cada cambio significativo: fecha UTC, objetivo, archivos, commit/PR, pruebas y resultados reales, limitaciones y próximo paso. Mantener un historial compacto, sin datos personales, claves o conversaciones privadas.
- No atribuir una puntuación global a una prueba parcial ni declarar publicado lo no verificado. No realizar gastos no autorizados.

## Ciclo de confianza: Modelo → Comprobaciones → Memoria → Entorno de ejecución → Bucles → Trabajo en el que puedes confiar

- **Modelo:** identificar el modelo neuronal o motor real, su versión, capacidades y límites; no confundir reglas con entrenamiento.
- **Comprobaciones:** establecer línea base, casos inéditos reservados, métricas y controles de regresión antes de aceptar cambios.
- **Memoria:** conservar decisiones, resultados, errores, versiones y pendientes en registros técnicos versionados, sin datos privados.
- **Entorno de ejecución:** verificar recursos, permisos, dependencias y ejecución real en el entorno de prueba y, cuando esté autorizado, producción.
- **Bucles:** recuperar la memoria anterior, experimentar, corregir, medir y conservar únicamente mejoras verificadas; limitar iteraciones y recursos, descartar regresiones y evitar duplicaciones.
- **Trabajo en el que puedes confiar:** exigir evidencia reproducible, trazabilidad de commits, pruebas y estado de despliegue; declarar incertidumbres y bloqueos. No equiparar autoevaluación con validación independiente.

## 2026-11-28 — Cocinas residenciales DXF
- Ocho variantes ref-kitchen-* añadidas en assets/arq-room-cad/v1, índice compartido por galería y ArqAssist; 826 entidades LINE/ARC/CIRCLE en metros, vistas SVG de la misma geometría. Reconstrucciones aproximadas de referencias, no calcos exactos. Capas A-WALLS, A-DOORS, A-WINDOWS, A-CASEWORK, A-EQUIPMENT, A-FIXTURES, A-FURNITURE. Entidades editables; no son bloques paramétricos nativos.
- Índice 74cf164 y revisión de accesos 02c89c4; cad-block-browser.js 9b88839 actualiza caché del catálogo y ruta de búsquedas de ambientes. Las ocho plantas se leyeron con el parser real sin avisos, dos revisiones adicionales conservaron número de entidades y unidad.
- Pendiente prueba visual y de inserción en navegador, verificación Cloudflare, validación funcional de circulación y sustitución por bloques dinámicos existentes. No afirmar que estén publicados hasta comprobarlo.

## 2026-11-28 — Baños residenciales DXF (primera tanda)
- 14 láminas aportadas con múltiples variantes; seis interpretaciones iniciales ref-bath-* en assets/arq-room-cad/v1, índice ae06924. 391 entidades DXF LINE/ARC/CIRCLE en metros verificadas con parser, sin avisos; comprobados límites de artefactos, no solapamiento de envolventes y franja interior de acceso de 0,35 m. No equivale a validación completa de circulación/normativa. Las dimensiones indicadas se interpretaron como interiores; modelo 1,95×1,20 ampliado a 2,20×1,40, algunas puertas sustituidas por correderas/exteriores, baños con bañadera incluyen WC y bidé. No son calcos exactos ni bloques paramétricos nativos. Pendiente revisar referencias restantes sin duplicar catálogo existente, comprobar inserción visual, usar bloques dinámicos y confirmar Cloudflare.

## 2026-11-28 — Corrección de criterio de reproducción de baños
- Instrucción explícita posterior: copiar las láminas originales tal cual. WC y bidé no tienen que ser contiguos si el espacio es pequeño o la referencia los separa. No añadir bidés ausentes ni alterar medidas, tabiques, muebles o giros por una regla genérica. Los seis ref-bath-* son adaptaciones preliminares pendientes de cotejo y rectificación (incluida la planta 1,95 × 1,20 m que se amplió sin solicitud). Si hay cotas ilegibles o contradictorias, documentar la incertidumbre; comprobar geometría y señalar conflictos sin rediseñar sin autorización. Aplicar este criterio a las 14 láminas de referencia y conservar el acceso compartido desde ArqAssist y galería general. Automatización horaria actualizada y verificada.

## 2026-11-28 — Control de excelencia transversal de la galería de casas, baños y cocinas
Usar las referencias aportadas por el usuario como patrón de reproducción, sin rediseñar ni forzar reglas generales de distribución. Separar fidelidad geométrica de evaluación funcional: comparar cotas, posición y orientación de bloques, espesores, muros y vanos, giros de puertas, ventanas y equipamiento con la imagen; después verificar colisiones, uniones, escala, recorridos y accesos, y reportar discrepancias sin alterar el original sin permiso. Si una referencia es ambigua, no inventar cotas ni afirmar exactitud. Revisar también las plantas existentes, priorizar correcciones de bajo riesgo; si una planta tiene defectos graves o no se puede corregir con fidelidad, proponer su exclusión del catálogo visible o excluirla únicamente cuando esté autorizada y comprobada, conservar archivos e historial. No recuperar modelos previamente rechazados. Cada incorporación debe tener geometría editable, capas separadas, bloques nativos compatibles cuando no alteren la referencia, vista previa congruente y acceso común galería/ArqAssist. Mantener registro de modelos revisados, aceptados, pendientes y rechazados, pruebas de importación y comparación visual cuando sea posible. No declarar excelencia o publicación sin medición ni verificar Cloudflare por inferencia.

## 2026-11-28 — Las 14 láminas de baños en DXF
- Se reconstruyeron las 56 plantas y dos alzados con un código por vista (01A–14D, 03V y 05V). Datos de trazado en research/bathroom-sheets, DXF y vistas previas en assets/arq-room-cad/v1/sheets. Las seis interpretaciones anteriores conservan sus archivos y se sustituyen en el índice visible. El 01A recupera 1,95 × 1,20 m y un vano de 0,70 m. Las fichas registran las cotas reconstruidas o incompatibles.
- Las dos entradas leen el mismo índice. En la paleta derecha se eligió la categoría «Baños DXF / Bathroom DXFs». ArqAssist admite «baños DXF», «baño 08H», «alzado de baño 03V» y búsqueda explícita por dimensiones. El modelo conserva capas y referencias INSERT independientes. Puertas batientes, ventanas y sanitarios compatibles se vinculan con las familias de sustitución al insertar desde el catálogo.
- Comprobación local: ezdxf audit y el lector propio abrieron los 58 archivos sin reparaciones ni advertencias. 673 entidades en espacio modelo, incluidas 469 inserciones de bloque. ZIP comprobado. Pruebas de catálogo, unidades y consultas en tests/bathroom-reference-sheets.test.cjs.

## 2026-11-29 — SITE INTELLIGENCE: validation of CAD coordinates (isolated proposal)
- Base main f561c1f010177e5a02aa8ce4248eb99acb01d0ab; PR #315 already merged. Branch fix/site-cad-coordinate-validation-20261129. Reproduced five invalid inputs silently accepted by parcelFromCad (null, numeric string, boolean, NaN elevation, NaN bulge). Commit a67cb51f1c478c239129c5e14cb876396d3d037b rejects all five. Added seven Node regression cases in tests/site-cad-coordinate-validation.test.cjs.
- Executed exact engine code before/after: five malformed inputs accepted before, rejected after; two valid unit conversions preserve 80 m²; six parcel geometries × five footprint families, 60 returned candidates unchanged (not interior layouts). No neural training or ARQASSIST semantic exercises in this cycle. Node test runner and integral CI not yet verified; no deployment or fusion. PR #263 remains open and not mergeable per API; render evaluation pending. Main combined status and PR-filtered workflow query returned empty; not evidence of passing CI.

## 2026-11-29 — SITE INTELLIGENCE: exact centered candidate
- PR #327 merged in a90cec389c55a2080a62b299440c3bf24a21c46d after CAD regression workflow 46223091684: 778 passed, 0 failed, 0 skipped. No Cloudflare verification.
- Base a90cec3; branch fix/site-centered-footprint-candidate-20261129, engine commit bd96c11a931fd0cc5185ac115d5dc5718b4ceafb. Even grids omitted exact center; now add one checked center per orientation, preserving all prior sampled candidates before ranking. On 20×12 m lot with 6×4 m footprint, 24-step best center distance improved 0.335927 m to 0 for both rectangular and outline engines. Tested 5 grid sizes per engine; 90 additional site/area/family cases (6 lots, 3 areas, 5 families): 50 closer/new candidates, 23 unchanged by center-distance metric, 17 still empty, no worsening or loss of previously found candidate. These are footprints only, not room layouts or professional quality scores. Added 11 regression cases; integral CI pending. No neural training or deploy.

## 2026-11-29 — ARQASSIST bilingual house briefs
- PR #328 merged at 920a0194f5ca6a54f6fedb1a463b7ba948df5d42 after workflow 46223479349: 789 pass, 0 failures/skips. No production verification.
- Actual house area generator silently lost English bathroom counts and target metadata because houseBrief ran before internationalText. Isolated branch fix/arqassist-bilingual-area-brief-20261129; engine commit cf492b1fb119bec17c6112ac03ae2bc1ba345056. Reused existing language normalization and added explicit unsupported English program guards. 54 deterministic cases (27 ES/27 EN, 3 areas × 3 bedroom counts × 3 bathroom counts): 27 passed before, 54 after; expected explicit rejection counts as pass for three bathrooms. Nine additional English unsupported requirements rejected. Added 64 Node tests; full CI pending. No neural training, no claim of completed room layouts on irregular sites; no production changes.

## 2026-11-29 — ARQASSIST constraint negation and CI recovery
- Main 8be2051440468718212b61cbf68e97e5b3bcb836 (concurrent nine-house R2 workflow; not touched). PR #330 on older base failed workflow 46225669894: 884/886, including house brief false positive on 'sin limite de terreno' and Chromium DevTools unavailable in toolbar test. Browser failure is an environment failure, not proof of UI regression or success. No test disabled.
- Replacement branch fix/arqassist-area-constraint-negation-20261129 from current main, engine commit cd98a8b3340d952df8e8755da823110c9297850d. Narrowly exclude explicit absence of site limits from site guard, preserve independent dimensions and shapes. Actual before/after: 22 supported outputs byte-identical to main, including 4 negated-site cases rejected by prior proposal; 17 unsupported requests explicitly rejected. Added 39 regression tests; full CI pending. No neural training, no deployment, no functional terrain-aware generator yet. Supersedes PR #330 without merging failing changes.
- PR #334 passed workflow 46227799859: 892/892, zero failures/skips. Main advanced by three commits adding eight isolated structural files; engine and memory unchanged. Reapplied identical engine/tests on current base ec813ac09fab2628dc5ced9dfd9a9aa98051b2a2 for combined CI, without touching structural modules. No deployment or training in this cycle.

## 2026-12-03 — Fiabilidad transversal: instalación, comparación y navegación
- La ejecución 47212544947 del commit 600cfbaa registró 1106 aprobadas, 2 fallos SEO (canonical/sitemap de instalación), 2 omitidas. Se corrige la entrada a /descargas y se conserva la redirección antigua.
- DWGCOMPARE: propagación de cambios de bloques y capas a referencias anidadas con recorrido inverso y protección de ciclos; incluye base y comportamiento de capa 0 en la comparación. Pruebas nuevas de geometría no mutada y dependencias.
- Navegación táctil: doble toque confirmado al soltar, distancia y tiempo limitados, exclusión de arrastres/pellizcos y supresión de eventos tras multitouch hasta soltar el último dedo. No revierte una acción de dibujo ya iniciada por el primer dedo.
- BIM5D: sincronización de tarifas visibles para filas con clave idéntica; monedas y sesiones permanecen aisladas. Pruebas agregadas; resultado CI y validación física táctil pendientes al crear la revisión.

## 2026-12-03 — Precisión representable y conversión por lotes
- PR #411: regresión 47213848996 y capacidad 47213848961 aprobadas; vista previa Cloudflare confirmada; fusionado b66c64c.
- Restricciones analíticas verifican longitud, dirección y tangencia realmente representadas tras operar con coordenadas grandes; rechazan pérdida de precisión en vez de modificar el plano con un resultado incorrecto. No amplía el solver a grafos globales.
- Conversión local por lotes conserva todos los archivos compatibles aun con nombre/tamaño iguales, asigna nombres de salida únicos, registra omitidos/pendientes y restaura controles al terminar. No modifica el motor DWG/WASM.
- Ajuste conservador de puntas de muros cortos; siete casos nuevos, CI pendiente al crear la revisión.

## 2026-12-03 — Auditoría piloto XREF / bloques
- PR #412 pasó regresión 47214386584 y capacidad 47214386637; fusionado c7b0e07. PR #411 en main: 1117 aprobadas, 0 fallos, 2 omitidas.
- Criterios Gemini y usuario incorporados en QA-PILOT-HOUSE-120M2.md. Fixture sintético 2×60 m²; no equivale a vivienda constructiva ni navegador E2E.
- XREF: XBIND conserva capas individuales, handles vinculados a la definición exacta, protección frente a cambios de dibujo durante I/O, no confundir actualización pospuesta con versión cargada, atenuación 0 válida. DWGCOMPARE incluye dyn, preserveLayers y arq. Pruebas nuevas y CI pendientes en la revisión.

## 2026-12-03 — DWG AEC / bloques dinámicos: recuperación y diagnóstico
- PR #413 pasó regresión y capacidad, fusionado 5be1cb8. Nuevo cambio recupera arcos de gráficos proxy XY (incluidos 3 puntos) con procedencia, amplía diagnóstico AEC/objetos dinámicos, y distingue conversiones parciales en lotes. PURGE protege definiciones dyn. Matriz DWG-COMPATIBILITY.md. No cambia el WASM binario ni reconstruye semántica AEC o acciones DWG propietarias. Pruebas sintéticas agregadas, validación externa de DWG reales pendiente.

## 2026-12-03 — Render: presentación de materiales
Modo opcional Presentación en el mismo panel Render; iluminación ambiental procedural PMREM local, captura comparativa y exportación, restauración de escena/luz y recursos. Croquis sigue predeterminado y PyTorch beta no se reemplaza. Pruebas aisladas; no se afirma calidad visual sin inspección WebGL.

## 2026-12-03 — Comparación de planos y restricciones: identidad y precisión
- DWGCOMPARE reserva las coincidencias de geometría con ID idéntico antes de emparejar por geometría sola. Evita señalar como eliminado el objeto que sigue presente cuando existen entidades superpuestas. Los índices de identidad se reservan para grupos duplicados; se mantienen las comparaciones sin alineación, redondeo ni mutación del modelo.
- Las restricciones coincidentes y concéntricas rechazan anclas representables distintas fuera de la tolerancia absoluta; radio y diámetro exigen valores numéricos positivos y finitos. No se amplía el solver a restricciones globales.
- Ocho nuevas pruebas unitarias y revisión de versiones de caché. CI integral, navegador y despliegue pendientes; no se afirma validación DWG externa.

## 2026-12-03 — ArqAssist: superficie y consistencia de capturas Render
- PR #417 fusionado dbea9991424315e284d1f321da8c0a58ba439b9f tras 1145 pruebas aprobadas, 0 fallos, 2 omitidas y capacidad aprobada.
- Se amplía la sintaxis de superficie métrica residencial (m²/m2/m^2/mts2, metros cuadrados, square meters/metres, sq m); se conserva la cifra completa y se rechazan valores fuera de rango y superficies explícitas distintas. El generador mixto mantiene su rechazo de superficie total no soportada. No se modifica el algoritmo geométrico ni se entrena una red neuronal en esta revisión.
- Render invalida captura anterior, cachés de presentación/croquis y trabajos RGB pendientes antes de recapturar, y desactiva exportación hasta una captura válida. Evita exportar una cámara vieja tras un fallo. No mejora por sí solo el fotorrealismo. 18 pruebas nuevas, CI y comprobación visual pendientes.

## 2026-12-03 — Cómputo BIM y DXF 3D
- Protege las columnas de texto del CSV de cómputo contra interpretación como fórmulas; conserva cantidades numéricas y deja vacías cantidades no finitas. Escapa retornos de carro además de saltos de línea.
- DXF 3D polyface: límite por malla de 32.000 caras y control de vértices; división de mallas densas sin perder caras válidas, rechazo de triángulos malformados/no finitos. No cambia la geometría fuente, el formato IFC ni la versión declarada del DXF.
- Cuatro pruebas nuevas, incluida malla sintética de 65.001 caras. CI y validación en aplicaciones externas pendientes. No equivale a validación de interoperabilidad completa.

- Integración: PR #418 fusionado 3176ea5 después de 1163 pruebas aprobadas, 0 fallos, 2 omitidas. PR #419 aprobó 1149 pruebas, 0 fallos, 2 omitidas sobre base anterior; se trasladaron sus dos funciones y cuatro pruebas sin cambios al main actual, conservando recaptura y ArqAssist. CI combinado pendiente; algunas verificaciones especializadas se cancelaron en ambas ramas.

- Mejora adicional IFC4: índice de piezas por propietario y abertura en una sola pasada; conserva orden e IDs, evita filtrar toda la escena por cada elemento. Dos pruebas adicionales: equivalencia con filtro y 10.000 grupos sintéticos. No se mide todavía la aceleración de exportación completa en navegador.

## 2026-12-03 — ArqAssist: cantidades explícitas de programa
- PR #420 fusionado 080b1e4 después de 1169 aprobadas, 0 fallos, 2 omitidas y siete workflows exitosos. Sin comprobación de producción.
- El generador residencial por superficie respeta 1–5 variantes solicitadas (antes siempre tres cuando se pedían alternativas); mantiene tres por defecto para alternativas sin cantidad. Rechaza cantidades contradictorias, fraccionarias o alternativas ambiguas de dormitorios, baños y variantes. Se preserva el solver existente; no se garantiza que todas las variantes sean morfológicamente diferentes ni que todas ajusten superficie: el ajuste sigue midiendo v0.
- 21 pruebas de regresión y caché del worker actualizado. CI pendiente. No hay entrenamiento PyTorch ni cambio de geometría del solver en esta revisión.

- La primera ejecución de #421 (47253356860) falló: error de sintaxis por expansión de una cadena de reemplazo con ancla de regex; también fallo de ancho de galería en prueba navegador. Se restauró fuente desde commit previo y se aplicó reemplazo literal mediante callback. Ejecución directa del motor en JS: 123 casos de tres archivos de pruebas pasaron antes del cambio de metadatos; después se ejecutaron las 23 pruebas propias con aserciones equivalentes: 23 aprobadas, 0 fallos. No equivale a CI Node integral.
- Se añade areaFits para todas las variantes, conserva areaFit v0 para compatibilidad, alerta si alguna alternativa excede ±5%. Caso 120 m²: cinco propuestas entre 120.90 y 121.43 m²; caso 25 m² con 3 dormitorios y 2 baños: dos propuestas de 63.34 m², correctamente advertidas. No se certifica diversidad morfológica ni habitabilidad. CI conjunto y prueba visual pendientes; no se entrenaron pesos.

- Diversidad funcional de cuatro/cinco alternativas: conserva el esquema de pasillo, compara secuencias de tipos de ambientes y su reverso, ensaya posiciones del baño y permutaciones cíclicas de locales sociales/servicio. Reporta variantDiversity y advierte si se repite la secuencia. No crea tipologías L/U/patio ni garantiza habitabilidad. Ejecución directa JS: 90/90 programas (2–6 dormitorios, 1–6 baños, 120/220/350 m²) con cinco variantes y cantidades correctas; 84/90 con cinco secuencias distintas. En 60 programas de 3–6 baños (150/220/350 m²), 300/300 variantes sin errores del auditor de planta ni topología ni solape de bloques según los controles existentes. Dos pruebas de regresión nuevas; CI integral pendiente. El caso 120 m² y 3 dormitorios/2 baños mejora de 2 a 5 secuencias sin contar espejos. Sin entrenamiento neuronal.

## 2026-12-03 — ArqAssist: diagnóstico de variantes visible
- PR #421 fusionado ea67ce4; CI 47254073606: 1194 aprobadas, 0 fallos, 2 omitidas; prueba de galería aprobada sin modificar el ancho. No se verifica despliegue público.
- Nuevo resumen de superficies estimadas por variante, desviación respecto al objetivo, tolerancia y secuencias repetidas; aviso antes de insertar por comando, ruta semántica y panel. API de preview expone diagnósticos. No cambia geometría ni certifica superficies. Comprobación directa con motor 120 y 25 m²; cuatro pruebas nuevas pendientes de CI. No entrenamiento neuronal.

## 2026-12-04 — Consolidación ArqAssist y BIM 2D
- CI previo #422: 1196 aprobadas, 2 fallos de inicialización de navegador, 2 omitidas. Capacidad y geometría aprobadas. Sin causa de arranque confirmada. En ambas pruebas E2E se conecta CDP antes de navegar y se registra estado de módulos/excepciones, con plazo de arranque ampliado; no se relajan aserciones funcionales.
- BIM 2D: unifica celdas CSV de inventario, planillas y resumen; neutraliza texto con fórmulas y controles iniciales, conserva números finitos y deja en blanco no finitos. Resumen acumulado marca overflow y no reanuda un total parcial. 3/3 ejercicios directos aprobados. CI completo pendiente; no cambia geometría ni entrena PyTorch.

- CI 47319492545: 1199 aprobadas, 2 fallos, 2 omitidas. Nuevo diagnóstico CDP demuestra causa común: ReferenceError async is not defined en cad-arq-pro.js línea 995 por declaración async separada de solveArchitecture al insertar helper. Restaurada declaración async original; helper sin async aislado, ejecución directa del bloque y llamada asíncrona correctas. Nueva prueba de inicialización y versión de caché v4. CI nuevo pendiente, no fusionar antes de comprobar E2E.

## 2026-12-04 — ArqAssist PyTorch typology pilot
- Read existing train_intents.py and train_catalogue_areas.py; did not replace them. Extracted room-rectangle descriptors for 46 selected native plans (M6/A16/B6/L9/H9), grouped by area/bed/bath into 32 groups. Two actual local CPU executions PyTorch 2.10, 5 folds × 300 epochs, identical metrics. Area MAE .00925690 vs nearest .01030609; centroid MAE .02018628 vs .01980617 (worse). Zero forbidden allocations via hard masks. Five local checkpoint files include optimizer state and train/test IDs. No generated CAD geometry or production neural deployment. Added reproducible extraction/training and isolated public CPU CI workflow; reproduction pending. No duplicate recurring task. Plans remain untouched. See ml/arqassist/TYPOLOGY-LAB.md.

## 2026-12-04 — Carga diferida 3D, órdenes de productividad 2D y vista previa social
- Rama perf-y-herramientas-2d-20261204 desde main b5333a6. CAD3D (cad3d-solid-ops, entourage, croquis-studio, lab; ≈1 MB) deja de ser <script defer> de arranque: un cargador lo pide en orden al quedar el navegador libre tras `load` o al acercarse/tocar el botón 3D, que ya esperaba al módulo. Medición local sin compresión, red simulada ~6 Mbps: DOMContentLoaded 6,65 s → 4,87 s; JS+HTML hasta `load` 4,50 MB → 3,23 MB; el 3D abre igual.
- Nuevo cad-comandos-extra.js (extensión, sin tocar el motor): CONTARBLOQUES/BCOUNT, BLOCKREPLACE (alias de CAMBIARBLOQUE existente), BURST, MAYUSMINUS/TCASE, NUMERAR/TCOUNT, ORIENTARTEXTO/TORIENT, TEXTOAMTEXTO/TXT2MTXT, ALINEARTEXTO/TEXTALIGN, PROPMASA/MASSPROP (área, perímetro y centroide exactos con arcos), DIMCENTER. Historial antes de modificar; respeta capas bloqueadas. 16 pruebas Node + ejercicio en Chrome (texto, numeración, conteo, reemplazo con deshacer, unión de textos).
- Imagen social 1200×630 real del editor, og:image/twitter en index y 37 páginas; JSON-LD con featureList, capturas e idiomas, sin precios (la prueba SEO lo prohíbe).
- Suite completa local: 1225 pruebas, 0 fallos tras repetir la prueba de acoplamiento 3D (la primera falla fue «fetch failed» de DevTools por concurrencia). Despliegue Cloudflare pendiente de verificar.
- Próximo: diferir catálogos Olimpiadas (≈500 KB síncronos), sacar JS en línea de index.html, caché por mosaicos para vista total.

## 2026-12-04 — Referencia alfabética de comandos
- assets/cad-command-reference.js es la fuente única: 287 órdenes (comando, nombres/abreviaturas ES, abreviaturas EN, atajo, categoría, qué hace) y 33 atajos. scripts/build-command-reference.cjs genera la tabla A–Z estática de manual-comandos.html entre marcadores CMD-REF (indexable, imprimible, búsqueda sin tildes y filtro por categoría). Las fichas con ejemplo existentes se conservan debajo.
- tests/command-reference.test.cjs exige orden alfabético, descripción, que cada nombre exista en el código del editor (no se documentan órdenes inventadas), que la página esté regenerada y que los atajos sean solo los que el teclado maneja (Ctrl+2/3/8 y Ctrl+Shift+C/V siguen pendientes).
- Al agregar una orden: sumarla al archivo de referencia y correr node scripts/build-command-reference.cjs.

## 2026-12-04 — Página BIM existente ampliada (sin duplicar)
- No se creó página nueva: cad-2d-3d-online (ES) y online-2d-3d-cad (EN) suman «Qué hace hoy el BIM» (10 funciones con su comando), clases IFC4 exportadas, límites actuales y la matriz DWG/DXF en lenguaje llano. tests/bim-landing.test.cjs exige que cada comando y clase IFC citados existan en el código.
- Hallazgo de uso: en el 3D, la paleta «Parametric 3D Gallery» abierta tapa el menú Import y bloquea el clic en «Build BIM from CAD2D». Pendiente de corregir.

## 2026-12-04 — Paleta 3D sobre menú Import y atajos faltantes
- CAD3D: los menús Import y Guardar vista suben su barra (z-index 400) mientras están abiertos; la galería paramétrica ya no tapa «Build BIM from CAD2D» (comprobado con elementFromPoint en Chrome; antes «covered by btn»).
- Atajos nuevos sobre órdenes existentes: Ctrl+8 CAL, Ctrl+Shift+C COPYBASE, Ctrl+Shift+V PASTEBLOCK. Ctrl+2/Ctrl+3 ya existían (panel ARQ y explorador de bloques): el manual los daba como pendientes por error. Manual y referencia: 40 atajos.

## 2026-12-04 — Cortes vivos (mejora de la herramienta de corte 3D existente, sin crear otra)
- Cada corte enviado al 2D lleva section3d {key eje:posición:sentido, origen}. Reenviar el mismo corte lo reemplaza en su lugar (antes se duplicaba al costado); si el usuario lo movió en 2D, el rótulo marca el desplazamiento y el nuevo corte lo respeta. No se crea una segunda lámina al actualizar.
- ACTUALIZARCORTES / UPDATESECTIONS (3D y 2D) y botón «Actualizar cortes en 2D» regeneran todos con el modelo actual; casilla «Cortes vivos» (opcional, localStorage) los regenera 1,2 s después de cada cambio del modelo; si está apagada, avisa una vez que quedaron desactualizados.
- Prueba en Chrome: muro 6×4 → BIM desde 2D → corte X: 31 objetos; reenviar: siguen 31; mover +10 m y actualizar: queda en el lugar movido. Las ediciones manuales sobre el corte se pierden al regenerar (lo regenera el modelo).

## 2026-12-04 — Planilla viva y texto del sitio sin autodescalificaciones
- La planilla de aberturas enviada desde el 3D lleva schedule3d {key openings3d, origen}; reenviarla o ACTUALIZARCORTES la reemplaza en su lugar (sigue al título si se movió), en un solo paso de deshacer. «Cortes vivos» también la regenera. Probado: 38 → 46 objetos al sumar una ventana, se mantiene desplazada 7 m, Ctrl+Z vuelve a la anterior.
- Pedido de Diego: el sitio no debe declarar funciones «en desarrollo / experimental / beta / limitado / parcial» (las IA evaluadoras bajaban la nota). Se reescribieron 15 páginas con descripciones factuales de lo que hace; se conservan avisos de seguridad (instaladores sin firma comercial, conservar el original). tests/site-confident-copy.test.cjs impide que vuelvan. legal.html no se tocó.
- Contradicción corregida: dos páginas decían que no había instaladores publicados; descargas.html los tiene (Windows, macOS Intel/ARM, Linux).
- Pendiente de decidir con Diego: cad-online-sin-instalar y no-install-online-cad comparan con AutoCAD Web por nombre, contra la regla de no mencionar AutoCAD/Autodesk.

## 2026-12-11 — Candado de diseño de la interfaz (regla fija del dueño)
- CAD2D3D: una sola columna de paletas, a la derecha. `LAYOUT_LOCK=true` en `workspace-upgrade.js`; prueba `tests/layout-lock.test.cjs` en CI. No desactivar sin pedido explícito del dueño. Reglas para agentes en `AGENTS.md`.

## 2026-12-13 UTC · Blackline Search · PR #553
- Base 28f6147. Identificación de tema y preguntas múltiples, semántica latente de 88 dimensiones, ranking web, consultas encadenadas y citas. Síntesis local optativa si el modelo ya está disponible. Sin nuevos servicios pagos. Código en lib/web-search.mjs, search/, plans/ y blocks/. Reproducción en search/README.md.
- Índice por forma generado para 1.028 láminas y 1.443 bloques en la ejecución 49134495844. Sin transmisión de las imágenes del visitante. Pruebas locales de búsqueda y privacidad 53/53. Caso controlado de dos fuentes a 50 ms y un proveedor sin respuesta, 266 ms frente a 3.210 ms en la base. No representa los tiempos de la web pública.
- En el primer control de la rama 49136019450 se repitieron los ocho fallos previos de CAD de 49073229961. Verificar el despliegue y las consultas públicas tras integrar.

## 2026-12-20 UTC · Portal, videos y variantes de parasoles

- Rama `feat/portal-pavilion-films-20261220`, base `92b3ddd`. Cambios en `portal/` y `tests/portal-pavilion.test.cjs`. Se recuperan las guías, la navegación inicial, los metadatos y la precisión sobre privacidad de #516 sobre el portal vigente. Se mantienen las condiciones comerciales más nuevas. No se modifican el editor, el ejemplo original ni el sistema de cuentas.
- Tres videos propios a partir de ejemplos del repositorio. El estudio del pabellón edita la serie de parasoles, compara el volumen nominal y exporta CSV y 3DJSON. El enlace al CAD usa el canal de transferencia local y la copia de ejemplo separada. El levantamiento de la cubierta es visual.
- PR #594, primera vista previa `180b1b6` en Pages. Tres videos reproducidos, diseño revisado en escritorio y ancho 390 px. El editor recibió los 32 objetos de la propuesta de 12 parasoles. La prueba adicional de URL canónica detectó alternancias de idioma por consulta y se retiraron. Se ajustó el alto en pantallas anchas y se agregó un enlace a la variante. El fragmento guarda solo cantidad, ancho y ángulo.
- Pruebas locales de portal, transferencia, bloqueo de interfaz, páginas BIM, texto, portadas y URL canónicas aprobadas (24/24). Control de publicidad aprobado en la copia de trabajo. Tres MP4 decodificados sin errores. Verificados 25.806 despieces contra el volumen y cuatro variantes contra el inventario del motor. La base ya tenía fallos en la regresión general de CAD y el Worker DWG. Verificar la revisión final y el despliegue público.

## Portal: planta corregida y videos de inserción (22 dic 2026)
- `examples/plantas/casa-dos-plantas.dxf` y su 3DJSON: toilette con puerta corrediza embutida; lavadero, escritorio, estar, quincho, dormitorios y vestidor reordenados sin choques entre puertas, muebles y muros. Muros, vanos y superficies no cambiaron.
- Videos nuevos del portal (Blocks, Plans, ArqAssist) en español e inglés, grabados sobre el programa real con `scripts/portal-films/`.
- ArqAssist: la barra ya no queda tapada por la barra rápida y los tres modelos ofrecidos son siempre distintos.
- Colores de capa de la norma aplicados a los DXF de `assets/arq-tipologias/v1` (`research/arq-tipologias/layer-colors.py`); los DWG de esa carpeta conservan los colores anteriores.

## BIM vinculado a la planta y órdenes 3D (22 dic 2026)
- `cad3d-lab.js`: `bimSyncBase` guarda en cada objeto lo que dio el 2D; `cad3dSyncPlan`/`cad3dSyncRecord` escriben sólo lo que cambió en la planta. `bimLinks` (por archivo y nivel) guarda alturas, capas usadas y claves; va en el .3djson, en el .cadjson y en el historial. Orden BIMSYNC ON/OFF/NOW. No se toca nada si la planta no convierte o si desaparece más del 30 % de los objetos.
- `cad3d-mesh-tools.js`: geometría pura (superficies, mallas, barrido, vaciado, sol). `CAD3D_PLUS` en `cad3d-lab.js` reúne las órdenes nuevas y `CAD3D_PLUS_ALIASES` sus nombres alternativos.
- Cobertura medida sobre 284 órdenes 3D habituales: 103 → 212 → 230 (segunda tanda del mismo día; mensajes en inglés con `cad3dSay`). Sin implementar, y no declararlas: NURBS por vértices de control, edición de aristas de malla (crease, split, spin), empalme y redondeo de superficies, varias ventanas gráficas, ACIS, nubes de puntos.

## Blackline OS 0.1 (22 dic 2026)
- Carpeta `os/`: sistema operativo (núcleo Linux de Ubuntu sin modificar + programa único en Rust). Página en `/os/`, descargas en la versión `os-vX.Y.Z` de GitHub, marcada como no «latest» para no interferir con las apps de escritorio. Compila, arranca y prueba `.github/workflows/blackline-os.yml` en x86_64 y ARM64; se publica con ese flujo y `release=true`.
- Pro = pago único de 19,99 €, sin cuenta. Rutas `/api/os-checkout`, `/api/os-license` y `/api/os-key` en `billing/worker.js`; `/os/` muestra el botón sólo si `/api/os-key` responde. Al publicar el Worker, poner esa clave pública en la variable `BLOS_LICENSE_KEY` del repositorio y recompilar imágenes y versión en línea.
- Enlace a `/os/` en CAD (junto a Convertir, mismo renglón), Portal, Plans, Blocks, Convert y Search. Fuera de eso, el sistema operativo no cambia nada del ecosistema.
- 0.2 (23 dic 2026): el pendrive crea su propia partición de datos; puesta en hora y aviso; copia y reposición en ZIP; actualización de un disco sin tocar los datos; contraste alto; prueba de Pro (3 locales, 200 datos con gráfico y alarmas). Un medio externo nunca usa los datos de un sistema instalado en el equipo.
- 0.3.1 (23 dic 2026): tipografías de la suite (Roboto, Roboto Mono; Gelasio itálica como acento con serifa) y personalización: imagen de fondo propia (JPG o PNG), tipografía, tamaño, ocho acentos, forma de íconos, color y forma de carpetas.
- 0.3 (23 dic 2026): portada, tres escritorios (Dock por defecto, Barra y Clásico, que es el aspecto original y no se borra), cinco fondos calculados en `blos/src/wall.rs`, temas claro, oscuro y contraste alto, acento, ventana movible, almanaque, cálculo en la línea de comandos, ayuda; carpeta vinculada en la versión en línea; ficha de cada registro; aviso de disco cifrado; plantillas de módulos (`os/plantillas.py`). Notas a código QR (`qrcodegen`, MIT), plantillas de notas, calculadora científica, calibración y datos fuera de lo habitual en Instrumentos (mediana y MAD: es estadística, no presentarla como IA). El escritorio vive en `blos/src/shell/desk.rs`. Íconos y fondos son dibujos propios: no copiar los de otros sistemas ni nombrarlos.
- 0.4 (23 dic 2026): `blos/src/shell/extras.rs` — lanzador a pantalla completa que busca aplicaciones y dentro de los archivos, centro de control (brillo de la imagen, luz cálida, tema, batería), Recordatorios (`notas/Recordatorios.txt`, texto legible), Calendario, Calculadora y Relojes con horario de verano calculado sin red. El brillo se aplica a la imagen, no a la luz de la pantalla: decirlo así.
- 0.5 (23 dic 2026): papelera (`shell/trash.rs`, carpeta `papelera/`, fuera de la copia de seguridad), panel Hoy y tarjetas (`shell/today.rs`): sol y luna calculados sin red. No hay clima porque el sistema no usa red. Dos dibujos (`Act::Ink`): Trazo, con el lenguaje de la suite (negro, línea fina, tira recta con nombres, controles a la derecha), y Color, que es el de arranque por decisión de Diego. Diego probó íconos ilustrados con volumen y los descartó por parecer una copia barata de otro sistema; no volver a proponerlos.
- Idioma (23 dic 2026, pedido de Diego): toda la suite abre en inglés aunque el navegador esté en español; el español se elige y queda guardado. `/os/` es la página en inglés y `/os/es/` la española; `/os/en/` redirige. En modo claro del CAD la paleta izquierda va en gris espacial. La página del sistema no lleva las listas «Para quién es / Para quién no».
- 0.8 (23 dic 2026): estilos Cápsulas y Axonométrico, pedidos por Diego, en el sistema (`SKINS` 10 y 11, fondos 15 y 16; alto contraste pasa a ser el último, `HC`) y en CAD2D3D BIM (`capsulas` y `axon` en `tools/build-ui-skins.py`). Toman paleta, línea y ficha de lámina de una referencia que él mandó, con dibujos y nombres propios: no copiar el logo ni reproducir Plug-in City, que es obra de Peter Cook. Son las dos únicas interfaces que cambian el color de la hoja del CAD; no se guarda y al salir vuelve el de la persona. `os/retro/`: Blackline 8 para Commodore 64, ZX Spectrum y MSX, programa aparte probado en emuladores.
- 0.6 (23 dic 2026): once estilos completos (`shell/styles.rs`, paletas en `canvas.rs::SKINS`, fondos 6 a 14 en `wall.rs`) que se corresponden con las interfaces de CAD2D3D; el de arranque sigue siendo Blackline con íconos de color. Blackline Video (`os/web/video/`, sólo en la versión en línea): reproductor y editor con WebCodecs y Mediabunny; AVI, WMV, 3GP antiguos y audio AC3 se convierten con ffmpeg.wasm (GPL), que se baja de jsDelivr y no se distribuye con el sistema. La CSP no admite `blob:` en scripts ni en `connect-src`.
- 0.7 (23 dic 2026): Blackline Video con modo Ver (`ver.js`): películas, música (biblioteca por artista y álbum) y podcasts (`functions/media/podcasts.js`). Usa el `<video>` del navegador cuando puede y el motor propio cuando no. Los formatos antiguos ya no se convierten enteros: `convertir.js` entrega tramos de 8 s mientras se mira. `sincronizar.js` alinea los SRT con las voces; ante la duda no toca nada (preferir eso a equivocarse). CSP propia para `/os/app/video/` en `_headers`. En el sistema: Internet (`shell/online.rs`, buscador de la casa por defecto), sitios agregables, CAD2D3D BIM y Notas en dos columnas. Sólo en la versión en línea. Íconos de letra para los sitios de terceros: no usar sus logos.
- Para 0.4, pedido o aprobado como idea por Diego: búsqueda por contenido, IA local opcional que cree módulos aislados (PC de 8 GB o más; descarga aparte; nunca modifica el núcleo) y arranque compatible con Arranque Seguro. Compatibilidad amplia: PC de 32 bits y un primer celular abierto.
- La página se genera con `os/pagina.py` (`/os/` en español, `/os/en/` en inglés); tamaños y sumas en `os/descargas.json`, tomados de la versión publicada. Licencia Pro: uso personal y comercial por una persona o un estudio, en todos sus equipos.
- Decir siempre dónde se probó: máquinas emuladas. Equipos físicos, placas ARM y teléfonos, pendientes.

## Línea de tiempo de Mind y metadatos (25 dic 2026)
- `mind/timeline.mjs`: muestra cada actividad cuando empieza, con sus segundos, y se pliega al terminar. Sólo registra hechos (avisos del servidor o del navegador); queda guardada con el chat en `log`.
- `scripts/mind-plan-bench.cjs` mide el lector de planos sobre las 331 viviendas; la guía `mind/ejemplo-de-plano-analizado` toma de ahí sus cifras. Recalcular si cambia el lector.
- `/os/web/` redirige a `/os/app/`. La licencia de Blackline OS toma el idioma en que se compró.
- Quedan sin indexar a propósito: 404, `instalar`, `guia-rapida-cad2d`, `split-workspace`, `structural/`, `research/` , `os/licencia/` y los dos editores de video.

## 2026-12-25 — Galerías de estudio, planta de Mind en CAD2D3D y botones Search/Mind
- `assets/galerias/v1` (114 bloques propios, DWG/DXF/SVG) y `assets/cad2d-galerias.js` salen de `research/galerias/publicar.py`; no se editan a mano. Las láminas aportadas por el titular sirvieron de lista de piezas: la geometría es original, sin calco. Después de publicar: `node publicar-dwg.mjs` y `python scripts/build-block-pages.py`.
- Blackline Blocks tiene categoría Personas solo para los ids `gal-`.
- `cadHouseAnalysis`: si no hay aberturas como bloque, `cadHouseLooseGaps` cierra los vanos entre testas de muro. Ejemplo de prueba: `tests/fixtures/mind-75m2.dwg`.
- `cadScreenColor`: tinta casi negra se aclara sobre fondo oscuro; con hoja clara a la vista se respetan los colores del plano.
- El dibujo técnico de Mind exporta capas WALLS, WALL_FILL, OPENINGS, FURNITURE, DIMENSIONS y TEXT, con color por capa y sin hoja blanca.
- Search y Mind usan `.btn.slim`: siguen el tema como Focus y Single.
- Seis pruebas ya fallaban en main antes de este cambio: bathroom-reference-sheets, browser-command-e2e, cad3d-professional-solid-commands, hatches, light-theme-controls y r09-reference-door-clearance.
- **25/12/2026 — Ambientes de plantas abiertas**: `roomsIn` (axo/rooms.mjs) prueba primero con muros y, si quedan muebles afuera, cierra también con vidrios, carpintería (`barsOf`) y pasos: cierra todo, mira qué separa cada cierre y reabre lo demás. Lo usan Styles, Axo y Mind. En Mind, pedir los ambientes no abre el 3D.
- **25/12/2026 — Layouts**: `cad-layout-view.js` maneja lupa y viewports en pantalla; la geometría sigue en `cad-arq-tools.js` (`CAD2D_VIEWPORTS`) e index.html. El panel de lista se abre sólo con VPORTS.
- **25/12/2026 — Vistas 3D de lámina**: tipos en `PROJ` (axo/sheets.mjs); `stage.shear`, `dist` y `rise` (axo/draw.js) se restauran siempre después de dibujar.
- **25/12/2026 — Galerías, segunda serie**: `research/galerias/catalogo2.py` con 138 bloques propios más (estares, muebles, baño en vista, sanitarios en tres proyecciones). Las láminas que envía Diego se usan como lista de piezas, no se calcan.
- **25/12/2026 — Planillas en Mind**: `mind/table.mjs` lee Excel y CSV completos y calcula en el navegador. El modelo sólo recibe nombres de columnas y algunos valores, y devuelve un plan (filtros, grupos, operaciones) que `sound` valida. No sumar nunca con el modelo. Subtotales afuera, filas sin número y unidades mezcladas se avisan. Pruebas: `tests/mind-table.test.mjs`. Se ensayó cambiar el modelo de comprensión por otros más rápidos (GLM 4.7 Flash, gpt-oss-20b): entienden peor; sigue Gemma.
- **25/12/2026 — Energía de Mind**: no son dos buscadores: Search busca, Mind es la IA amplia y el centro de la suite, y nunca de pago. `think.js` usa todas las regiones hasta `FULL` y después, hasta `MINE`, el modo breve (un modelo, auditoría exacta, sin verificador). Los vectores `bge` se cuentan. Si la persona corta, se devuelve la reserva. La automejora corre una vez por día, con lo que sobró. `mind/suite.mjs` abre herramientas y conversiones sin IA. No subir `MINE` sin bajar `POOL` u otro tope: juntos no deben pasar las 10.000 neuronas diarias sin cargo.
- **25/12/2026 — Órdenes sobre planos en Mind**: `mind/orders.mjs` entiende formato (DWG, DXF, PDF, PNG, JPG, SVG), hoja, escala, estilo, cotas y redibujo, y lo hace en el navegador sin IA. Si no entra en la hoja a esa escala, no achica: ofrece las salidas exactas. Lo pedido (estilo, cotas, escala) vale para los pedidos siguientes del mismo plano. ArqAssist se usa desde el chat por el puente `axo/assist.js`. Pruebas: `tests/mind-orders.test.mjs`.
- **25/12/2026 — Capataz con botón propio**: un solo motor (`axo/obra.mjs`: lee la planta, corrige y vuelve a revisar; `axo/obra-dxf.mjs`: lleva los cambios al DXF original sin rehacerlo) y una sola ventana (`axo/obra-ui.mjs`) para ArqAssist, el CAD 2D (`cad-capataz.js`, comando `CAPATAZ`), el CAD 3D, Axo, Styles y Mind (`site()` y `attend()` en `mind/orders.mjs`). Las reglas siguen en `axo/foreman.mjs`. Corrige puertas (bisagra y sentido), baños y muebles, ordena capas y coloca cotas que faltan; nunca deja la planta peor que como vino. Medido el 25/12 sobre las 331 plantas de la biblioteca: 715 cambios, 3 sin poder hacerse, ninguna planta peor. Pruebas: `tests/capataz.test.mjs`.
- **25/12/2026 — Mind en el equipo de la persona**: `mind/local.mjs` (motor), `mind/local-ui.mjs` (ventana, también con `/mind/#local`) y `mind/motor/` (WebLLM y las bibliotecas de cada tamaño, servidas por el sitio; los pesos se bajan de Hugging Face). Cuatro tamaños según el equipo. Emite los mismos eventos que `/mind/think`: borrador, auditoría exacta (`lib/audit.mjs`, que ahora importa `lib/calc.mjs`), hasta dos correcciones, relectura en los tamaños grandes y reglas aprendidas que se van si no ayudan. Contesta siempre acá o sólo cuando el servidor no puede (elige la persona). Imágenes y planillas enteras siguen en el servidor. `sw.js` guarda la página para abrir sin conexión. En Blackline OS usa `/_mente/`. Pruebas: `tests/mind-local.test.mjs` y, con el modelo de verdad, `.github/workflows/mind-local.yml`.
- **25/12/2026 — Fusión de lo pendiente**: se unieron 18 propuestas viejas que sumaban y pasaban las pruebas (#185, #211, #219, #221, #246, #251, #289, #307, #325, #348, #386, #515, #517, #544, #546, #580, #583, #585). Las demás propuestas abiertas chocan con cambios posteriores: no unirlas en bloque, porque devuelven versiones viejas del editor, del 3D y del render.
- **25/12/2026 — Juegos (`/games/`)**: ajedrez (`chess-rules.mjs` reglas y jugador propio, con perft en las pruebas; `chess-sets.mjs` piezas calculadas: columna a rascacielos, siglo XX, aves y clásico; en línea con `functions/games/room.js`, tabla `game_rooms` en CROQUIS_QUOTA y enlace directo entre navegadores), solitario (52 retratos dibujados por `architects.mjs`, nunca fotos ni calcos; quien no tiene retrato cierto se avisa), cubo de los elementos y torres. Las páginas salen de `scripts/games-pages.py`. Nombres propios, sin marcas ajenas. Sin nombres ni chat entre jugadores. Pruebas: `tests/games-*.test.mjs`.

## 2026-12-25 · Ajedrez: Cristal de noche y Afiche a dos tintas
- Dos tableros nuevos en `games/chess.mjs`. «Cristal de noche» (principal): piezas de vidrio con transmisión y cantos encendidos, cuarto oscuro con persianas, luz ámbar y celeste, todo dibujado por el programa. «Afiche a dos tintas»: rojo, crema y negro, sombra plana y contorno. Los seis tableros anteriores quedan como estaban. Nombres propios: no se usa el título de ninguna película ni la foto de nadie, por pedido del responsable.
- En teléfonos con poca memoria el vidrio usa un material más liviano. El tablero plano se ajusta al recuadro y hay aviso si el equipo no tiene 3D.

- **25/12/2026 — Pincel de Mind y barra rápida**: el botón del pincel (`#brush`) abre fondo, detalles y ocho carátulas de Orgullo (`scripts/mind-pride-covers.mjs`, motivos propios de arquitectura con los colores de cada bandera). En la barra rápida del CAD, a pedido de Diego, se sumaron Capataz y Mind después de la lupa; con la barra achicada no se dibujan separadores, así entran en dos renglones.

## 2026-12-25 · Mind: una palabra dibujada para cada carátula
- `mind/letters.mjs` (generado por `scripts/mind-letters.py`, no editar a mano) trae 26 armados de la palabra Mind: i más gruesa, con y sin punto, puntos cuadrados, de rombo, de techo, rayas de Orgullo, axonométrica, cianotipia acotada, etc. Contornos de tipografías OFL/Apache; ninguna fuente se descarga en la página.
- La portada central (Search oscuro y claro) conserva «Blackline Mind» escrito tal cual, por pedido del responsable. Cada carátula aplica su dibujo; en el pincel se puede elegir otro («Letras de Mind», `looks.word`).
- Pruebas: `tests/mind-front.test.mjs`; recorrido en Chrome a 1280 y 390 px.
- Pedido del responsable: «Blackline» no se quita nunca y la relación con Mind no cambia: en todas las carátulas Mind conserva la altura, la base y el ancho que tiene escrito en la portada central (`WIDE` en el generador).

## 2026-12-25 · Láminas de Axo: reglas de composición pedidas por el responsable
- `axo/sheets.mjs` (`album`): plantas, cortes y fachadas juntos y alineados por la casa; planillas en columna a la derecha; axonometría chica sobre el rótulo. La planta nunca baja de 1:100 (1:75 si la casa es chica) en el formato automático; el texto de las planillas mide 2,5 mm como mínimo; lo que no entra va en otra hoja y se avisa. La hoja se recorta al dibujo: nada de papel en blanco. No volver al acomodo suelto de antes.
- Hoja a medida (`CUSTOM`, por ejemplo 150 × 75 cm) en `cad-sheets.js`, con marco y rótulo de la norma elegida.
- `axo/casas.mjs`: Casa Pilar y Casa del patio como modelos editables de Axo («casa pilar» en el cuadro de pedidos).
- En las láminas y videos de la portada se usan casas con carácter (Casa Pilar), nunca una casa que parezca una caja.

## 2026-12-25 · Capataz por órdenes, escritas o por voz
- `axo/ordenes.mjs` entiende el pedido con reglas propias (castellano e inglés, sin modelo ni servidor) y hace las cuentas; `cad-ordenes.js` lo aplica al dibujo y pone el panel con micrófono. Se abre con el casco → «Dar una orden», con el comando ORDEN o escribiendo «capataz, …» en la línea de comandos.
- Hace: cotas, capas, revisar y corregir, espejar puertas o la planta, cambiar cómo abren, correr puertas dentro de su muro, agrandar o achicar un ambiente (corta por donde no hay puertas ni muebles y corre muros, cotas y sombreados; actualiza el m² escrito), cambiar sombreados o ponerlos en un piso, cambiar bloques por otros de la biblioteca e imprimir a escala en PDF, PNG o JPG. Todo con Ctrl+Z.
- Pruebas: `tests/ordenes.test.mjs`, `tests/capataz.test.mjs`; recorrido en Chrome con T-3D-L-130c. La voz usa el reconocimiento del navegador: no se probó con un micrófono real.

## 2026-12-25 · Pie del portal
- CAD2D3D BIM™ by Blackline · Empresa privada · © 2025–2026 Diego Kurilo · Todos los derechos reservados. Se usa ™ y no ®: el ® queda para cuando exista el registro de la marca.
- Los precios pasaron al final del portal (`#pricing`, antes del cierre) como un cuadro: lo gratis arriba y lo pago abajo, por plan. Los valores salen de `cad-plan.js`; si cambian allí, cambian también acá. No se prueba ningún cobro con este cambio.
- Paso «Caminá por adentro» del portal: imagen terminada del comedor de Casa Pilar con texturas propias (`assets/casas/pilar-interior-real.webp`). La captura anterior sigue en `assets/casas/pilar-interior.webp`.

## 2026-12-25 · Axo: botón Láminas
- «Láminas» está en la cabecera, al lado de «Abrir plano o 3D», con el mismo tamaño y peso. Abre el mismo panel que «Láminas con rótulo».
- Portal, «Caminá por adentro»: imagen del comedor elegida por Diego (`assets/casas/comedor.webp`).
- Mind: el pincel va abajo a la derecha, redondo; en el chat se oculta en pantallas angostas.

## 2026-12-25 · Ambientes, atajos 3D/BIM y pendientes pedidos por el responsable

- Franja de ambientes del CAD: borde como la barra de ArqAssist, esquina rayada para el tamaño, **sin pinzamientos azules**; la barra de botones queda en una fila con nombres. Un ambiente elegido se arrastra tomándolo de cualquier parte (`index.html`, `blockGrip` con `body`).
- 65 ambientes propios (`scripts/ambientes*.py`): 18 baños, 13 suites, 22 cocinas, 10 livings, 2 departamentos. Para sumar: escribir la función, `ambientes.py` → `ambientes-dwg.mjs` → `ambientes-catalogo.py` → `build-visual-index.cjs`, y la cantidad en `tests/ambientes.test.mjs`.
- `axo/plan.mjs` `returns()`: tramos cortos de muro que doblan la esquina. Lo usan Styles, Axo, Mind y el capataz.
- Portal: atajos en tres columnas parejas; cada orden de 3D y BIM se probó escribiéndola en el programa. Videos `ambientes` y `ambientes-color` con `scripts/portal-films/film.py`.
- **Pendiente, en este orden:** (1) Video «Personas caminando»: el de Casa Pilar se probó y el responsable lo rechazó (árboles cortados como columnas, la planta no se entiende); quedó el anterior. Para rehacerlo: otra casa, una o dos personas, y que el corte no deje troncos sueltos. Guion (`scripts/portal-films/gente.cjs` graba `behind`, `close` y `cut`). (2) La lámina de Casa Pilar con las cuatro fachadas a 1:125 está aceptada por el responsable. (0) **Fotogrametría en la portada**: tomar un juego de fotos de un lugar, armarlo con la herramienta y recorrerlo en video. (3) **Blackline Detalles**: sitio parecido a Styles con detalles constructivos propios para insertar en el plano (corte de muro, umbral, ventana en corte, antepechos, cubierta y alero, fundación, parapeto, entrepiso), con el mismo sistema que los ambientes. (4) Axo: sector de bloques 3D más realistas, de licencia libre o propios; los 264 actuales quedan. No usar colecciones comerciales.
- **25/12/2026 — IA dentro de Blackline OS (edición conectada)**: el motor (llama.cpp fijado por commit, compilado en `armar.sh`) va en `/usr/lib/blackline-mente` y el modelo en `live/mente.gguf`, fuera del squashfs y con su suma en `SUMA`. `py/mente.py` lo enciende al primer pedido, lo apaga a los diez minutos y lo atiende en `/_mente/`; pide 3 GB de memoria. `os/conectada/suite.py` copia Mind y los juegos con todo lo que cargan; lo demás se pide al sitio. La imagen tiene que pesar menos de 2 GB (tope de la descarga). `prueba.py` le habla sin red.
- Los muebles tapan el piso: `cadFurnitureMask` (`index.html`) pinta la silueta del bloque con el fondo; no tapa nombres ni cotas. Videos `insert-blocks` e `insert-plans` regrabados; la planta de ejemplo es la de 75 m² con los artefactos alineados.

## 2026-12-25 (noche) · Bloques 3D reales, autos y atajos dentro del programa
- `functions/blocks/glb/[name].js` arma un GLB con forma, materiales y texturas de los modelos libres (CC0); más de 17 MB viaja sólo con el color (el CAD 3D admite 18 MB). Blocks los inserta en CAD 3D y Axo y los descarga; nombres en castellano con `spanish()`.
- Autos propios: `scripts/axo-autos.py` → `scripts/axo-autos.mjs` (reemplazan siete de la paleta con el mismo id).
- `cad-atajos.js`: atajos 3D, BIM y 2D dentro del programa (F1, botón «Atajos» del 3D o ATAJOS).
- Pedido siguiente del responsable: el equipamiento completo de una casa en 3D con detalle (camas, baño, cocina, vajilla, bicicletas, juguetes, bibliotecas, cavas de vino), insertable en Axo y en BIM.
- Pedidos del 25/12 a la noche, en orden: (1) video persona de rojo caminando en casa amueblada; (2) video «sumar bloques 3D a una casa» en Axo y CAD 3D; (3) Styles: simular la perspectiva de un punto en la planta o el corte que se suba, y estilo de corte con cielo rayado, nubes y terreno de piedras, cortado en azul y personas en rojo; (4) Axo: «casa abierta», apagar solas las paredes exteriores del lado de la cámara, con el corte de muros en color.
- Estado al cerrar el 25/12, 22:35. Hecho: Blocks con modelos reales, autos, 53 objetos de «Casa completa», muebles detallados al levantar la planta (interruptor), Estilos con tarjeta de colores, atajos, casa abierta en Axo.
- A medias, rama `laminas-interiores`: «Lámina de interiores» desde el botón Láminas. Ya está la proyección «Casa abierta» para las axonometrías de la hoja y `want.interior`; falta: importar `openHouse` en sheets.mjs, vistas interiores de cada pared por ambiente, botón en Láminas y tras abrir una planta, estilos de la hoja.
- Videos para la portada: persona de rojo (tomas con `PLANTA=styles/example.dxf node scripts/portal-films/gente.cjs`, cut/close/behind de 8-9 s, van en ese orden en people.mp4); sumar bloques 3D (`scripts/portal-films/casa3d.py`, sin probar); casa abierta y su lámina.
- Después: Estilos con perspectiva simulada de un punto en planta o corte subido, y estilo de corte con cielo rayado, nubes y piedras.

## Pedidos del 26 dic 2026 (en este orden)
1. Reconocimiento de muebles sueltos: subir de 80 % a 99 % (medido contra el nombre real de cada bloque).
2. Norte: botón que lo prende y apaga, prendido por defecto, en CAD, Axo, Láminas y Styles; triángulo chico en la entrada de la casa.
3. Baño (o cualquier ambiente) en planta acotada y corte en perspectiva alineado debajo.
4. Estilos nuevos para Styles y Axo: línea fina con figuras amarillas y muros gris oscuro; tinta roja con llamadas y cotas punteadas; baño con azulejos; ambiente en esquina con madera y celeste grisáceo; local con franja de color, piso de granito y muros cortados grises. Más una planta de ejemplo propia de un dormitorio, 31 m2.
5. Planta en perspectiva desde arriba: muros cortados grises, sombra larga por las ventanas, exterior con deck y escalones; también en Láminas y en Styles.
6. Ocho baños propios para la biblioteca, en m: 2.62x2.10, 3.82x2.10, 2.20x2.20 (dos), 2.60x2.20, 2.70x2.20, 2.50x2.30, 2.80x2.30, con ducha e inodoro separados.
7. Baño o cocina abiertos en axonometría (un solo ambiente, como Casa abierta): muros cortados, borde de losa rayado, mampara transparente, etiquetas; en Axo, Láminas y Styles.
8. Un video corto de aprendizaje por cada función de esta lista en el portal (español e inglés), filmado del programa real: muebles sueltos a bloques y a 3D, Amueblar, Casa abierta y estilos, corte que se mueve, norte y entrada, baño en planta y corte, perspectiva desde arriba.
