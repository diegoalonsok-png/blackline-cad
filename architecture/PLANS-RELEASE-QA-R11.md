# Blackline — protocolo de liberación de plantas R11
Fecha: 2026-12-13. Complementa STUDIO-PROTOCOL-R08.md. Aplicar por planta, antes de entregar o publicar en Plants o ArqAssist; no procesar en lote sin aprobación individual.

## 1. Geometría
- Utilizar el flujo Python/ezdxf/Shapely recuperado del 12 de diciembre: unión booleana de sólidos de muros, resta de vanos, contornos cerrados y hatch con islas. No dibujar rectángulos independientes superpuestos.
- Verificar esquinas L, encuentros T/X, oblicuos, tabiques y cerramientos de todos los baños. No tolerar discontinuidades involuntarias. Conservar vanos deliberados.
- Cotas calculadas a partir de la geometría en metros, no de rótulos de una imagen. Distinguir escala estimada y medición confirmada.
## 2. Dimensiones nominales de diseño (m)
Valores de referencia, no certificación normativa; ajustar al fabricante, tipología y normativa local.
| Elemento | Objetivo |
|---|---|
| Cama individual | colchón 0.90 x 2.00 |
| Cama doble | colchón 1.60 x 2.00 |
| Auto | 1.80 x 4.50, verificar maniobra y espejos |
| Silla | 0.45–0.50 x 0.45–0.55 |
| Mesa 6/8 | 0.90 x 1.60 / 1.00 x 2.00 aprox. |
| Mesada | profundidad 0.60, altura 0.85–0.92 |
| Isla | profundidad 0.90–1.20 según uso |
| Bacha cocina doble | 0.80–0.90 x 0.45–0.50, dos cubetas, grifería y desagües |
| Inodoro | 0.36–0.40 x 0.65–0.75 |
| Bidet | 0.35–0.40 x 0.55–0.65 |
| Ducha | 0.90 x 0.90 objetivo |
| Bañera | 0.70–0.75 x 1.50–1.70 |
| Lavatorio | 0.45–0.60 x 0.40–0.50 |
| Placard | profundidad 0.60 |
| Puertas | paso libre interior 0.80–0.90, acceso 0.90 o mayor según proyecto |
| Circulación | 0.90 libre como objetivo; revisar requisitos específicos |
## 3. Comprobaciones obligatorias
- Medir INSERTs transformados (rotación y escala reales), no solo nombre de bloque; validar dimensiones y geometría de cada tipo.
- Inodoro y bidet: cara posterior orientada y ajustada al paramento terminado de un muro real, sin flotación ni penetración; tolerancia gráfica de contacto 0–10 mm según modelo. Comprobar frente, laterales, relación entre artefactos y accesos. Incluir bidet cuando el programa lo requiera; no omitir sin justificar.
- Comprobar holguras alrededor de camas, sillas, mesadas, artefactos y autos; verificar extracción de sillas, apertura de puertas de auto y maniobra de entrada.
- Medir luz de paso descontando jambas, topes y hoja cuando corresponda. Probar barrido de puertas contra muros, mobiliario y otros barridos. Revisar acceso a cada recinto.
- Carpinterías: marcos, jambas, hojas con espesor, manijas esquemáticas, perfiles y vidrio; capas conmutables e INSERTs editables.
- Auditoría ezdxf sin errores; comprobar polígonos válidos, hatch y unidades, colores y espesores por capa. Generar PNG y SVG a partir del mismo DXF/geometría, no imágenes generativas sustitutivas.
## 4. Puerta de calidad
Informe por vivienda con valores medidos, comprobaciones y pendientes; una prueba no ejecutada se marca NO VERIFICADA. Si hay fallos o controles obligatorios pendientes, estado BORRADOR, no publicar como aprobada. Revisión visual de planta completa y ampliaciones de baños/cocina/carpinterías. Mostrar DXF y PNG individualmente al usuario, incorporar al catálogo común únicamente después de aceptación. La revisión no sustituye normativa municipal, accesibilidad ni documentación ejecutiva.

## 5. Referencia de proyecto y ergonomía
- Ernst Neufert, Bauentwurfslehre (Arte de proyectar en arquitectura): referencia principal para dudas sobre distribución, dimensiones, ergonomía y circulaciones. Consultar una edición accesible legítimamente; registrar edición y página cuando se coteje un valor concreto. No atribuir valores al libro sin verificación ni reproducir tablas protegidas.
- Prioridad: normativa local vigente y requisitos del proyecto, fichas técnicas de fabricante, luego referencias ergonómicas como Neufert. Los objetivos nominales anteriores no constituyen citas textuales ni requisitos legales.
- Aplicar a generadores ArqAssist y a redibujos de la biblioteca Plants, individualmente. Mantener historial de correcciones, archivos fuente, DXF/PNG y evidencias de auditoría por vivienda.
