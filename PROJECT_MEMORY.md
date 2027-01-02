# Memoria técnica compartida — CAD2D3D BIM by Blackline
Fecha inicial: 2026-11-28. Registro de coordinación, no auditoría exhaustiva.

## Trazo, el lenguaje propio (2027-01-02)
- Carpeta `lenguaje/`, página `/lenguaje/` (con `noindex` y sin enlaces hasta que Diego confirme el nombre). Pedido de Diego: un lenguaje general y liviano, estilo Rust/C++, en ASCII, que corra directo, se repare y mejore solo, lo pueda usar cualquier IA y sirva de base a una edición nueva y aparte del sistema operativo. Blackline OS actual no se toca.
- `nucleo.mjs`: texto → WebAssembly en memoria, tipos fijos, unidades físicas controladas, objetos con herencia, límites de lista, zonas de memoria. `vida.mjs`: diagnóstico, reparar, inventar, mejorar y el ciclo `vivir`. `trazo.mjs`: línea de órdenes. `GUIA.md`: referencia completa para IA.
- Regla que no se cambia: toda copia se prueba aislada, sin red ni archivos; no se copia a otros equipos; una reparación nunca toca `prueba`, `siempre` ni `exige`.
- `carrera/correr.mjs` mide contra otros 21 lenguajes y guarda `marcas.json`; rechaza una versión 25 % más lenta que su mejor marca. Haskell quedó afuera porque no se pudo medir sin que recordara el resultado.
- Hecho el 2 ene a la noche: tipo `texto`, restos y divisiones por constante sin dividir; 5.º de 22, 1,04 veces C. Sigue, en orden: bytes, operaciones de bits, `entrada()`/`entregar()`; ejemplos compresor (contra gzip y xz) y base de datos; mensajes en inglés (`ingles.mjs`) y ejemplos en inglés; video para el portal con `scripts/portal-films/film.py` (es y en) y tarjeta en «Aprender»; quitar `noindex`.
- Etapas: 1) núcleo (hecha); 2) textos como dato, módulos, enteros de 64 bits, errores en inglés; 3) memoria por dueño; 4) tensores, hilos y placa gráfica; 5) el lenguaje escrito en sí mismo; 6) salida nativa x86-64/ARM y primer arranque; 7) edición nueva del sistema.
- Cobro: el lenguaje gratis; lo que se cobre va por el Stripe que ya usa la suite.

## Conversor de imagen: primero la escala y los muros (2027-01-02)
- Orden fijo: cotas → escala exacta → muros pintados de negro → ventanas y puertas en los huecos → muebles como bloques en su medida real. `convert/plano-textos.mjs` (`leerHoja`), `convert/plano-pintar.mjs`, `convert/plano-imagen.mjs`.
- Las cotas se leen en la imagen original (`ori`), no en la copia ampliada de trabajo: ampliada se emborronan y la escala sale mal.
- Este camino entra sólo con 3 cotas o más que coinciden; sin ellas sigue la lectura anterior.
- `convert/plano-claridad.mjs`: avisa cuando los muros son gris claro, hay mucha línea fina o la imagen es chica.
- Lo dibujado manda (`convert/plano-hojas.mjs`): en cada hueco, puerta si se ve su hoja y su arco (lleno o punteado, del color que sea); corrediza si hay una hoja fina sobre la línea del vano y sin arco; ventana si hay vidrio de mocheta a mocheta. Una puerta sin hoja ni arco se borra. Dos o más hojas seguidas son un ventanal.
- Lo que el reconocedor vio y las reglas soltaron vuelve como bloque en su medida real, con la espalda en su muro; «REF.» o «HELADERA» es una heladera; mesas redondas y sillones girados por su tinta.
- Control antes del 3D (`resuelto` en `convert/plano-claridad.mjs`): con menos de 95 % resuelto, «Levantar en 3D» y «Abrir en Styles» avisan qué falta; un segundo toque lo pasa igual. Criterio de Diego: planta clara en 95 %, el 5 % a mano.
- Comprobado con 6 tipologías de la biblioteca: 33 de 35 puertas, ninguna de más.
- Pendiente: escaleras leídas como muebles, artefactos de más en baños con mucha línea fina, jardín.
- ArqAssist: los ambientes propios usan el SVG como dibujo y como miniatura; `paintWeb` los muestra y marca el botón del ambiente buscado.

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

## Enlaces de la suite y el conversor (1 ene 2027 UTC, PR #1095)
- Portal, Convert y las dos guías enlazan el conversor de imágenes según el idioma. El enlace de Viewer Legacy sigue disponible y fuera del índice. Se conserva su motor y la portada actual.
- La prueba portal-discovery recorre los seis mapas desde el portal mediante enlaces HTML. Antes faltaban tres destinos. Ahora se alcanzan las 445 páginas en tres enlaces o menos. Pasaron 59 pruebas y el control de anuncios.
- Se pidió a Google el rastreo de /jpg-a-dwg/ y /image-to-cad/. Comprobar la indexación más adelante.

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
9. Doce baños más (interior en pulgadas, ancho x fondo; artefactos por lado: N fondo, S frente, O izquierda, E derecha). Dibujo propio, sin marca ni trazo ajeno:
   96x108: a) vanitory doble 60x22 N-O, ducha 36x42 N-E con puerta, wc O, ventana E, puerta 30 S. b) bañera 30x60 N-O, ducha 36x42 N-E, wc O, vanitory 21x36 E, ventanas N y E, puerta S. c) ducha 54x42 N-O, tabique, wc N-E, vanitory 48x22 S-O, ventanas O y E, puerta 30 S-E. d) bañera 60x32 N-O, wc N-E, vanitory 21x48 E, ventana O, puerta S.
   72x144: a) bañera 60x30 N, wc O, vanitory 21x48 E, ventana N, puerta 32 S. b) bañera 30x60 N-O, ducha 36x36 N-E, wc E, vanitory 21x36 S-O, ventana O, puerta S. c) ducha 48x36 N-E, wc O, vanitory 21x48 S-E, ventana E, puerta O. d) ducha 72x36 N, wc E, vanitory 21x48 S-O, ventana O, puerta S.
   72x120: a) bañera-ducha 60x30 N con banco 12 E, wc O, vanitory 21x36 S-O, corrediza S. b) ducha 60x36 N con banco 12 O, wc O, vanitory 21x48 S-O, corrediza S. c) igual a b sólo ducha, ventana N. d) ducha 72x36 N con mampara y puerta, wc O, vanitory 21x36 S-E, corrediza S.
10. Un baño de 1.40x3.25 (ducha al fondo con mampara, vanitory 0.42 bajo ventana O, inodoro E, bañera S, puerta E) y ocho más, con medidas coherentes (las de la referencia no cierran): 1.60x2.20 bañera O, inodoro N, ducha en esquina N-E, lavatorio E, placard S-O, puerta E | 3.20x2.40 bañera O, dos lavatorios N, inodoro N-E tras tabique, placard E, puerta S | 3.50x2.00 bañera N-O, ducha N-E, vanitory e inodoro S, puerta S-O, ventana E | 3.00x3.20 ducha N-O, bañera O, lavatorio N, inodoro y lavarropas en local E, placard, puerta N-E | 3.80x1.80 placares N, lavarropas O, local E con ducha e inodoro, puerta S | 3.00x3.00 bañera redonda, ducha N-E de vidrio, lavatorio y placard E, inodoro O, puerta S | 2.80x2.80 ducha N-O e inodoro N-E en locales, placard, vanitory y lavarropas S, puerta O | 2.50x2.20 bañera O, vanitory N bajo ventana, inodoro E, placard, lavarropas S-E, puerta S.
   Estilo nuevo: Copia azul técnica (grilla fina y gruesa, muros rayados, cotas con flecha, nombres en mayúscula).
11. Cortes que pasan por un baño o una cocina: mostrar la pared del fondo de ese ambiente. Revestimiento a 1.20 m (1.80 en ducha) con junta de placas de 60x120, artefactos alineados con la planta, espejo, grifería, radiador, alturas acotadas (0.40, 0.90, 1.20, 1.50) y figura humana en blanco; debajo, la planta con distancias entre ejes de artefactos.
12. Siete plantas compactas propias (sin nombre ni dibujo ajeno) para Plans, ArqAssist y el botón Casas (grupo Monoambientes). Medidas interiores aproximadas a proponer y verificar con el capataz:
   a) 5.07x8.40 (37 m2): puerta N centro, baño N-O 1.86x2.40 con ducha, cocina en L al O, cama rebatible O, mesa redonda 4, sofá, placard largo E, ventanal S 3.50.
   b) 6.20x7.00 + bow window oblicuo N-E: nicho de dormitorio con corredizas al centro-O, vestidor S-O, estar N-O, cocina con península y mesa redonda E, baño S-E con bañera, puerta S.
   c) 6.60x6.90 con entrante S-E: ventanal N, cocina lineal O, barra con 4 banquetas, sofá en L, escritorio E, nicho de cama S-E, baño S-O con ducha, placard junto a la entrada S.
   d) 5.07x8.40: baño N-O con ducha, cocina en L, mesa 2, escritorio curvo E, cama 1.60 S-O con biombo, sofá al pie, ventanal S.
   e) 4.60x9.60, compacta 2 dormitorios: baño N-O con bañera, dormitorio N-E, estar largo O, cocina-comedor E tras tabique oblicuo, dormitorio S-E, puerta S-O.
   f) 6.00x8.30: dormitorio abierto N-O, estar-comedor N-E, cocina lineal E, placares al centro, baño S-E con ducha, entrada S-O.
   g) 6.60x7.50: dos ventanas N, estar N-O, comedor redondo N, cocina en L N-E, dormitorio O con corrediza, vestidor S-O, placard al paso, baño E con bañera, entrada S.
13. (PRIMERO después del norte) Styles: botones sobre la lámina: Planta | Planta + corte | Planta + perspectiva | Perspectiva abierta. Para el baño o la cocina elegidos en la franja o un ambiente del plano subido; corte alineado con la planta, misma escala, mismo estilo; corte en línea (elevación con revestimientos y alturas) o en perspectiva de un punto; axonometría abierta con losa rayada.
- 26/12: «Casa completa» pasó de 46 a 109 objetos de dibujo propio (scripts/casa3d_3.py y casa3d_4.py: estar, comedor, dormitorio, oficina, baño, cocina, lavadero, exterior y accesibilidad). Para sumar una tanda sin tocar lo anterior ni los autos: `python3 scripts/casa3d.py /tmp/t.json +casa3d_N && node scripts/casa3d.mjs --sumar /tmp/t.json && python3 scripts/casa3d-miniaturas.py <ids>` (miniaturas con el motor plano de Axo, sin navegador: scripts/axo-plano.mjs).

## 2026-12-26 · Plantas de Plans en DXF y DWG por capas (Capataz)
- Las 331 tipologías (`assets/arq-tipologias/v1`) pasaron por `scripts/capataz-dwg.mjs`: Capataz corrige puertas y piezas, lleva cada objeto a su capa y pone en la tabla de capas el espesor y el color de la norma (MUROS 0,40; SANITARIOS 0,15; COCINA y muebles 0,13; PUERTAS y VENTANAS 0,09; COTAS 0,00). Sólo acepta el cambio si Axo lee la planta igual y si los baños siguen la regla de la biblioteca (inodoro y bidé a 25 cm, `tests/bathroom-library.check.mjs`); si no, deja la geometría y pone sólo capas y espesores. Volver a correrlo después de regenerar tipologías.
- La lámina (`.jpg`) y la miniatura (`.webp`) de cada tipología salen ahora del mismo DXF que se descarga (`scripts/dxf-prims.mjs` → `scripts/plan-preview.py`).
- ArqAssist, el site de Plans dentro del CAD y Axo insertan las tipologías desde ese DXF (`.dxf.gz`), con DXF y DWG activos; ya no pasan por el control viejo `arqCheckSanitary` del JSON, que las dejaba como «solo referencia». El JSON queda para el diseñador de ArqAssist.
- Banco de Axo: `node scripts/axo-bench.mjs salida.json` (405 plantas: tipologías + ambientes). Comparar con el de main antes de fusionar cambios de plantas.
- Etiqueta «Casas de 2 plantas» en ArqAssist (`twoStoreyQuery` en `cad-block-browser.js`): entiende dos/2 plantas, planta alta, dúplex y two-storey; vale también para el buscador de plantas de Axo.

## 2026-12-26 · Axo · escaleras en corte y barandas de balcones
- En las láminas de Axo el corte de escalera usa contorno y rayado diagonal gris de pluma 0,00 mm. Los dos cantos de la losa vista por el hueco van en línea de pelo. Se conserva el grafismo estructural donde la sección atraviesa hormigón. El SVG incluye un respaldo visible de un punto a 600 ppp para los visores sin soporte de hairline.
- En plantas apiladas se incorporan barandas editables en los bordes libres de terrazas y balcones identificados por rótulo o acceso. Se aprovechan los ejes de BARANDAS. La planta de apoyo muestra pasamanos y postes. En modelos anteriores con losas rectangulares ortogonales y puerta de salida, la lámina puede completar la representación sin alterar el archivo de origen. Se excluyen cubiertas verdes y paños marcados como no transitables.
- Control con amb-casa-2p-01, planta alta y cortes A–A y B–B a 1:75, vistas en línea y en color. Pasaron las 96 pruebas de Axo y del candado de diseño. El banco de 405 plantas dio resultados idénticos a main.

