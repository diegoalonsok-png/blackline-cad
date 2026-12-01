# CAD2D3D BIM — Academic evaluation protocol / Protocolo de evaluación académica
Version 0.1 · 2026-12-01 · proposed teaching and research resource; no results or institutional endorsements claimed.

## English: reproducible classroom pilot
Research question: Can a browser-based CAD workflow support introductory architectural drafting and measurable exchange accuracy on small reference models?
Participants: voluntary students or educators; record prior CAD experience, browser, OS, software revision and task duration. Follow local ethics and consent requirements, especially for student data; use anonymized aggregate results. No personal drawings or identifiers should be published without permission.

| Task | Reference | Evidence |
|---|---|---|
| 2D geometry | 4 × 5 m rectangle, area 20 m², perimeter 18 m | native drawing, measured dimensions, layers |
| Plotting | 5 m line at 1:50 = 100 mm on paper | PDF and measured length |
| DXF exchange | rectangle, line, circle and two named layers | compare entities, units and bounding box in a separate CAD tool |
| BIM quantities (if supported by available plan) | wall 5 × 3 × 0.20 m, opening 1 × 2 m; net area 13 m², net volume 2.60 m³ | model, quantity report and independent arithmetic |
| IFC4 exchange (if available) | small wall/column model | compare supported classes, coordinates and dimensions after reimport; record missing elements |
| Usability | repeat a predefined drawing task | completion rate, elapsed time, errors and anonymous feedback |

Proposed thresholds: dimension error ≤1 mm for the simple test geometry, plot scale error ≤1 mm on paper, record all missing entities; these are test targets, not demonstrated performance or standards certification. Use identical tasks and comparable conditions when comparing other programs, document versions and limitations, and report failures as well as successes. Separate unavailable features from failed tests. Never infer professional production readiness from this pilot.

## Español: protocolo reproducible de aula
Pregunta de investigación: ¿Puede un CAD en el navegador apoyar la enseñanza introductoria del dibujo arquitectónico y el intercambio dimensional verificable en modelos pequeños?
Registrar experiencia previa, navegador, sistema operativo, versión, tiempos y errores; participación voluntaria, consentimiento según las reglas de la institución y resultados agregados anónimos.

1. Dibujar un recinto de 4 × 5 m: superficie 20 m², perímetro 18 m; revisar capas y cotas.
2. Exportar PDF a 1:50: una línea de 5 m debe medir 100 mm en papel.
3. Exportar e importar DXF en otro CAD: comprobar unidades, geometría, capas y entidades faltantes.
4. Si las funciones están disponibles, comprobar muro de 5 × 3 × 0,20 m con vano de 1 × 2 m: área neta 13 m² y volumen 2,60 m³.
5. Ensayar IFC4 limitado en un modelo pequeño y verificar clases, dimensiones, coordenadas y pérdidas.
6. Registrar tiempos, finalización, errores y opiniones anónimas. Comparar con otros programas bajo condiciones equivalentes.

Umbrales propuestos: error dimensional de hasta 1 mm en el modelo sencillo y hasta 1 mm en la impresión. Son objetivos del ensayo, no resultados medidos. Separar fallos y funciones no disponibles. No afirmar certificación, superioridad ni aval universitario.

## Suggested results record
Version, date, task_id, browser, OS, previous_experience_band, completed, elapsed_seconds, dimension_error_mm, plot_error_mm, missing_entities, observations. Record counts and denominators, medians and ranges; do not publish identifiable participant data. Preserve native test files and anonymized evidence with permission.

## Teaching links
- https://blackline-cad.org/cad-2d-education
- https://blackline-cad.org/cad-2d-educacion
- https://blackline-cad.org/online-2d-3d-cad#bim-quantity-exercise
- https://blackline-cad.org/cad-guides
- https://blackline-cad.org/online-dxf-editor

## Suggested citation (software; not a peer-reviewed article)
Kurilo, D. CAD2D3D BIM by Blackline [browser-based software]. https://blackline-cad.org/. Include the tested revision and access date when reporting experiments.

Core drafting is free; Pro features follow the current plan. Software is proprietary. IFC4 is limited. This protocol is a proposal for independent evaluation; it contains no collected results.
