# Protocolo maestro — Dibujo, revisión y aprobación de plantas CAD

**Versión consolidada: 13 de diciembre de 2026.** Proyecto de control de calidad de plantas arquitectónicas de Blackline CAD2D3D BIM, Blackline Plans y ArqAssist. Criterios establecidos por Diego Kurilo. Estado: activo; ninguna planta se considera aprobada sin revisión individual expresa.

## 1. Regla de trabajo
Trabajar una sola planta por vez. Conservar PDF, imagen y CAD originales. Convertir PDF vectoriales a DXF editable; si es raster, redibujar con geometría arquitectónica. No publicar un trazado automático deficiente. Mostrar planta completa y detalles a Diego, corregir y obtener aprobación antes de pasar a otra. No borrar originales; retirar de galerías los planos que incumplan los requisitos. No confundir formato CAD con calidad.

## 2. Escala y dimensiones
Modelo en metros 1:1. Calibrar mediante cotas fiables o artefactos y puertas reconocibles; contrastar referencias independientes cuando sea posible. Puerta nominal de dormitorio 0,75 m; mesada de cocina mínima 0,60 m de profundidad; placard nominal 0,60 m. Referencias Neufert: inodoro 0,38 × 0,70 m, bidé 0,38 × 0,60 m, cama individual 0,95 × 1,95 m o 1 × 2 m, cama matrimonial según modelo (p. ej. 1,45 × 1,95 m), bañadera 0,75 × 1,70 m. Son patrones nominales, no valores universales. Distinguir hoja, luz libre y vano. Una vez corroborada la escala general, bloquearla: si una cama o inodoro tienen dimensiones incorrectas, corregir el objeto localmente con un bloque normalizado, no escalar todo el plano. Si no cabe, corregir distribución sin deformar artefactos. Registrar la escala estimada cuando no haya cotas fiables.

## 3. Muros y accesos
Todos los encuentros L/T/X y oblicuos deben estar unidos por sus caras, sin solapes ni líneas internas sobrantes; cerrar remates reales, mantener vanos. Comprobar contornos y espesores. Cada ambiente cerrado debe tener acceso funcional; verificar particularmente dormitorios, baños, estudio y vestidor. Las cocheras deben tener portón vehicular, no ventanas en el acceso.

## 4. Carpinterías y equipamiento
Puertas con marco, hoja, bisagra y arco de giro ajustados al vano. Ventanas con marco perimetral, hojas, vidrios y montantes si son de vidrio repartido. Comprobar interferencias. Inodoros y bidés con respaldo contra cara interior del muro según tipo; lavatorios, duchas y bañeras accesibles, circulación suficiente, puertas sin choque. Camas y mesas de luz dentro de la habitación sin invadir muros; placares contra pared, cocina con mesadas, bacha y electrodomésticos a tamaño real; vehículos y acceso compatibles.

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
Separar portones, muros/hatch, puertas/marcos/hojas, ventanas/marcos/vidrios, sanitarios, muebles, cotas, textos y pisos. Usar capas efectivas y bloques editables; colores BYLAYER cuando proceda. Patrón gráfico: Pabellón compacto, trace-20261211-01.dxf, sin considerar aprobada su distribución sanitaria. Espesores ajustables a escala de impresión.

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

## 8. Planta activa: vivienda en H, cuatro dormitorios
ID: trace-20261213-01. Estado: NO APROBADA. Ya se modificaron algunos encuentros exteriores, dos camas, 16 ventanas, 11 puertas y cotas exteriores en la rama de revisión. Diego detectó que persisten encuentros interiores incorrectos, habitaciones sin acceso, vestidor cerrado, falsas ventanas en cochera en lugar de portón, baños incompletos y cotas interiores mal ancladas. Terminar estas correcciones antes de cualquier segunda vivienda. No afirmar que ya están resueltas. No fusionar como definitiva antes de pruebas y aprobación.
[DXF de trabajo](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/assets/plans-vectorized/v1/trace-20261213-01.dxf) · [SVG de trabajo](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/assets/plans-vectorized/v1/trace-20261213-01.svg)

## 9. Documentación y continuidad
[Protocolo de revisión individual](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/docs/HOUSE-PLAN-REVIEW-20261213.md)

[Auditoría DXF y patrón gráfico](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/docs/HOUSE-DXF-AUDIT-20261213.md)

[Conversión PDF a CAD y Neufert](https://github.com/diegoalonsok-png/blackline-cad/blob/fix/arqassist-vector-pdf-20261213/docs/PDF-CAD-REVIEW-20261213.md)

[PR de trabajo #567](https://github.com/diegoalonsok-png/blackline-cad/pull/567) · [Blackline Plans](https://blackline-cad.org/plans/). Registrar nuevas correcciones, fecha, archivos, pruebas y decisión de aprobación.