## 2026-12-27 · Axo y Capataz · ventanas entre jambas
- En fix/axo-ventanas-fachada-capataz sobre bb00d28, axo/plan.mjs y ventanas.mjs miden los vanos por sus marcos y jambas aunque falte el muro frontal. Se contrasta el resultado con los vanos alojados en el modelo. Los conflictos con otras aberturas quedan marcados.
- En Axo se puede pedir «Capataz, arreglá las ventanas». capataz-ventanas.mjs usa la guía Plan/Plano de planta baja. Respeta puertas y bloqueos, permite deshacer y revisa que la segunda pasada no duplique ventanas. La guía antigua no aporta datos de los pisos superiores.
- La vivienda lineal trace-20261212-01.dxf pasó de 8 a 10 ventanas y de 4 a 5 puertas alojadas. Se ensayó con 31 sombreados, sin ellos y sin el deck. Las 150 pruebas seleccionadas pasaron, incluidas tests/axo-ventanas.test.mjs. Banco de 405 plantas sin diferencias pendientes en ambas versiones. Cambió la geometría en cinco por machones duplicados y un ventanal recuperado. También se compararon 31 planos vectorizados. Quedaron dos cruces puerta/ventana a revisar en trace-20261212-02 y trace-20261213-02.

### 2026-12-28 UTC · AXO y Capataz · capas y vistas en planos complejos
- Sobre #862, separar alzados rayados, reconocer solados repetidos, diferenciar sanitarios y cocina, aislar capas de puertas, corredizas y ventanas. Los rieles con vidrio conservan sus módulos y hojas. Antepecho de baño inferido de 1,20 m si falta la medida. Evitar el relleno por paridad de recintos abiertos. Omitir etiquetas de vano sin sitio en la lámina.
- Lectura en memoria, sin mutar el original. 137 pruebas locales de AXO, Capataz, láminas, metadatos y disposición. Banco de 405 plantas sin diferencias internas. En un DWG privado con alzado, 33 vanos alojados, dos corredizas, 16 pasos, 10 diferencias por revisar. No adjuntar archivos de clientes. Queda revisar visualmente los avisos y el PDF final.

### 2026-12-28 UTC · AXO · equipamiento y circulación
- Leer mesadas rectas, en L y U por contorno, respaldo, mobiliario y artefactos. Conservar bacha y anafe en su tramo, también en el modo detallado. Separar lavadero, corredizas embutidas y escaleras.
- Los tramos con huellas identificadas se construyen también con una sola planta. Las tramas de accesos o pisos no son escaleras. El banco de 405 archivos compara la geometría interpretada, no garantiza equivalencia con la intención del proyectista.

### 2026-12-28 UTC · AXO · estilos BIM, mesa de edición y escalera de ARQASSIST
- Paleta BIM flotante en AXO, búsqueda y recambio de carpinterías. Capataz permite colocar y reemplazar en su planta antes de aplicar. Se comprueba el alojamiento de los vanos al construir. Se comparten las revisiones con el CAD.
- La colección de Blocks comparte 25 muebles y artefactos, 14 escaleras y 7 barandas con AXO. Regenerar las tablas mediante node scripts/axo-catalogo.mjs si cambian los catálogos del CAD. El campo de ARQASSIST se adapta al ancho sin modificar el candado de la interfaz.
- Pruebas en tests/axo-mesa.test.mjs y tests/axo-browser.test.cjs. En amb-estar-09 se conservan los dos tramos, el descanso y la salida al deck. La altura es estimada cuando no hay cotas de nivel. El banco de 405 dibujos mide la coherencia interna de la conversión y no certifica cada elemento de obra.

### 2026-12-28 UTC · Stock, cotejo de Capataz y corte perspectivado
- La entrega DXF del catálogo separa las familias identificadas por capa en una copia. Se conservan los originales y los bloques. La lectura de escaleras distingue tramos en U, giros y caracol. Las alturas sin nivel de destino son estimaciones.
- AXO y el CAD revisan los vanos construidos. Se conservan los avisos por conflicto entre ventana y puerta doble. El comando de corrección y el armado de lámina admiten hasta cuatro pasadas si mejoran el resultado conservando vanos y niveles. Volver a levantar respeta las ediciones.
- Repetir con `node scripts/axo-bench.mjs /tmp/axo.json --extended`. En 446 DXF no quedaron vanos reconocidos sin alojar. En las 331 tipologías hay 4.602 aberturas de referencia y 10 diferencias de medida. Los avisos de distribución y trazado requieren revisión. Probar las nueve plantas con escalera y el bloque de caracol con `node --test tests/axo-cotejo.test.mjs`.
- Styles comparte el levantamiento entre planta y corte A–A en perspectiva. Ejemplos de biblioteca en `/styles/?interior=amb-bano-09` y `/styles/?interior=amb-cocina-09`. Altura libre editable, acabados ilustrativos, salida SVG, PNG o impresión. El parámetro `look=oak` elige Roble y azulejo. Seleccionar un muro del fondo real en cocinas abiertas y no usar los muebles como muro cuando la L tiene pocas aristas en su propia capa.

## 31 dic 2026 — Láminas: juego de tres, planillas, viewports circulares y eléctrica verificada
- **Juego automático** (`autoSet` en `axo/sheets.mjs`): 1.ª plantas + cortes + vistas + planilla general + axonometría; 2.ª todas las planillas y carpinterías (A‑601 en EE. UU.); 3.ª instalación eléctrica (E‑101). Después, las láminas de ambientes si están tildadas. No volver a separar ni a mezclar la eléctrica.
- `axo/planillas.mjs`: puertas, ventanas, solados (con propuesta marcada «*»), muros y zócalos por ambiente y artefactos. Botón `#sheet-schedule-set`. `axo/notas-lamina.mjs`: notas generales y abreviaturas por país.
- **País**: al pasar de EE. UU. a Argentina o al revés cambian solos escalas (1:50 ↔ 1/4"), cotas, nombres, niveles en fracciones, formato y rótulo. En EE. UU.: puerta en círculo, ventana en hexágono, S.F. y marca de corte con el número de hoja. Nunca 1:48 en métrico.
- **Viewports**: forma rectangular, redondeada o circular (`D.vp[id].shape`). El circular sólo se crea con su botón (`[data-viewport-circle]`): se elige 1:25, 1:20, 1:10 o 1:5 y se toca el punto; deja un círculo de referencia numerado en el dibujo de origen. No agregarlos solos ni agrandar el papel por ellos. Los bordes se apagan desde la capa o de a uno.
- **Eléctrica** (`axo/electrica.mjs`): diez enchufes y dos bocas USB por habitación; mesada con cinco enchufes o más y luz bajo alacena; baño con centro, luz de espejo y dos enchufes; timbre. Todo en RGB 255,0,0. `check(E)` controla carga ≤ térmica ≤ cable, caída ≤ 3 % y que cada boca llegue al tablero. Siempre lleva el recuadro «Lámina ilustrativa y aproximada».
- Pendientes en `axo/pendientes.mjs`: cubierta plana 1 % en Argentina, 1/4" por pie en EE. UU., 2 % en Europa; se puede cambiar.
- `optimize()` reacomoda la hoja sola sin tocar escalas ni contenido; si entra en una hoja menor, la usa.

## 31 dic 2026 — Mind responde rápido y conversa
- Falla vista: «temperatura bs as» o «clima Buenos Aires» no se reconocían y caían en un modelo sin límite de tiempo (a veces el del equipo de la persona, que tarda minutos en encender).
- `mind/live-facts.mjs` `skyIntent`: clima y pronóstico dichos de cualquier manera, con seguimiento («¿y mañana?», «¿y en Rosario?»). `functions/mind/weather.js`: cualquier ciudad (API de Wikipedia para el lugar, api.met.no para el tiempo, CC BY 4.0, sin clave). Está en `_routes.json`.
- `think.js`: cada llamada a un modelo tiene límite y pasa a su reemplazo; la respuesta se escribe en vivo (`show`); en modo rápido el verificador da una sola vuelta corta (con los clásicos y en modo completo siguen todas).
- `mind.js`: `PATIENCE`: 20 s para que empiece el modelo del equipo, 45 s de silencio del servidor. Si la IA descansa o tarda, contesta el módulo de internet de Search, sin gastar neuronas. No volver a dejar esperas sin fin.
- Actualidad: si Search trae sólo enlaces, el modelo los lee y contesta (`heap`); la lista queda de reserva. Dólar en la Argentina: `functions/mind/dolar.js` (dolarapi.com, sin clave).

## 2026-12-31 — Axo · Láminas en casas de dos plantas (primera tanda)
- **Rendimiento:** el juego automático dibujaba todas las vistas de todos los ambientes sólo para medirlas. Ahora `shot()` mide con la cámara (`stage.sizing`) y cada lámina se dibuja al mostrarse; las vistas iniciales se dibujan de a una con aviso. En Chrome con WebGL por software, casa `amb-casa-2p-05` con 12 láminas: de más de 170 s sin terminar a unos 45 s; no medido en equipos reales.
- **Escalas por defecto:** Argentina y Europa, plantas, vistas y cortes 1:100 (nunca 1:75; 1:50 a pedido); EE. UU., plantas y cortes 1/4", vistas 1/8". Dar detalle a un corte no cambia escalas ni formato (`settle`, `detailRoom`).
- **Dibujo:** baranda empotrada y segundo tramo de escalera en corte (`axo/barandas-corte.mjs`), fachadas iguales una sola vez (`axo/vistas-iguales.mjs`), plantas encendidas o apagadas en 3D (`axo/plantas.mjs`), pendiente de cubierta, sombra gris clara regulable con color, sillas contra la mesa, lavarropas y sanitarios sin confundir, auto nuevo.
- **Lámina:** selección múltiple por ventana y por cruce, barra de una fila, control de zoom movible, formato en grande en el rótulo.
- **Segunda tanda:** botón derecho sobre un corte o una planta (detalle, texto, escala, números de escalones; opera sobre el grupo elegido). Cortes a 1:100 esquemáticos por defecto (`det.lite`: losa, muro, piso y ventana con su material, sin zapata ni texto); a 1:75 o más grandes, detalle completo. Escalones numerados en planta desde 1:50 (`axo/escalones.mjs`, capa ESCALONES). Capa Barandas separada de Escaleras; `ustair` lleva pasamanos amurado del lado de la pared. Personas: a lo sumo dos figuras sueltas por corte, nunca sobre un vacío; una puede ir parada en un escalón. Sombras más lavadas cuanto más atrás está el plano. Auto con carrocería curva.
- **Pendiente:** si un viewport ampliado a 1:50 no entra en la hoja, se avisa y queda superpuesto: falta ofrecer pasarlo a una lámina nueva.
- **Lavadero y escalera:** con lugar, el lavadero lleva secarropas y mesada (`laundryKit` en `axo/muebles.mjs`), fuera del barrido de las puertas. El tabique del descanso se omite cuando ya hay un muro pegado; descanso y tramo con el mismo espesor (15 cm).
- **Cubierta de alas bajas:** `wings` en `axo/cubierta.mjs` pone losa a lo que no tapa la planta de arriba, también con un frente abierto. Barrido de 177 plantas del repositorio: sólo cambió la que tenía el ala sin techo.
- **Corte por el descanso:** los tramos que quedan delante del plano se dibujan de frente, con escalones y baranda (`frontInk`).
- **Dos láminas a la vez (31 dic 2026):** botones "+ Lámina" y "Dos láminas" en `axo/sheets.mjs`; la segunda hoja se ve al lado y se activa al tocarla. Un viewport se arrastra a la otra hoja o se manda con el botón derecho (`sendViews`, `seat`, `overflow`). Si al pasar a una escala mayor no entra, va solo a una lámina nueva con la escala pedida; si no entra en ningún formato, queda todo como estaba. Deshacer restituye posiciones exactas.
- **Botón derecho completo:** escala, detalle, sombra, ambiente, ampliar, cambiar por otra vista o corte, pasar o copiar a otra lámina, bloquear, congelar e Imprimir (Viewport / Su borde). `noprint` en la ficha del viewport: se ve atenuado y no sale en impresión, PDF ni SVG.
- **Reglas de planta pedidas por el responsable (para todo plano):** etiquetas de ambiente, puertas y ventanas chicas y sin tapar aberturas ni artefactos; nunca dos camas dobles juntas; bachas nunca en diagonal; mesadas contra el muro; muros unidos en esquina; hojas de abrir en línea continua fina.
- **Reglas de planta (`axo/reglas-planta.mjs`, 31 dic 2026):** `joinWalls` une encuentros de muros (hueco hasta 0,32 m, muescas de esquina, aberturas que se comen el encuentro) y corre sola antes de abrir Láminas; `planRules` corre al levantar y en Capataz: camas dobles juntas → una matrimonial; placard delante de una ventana → escritorio; franja de 0,60 m dibujada contra una pared del dormitorio → placard; lavatorio en diagonal o dentro de la ducha → a escuadra contra el muro; mesadas apoyadas y cerrando la esquina. Barrido de 318 plantas: ningún ambiente se pierde y converge.
- **Textos de planta:** más chicos por defecto (1,4 mm × factor de hoja, mínimo 1,8 mm); las etiquetas esquivan artefactos, puertas, ventanas, muros y marcas de pendiente. Botón derecho › Texto: Achicar, Normal, Agrandar (`txt` por viewport).
- **Ventanas en planta:** contramarco, marco y hoja; la hoja de abrir y su giro en línea continua de 0,09 mm.
- **Eléctrica, segunda tanda (31 dic 2026):** una boca en el centro de cada ambiente y dos equidistantes en ambientes grandes; apliques exteriores en cada salida a patio con su llave; red de datos (`network`: módem y router, RJ45, emisores wifi que cubren toda la planta) en `E.data`; llaves simple, doble, triple y de combinación contadas en Referencias; `audit(E)` comprueba las reglas de AR (AEA), EU (IEC, ITC-BT-25) y US (NEC) al armar la lámina, y el resultado va en la planilla. Botón derecho › Circuitos: Apagados deja sólo bocas, que se arrastran (`placeAt`, guardadas por casa); los circuitos se rehacen. Capa DXF `ELE-DATOS-WIFI`.
- **Lámina de aguas (31 dic 2026):** `axo/aguas.mjs` (cálculo puro) y `axo/aguas-lamina.mjs` (dibujo). Un plano general con agua fría (azul), caliente (rojo), cloacal (borravino), ventilación (verde) y pluvial (amarillo). Lee los artefactos de la planta, ubica piletas de patio, cámaras, tanque, calentador, llaves de paso, bajadas y bocas de desagüe, y traza por camino más barato en grilla, a escuadra. Diámetros y pendientes en `RULES` por país (AR, EU, US). `auditWater` comprueba y va en la planilla. Capas con prendido y espesor en `localStorage` (`blackline-axo-room-aguas`), en el panel "Capas de aguas" y con botón derecho. DXF: `LWPOLYLINE` con el ancho real del caño, una capa por sistema. En el juego completo es la 4.ª lámina.
- Tanque: en AR, sobre el núcleo húmedo con más artefactos; en casas de más de 180 m² o 12 artefactos, caja de hormigón con subida y montantes adentro.
- `dxfDocument` en `axo/electrica.mjs`: cierre DXF compartido por eléctrica y aguas.
- **Baranda del hueco de escalera (31 dic 2026):** `axo/baranda-hueco.mjs`. En cada `build()`, después de `stairOpenings`, se recorre el borde del hueco en la planta de llegada y se pone baranda de 1 m donde hay losa y no hay muro, baranda ni otra escalera; la llegada del último escalón queda libre. Son piezas derivadas (`vg` = nivel de apoyo, `own` = escalera): no se guardan y se apagan con el layer Barandas o con la escalera "Sin baranda".
- **Corte que cruza los dos tramos (31 dic 2026):** `crossFlights`/`crossInk` en `axo/barandas-corte.mjs`: la garganta cortada se raya sola (no un macizo hasta el piso) y los escalones de ambos tramos, el descanso y las barandas van en línea fina. El ojo entre tramos de `ustair` es vacío en `stair-openings.mjs`, no una franja de losa.
- **Escalera editable (31 dic 2026):** `axo/escalera-editable.mjs`, pieza única `stair-editable` para recta, L, U, caracol, curva y ovalada. `stairPlan` devuelve los escalones en planta y los dos recorridos de borde; de ahí salen huella con nariz, contrahuella, fondo (maciza, losa lisa, plegada, zancas, viga, sólo huellas), zócalo, eje y barandas. `axo/menu-escalera.mjs`: botón derecho sobre cualquier escalera; el primer cambio la convierte en editable en el mismo lugar. Un ojo de 20 cm dibujado en el plano se respeta. Viaja al BIM con `Pset_StairCommon`.
- **Cubiertas (31 dic 2026):** 24 modelos sobre `roofskin`. `axo/cubierta-modelos.mjs` arma cada modelo como cuerpos de planos y queda el más alto en cada punto; `skin()` cierra la piel y devuelve los escalones para levantar muros. `free:true` permite contornos ortogonales de hasta 20 vértices (L, T, U, Z). `ends:true` sube los tímpanos. `axo/cubierta-tipos.mjs` pasa la losa plana de varios paños a un modelo y vuelve. `axo/lucarnas.mjs`: 11 lucarnas. `axo/agujeros.mjs`: `holes` en losas, techos planos y `roofskin`, en los ejes de la pieza. `axo/menu-cubierta.mjs`: botón derecho sobre cubierta o losa; sobre un muro, si la casa no tiene techo, lo propone.
- **Aguas según la guía oficial (31 dic 2026):** base: guía ERAS/AySA (ex OSN) que subió Diego. Cloacal en dos sistemas: primario bermellón `CLOACAL-PRIMARIO` y secundario sepia `CLOACAL-SECUNDARIO`; caliente carmín. Reemplaza el borravino único. `bend45`: curvas y ramales a 45°. Secundario Ø40/50/63 según largo 3/5 m; cocina a boca de acceso Ø110; boca de inspección en la salida; tapada 0,40; niveles de invertido. `demand()`: Qc = Qt/√(n−1) y reserva. Vistas nuevas: corte longitudinal (`rmW0-s`) y detalles 1:20 (`rmW0-d`).
- **Disposiciones de cocina (31 dic 2026):** `amb-cocina-23` a `28` (paralela, L con isla, U, lineal con mesa, G con península, L con isla y banquetas); la biblioteca queda en 98 ambientes. En Axo, `axo/ambientes-axo.mjs`: botón «Ambientes y cocinas», comando `cocinas`, o botón derecho sobre una mesada; `fitInto` apoya el equipamiento contra los muros del ambiente y reemplaza la cocina anterior. El lavavajillas va en líneas sueltas de la capa PISO: en ARTEFACTOS o ALACENAS el lector 3D lo toma por un mueble.

## Axo: aguas y electricidad dimensionadas por norma (31-12-2026)

- `axo/aguas.mjs`: cada tramo de agua sale de su caudal (`designFlow`) y de la velocidad máxima (`pipeFor`, `BORE`, `VMAX`). EE.UU.: WSFU → gpm, pulgadas, 8 pies/s en fría y 5 en caliente, ramales por DFU. Europa: caudales mínimos y simultaneidad, Qww = K·√ΣDU, mm. Argentina: guía ERAS/AySA. Ningún tirón pasa de 15, 30 m o 100 pies sin acceso.
- La instalación **no se muestra en perspectiva**: va en dos cortes en escala, `sectionWater` (desagües) y `sectionSupply` (agua fría y caliente), con el recorrido real proyectado y el rótulo fino de diámetro (peso 300) sobre cada caño.
- `axo/electrica.mjs`: alimentación principal (`feed`), tipo de cable (`CABLE`), caño mínimo por sección, regla de 6 pies medida punto por punto (`wallGaps`) y completada sola; toda luz tiene llave.
- **Juego por defecto:** sólo plantas, cortes y vistas. Electricidad, aguas, planillas y ambientes se agregan cuando se piden (`addSystem`, botón derecho sobre el papel › Agregar lámina de instalaciones o planillas, o los botones del panel); se suman al final sin tocar las láminas que ya están.
- **Reglas argentinas de aguas (31-12-2026):** rótulo material · Ø · pendiente 1:N; cámaras con invertido; corte con plano de comparación, tapada por cámara, carga mínima de 2 m (sube la base del tanque) y ventilaciones a 0,50 m sobre techo no accesible o sobre la tapa del tanque. Tapada 0,40 m en PVC (guía oficial, art. 3.4); 0,20 m sólo en hierro fundido.
- **Siglas y vivienda de dos plantas (AR, 31-12-2026):** IP, L, B, Du, Ba, PC, PPA, BA, CI, CDV, CV, E, CLL, BDA, TR, LLP, CS; las referencias llevan Ø exterior y Ø OSN. Entrada con llave maestra, paso general a menos de 1 m y canilla de servicio; colector con ruptor de vacío; presurizadora si la bajada del termotanque no llega a 4 m. Caliente siempre arriba o a la izquierda. `roofWater`: planta de techos con embudos y caños de lluvia.
- **Motor sanitario AR, etapas 3 y 4 (31-12-2026):** la pendiente de la principal sale de la tapada en la línea municipal (0,90 m, editable en Capas de aguas): prueba 1:40, ajusta entre 1:20 y 1:60 y avisa pozo de bombeo. El pluvial rodea las cámaras. DXF con capas `SAN_CLOACA_PRIMARIA` (1), `SAN_CLOACA_SECUNDARIA` (34), `SAN_PLUVIAL` (2), `SAN_AGUA_FRIA` (5), `SAN_AGUA_CALIENTE` (240), `SAN_VENTILACION` (3).
- **Convenciones de planos sanitarios aprobados en CABA (31-12-2026, planos propios de Diego; no se copian al repo ni se publican sus datos):** «S» y bajadas numeradas en círculo doble, columnas y caños de lluvia numerados, cuadro de bajadas de agua fría y cuadro de resumen de Ø (`municipalTables`), L.O. y E.D.P. en el corte, C.PP. / C.PPR, siglas con puntos, artefactos de perfil (`profile`) y pluvial en el corte.
- **Cañerías a tamaño real (31-12-2026):** `axo/accesorios.mjs` calcula en metros caños con diámetro exterior (cobre L y PVC 40 en EE.UU.), codos curvos, enchufes, ramales y reducciones; lo usan planta, cortes, DXF (capas `_ACCESORIOS`) y el cómputo de accesorios.
- **Edificios:** los pisos que coinciden bajan por una sola columna; con más de 8 m de subida, tanque de bombeo, dos bombas y subida propia, con un tercio de la reserva como mínimo en cada tanque. La eléctrica todavía trata el edificio como una sola vivienda: falta medidor y tablero por unidad.
- **Pluvial bajo la losa y materiales (31-12-2026):** el pluvial corre enterrado por dentro de la casa, derecho a la calle, a 1 % o más, 0,20 m por debajo del piso terminado, y cruza por encima de la cloaca (`E.storm`: largo, niveles, cruces y luz; si no entra, la cloaca arranca más honda mientras la línea municipal lo permita). Las bajadas van al frente o al fondo antes que sobre una medianera. Bocas pluviales de 20 × 20 cm y boca con tapa de 40 × 40 cm, siempre rotuladas. Cada caño lleva material, Ø y su otra medida (mm con pulgada; en EE. UU., pulgada con DN) en letra fina, y los textos del DXF en espesor 0,00. El material se elige por sistema en Capas de aguas (`MATERIALS`, `materialsFor`): polipropileno, PVC, hierro fundido, hidrobronce, cobre, PEX… El hierro no se ofrece en los Ø chicos. El nivel del cordón no se conoce: el invertido de salida se informa para verificar en obra.
- **Cochera abierta:** los autos fuera de todo ambiente pero dentro de la planta suman luz de techo con llave y toma protegido.
- **Cortes sanitarios sobre la arquitectura (31-12-2026):** `axo/corte-aguas.mjs` elige el plano que atraviesa más artefactos sin correr por un muro y dibuja detrás el corte real (muros, losas, escalera, puertas). Ventilación en trazo lleno con sombrerete, embudo y cámaras con su medida, y altura de cada invertido desde la línea de referencia.
- **Casas de dos plantas 06 a 09 (31-12-2026):** programas pedidos por Diego con distribución y bloques propios (pileta y sala de juegos; patio interior; dormitorio en planta baja; compacta con frente libre). La biblioteca queda en 102 ambientes. Se generan con `scripts/ambientes_casas.py`, `ambientes-dwg.mjs`, `ambientes-catalogo.py` y el índice visual.
- **Regla general de bloques y capas (31-12-2026, pedido de Diego):** en la biblioteca todo objeto es un bloque en su propia capa y con su espesor (`SANITARIOS-INODORO`, `SANITARIOS-BIDE`, `MESADAS-COCINA`, `PLACARD`…; `OWN` en `scripts/ambientes_kit.py`). Prueba: `tests/axo-capas.test.mjs`.
- **Capataz de capas (`axo/capas.mjs`):** la planta de cualquiera pasa a nuestras capas y bloques. Orden: nombres en otros idiomas, bloques con nombre conocido, capa que nombra una sola pieza y, sin capa de muros, la forma más el contacto con el muro (artefactos, mesadas y placares van con el respaldo contra la pared; la isla con anafe es la excepción). Junta contornos explotados en líneas. `dress()` corre al entrar en `planOf`; `plan2D()` lo usa el CAD al abrir un DWG o DXF (`BlacklineForeman.arrive`, comandos `CAPAS3D` y `PASARABLOQUES`), con un solo Ctrl+Z. Un corte o un detalle no se toca. Límite: 14.000 trazos.
- **Eléctrica a mano:** botón derecho en el plano eléctrico: agregar toma, centro o aplique donde se tocó, quitar la boca tocada, deshacer y volver a la automática. Circuitos, llaves, tablero y planilla se rehacen.
- **Plans → Axo:** `/axo/#planta=amb-…` levanta una planta propia por su nombre; en Plans está el botón «Levantar en Axo».
- **Visor rápido (31-12-2026):** `/viewer/` trae la planta de ejemplo ya dibujada en el HTML; el editor de láminas de Styles y los datos de la casa se bajan recién al pedirlos (antes, 261 descargas y 3,8 MB para mostrar una planta). El lector en segundo plano usa la misma versión de `engine.mjs` que la página, para no bajar todo dos veces.

## 31 dic 2026 — De imagen a CAD
- `convert/plano-imagen.mjs` (motor), `convert/plano-piezas.mjs` (qué es cada figura, vanos, escaleras y artefactos redibujados), `viewer/imagen.mjs` + `imagen-worker.mjs` + `imagen.css` (página `/viewer-legacy/`), `viewer/imagen-leer.mjs` (para otros módulos; lo usa Mind).
- Lee las líneas por su eje, muros llenos, grises o de doble línea sin relleno; puertas y ventanas salen del vano, no del arco. La escala se estima por la pedada (28 cm), la puerta (80 cm) o el muro, y siempre se pide una medida real.
- La portada compara `viewer/plano-escaneado.jpg` con `viewer/plano-cad.svg`; se rehace con `node scripts/plano-ejemplo-visor.mjs`.
- `axo/niveles.mjs`: para separar dos pisos sin título, un contorno de muro cuenta por sus lados.
- Mind: `mend()` en `live-facts.mjs` corrige errores de tipeo en temperatura, pronóstico, cotización, weather y forecast. Una imagen adjunta con «pasalo a dxf» se convierte en la conversación.
- Límites: los textos quedan como trazos (capa TEXTOS-IMAGEN), sin leer las letras; medido con 17 imágenes hechas a partir de plantas propias, no con escaneos de terceros.

## 31 dic 2026 — Mind al instante, cortes C y D, losa y puertas
- `mind/al-instante.mjs`: hora, fecha, cuentas, días que faltan y saludos con el reloj del equipo; `lookUp` muestra la enciclopedia de Search mientras el modelo escribe y queda como respuesta si la IA no puede.
- Láminas: Corte C–C y D–D siempre en la lista, apagados (`thirdCut`, ids `cross2` y `long2`); no volver a prenderlos solos.
- `axo/niveles.mjs` `toFace`: la losa llega a la cara exterior del muro y sobresale 5 cm; `mendSlabs` corrige las casas guardadas al abrirlas.
- `axo/revision.mjs` `sameDoors` (regla del responsable): cada puerta toma el ancho de su hoja dibujada y las de dormitorio salen iguales, salvo la que el dibujante hizo 10 cm distinta o más.

## 31 dic 2026 — Láminas quietas, muebles contra la pared, losa a una pendiente y baños grandes
- Regla del responsable: **editar un viewport no mueve a los demás**. `tidyViews()` (clave `blackline-axo-tidy-views`) viene apagado; la casilla «Reacomodar toda la lámina cuando edito una vista» lo prende. Una vista nueva va al hueco libre y, si no hay, pasa a otra lámina (`lodge`, `spill`). «Optimizar esta lámina» sigue siendo a pedido.
- `axo/muebles-pared.mjs`: al abrir o levantar una casa, los muebles de pared que quedaron a menos de 30–45 cm se arriman al muro. En una edición (`sameHouse`) manda quien dibuja.
- `axo/pendientes.mjs`: losa plana de hasta 12 m de ancho, una sola pendiente; dos aguas sólo si es más ancha.
- `axo/barandas.mjs`: el borde del balcón apoyado en el muro no lleva baranda aunque la losa sobresalga.
- Baño de 8–9 m² o más: bañadera y ducha, con el lavamanos en la pared del inodoro (casas 02–06 y 08).
- Cada cambio en `axo/` sube **también** la versión de `app.js` en `axo/index.html`; si no, el navegador sigue con la anterior.

## 31 dic 2026 — Desagües entre medianeras
- Reglas del responsable (`axo/aguas.mjs`): los desagües no cruzan el medio de la casa; entre medianeras ningún caño, columna ni tanque entra en la medianera ni en el terreno vecino y la cloaca corre pegada a ella, del lado de adentro; el pluvial del fondo que tendría que pasar bajo los ambientes desagota en el patio (`patio:true`); todo caño que llega a la línea municipal sale recto hacia afuera (`street`).
- `partySides`: un lateral ciego en todos los pisos es medianera. Se cambia a mano en «Capas de aguas» › Medianeras (`water-party`, guardado por casa).
- Las casas `amb-casa-*` se regeneran **sólo** con `python3 scripts/ambientes_casas.py` (suma los bloques AUTO); `ambientes.py amb-casa-…` las deja sin autos.
- Tanque de reserva siempre partido en dos compartimientos (`parts:2`), en planta, techos, corte y DXF. `manifold(E)` da el colector: una salida con llave por compartimiento, sección = bajada mayor + mitad de las demás; se dibuja en el corte de agua y en detalles a 1:50, acotado.
- Corte de agua: cada columna lleva cartel (círculo con número, nombre, caño, caudal y destino); los caños se arman por red (`chain` + `pipework`) con espesor real, codos y ramales.
- Corte cloacal: cada red de piso baja a su pileta o columna con pendiente de 2 a 3 % (primaria 1:20 a 1:60); se dibuja al doble (EX) y el rótulo dice la real.
- Empalmes cloacales en corte: siempre a 45° en el sentido del escurrimiento (`into`). Número de cada C.D.V. también arriba, junto a la ventilación.
- Corte de agua por país: AR con tanque partido y colector; USA con reductora (PRV), pulgadas y gpm; Europa con antirretorno. Artefactos siempre en silueta y cota de cada salida (`OUTLET`): son alturas usuales, no reglamentarias; el plano lo dice.

## 31 dic 2026 — Lámina de superficies
- `axo/superficies.mjs`: `areasOf` (ambientes en rectángulos, semicubierto bajo el piso de arriba, muros), `areaArt` (planta pintada por uso con trama suave) y `areaList` (listado con subtotales). Se agrega desde «Agregar lámina de superficies» o botón derecho (`rmA{piso}-p`, `rmA0-l`, sistema `areas`).

## 31 dic 2026 — Detalles de baños y organización de desagües (Argentina)
- `axo/detalle-bano.mjs`: `bathsOf`, `bathPlan`, `bathSection`. Lámina «Agregar detalles de baños» (`rmB{n}-p`, `rmB{n}-s`), a 1:20 o 1:25 (USA 1/2" o 3/4"); escala en «Capas de aguas». Los rótulos siguen el material elegido por sistema.
- Reglas del responsable: ventilación subsidiaria Ø63 (sólo la cloacal va en Ø110); inodoro directo al Ø110; lavatorio, bidé, bañera y ducha a la P.P.A. (entradas Ø40, cuerpo Ø110 y reja 12×12, o Ø160 y 15×15 con ducha, salida Ø63 con sifón); cocina en Ø50 a la B.A., salida Ø63; secundaria al 2 %; empalmes a 45°; caño cámara (C.C.) bajo cada baño de piso alto.

## 31 dic 2026 — Láminas a DXF y DWG, y alturas de los artefactos
- `axo/lamina-dxf.mjs` `sheetDXF`: la lámina abierta sale como dibujo editable, a medida real según la escala principal (metros; USA pulgadas), con capas por tema y espesores. Lee el SVG, así que todo grupo nuevo de una lámina necesita su marca `data-*` en `MARK` para tener capa propia.
- `axo/lineas-vista.mjs` `viewLines`: fachadas, interiores de corte y axonometrías pasan a líneas con ocultas eliminadas sólo al exportar (`vectorOut`). Las perspectivas con fuga siguen siendo imagen y no se exportan.
- Regla del responsable: **ningún caño cloacal asoma sobre el piso** en inodoro, bidé, bañera ni ducha; el lavatorio, la cocina y el lavarropas muestran la salida en la pared.
- Regla del responsable: en todos los cortes se acotan ingreso de agua, llaves, flor o pico y desagüe (`heightsOf`, `heightDims`), con tabla por país (`OUTLET`: AR, EU, US). Son valores de referencia; manda la hoja técnica.
- La ventilación del baño (Ø63) empalma en la columna cloacal, debajo del ramal. Codos siempre curvos, sin tramo recto suelto.

## 31 dic 2026 — Tutorial «De un DWG a las láminas» en el portal
- `portal/#learn-dwg-axo`: `dwg-axo-es/en.mp4` (42 s). Se graba con `scripts/portal-films/film.py dxf-axo es|en` y se comprime en dos pasadas a 295 kb/s para quedar bajo 1,75 MB. Los nombres de botones del guion tienen que ser los del programa en cada idioma.

## 31 dic 2026 — Láminas exportadas: capas, bloques y espesores
- Reglas del responsable: lo exportado respeta capas, bloques y espesores; **ningún espesor pasa de 0,30 mm** (muros 0,30); todo PorCapa. Tabla única en `axo/lamina-dxf.mjs` `STD` (nombres, color y espesor de la biblioteca; USA con nombres A-, P-, S-).
- Si el plano cargado traía sus capas, la lámina sale con esos nombres (`ownLayers`). Lo que se ve detrás del corte o en fachada va en `CAPA-VISTA`; los rellenos, en `CAPA-RELLENO`.
- Cada puerta, ventana, artefacto y mueble de la planta sale como bloque (`data-block`); los iguales comparten definición.

## 31 dic 2026 — Imprimir lo exportado
- Un DWG sin configuración de página sale con hoja de 0 × 0 y ningún CAD lo imprime. `sheetDXF` escribe la hoja real (ISO/IRAM o ARCH), Modelo a su escala y una presentación «Lamina»/«Sheet» con su ventana. `cad-pagina.mjs` agrega una A3 ajustada a cualquier DXF sin presentaciones antes de convertirlo a DWG.
- Al abrir un archivo con presentaciones, CAD2D3D imprime en ese papel y a esa escala, sin sumar marco propio.
- Pedido del responsable: **las marcas de corte y los ejes nunca en rojo**, ni en la exportación ni impresos.

## 31 dic 2026 — Conversor de imagen: segunda etapa con bloques
- `convert/plano-bloques.mjs` cambia por bloques lo que el primer pase deja en líneas; `organise(d,{want,drop,place})` recibe lo que la persona corrige: cantidades escritas, piezas sacadas y piezas puestas. `settle` lleva la puerta o ventana a su vano o al muro (y lo corta), y apoya los artefactos en la pared.
- La interfaz está en `viewer/imagen-bloques.mjs`: cantidades, miniaturas para arrastrar, mover, girar, cambiar, quitar y deshacer. Los balcones con baranda nunca son muros. Muros a 0,30 mm como máximo. El DXF sale con hoja.
- Nunca subir al repositorio imágenes ni planos del responsable: las pruebas dibujan su propia planta.

## 31 dic 2026 — Mind, ayudante de toda la suite
- `mind/ayudante.mjs` entiende (errores como «dxg», idioma del mensaje) y `mind/ayudante-ui.mjs` hace, en la computadora de la persona: imagen a DXF/DWG, planta a colores, abrir en CAD2D3D o Axo, escalar el plano o un objeto con una medida real, listar ambientes, listar y bajar bloques, y hacer un bloque 2D/3D desde un dibujo o una foto. La última imagen de la charla sigue disponible para los pedidos siguientes.
- Mind contesta en el idioma en que le escriben y no nombra programas de CAD de otras empresas.
- «Mis bloques» (`cad2d-my-blocks`, en este navegador) es una sola biblioteca: la galería de ArqAssist en CAD2D3D, Mind y `/blocks/` (`blocks/mis-bloques.js`).
- De una foto en perspectiva no se inventa la vista en planta: se usa el símbolo del objeto con la medida dada, y Mind lo dice. Un dibujo de líneas sí se calca.

## 31 dic 2026 — Conversor de imagen: pasadas de chequeo
- Pedido del responsable: que el paso de JPG/PNG a DXF/DWG deje **todo** el plano hecho con bloques de la biblioteca, contados, en el sentido de la imagen y cada uno en su capa.
- `missed()` vuelve a mirar la tinta que no quedó dibujada. `convert/plano-chequeo.mjs` recorre lo que queda en líneas y lo cambia por sofá, silla, taburete, mesa de luz, mesa ratona, placard, alfombra, mesada con bacha o anafe, heladera o corrediza. Las marcas de eje van a EJES.
- Lo que no se reconoce no se inventa: `doubts` marca esas zonas en el plano y la persona dice qué son.
- Meta del responsable: **99 % de coincidencia** entre la imagen y el CAD. `match.image` = tinta de la imagen que está en el CAD; `match.cad` = dibujo del CAD con tinta debajo; se muestra la menor. Las pasadas finales calcan lo que falta hasta que no haya más para sumar. No subir el número aflojando la medida.

## 31 dic 2026 — Conversor de imagen: escala 1:1, reglas por ambiente y banco de pruebas
- Pedido del responsable: **toda planta convertida sale a escala 1:1**. `convert/plano-letras.mjs` lee los números de las cotas y de ahí sale la escala (`by:'dim'`). Sin cotas legibles, puertas, escalera o artefactos (`by:'fixtures'`), y se avisa que es estimada.
- **Todos los muros en MUROS, 0,30 mm.** `trueFace()` lleva cada cara a donde la tinta cruza la mitad entre muro y papel.
- **Reglas de arquitectura en `convert/plano-reglas.mjs`** (tabla `REGLAS`): cada ambiente dice qué lleva, cuántos y qué no puede haber. El ambiente sale del rótulo o, sin rótulo, de lo que tiene adentro. Si hay bidé, el de al lado es el inodoro; dormitorio = cama + placard; cocina = anafe, bacha, heladera, mesada; estar = mesa, sillas y sillones. Lo que falta se busca de nuevo y, si no aparece, se informa en `rooms[].faltan`; no se inventa.
- Bañera o ducha: casi cuadrada = ducha; rectangular contra la pared larga = bañera; contra la corta = ducha; con la cubeta dibujada adentro = bañera. **La diagonal sola no prueba nada**: puede ser la pendiente del piso. Lavatorio: chico.
- Banco: las 25 plantas de `assets/arq-tipologias/v1` en JPG contra su JSON. De 45,7 % a 90,1 % de piezas bien; escala exacta en las 25. Imágenes al 58 % de tamaño: 55 %; escaneo torcido y sucio: 54 %. No presentar esos dos casos como resueltos.
- **Uno de cada cosa por ambiente** (`uno` en `REGLAS`): nunca dos duchas ni dos bañeras en un baño; tampoco dos inodoros, bidés, anafes, bachas o heladeras. El lavatorio sí puede ser doble, uno al lado del otro contra la misma pared (`mellizo`). Queda la que mejor da la medida.
- Cada abertura sale como bloque con su tipo y su ancho (`PUERTA_BATIENTE_80`, `VENTANA_CORREDIZA_2_HOJAS_180`, `PUERTA_BALCON_…`); cada mueble, con su medida (`INODORO_70X35`), en su capa, para pasar a 3D. El tipo de ventana se propone por su ancho: el plano en planta no siempre lo dice.
- Las cotas leídas se escriben como DIMENSION nativa en COTAS (0,00 mm) y los rótulos entendidos como TEXT en TEXTOS; lo que no se entiende queda con el trazo de la imagen en TEXTOS-IMAGEN.
- **Puertas y ventanas paramétricas** (pedido del responsable): el DXF/DWG las escribe como definiciones compartidas por medida (`PUERTA_BATIENTE_80X18_DER`, `PUERTA_DOBLE_…`, `VENTANA_CORREDIZA_…`, `VENTANA_FIJA_…`, `PUERTA_BALCON_…`) con la geometría de las aberturas nativas de CAD2D3D (`aberturaDe`, `insertar` en `convert/plano-bloques.mjs`). Al abrirlas, `cad-aberturas-dxf.js` las vuelve nativas: ancho, mano y apertura con los pinzamientos de siempre. Las medidas salen de la geometría, no del nombre. En otros CAD son bloques comunes: no afirmar que allí sean dinámicos.
- **Reglas de puertas:** un cuarto de arco es una puerta, también punteado; dos enfrentados, puerta doble. Un dormitorio y un baño tienen su puerta (el dormitorio, dos si da a su baño). Un vano que da afuera es la entrada. El frente de un anafe no es una corrediza.
- **Prueba con plantas que el conversor no había visto:** diez de la misma biblioteca, 85,9 % de piezas bien y escala exacta en las diez. Dos planos reales de otros estudios (aportes 03 y 16) bajan mucho: muebles en gris claro que no se leen, vegetación tomada por muro, gradas y decks tomados por muebles. El porcentaje de coincidencia mide trazos contra la tinta leída, **no piezas bien reconocidas**: no presentarlo como acierto. El aporte 16 mostró una escala 2,5 veces mayor por dos cotas mal apareadas; `scaleFrom` ahora elige por metros de cota y controla contra las puertas.

## 31 dic 2026 — Mind como interfaz de la suite
- Pedido del responsable: que a Mind se le pueda pedir cualquier cosa con palabras, integrado con toda la suite. `mind/ambiente-plano.mjs` (un ambiente del plano: imprimir, pasar a DWG/DXF/PDF, medir; «¿y la cocina?» sigue el pedido anterior) y `mind/editar-plano.mjs` (contar, medidas totales, sacar, mover, girar, apagar capas, deshacer, bloques nuevos con palabras o de un ambiente, guardados en «Mis bloques» para ArqAssist y Blocks). Todo en el equipo, sin gastar IA.
- «Perfiles» = cortes y vistas; con «PDF» o «imprimí», la lámina baja sola. «Acotá e imprimí» en un solo pedido.
- `survey()` guarda la caja de cada ambiente y `data.at` el paso de metros del modelo a coordenadas del dibujo.
- Regla del responsable: la entrada de agua del bidé va a 0,20 m.
- Pedido en cola: mejoras de las láminas de instalaciones. **Gas no existe.** Orden propuesto: gas, unifilar y frente de tablero, control de choques y cómputo, axonometría de aguas, perfiles cloacales.

### 31 dic 2026 · Lámina de gas y casillas de instalaciones
- `axo/gas.mjs` (cálculo, reglas y DXF) y `axo/gas-lamina.mjs` (planta, corte, isométrica, planilla, referencias, notas). Lámina propia, ids `rmG*`.
- Reglas del responsable: **no agregar estufas por defecto** (sólo si están dibujadas); medidor siempre afuera (AR/EU en la línea municipal, USA en la pared exterior); el caño llega grueso al medidor y sale más fino; codos marcados y espesor real; en corte la cañería va a la altura de la cocina (0,75 m); en USA por el cielorraso.
- Color: AR rojo y ventilación verde (proyecto NAG-200 2025, 8.5); USA amarillo con letra G; Europa amarillo, **sin norma de color confirmada**. Diámetros: Renouard (AR/EU) e IFGC 402.4; los tests contrastan con la tabla E.4 de la NAG-200. El mínimo de ventilación europeo (125 cm²) y el caño de red falta confirmarlos con la norma vigente y la distribuidora.
- Ninguna instalación ni planilla sale por defecto: el panel de láminas tiene una casilla por cada una (`systemTicks`), que la agrega o la saca.
- El termotanque o calefón dibujado en la planta fija su lugar en aguas y en gas.
- `axo/reglas-cocina.mjs`: lecturas dudosas corregidas por ambiente (cama con pileta adentro = isla; «lavarropas» en línea con la heladera sin otro anafe = cocina).
- Corrección del responsable (31 dic, noche): **medidor sobre la pared, nunca suelto**; en AR/EU en la fachada más saliente, del lado de la cocina; cañería por el muro de ese lado, directo a la cocina y al calefón o termotanque, **sin cruzar la planta**; cocina sobre la mesada; termotanque al lado de la cocina (también en aguas). La isométrica se sacó de la lámina (`isoGas` queda en el código).
- Calentador **colgado con la base a 1,20 m, nunca al piso** (gas y aguas); en USA el termotanque va sobre base de 18" (IRC/IFGC: fuente de ignición a 18" en garajes) y el calefón a 1,20 m. Las normas consultadas no fijan altura: es regla del responsable.
- Reja de ventilación a 1 m o más del medidor.
- Exportación de gas: capas `GAS_*` / `P-NGAS-*`, cada objeto en su bloque, todo PorCapa; `data-pipe-mm` exporta el caño con su ancho real (también en aguas) y `data-pipe-edge` no se exporta. Probado en DXF y DWG, abierto en CAD2D3D y editado con un lector independiente.
- Botón «Bordes» y menú derecho: mostrar u ocultar los bordes de todos los viewports o sólo del elegido.
- **Láminas: letra y tipografías (31 dic).** Planillas plegadas en columnas (`foldTables` en `axo/acomodar.mjs`): la de gas baja de A1 a A2. Letra de planillas y notas a 2,5 mm. Diez tipografías artísticas libres en `assets/fonts/sheets` con selector propio para los títulos (`TYPE.head`) separado del de textos; van incrustadas en SVG y PDF y como estilos ARIAL/TITULOS en DXF y DWG (el programa que abre usa la fuente si la tiene instalada). Las llamadas de gas no salen del marco.
- **Detalles constructivos de EE. UU. (31 dic).** `axo/pro-details-usa.mjs`: 14 detalles propios y paramétricos (deck, ladrillo con cámara en arranque y dintel, ventana con ala de clavado, esquina y pared entre viviendas, alero, cumbrera, TPO con parapeto, vano de entramado, pie de poste, escalera de madera, chapa colaborante, bloque con vigueta). Filtro «De uso en Estados Unidos» (`pro:usa`, etiqueta `usa`) en la biblioteca de detalles de la lámina. Medidas de referencia; anclajes, fuego y refuerzos los fija el proyecto.
- **Mind conversa sobre láminas (1 ene 2027).** `axo/pedido-laminas.mjs` entiende instalaciones, agregar o sacar, letra, país y archivos; `mind/detalles.mjs` busca y dibuja detalles de la biblioteca. Lo ejecuta `AXO.order` (`instalacion`, `letra`, `pais`, `bajar`) con `d.system`, `d.systemSheets` y `d.letters` de la ventana de láminas.
- Hoja justa (1 ene 2027): las láminas de instalaciones y planillas de EE. UU. prueban también ARCH C. Medido en `vivienda-planta-baja`: electricidad A1, aguas A0 y gas ARCH D son el mínimo a 1:50 (1/4"); para bajar más hay que partir en dos hojas.
- **1 ene 2027.** Medidor y calentador se arrastran en la planta de gas y se rehacen gas y aguas (`moved` en `gas.mjs` y `aguas.mjs`, guardado por casa en `blackline-axo-pipe-moves`). Botón «Juego completo en DWG» (un .zip con índice). Planta de superficies con m² de pared neta por local. Mind entiende, en castellano e inglés: planta de locales con colores, lámina de un ambiente (`ambiente`, `d.roomSheet`) y pasar un plano en metros a pies y pulgadas (`mind/unidades.mjs`: cotas, superficies y dibujo en pulgadas).
- **Cruces entre instalaciones corregidos solos (1 ene 2027, pedido del usuario).** `axo/choques.mjs` junta gas, aguas, electricidad y bajadas en el espacio; `solve` corre el caño más fácil (electricidad, agua, gas; la bajada nunca): desvío corto, tramo entero, codo o boca, siempre dentro del espesor del muro. Corre con cada lámina de instalaciones: un aro marca dónde se corrió, y la lámina `coord` (`rmX`) lista cada corrección. Banco: 109 plantas × AR/EU/US, 634 cruces, 0 sin resolver. El cómputo en Excel (`axo/computo.mjs`) suma el caño y los codos de más. Las planillas de las láminas de instalaciones ya no se achican cuando la planta va a 1:100.
- **Instalaciones con el botón derecho y signos por país (1 ene 2027, pedido del usuario).** En cualquier viewport, «Cambiar por: …» pone en su lugar cualquier planta, corte o planilla de electricidad, aguas, gas, baños o coordinación; en la hoja vacía, «Insertar: …» (`serviceViews`, `serviceMenu` en `sheets.mjs`). Accesorios (`accesorios.mjs`): codos y enchufes en un tono más profundo, reducción como triángulo blanco alargado, según la guía argentina de instalaciones sanitarias (signos convencionales). P.P.A. redonda con reja, B.A. y C.I. redibujadas, y de perfil con su cierre de agua y salida sifonada; en el corte, las que caen sobre una cámara van al lado. EE. UU. usa signos propios: floor drain, P-trap, C.O., 1/4 y 1/8 bend, wye, invertidos en pies. Los rótulos buscan lugar sin pisar caños; el tanque proyectado va en trazos. Las reglas que cumplen van en una línea; sólo se listan las que hay que revisar.
- 1 ene 2027: la lámina de aguas de `vivienda-planta-baja` pasa de A0 a A1 a la misma escala (renglón de referencias 5,2 mm). En los cortes cada clase de artefacto se acota una sola vez. Eléctrica: textos de 2 mm o más y los datos de cada circuito buscan lugar libre con guía (`crash` en `planArt`). Ojo: `rmE0-x` (corte eléctrico) y `rmX…` (coordinación) se distinguen por el id, nunca por la primera letra de `ek`.
- 1 ene 2027: un DWG de arquitectura con 0 entidades perdidas abre directo. Los cientos de registros de pantalla y estilo (AEC_…DISPREP…, _STYLE, _DEF, _VARS_) no son dibujo (`DISPLAY_AUX` en `cad-dwg-aec.mjs`); una clase desconocida o una sola entidad perdida sigue pidiendo confirmación. Pendiente: exportar la lámina con un viewport por vista, a su escala, en el espacio papel.
- **Entrega de la lámina (1 ene 2027).** «Paquete de entrega» reemplaza a «Juego completo en DWG» en el mismo botón: PDF a papel exacto (300 ppp, `lamina-pdf.mjs`), DWG, DXF, modelo, informe y `manifest.json` (`BLACKLINE-HANDOFF-1`: origen con SHA-256, unidades, reconocimiento, láminas). `spec.audit` guarda la procedencia al levantar y se imprime al pie. Baños, cocinas y circulaciones se acotan siempre. `#saved` sin modelo avisa. Revisadas las listas de Meta, Google y Grok: escalas normalizadas, viewports con estilo, escala y capas propios, detalle circular e instalaciones ya existían; regla del responsable: no repetir comandos.
- Imágenes torcidas: se enderezan antes de leer (`skewOf`, `turned`). Banco de 25 plantas giradas 1,1° y con ruido: muros 54,3 % → 90,7 %; piezas 57,8 % → 55,8 %; derechas, sin cambios. Los muebles en escaneos sucios siguen sin resolver.
- Plan pago (`axo/pro.mjs`): después de los 90 días sólo se cobran cortes y planillas automáticas; las láminas de instalaciones y de ambientes no están incluidas en ese control. Falta decisión del responsable.

## 1 ene 2027 · De la imagen al 3D sin perder muros
- `axo/muros-declarados.mjs`: si el plano trae los muros como contornos cerrados (capa MUROS) y las aberturas como bloques `PUERTA_…_AxB` / `VENTANA_…_AxB` (lo que entrega el conversor de imagen), Axo **no adivina**: parte el contorno en muros, pone cada vano en su lugar y respeta los muebles declarados por el nombre del bloque. Si el dibujo es oblicuo o no trae bloques, sigue el camino de siempre.
- Regla: no hay muros sueltos. Cada punta toca otro muro y entre muro y muro sólo hay puerta, ventana o vano (`unite`, `grupos` tiene que dar 1).
- Conversor: la puerta va en la parte angosta del pasillo (entre mochetas); un lugar chico con puerta de dos hojas enfrentada a la calle es hall de entrada, nunca baño, y el vano exterior es la puerta de entrada; una caja metida en un nicho que asoma del muro son estantes (`ESTANTES_…`).
- Medido en 35 plantas de la biblioteca: puertas y ventanas declaradas = levantadas en todas.

## 1 ene 2027 · Familias BIM en Axo e IFC4
- `axo/family-types.mjs`: muro (`t`), losa (`h`) y techo plano (`h`, `b`) ya son familias con tipo, igual que puertas, ventanas, escaleras, barandas y sanitarios. Editar el tipo cambia todos los vinculados; largo, alto y contorno son de cada uno.
- `cad3dEncodeIFCBim`: tipos para muro, losa, techo, escalera, tramo, baranda, caño, luminaria, toma, tablero y mueble (`familyOf`). Escalera recta = `IfcStair` + `IfcStairFlight` con contrahuellas reales; con descanso, `HALF_TURN_STAIR`. Caños rectos como sólido extruido. Un mueble de varios colores es un solo `IfcFurniture`.
- Sigue como malla: el cuerpo de puertas, ventanas, escalera, baranda y muebles. Sin probar dentro de Revit ni de AutoCAD Architecture. La exportación IFC conserva su control de plan (`cad3dBimAllowed`): no se tocó.

## 1 ene 2027 · Implantación: terreno libre, entre medianeras o departamento en altura
- `siteOf` (`axo/aguas.mjs`) decide; se cambia a mano en «Implantación» (`#sheet-site`, panel de láminas) o con palabras («es un departamento», «entre medianeras», «terreno libre»: `placeIn`). En automático, es departamento si lo dice el nombre del plano (`spec.audit.file`) o si una planta única tiene balcón. Casa Pilar: terreno libre.
- Reglas del responsable, **departamento**: cada núcleo húmedo baja recto hasta la planta baja por su propia columna, adentro del baño y al lado del inodoro; en planta se ven sólo el caño redondo y un círculo verde chico (ventilación). Nada sale de la planta: sin cámaras, tanque, medidor ni línea municipal. El gas entra por el palier.
- **Balcones**: pluvial en amarillo, caída del piso marcada, sumideros cada 4 m como máximo unidos por un caño recto, y bajada recta de balcón en balcón. `axo/balcones.mjs` los lee del plano aunque sean líneas finas por fuera de la fachada (`spec.balconies`).
- **Entre medianeras**: los baños se unen a 45° por adentro, con el recorrido más corto (`least`), y salen a la calle por la puerta principal, a una sola cámara.
- **Pluvial de casas**: siempre por afuera y nunca rodea la casa. Con patio (adelante o atrás) o porch desagota ahí. A cordón sólo si el frente está sobre la línea municipal.
- Regla general: **la menor cantidad de caño posible**.
- Exportación de aguas: todo PorCapa; una capa por sistema más `_ACCESORIOS`, `_ARTEFACTOS` y `_TEXTO`, color de índice además del verdadero, y cada signo en su bloque. Comprobado con dos lectores ajenos (ezdxf para DXF, LibreDWG para DWG); **no** se abrió en un CAD de escritorio.

## 1 ene 2027 — Normas con artículo en las instalaciones (`axo/normas.mjs`)
- Pedido del responsable: aplicar en las instalaciones las normas de EE. UU. y de Argentina. Se aplica lo que se puede medir en la planta; cada regla lleva su artículo en «Comprobación de reglas». Lo que no se mide (pruebas, materiales, enmiendas locales) no se declara cumplido.
- Argentina · Guía para ejecución de instalaciones sanitarias domiciliarias: 6.3 ventilación de extremo Ø110 en casas de una planta (con plantas altas es la columna prolongada; la subsidiaria sigue en Ø63); 5.2 y 5.3 caño de lluvia y embudo según la superficie (15×15 hasta 19 m², 20×20 hasta 43, 30×30 hasta 85, PVC; reemplaza al 20×20 fijo); principal enterrada a 0,80 m de la medianera. AEA 90364-7-770 (2017): estar con una boca de luz cada 18 m² y un toma cada 6 m², dormitorios con 2 o 3 tomas, tablero fuera de los baños.
- EE. UU. · IPC: el baño ventila por el lavatorio y el ramal trabaja como ventilación húmeda (912); el sifón que pasa la tabla 909.1 lleva ventilación propia; 906.2, 607.2, 405.3.1 y 1106 con 4 pulg/h (la lluvia local se verifica). NEC: 210.52 D (cada lavatorio, también el segundo de uno doble), 210.52 H, 240.24 D y E.
- Pruebas: `tests/axo-normas.test.mjs`.

## 1 ene 2027 — Simetría de órdenes BIM en Axo y en el 3D
- `axo/atajos-bim.mjs`: 48 abreviaturas de dos letras llevadas a órdenes que Axo ya tiene. Se escriben en el cuadro (`isShort` las atiende antes que los intérpretes de frases) o se teclean sobre el dibujo, salvo las que empiezan con letra de vista (T F L R B K P Z O) o con H. Órdenes nuevas: similar (CS), allsame (SA), hideone (HH), isolateone (HI), fit (ZE), properties (PP), shortcuts (KS), repetir (RC). Ocultar pieza por pieza es sólo de la vista (`veil` en app.js): no cambia el proyecto ni las láminas.
- 3D: GP, UG, HH, EH, HC, VH, IC, HR, VU, EU, OF, RE, CC, DL, CS, PT, MD, ZO, ZP, ZC, ZZ. Nuevas: ISOLATECATEGORY, HIDECATEGORY, CREATESIMILAR. HI sigue siendo «ocultar líneas» y SL «cortar sólido», como antes.
- Sin función equivalente todavía, y por eso sin responder: fijar piezas (PN, UP), plano de referencia (RP), etiquetas (TG, RT), ambiente (RM) y pintar caras (SF) en Axo.
- **Plantas alineadas y muros unidos al llegar (1 ene 2027).** `levelMates` en `axo/sheets.mjs`: todas las plantas de niveles de una hoja comparten recuadro, así los ejes de baja y alta quedan en la misma línea. Los muros se unen (`joinWalls`) al levantar la planta en `axo/app.js`, no recién al abrir Láminas: 3D, cortes y láminas muestran la misma casa. Los ejes de lote de aguas tienen capa propia (`EJE-MUNICIPAL`, `C-PROP`). La biblioteca de detalles se regenera con `scripts/build-detail-library.mjs` y se audita con `scripts/check-detail-library.py`. Las guías de Axo salen de `scripts/axo-manual.mjs`: nunca a mano. El video `dwg-axo` encuadra leyendo `data-vp-border`, no posiciones fijas.
- **Programa editable antes de dibujar (1 ene 2027, pedido del responsable).** `axo/programa.mjs`: se pide una planta con palabras, sale la lista de ambientes con superficies para corregir y recién con «Armar la planta» se dibuja (ArqAssist distribuye, el capataz revisa, `axo/rematar.mjs` remata muebles, toilette y rótulos). Es un módulo único para Mind, Axo y ArqAssist.
- **Medidas de los ambientes sobre el DWG original.** `mind/medidas.mjs` corre el dibujo con sus capas y bloques: cada puerta, ventana y mueble se mueve entero; cotas y superficies escritas se vuelven a medir; después se relee la planta y, si no cerró, no se toca. «Sin agrandar la casa» mueve sólo el tabique. También arma la planilla de datos completa. Banco: 17 plantas de la biblioteca, 66 cambios de +50 cm, todos bien.
- **Mind explora.** `mind/explorar.mjs` y `functions/mind/open.js`: obras por autor (Wikidata) y plantas con licencia libre (Wikimedia Commons) que se pasan a DWG, DXF o Styles; siempre con crédito y licencia. `boxOf` de `axo/ordenes.mjs` ahora respeta el giro de la pieza. El centro de un bloque con elipses ya no da «no numérico».
- **Taller de bloques (1 ene 2027).** `blocks/taller/trazo.mjs` (lápiz: curvas, óvalos, almohadones, hojas, ocultamiento de líneas) y `blocks/taller/catalogo.mjs` (42 piezas propias en planta y vista, a cualquier medida). Mind los dibuja con sólo pedirlos (`mind/bloques-pedido.mjs`) y los guarda en «Mis bloques»; lo que no está en el catálogo lo dibuja un modelo abierto con el mismo lápiz (`functions/mind/bloque.js`), con un filtro que rechaza cajas. Condición del responsable: modernos, bien dibujados, nunca cajas.

## Unidades, programa y fuentes abiertas (1 ene 2027)
- `mind/unidades.mjs`: `toUS` y `toM` pasan un DXF entero (dibujo a tamaño real, cotas, superficies, textos, escalas escritas). `toM` saca la escala de las cotas del propio plano; sin unidad ni cotas en pies, lo dice y no adivina. Mind, Axo (`planUnits` en `axo/app.js`, baja el archivo que se abrió) y ArqAssist (`window.CAD2D_PLAN_UNITS`, un solo deshacer) usan el mismo módulo.
- CAD2D3D suma 9 modelos de cota (mínima, punto fino, detalle cm, carpintería mm, instalaciones, urbanismo, pies y pulgadas, pulgadas).
- `axo/programa.mjs`: primero el programa editable, después el dibujo, en Mind, Axo y ArqAssist.
- Toda función nueva de Cloudflare va también en `_routes.json`: sin eso contesta 405. `/mind/open` tiene dos caminos a Wikidata.
- Libro de la casa (`houseSheets` en `axo/computo.mjs`): resumen, ambientes, puertas, ventanas, muros, instalaciones y un presupuesto por rubro con fórmulas. Se pide con palabras (`asksBook`) en Mind, Axo y ArqAssist; el CAD lo pide por `cad-lamina-auto.js`.
- Bloques: lo que no está en `blocks/taller/catalogo.mjs` sale como «Borrador» y no entra a Mis bloques; para subir la calidad, se agrega la pieza dibujada a mano.
- Carátulas a pedido: `mind/caratula.mjs` (motivo, colores y letra por palabras; se guarda la receta, no la imagen). Clic derecho en la galería la quita.
- Lámina con estilo y datos: `asksStyled` en `axo/pedido-laminas.mjs`, orden `estilo` en Axo; PDF, DXF o DWG desde Mind.
- Search y Mind, sitios separados: Search ofrece en Mind lo que Mind sabe hacer (`MIND_DOES`, usa `asks` de `mind/explorar.mjs`) y le pasa pregunta y fuentes por este navegador (`#run=`); un enlace externo no arranca solo.
- Conversor de imagen (`viewer/imagen-mas.mjs`): enderezar una foto de costado (busca la hoja, cuatro esquinas editables), Excel, PDF vectorial a escala, SVG, PNG limpio y salida en pies y pulgadas.
- Portada: videos `foto-dwg` (de una foto a un DWG) y `mind-casa` (de una frase a la casa completa). Se graban con `scripts/portal-films/film.py foto|mind-casa es|en`.
- Axo: abrir la lámina ya no cambia la obra; los muros se unen en una copia (`sheets()` en `axo/app.js`).
- Axo: PN fija y UP libera piezas (`pin:1` en la pieza). El número de grupo de cada pieza vive en el modelo (`k.gid`), no en el módulo.
- Mind: si gpt-oss-120b no contesta, sigue Qwen 3.8 27B y después Gemma (`backup` en `functions/mind/think.js`). Nemotron 3 quedó afuera: Cloudflare lo dio de baja en nov 2026.
- Conversor: guarda en metros, pies y pulgadas o sólo pulgadas, y escribe la medida de cada ambiente (capa COTAS-AMBIENTES). Vale también para el DWG.
- Conversor (1 ene 2027): los muros se leen enteros y cada corte es un hueco (`gaps()` en `convert/plano-aberturas.mjs`); puerta y ventana se pegan al hueco y toman su ancho. 10 tipos de puerta y 11 de ventana, con nombre propio en el DXF. Cada bloque tiene ancho y fondo editables y la medida se puede escribir en el archivo (capa COTAS-PIEZAS). Dibujos de líneas claras: los muros salen del trazo oscuro y los muebles del claro (`faintness`).
- Conversor: las piezas nuevas de la bandeja (28) salen del taller de bloques o de `more()` en `convert/plano-bloques.mjs`; su capa está en `MORE` y su grupo en `GROUPS`.
- Conversor, reconocedor propio (1 ene 2027): red chica en `convert/plano-reconocer.mjs`, pesos en `assets/piezas/piezas-3.bin` (230 KB), entrenada con plantas sintéticas hechas con material propio (`ml/piezas`: material.mjs → plantas.py → entrenar.py → exportar.py). Da pieza, lugar, medida, giro y escala. Corre en el equipo del usuario. Nueva versión de pesos = nuevo número de archivo en `viewer/imagen-worker.mjs`.
- Conversor, lectura: `sinColor` (pisos en color), `grises` (muros rellenos de gris o rosa), `sinRelleno` (pisos y alfombras llenos), `rectos` (muros a mano, a escuadra). Las piezas se colocan en tres vueltas; después se sacan repetidos y aberturas lejos del muro.
- `axo/depurar.mjs`: antes de levantar cualquier planta saca puertas y ventanas a más de 60 cm de un muro y bloques repetidos encimados. Una puerta perdida inventaba ejes, terreno, cortes y fachadas.
- Conversor, edición: el bloque gira en la bandeja al pasar el mouse y se agarra en ese sentido; botón derecho abre la edición; grips para estirar; duplicar. 84 bloques, uno por capa.

## Conversor: sólo muros, aberturas y bloques; fotos en Mind (1 ene 2027)
- **Regla fija:** con una planta, `dxf(o)` pasa al CAD sólo lo que tiene nombre (MUROS, aberturas paramétricas, bloques, cotas y textos), cada cosa en su capa. Lo no identificado (`SUELTO`) queda afuera y se marca en pantalla; `{sueltos:true}` lo incluye.
- `organise()` cierra con reglas de ambiente: maceta (hojas a todos lados), puesto con computadora, murete (`EXTERIOR-MURETE`), mesa estirada hasta sus sillas, barra de cocina con banquetas y pileta, ducha donde se leyó un bidé sin ducha, lavatorio de baño compartimentado, lavarropas, heladera junto al anafe, placard en la franja entre la cama y la puerta, ventanas chicas de fachada, una sola abertura por vano.
- Escala: la red busca y después se corrige por la medida mediana de lo reconocido.
- Árboles y macetas: `arbolEn` y `plantaEn` en `convert/plano-bloques.mjs`.
- Avance en lista con certeza en el conversor y en Mind (`onStep`).
- Mind muestra fotos (`mind/fotos.mjs`) con el módulo de imágenes de Search (`search/images.js`): sólo fotos con licencia, con autor, pedidas por Blackline. Sin tema escrito usa el de la charla.
- Prueba del circuito completo: `tests/conversor-circuito.test.mjs` (planta sintética → DXF → Axo).

## Plantas de la web en Mind; IFC por clase (1 ene 2027)
- `/mind/imagenes` (POST: buscar; GET: miniatura): toma los resultados de Search (`findSites`), lee hasta 12 páginas y devuelve las imágenes que son plantas o fotos. Sin Wikimedia, Google ni Pinterest: para los dos últimos hay botones que abren la misma búsqueda. En Mind se puede pegar una imagen copiada.
- `asksPlanList` (`mind/fotos.mjs`) entiende pisos, escalera, dormitorios, m², estilo y tipo.
- IFC4 (`cad3d-lab.js`, `cad3dFixtureClass`): sanitarios a IFCSANITARYTERMINAL, heladera/lavarropas/anafe a IFCELECTRICAPPLIANCE, muebles con su tipo.
- Conversor: un mueble sin nombre pasa sólo con contorno cerrado; islas de muro que no son columna se descartan; planos pintados por capas conservan el color cálido.

## Banco contra la verdad, casas de dos plantas y bloques en polilíneas cerradas (1 ene 2027)
- El conversor se mide contra las plantas propias de Plans (`assets/arq-tipologias/v1`, JPG + JSON con cada pieza en su lugar): de 79 % encontradas y 82 % correctas a 91 % y 93 % en 12 plantas. Reglas nuevas: color de capa como tinta, puerta sin arco dibujado = ventana, placard leído como sofá, escritorio con su silla, lavatorio doble, mesada del anafe a la heladera, nada dentro del vano.
- Casas `amb-casa-2p-10`, `-11` y `-12` (`scripts/ambientes_casas.py`), diseño propio; Mind muestra primero las de dos plantas de la biblioteca y después las de la web.
- Bloque desde una imagen: el calco queda como estaba (Diego probó polilíneas cerradas y el sillón perdía líneas). Cambia sólo el nombre: bloque y archivo se llaman como lo que se pidió («Sillón») o, si no se dijo, como lo que se ve, en su capa (`mind/nombre-bloque.mjs`).

## Foto de un objeto a CAD (1 ene 2027)
- `convert/objeto-trazo.mjs` separa el objeto del fondo liso, saca la silueta entera y cerrada y deja sólo los bordes largos de adentro. No dibuja trama, brillo ni grano.
- `viewer/imagen-worker.mjs` lo usa de entrada cuando Mind pide un bloque (`objeto:true`), y en el conversor cuando la lectura como planta no muestra muros a escuadra ni piezas (`esObjeto`). Un dibujo de líneas se sigue calcando como está, sin puertas ni muebles adivinados adentro.
- Sale un solo bloque en su capa, contorno 0,25 mm y detalle 0,13 mm. Un nombre de archivo que es un código se guarda como «Objeto».
- Límite: necesita un fondo bastante parejo. Con un fondo revuelto, Mind usa el símbolo de la biblioteca.

## Cualquier imagen a CAD, en bucle (1 ene 2027)
- `convert/imagen-bucle.mjs`: `mejorar()` prueba lecturas (objeto sobre fondo liso, objeto recortado de un fondo revuelto, escena entera), mide cada una contra los bordes de la imagen (`puntaje`), ajusta detalle y largo mínimo, y se queda con la mejor vuelta. Corta cuando deja de mejorar o a los 14 s.
- `aprender()` guarda en el navegador (`blackline-trazo`) qué ajuste anduvo con cada clase de imagen, y la próxima empieza desde ahí. No sale del equipo.
- `claseDe()` decide planta, objeto, dibujo de líneas o escena. Una planta nunca pasa por el bucle de objetos.
- En Mind, «pasala a dxf/dwg» entrega archivos con cualquier imagen; antes, sin muros, no daba nada.
- Reconocedor de piezas `piezas-3.bin` (clase barra): en 12 plantas propias, 91,5 % encontradas y 95,5 % correctas; el anterior, 90,2 y 93,9.

## Plantas de foto a CAD, en bucle y en cuatro pasos (1 ene 2027)
- `convert/imagen-limpia.mjs`: saca sombra, papel teñido y grano. `limpiar()` devuelve null si la hoja ya está limpia.
- `planta()` en `viewer/imagen-worker.mjs`: lee, limpia, vuelve a leer, sube o baja el contraste mientras mejore y se queda con la lectura que nombra más piezas y explica mejor la tinta. Medido con 11 plantas propias ensuciadas a propósito: piezas encontradas 64,5 % sin limpiar y 78,4 % con la primera limpieza; el bucle elige además entre contrastes.
- `consenso()` en `convert/plano-reconocer.mjs`: la red mira cuatro veces (más chico, más grande, en espejo) y vota.
- `convert/plano-muros.mjs`: espesor parejo, como en la imagen o a medida; el eje no se mueve.
- Panel en cuatro pasos (`viewer/imagen-pasos.mjs`): limpiar, medir, revisar, guardar. Recorte, imagen detrás con opacidad, lista de leído / supuesto / afuera, y capas que se apagan antes de guardar. DWG y DXF siempre a mano.
- Direcciones propias: `/jpg-a-dwg/` y `/image-to-cad/`, generadas con `node scripts/paginas-imagen-cad.mjs` desde `viewer-legacy/index.html`. Correrlo después de tocar esa página. `/viewer-legacy/` sigue andando.

## IFC2x3 abierto para programas BIM (1 ene 2027)
- `axo/ifc-abierto.mjs`: `ifcDeDxf(dxf,{parse})` arma un IFC2x3 con muros (`IfcWallStandardCase`, eje, extrusión, capas de material y tipo), vanos dentro de su muro, puertas y ventanas que los llenan, losas, ambientes con superficie, muebles y sanitarios. Los identificadores son estables: la misma planta da los mismos.
- Motivo: Revit abre IFC2x3 como modelo, e IFC4 sólo lo vincula como referencia. El IFC4 de mallas de CAD2D3D se conserva para eso.
- Se baja desde el conversor, paso 4, y en Mind con «pasala a IFC».
- Comprobado con IfcOpenShell 0.9 (esquema y reglas): 0 errores y toda la geometría válida en tres plantas convertidas. No se abrió en Revit ni en Archicad.
- Supuestos: altura 2,70 m; antepecho 0,90 m; un nivel. Muros inclinados salen como muros, pero sin ambientes.

## Mis plantas y Mis bloques desde el conversor (1 ene 2027)
- `cad-mis-plantas.js` (`window.BL_MIS_PLANTAS`): plantas de la persona en IndexedDB del navegador, siempre en metros. Las muestran Plans (`plans/mis-plantas.js`) y la pestaña «Mis plantas» de ArqAssist, que las inserta con sus capas y bloques. Como viven en el navegador, no pasan de un equipo a otro.
- En el conversor: abrir en CAD2D3D, en Styles y en Axo; guardar en Plans y en Blocks (todos los bloques distintos, o el elegido). En Mind: «guardá esta planta en Plans».
- La unidad (metros, pies y pulgadas, pulgadas) se elige al lado de guardar y se recuerda en `blackline-unidad`, también en Plans y Blocks.
- `connect-src` lleva `blob:` para que ArqAssist pueda abrir esas plantas.

## Búsquedas que se corrigen solas (1 ene 2027)
- `search/bucle.js`: mide cuánto hablan los resultados de lo que se preguntó; si no alcanza, reformula (núcleo, otro idioma, palabra de otro país, versión corta), busca otra vez y suma sólo lo que responde. Hasta tres vueltas. Guarda en el navegador qué clase de reformulación sirvió, nunca las búsquedas.
- Lo usan Search (web y biblioteca propia), las plantas de ArqAssist y el listado de bloques de Mind.

## Láminas que se acomodan solas y techo completo (1 ene 2027)
- `axo/despejar.mjs`: en cada vista busca rótulos que se pisan y los corre, hasta seis vueltas, sin cruzar muros. El pie «Origen…» va dentro del marco.
- `coverIn()` en `axo/cubierta.mjs`: contorno de la casa, más el ambiente con un frente abierto o vidriado entero cuando adentro hay muebles de interior. Lo usan el techo y el piso, en las cuatro llamadas de `axo/app.js`: antes una lámina rehacía el techo sin ese dato.
- `roofOf` en `axo/pendientes.mjs` ya no descarta la franja angosta que une dos losas.
- `tests/axo-dos-laminas.browser.test.cjs` se agota por tiempo también en main en este equipo: queda por revisar.

## De una imagen a un sombreado (1 ene 2027)
- `hatches/de-imagen.mjs` (puro): busca la pieza que se repite, la limpia con la mediana de todas sus repeticiones, prueba unas veinte lecturas (tinta, junta oscura, junta clara, bordes), puntúa cada una contra los bordes de la imagen, castiga puntas sueltas y trazos de más, y sigue ajustando la mejor. Sin repetición, el módulo es la imagen entera. Sin líneas claras, dibuja por tonos.
- Trabaja sobre una baldosa que da la vuelta: no hay costuras. `partir()` escribe cada tramo con direcciones cortas, para que el PAT quede liviano.
- `hatches/mios.mjs`: los guarda en el navegador (`blackline-mis-sombreados`, id `hx-mio-…`). `byId` del catálogo los encuentra, así que insertar, el panel de sombreados de CAD2D3D, PAT, DXF y SVG funcionan igual que con los propios del sitio.
- `hatches/imagen.mjs`: panel en /hatches/ (subir, arrastrar, pegar, recortar, ancho real, detalle, colores). `hatches/index.html` sale de `scripts/hatches-pages.mjs`.
- Mind: «pasá esta imagen a sombreado de ladrillo, 2 m de ancho», «hacelo por tonos», «mostrame mis sombreados».
- Límite conocido: ladrillo muy gastado y canto rodado muy chico salen con trazos sueltos.
- Conversor: si la imagen es una trama (`esTrama`: una misma pieza la llena entera), `tomarTrama()` en `viewer/imagen-worker.mjs` la calca como trama y no la lee como planta. `viewer/imagen-trama.mjs` abre «Guardar como sombreado (hatch)»: a Hatches, o PAT, DXF y SVG a la computadora. La opción está para cualquier imagen en el paso 4. Comprobado: 0 falsas tramas en 49 imágenes de plantas, fotos y capturas; 59 de 77 texturas detectadas solas.
- Ejes muy juntos en láminas: `separar()` en `axo/despejar.mjs` corre los globos y quiebra la línea.
- JPG además de PNG (sobre blanco, calidad 0,93): en la planta con estilo y en las láminas de Mind, en Styles (`#jpg`) y en el conversor (`#image-jpg`). «Pasala al estilo Sol intenso en jpg» también la baja sola.

## Láminas de Axo: unidades a la vista (1 ene 2027)
- El selector «Unidades» (Metros · m² / Pies y pulgadas · ft²) está en el encabezado, al lado de «Láminas con rótulo», siempre visible. Cambia el país de la lámina con su papel, sus escalas y sus cotas.
- Falla corregida: el país mostraba Argentina por defecto aunque las cotas siguieran en pies, y pasar a IRAM no cambiaba nada. Ahora el país sale de lo que está dibujado, IRAM o ISO llevan a metros y la elección se recuerda (`blackline-sheet-region`, atada a la unidad del CAD vigente).
- El viewport circular ofrece siempre las dos familias de escalas, métricas y americanas.

## Conversor: muebles a estilógrafo, para pegar en plantas, cortes y vistas (1 ene 2027)
- Pedido de Diego: vectorización elegante para CAD, como dibujada con estilógrafo, con detalle fino y sombra; sin color por defecto, «no 3D malo», «no caricaturas» (nada de contornos gruesos), sin deformar el mueble y con las patas derechas. Color, materiales y matices quedan como opción.
- `convert/volumen.mjs`: `estilografo()` = calco con pulso firme (`enderezar`), patas rehechas (`patas`), plomo y nivel (`escuadra`), detalle fino (`finas`, sólo donde la foto cambia de verdad) y sombra rayada (`rayado`, capa SOMBRAS). Cuatro espesores: 0,20 / 0,13 / 0,09 / 0,05 mm. «Para imprimir a» separa las rayas medio milímetro en el papel.
- `convert/catalogo.mjs`: una lámina con varios muebles se separa pieza por pieza, sin sombras de piso ni números; cada una se agranda, se dibuja aparte y sale como bloque con la base en el piso. No confunde plantas ni fachadas con láminas de muebles.
- Galería: cada bloque se guarda solo en Mis bloques (Blocks y ArqAssist), también los que se abren en CAD2D3D con capa SOMBRAS. Antes pasa por `convert/filtro.mjs` (nombre + red nsfwjs en el equipo): no entra contenido sexual, y si no se puede revisar, no se guarda.
- Styles: sin nada para mostrar abre la planta típica; un mueble elegido en el CAD se muestra con su dibujo. Las imágenes de terceros no se suben al repo.

## Styles: croquis y viromes (1 ene 2027)
- Seis estilos nuevos, por pedido de Diego, tomados de la técnica y no de dibujos ajenos: croquis a pluma con líneas pasadas, birome azul, grabado azul sobre crema, tinta todo rayado, corte blanco con sombra gris, tinta y aguada. Perillas en `styles/engine.mjs`: `over`, `va`, `cross`, `fill`, `plain`, `wash`.

## Rooms: los ambientes no entraban en el dibujo (1 ene 2027)
- `blockInsertionEntities` le ponía a cada pieza el nombre del bloque que la contiene. Si la pieza era otro bloque (bañera, puerta), el baño pasaba a contenerse a sí mismo y el dibujo caía en un bucle. Ahora el bloque anidado conserva su nombre y gira y escala con su padre. Prueba: `tests/bloque-anidado.test.mjs`.
## Croquis y viromes en cualquier vista: cortes, fachadas, perspectivas (1 ene 2027)
- `axo/croquis.mjs` no es un filtro: lee la escena (`Stage.buffers()`: color, cara, normal, posición, luz), calcula el valor de cada cara (orientación + sombra arrojada + rincón) y dibuja trazos. Siete técnicas: pluma, birome azul, grabado azul, todo rayado, plumilla, corte blanco con sombra gris, tinta y acuarela.
- REGLA de Diego: el rayado va SIEMPRE a 45° sobre la hoja, nunca acompaña la fuga de la cara. El tono se hace cerrando la trama; lo más oscuro cruza a 45° del otro lado. Raya ultrafina del color exacto de la tinta, líneas que se pasan de la esquina.
- En láminas: botón derecho sobre el viewport → «A mano» / «Con sombra» / «Volver al dibujo normal». Papel blanco y trazo 1,3; suelto (Styles y axonometrías) usa su propio papel. En cortes y fachadas el sol de lámina entra arriba a la izquierda: la pared al sol queda casi limpia y la sombra la dan el alero y los vanos.
- Ajustes de Diego (1 ene 2027, noche): contornos gruesos en silueta y corte, aristas finas; rayado ultrafino (`FINO`), sólo en la sombra y degradado de arriba hacia abajo; aguada y un acento de color; ocho técnicas (se sumó tinta y pasteles). En cortes y fachadas la acuarela va pareja: una mancha en una pared se lee como humedad.
- El sol se pinta de amarillo (`dorar`): entra bajo por el corte y, además, por las ventanas del fondo (`buffers({haz:true})`). Los vidrios son casi transparentes y nunca se rayan.
- REGLA de los cortes automáticos (`clearAt`): manda la escalera; si no hay, la profundidad del espacio que queda a la vista. Nunca a menos de 75 cm de una pared paralela ni a lo largo de un placar.
- Interiores con cámara: si el sol elegido casi no entra, `Stage.buscarSol` busca la hora en que más pega adentro; planos de sol fuertes y sombras «encendidas» (violeta arriba, reflejo tibio abajo), nunca grises. Piso con sombra honda y cerrada al pie de los muebles. Papel crema suave y trazo de plumín (entra fino, carga, sale fino).

## Láminas de Axo: el idioma sigue al país (1 ene 2027)
- Con la interfaz en inglés la lista mostraba «Argentina» sólo porque las unidades estaban en metros, y los títulos salían en inglés. Ahora lo que dice el país es lo que se dibuja: Argentina/IRAM en castellano, USA en inglés, Europa en el idioma de la interfaz. Sin elección previa, en husos de Latinoamérica arranca en Argentina.

## Color del sol y de la sombra por viewport (2 ene 2027)
- Cortes, fachadas y axonometrías: «Color del sol» (limón a ocaso, o cualquiera) funciona sobre TODOS los estilos, también el ambiente ilustrado; va como capa `data-sun` aparte (`capaSol`) y no toca el dibujo. «Color de sombra» (gris, durazno, amarillo…) en las técnicas a mano. Por viewport: `luz` y `velo` en `D.vp[id]`. Con botón derecho y en el panel del viewport.
- El corte blanco con sombra gris no pinta el sol salvo que se elija un color.

## Cada cosa en su bloque, referencias legibles y lectura de Axo (2 ene 2027)

- Pedido de Diego: no se corrigen las plantas del stock una por una; al traerlas o convertirlas a DXF/DWG, TODO lo que no es muro (puertas y ventanas incluidas) es un bloque con su nombre y su capa.
- `axo/en-bloques.mjs` (`enBloques(text)`, `armar(text)`): texto DXF → mismo dibujo con bloques. Con capas propias manda la capa (`porCapas`, leído como Axo); sin capas, `plan2D` + `nombrar`. `esAuto` reconoce un auto en cualquier ángulo (29 de 33 dibujos de la biblioteca, sin falsos). Una planta metida entera en un bloque se abre antes.
- Se llama en `assets/stock-layers.mjs` (todo el stock), `cadInsertDxfPlan`, apertura de Axo, Mind y el DWG de Plans. Los archivos del stock no se tocan.
- `axo/depurar.mjs`: una puerta vecina cuyo barrido se pisa ya no cuenta como repetida.
- CAD → Axo: los bloques de un ambiente insertado (Rooms) viajan anidados con su nombre (`buildDXFText`, `unwrapRooms`); antes 74 bloques llegaban fundidos en uno.
- Detalle constructivo: `fitLegend` agranda las referencias hasta ocupar el alto del corte.
- `clearAt`: el corte pasa por el medio de un tramo, con el otro tramo a la vista; no por el descanso.


## Integración de la suite: un solo paso entre programas, menú y pie comunes (2 ene 2027)
- `assets/suite-paso.js` (`window.BlacklineSuite`): `send('cad'|'axo'|'styles'|'mind', {text|blob, name})` abre la pestaña en el mismo clic y deja la planta (DXF o DWG, con su nombre en `x-name`) en la caché `blackline-paso`, clave `/axo/paso/<id>`; Styles la recibe por su canal `blackline-styles` (`?from=cad-<id>`). Lo que nadie toma se borra a los 10 min (sólo esa clave). `menu()` arma los botones «Abrir en…».
- CAD2D3D recibe `/?mode=workspace#plan=<id>` con `cad-paso.js` (abre con `CAD2D_CORE.openDrawing`, nombre y tipo reales). Axo conserva el nombre y el tipo (DWG o DXF) de lo que recibe.
- Pasos nuevos: Axo › Archivo (planta en CAD2D3D 2D, planta a color en Styles, guardar en Mis plantas); Plans (toda planta CAD → Axo y Styles, no sólo las `amb-`; Mis plantas va a CAD2D3D en DXF sin pasar por DWG); Styles (seguir en CAD2D3D con la planta a color, levantar en Axo); Convert (DWG/DXF → Axo, DXF → Styles).
- `assets/suite-nav.js`: botón «Suite» junto a Mind en el encabezado y una línea «Suite Blackline» al final del pie, con todos los programas en el mismo orden y el idioma en la dirección. Llega a las ~420 páginas por `assets/mind-link.js` (menos `/os/` y `/games/`). No está en la interfaz de CAD2D3D (candado) ni en Search y Mind (su propio encabezado).

## Simetría de órdenes, segunda tanda (2 ene 2027)
- 3D (`run3DCommand`): NETWORKSRF, PATCH, OFFSETSRF, EXTENDSRF, REFINE, 3DP/3DPLOT/RAPIDPROTOTYPE, GENERATESECTION, CUBE, 3DZOOM, NORTHDIR; de arquitectura GRIDADD, LEVELADD, LEVELS, BRACEADD, MEMBERADD, STRUCTUREMEMBERADD, SCHEDULEADD, SECTIONADD, VERTICALSECTION, MASSELEMENTADD, WALLCONVERT (→ WALLFROM, la selección pasa a muro), AECOBJRELUPDATE (→ BIMSYNC). RC repite la última orden.
- 2D: las mismas abren el 3D (`CAD2D_TO_3D`); DST, TB, COLOUR, LE, MEA/MEASUREGEOM van a DIMSTYLE, TABLE, COLOR, QLEADER y DIST (`cad-comandos-plus.js`).
- Sin equivalente todavía, y por eso sin responder: plano de referencia (RP), caja de sección (BX), vuelo (3DFLY). Ambientes y etiquetas ya tienen (ver abajo). Prueba: `tests/command-parity-2027-01.test.cjs`.

## Muros unidos en el IFC (2 ene 2027)
- `axo/ifc-uniones.mjs` (`uniones`): cada punta de muro que toca otro muro es una unión `IfcRelConnectsPathElements`, en la punta (ATSTART/ATEND, esquina o muro a continuación) o a lo largo (ATPATH, la T). Paralelos separados, otro nivel u otra altura no se unen. La misma función está copiada en `cad3d-lab.js` (`cad3dWallJoins`) para el IFC4 del 3D; `tests/ifc-uniones.test.mjs` comprueba que den lo mismo.
- Lo usan el IFC2x3 abierto (conversor y Mind) y el IFC4 del 3D (`report.wallJoins`). Validado con IfcOpenShell (esquema y reglas, 0 errores). En 49 plantas de la biblioteca: 1.126 de 1.129 muros quedan unidos; los 3 sueltos son tramos cortos separados de su vecino por un hueco de 0,20 a 1 m, y así quedan. No se abrió en Revit ni en un CAD de arquitectura de escritorio.

## El juego de láminas de Axo desde el 3D de CAD2D3D (2 ene 2027)
- `BlacklineCAD3DSheet.sheetSet()` (`cad3d-lamina.js`): el modelo visible del 3D viaja como .3djson por la caché `blackline-paso` y Axo lo abre con `?sheet=handoff`: el mismo sistema de láminas (formatos ISO/IRAM/ANSI, rótulos, letra, escalas por país, viewports, planillas, carpinterías, instalaciones si se tildan). Sin muros en el 3D y con planta en el 2D, viaja la planta (`BlacklineTransfer.axo`).
- Se llega por Exportar › «Juego de láminas (Axo)», por el botón «Juego de láminas con rótulo» del panel de corte y por SHEETSET, SSM, SHEETS, LAMINAS. Axo recibe JSON en el paso (`js` en `axo/app.js`) con `openFile`, sin levantar la planta. No se tocó `axo/sheets.mjs`.
- Comprobado en Node: la casa de prueba de 2 niveles da plantas por nivel, cuatro fachadas, axonometría y planilla (`tests/cad3d-juego-laminas.test.mjs`).

- El .3djson que llega del 3D abre Axo con `openFile(f,{fresh:true})`: reemplaza el proyecto que Axo tenía guardado, no se suma a él (antes los muros del 3D caían dentro de la casa anterior).

## Ambientes y etiquetas en el 3D (2 ene 2027)
- `cad3d-locales.js` (`window.BlacklineCAD3DRooms`), último de la lista de carga del 3D en `index.html`. Se engancha a `hooks.command`: LOCAL, LOCALES, ROOM, RM, SPACE, SPACEADD, SPACEAUTOGENERATE, AMBIENTES → locales de todos los niveles; ROOMTAG/RT muestra u oculta los rótulos; TAGADD/TG/TAG/ETIQUETA → códigos P/V de las aberturas. `OFF` oculta.
- No es una lectura nueva: usa `roomsOf` de `/axo/rooms.mjs` (la de las láminas de Axo) con `finishRects`, y el contorno sale de unir esos rectángulos (`outline`). Número por nivel: 101…, 201…. Los códigos de aberturas salen de `openingTypes`, los mismos de la planilla de carpinterías.
- Rótulo chico sobre el piso del ambiente (nombre y m² o ft²), contorno punteado celeste; un clic en el nombre lo cambia. Con corte horizontal sólo se ven los del nivel cortado. Se recalcula solo al cambiar muros o equipamiento.
- `cad3dSpacesFromCAD2D()` da los locales del 2D y, si el modelo no viene del 2D, los del 3D: así llegan al IFC4 (IfcSpace por nivel) y al cómputo. Se guardan en el .3DJSON (`spaces: {on, tags, names}`). Prueba: `tests/cad3d-locales.test.mjs`.
