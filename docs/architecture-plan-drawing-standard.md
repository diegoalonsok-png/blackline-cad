# Manual permanente de dibujo de plantas arquitectónicas
**Estudio Diego Kurilo & Partners Architects · Blackline CAD2D3D BIM**  
Versión 1.6 · 13 de diciembre de 2026

Norma interna obligatoria para redibujar, generar, importar, corregir y publicar plantas. Aplicable también a agentes IA y ArqAssist. Las referencias dimensionales no sustituyen la normativa local vigente ni constituyen certificación de accesibilidad o construcción.

## 1. Escala y fidelidad
Dibujar en metros, espacio modelo 1:1. Contrastar al menos tres referencias dimensionales independientes cuando existan (camas, puertas, mesadas, vehículos, sanitarios, circulaciones). Conservar cotas fiables y proporciones del original. No deformar X/Y ni achicar mobiliario para hacerlo entrar. Señalar medidas estimadas y contradicciones; no inventar precisión ni modificar silenciosamente la distribución. Consultar ante dudas Ernst Neufert, Bauentwurfslehre / Arte de proyectar en arquitectura, en una edición legítimamente accesible, documentando edición y página si se cita una medida; verificar normativa local aplicable.

## 2. Referencias dimensionales en metros
| Elemento | Referencia interna |
|---|---|
| Puerta de dormitorio | Paso libre mínimo 0,75; preferible 0,80 |
| Puerta de acceso | 0,90–1,00 |
| Cama individual | 0,90 × 2,00 |
| Cama plaza y media | 1,10 × 2,00 |
| Cama matrimonial | 1,40 × 2,00 |
| Cama queen | 1,60 × 2,00 |
| Cama king | 1,80 × 2,00 |
| Placard de dormitorio | Ancho habitual 1,20–3,00; profundidad 0,60 |
| Mesada de cocina | Ancho según distribución; profundidad 0,60 |
| Inodoro con mochila | Ancho 0,36–0,40; profundidad 0,65–0,75 |
| Bidé | Ancho 0,35–0,40; profundidad 0,55–0,65 |
| Lavatorio | Ancho 0,45–0,80; profundidad 0,40–0,55 |
| Bañera | Ancho 0,70–0,80; largo 1,50–1,80 |
| Ducha | Ancho 0,80–0,90; profundidad 0,80–1,20 |
| Mesa de comedor | Ancho habitual 0,80–1,00 |
| Circulación interior | Mínimo 0,90; cómoda 1,10; amplia hasta 1,55 |
| Paso lateral junto a cama | Preferentemente 0,60 |

Medir la cama propiamente dicha, no el conjunto con mesas de luz; referencia adulta de 2 m de largo. Verificar ancho libre de paso de puertas y circulaciones entre caras terminadas, sin obstáculos. Las variantes dimensionales justificadas deben documentarse. Estas dimensiones son referencias internas, no límites universales ni transcripciones verificadas del Neufert. Antes de insertar y después de importar, comprobar ancho y largo/profundidad físicos del bloque (incluyendo unidades, escala X/Y, rotación y geometría efectiva, no solo el nombre de catálogo ni caja envolvente global rotada). Excluir ejes auxiliares y vistas ajenas del bloque de planta; no reducir ni deformar camas, armarios o sanitarios para resolver falta de espacio. Verificar apertura de armarios y espacio frontal de uso de artefactos, transferencias y circulación; ante conflictos, señalar la distribución y proponer ajuste explícito, sin alterar silenciosamente el original. Registrar dimensiones nominales y medidas efectivas por bloque en la auditoría previa a publicar.

## 3. Muros, puertas y ventanas
- Muros mediante polilíneas cerradas con encuentros geométricos unidos, sin solapes indebidos, extremos abiertos ni líneas sobrantes.
- Abrir vanos reales; recortar contorno y hatch en toda la abertura. No dibujar símbolos sobre muros continuos.
- Puertas con marco y jambas detallados de 0,09 mm; hoja y arco de giro de 0,05 mm; verificar bisagras, límites del vano, accesos y ausencia de choques.
- Ventanas corredizas: representar marco perimetral, jambas, rieles, perfiles de las hojas y encuentro/solape central de acuerdo con la tipología. Marco y perfiles de hojas a **0,09 mm**; líneas de vidrio a **0,00 mm**. No representar el vidrio con el mismo espesor que el marco. Conservar color de la familia VENTANAS y controlar vidrio mediante subcapa VENTANAS_VIDRIO o espesor explícito en la geometría del bloque. Al seleccionar una ventana, ofrecer exclusivamente modelos de ventana; conservar ancho, eje del vano, posición y giro. Nunca sugerir árboles, muebles u otras familias. No confundir espesores de pluma con dimensiones físicas. En otras ventanas, conservar el criterio previo de 0,05 mm salvo especificación.
- Ningún hatch debajo de ventanas, puertas ni marcos. Usar bloques paramétricos/dinámicos cuando existan y sean compatibles; no afirmar dinamismo que no se conserva en DXF.

### 3.1. Detalle de ventanas corredizas legible al imprimir a 1:100
- Dibujar el bloque a escala real 1:1 en metros, con dimensiones del perfil según la carpintería elegida o referencias estimadas explícitas. A 1:100, 10 mm del modelo equivalen a 0,10 mm en papel; no exagerar físicamente los perfiles para hacerlos visibles.
- Representar marco perimetral con doble contorno, jambas contra el vano, dos pistas paralelas en la planta de una corrediza de dos hojas, montantes de cada hoja, encuentro/solape central, y vidrio como línea fina continua dentro de cada hoja. Adaptar el número de pistas y hojas a la tipología real. En ventanas corredizas simétricas de dos hojas, el eje del encuentro y solape de los montantes centrales debe coincidir con el punto medio del vano (50 % de su ancho), con ambas hojas de igual ancho. Solo desplazar el encuentro cuando la carpintería sea asimétrica según el original o la especificación del proyecto; respetar entonces las proporciones reales. Distinguir las partes fijas y móviles cuando proceda.
- Marco, rieles principales y perfiles de hojas: 0,09 mm. Vidrio: 0,00 mm (línea de pelo dependiente del dispositivo). Usar capas semánticas separadas y colores de la familia de ventanas; no sobrescribir el espesor de vidrio al insertar el bloque.
- Para 1:100, omitir tornillos, juntas diminutas y cámaras internas del perfil que se fundan en el papel. Mantener geometría detallada adicional en subcapas opcionales para 1:50, 1:20 o detalles constructivos; no inventar secciones de fabricante.
- Prueba de aceptación: exportar/plotear PDF vectorial a 1:100, con espesores activados; inspeccionar a tamaño real de impresión (100%, sin ajustar a página), confirmar que se distinguen marco, hojas, rieles y vidrio, que las líneas no se empastan y que ningún hatch invade el vano. Revisar también en modelo oscuro y en monocromo. Registrar el resultado antes de publicar.

## 4. Bloques y disposición
Utilizar bloques reales, detallados y editables de la biblioteca Blackline (BLOCK/INSERT); comprobar dimensiones, escala uniforme y orientación después de insertar. No sustituir por símbolos esquemáticos si hay un bloque mejor. Camas con cabecera correctamente orientada; mochila del inodoro contra el muro; espacio frontal libre. Televisor cerca del conjunto de sillones, orientado hacia los usuarios; sillón individual hacia la mesa baja y el conjunto. Separar muebles, sanitarios, cocina, placares, vehículos y vegetación. Bidé: bloque detallado de planta, con contorno de loza, taza interior, desagüe, rebosadero y grifería; dimensiones reales aproximadas 0,38 × 0,58 m, sin ejes auxiliares ni geometría de otras vistas. Todos los artefactos de baño en su capa de 0,15 mm; cocina independiente. No publicar láminas con marcas de estudios ajenos o imágenes no autorizadas.

### 4.1. Objetos y baños completos: requisito de aceptación
- Cada puerta, ventana, portón, mueble, cama, artefacto sanitario, equipo de cocina y vehículo será una instancia INSERT de una definición BLOCK editable con geometría a escala 1:1. No entregar estos objetos explotados. Mantener atributos BYLAYER/BYBLOCK, capa semántica de inserción y subcapas de hoja, marco y vidrio, con sus espesores respectivos. Verificar que cada referencia tenga una definición válida.
- Todo baño completo tendrá inodoro, bidé, lavatorio y ducha o bañera. Inodoro y bidé orientados con su parte posterior apoyada en el filo interior de pared terminada, sin separación injustificada ni penetración del muro. Controlar dimensiones reales, separación lateral, espacio frontal y giro de puerta. Un toilette de servicio podrá no tener bidé si el programa así lo exige; identificarlo como toilette, no como baño completo. Cuando un baño existente no permita incorporar los cuatro artefactos, proponer una redistribución explícita y no darlo por aprobado hasta resolverla. No deformar los bloques.
- Cochera: portón vehicular real, no ventanas; preferir un portón único para cocheras dobles o triples según el acceso original y la maniobra posible. Verificar ancho y profundidad libres, entrada y salida de vehículos y apertura de puertas de los autos, sin achicar sus bloques.

## 5. Capas y espesores gráficos
Geometría en metros; espesores en milímetros. Preferir BYLAYER. En bloques de una sola categoría, geometría interna en capa 0 y atributos heredables; en bloques compuestos conservar las capas necesarias. Admitir nombres equivalentes en inglés o A-WALL, etc., si mantienen separación semántica.

| Capa | Color de referencia | Espesor (mm) |
|---|---|---|
| MUROS | Blanco #FFFFFF | 0,40 |
| HATCH_MUROS | Negro #000000 | 0,00 |
| PUERTAS (marco/jambas) | Ocre #F2BC79 | 0,09 |
| PUERTAS_HOJA | Ocre #F2BC79 | 0,05 |
| VENTANAS (marco corredizo) | Celeste #82D5FF | 0,09 |
| VENTANAS_VIDRIO | Celeste #82D5FF | 0,00 |
| MOBILIARIO | Violeta #E1B5FF | 0,13 |
| SANITARIOS / ARTEFACTOS DE BAÑO | Turquesa #8AE3DF | 0,15 |
| COCINA | Amarillo #FFD17D | 0,13 |
| PLACARES | Verde #C9E28C | 0,13 |
| VEHICULOS | Azul grisáceo #B8CEE8 | 0,13 |
| COTAS | Blanco/negro según fondo | 0,00 |
| TEXTOS | Alto contraste | 0,09 |
| HATCH_PISOS | Color suave | 0,05 |
| HATCH_TERRAZAS | Tramado fino | 0,05 |
| VEGETACION | Verde diferenciado | 0,09 |
| ACCESIBILIDAD | Color diferenciado | 0,09 |

Contornos blancos sobre fondo oscuro, negros sobre papel blanco; relleno negro de muros permanece negro. Cotas de pelo fino 0,00 mm: no convertir a 0,25 mm. Mantener colores distinguibles de cada familia.

## 6. Hatch y visualización
Hatch sólido negro de muros en capa independiente, recortado a los vanos; hatch de pisos recortado alrededor de muebles y sanitarios. Terrazas con trama fina. No ocultar defectos mediante rellenos. Revisar legibilidad en fondo claro, oscuro y con hatch apagado. LWT activa/desactiva simulación de espesores; HATCH ON/OFF muestra u oculta todos los hatch sin perder el porcentaje configurado; el control independiente regula transparencia 0–100% (0 opaco, 100 invisible) solo en pantalla, sin alterar geometría, DXF ni ploteo. No desaparecer máscaras wipeout ni símbolos de cotas por transparencia global.

## 7. Cotas y accesibilidad
Cotas generales exteriores e interiores de espacios principales, sin tapar textos ni muebles. **Toda cota interior se toma de filo interior de pared terminada a filo interior de pared terminada**, nunca de eje a eje ni con un margen arbitrario hacia adentro. Las líneas auxiliares nacen exactamente en las caras o esquinas reales del muro; la línea de cota puede desplazarse para legibilidad, pero sus puntos de referencia no. En exteriores, tomar filos exteriores reales. En vanos, medir luz libre real entre jambas. Usar entidades DIMENSION nativas y editables, con espesor 0,00 mm, y comprobar sus puntos de definición y el valor contra la geometría, sin sustituir el valor por texto manual.  Para baños proyectados como accesibles: círculo libre de giro Ø 1,50 m, radio 0,75 m, en capa ACCESIBILIDAD; paso preferente 0,90 m, transferencia lateral, barras de apoyo, lavatorio sin pedestal, puerta corrediza o hacia afuera, conforme a normativa. Verificar obstáculos y demás requisitos; un círculo no certifica accesibilidad.

## 8. Auditoría y publicación
Antes de entregar: cotejar original y escala; medir camas y vanos; comprobar circulación, giros, muros unidos y hatch recortados; auditar unidades, capas, colores, pesos (incluido 0,00), bloques, geometría y estructura DXF. Registrar para cada ambiente acotado la correspondencia entre los dos filos reales y los puntos de referencia de su DIMENSION; verificar cada baño completo con cuatro artefactos, contacto posterior del inodoro y bidé con el muro y espacio de uso; verificar que los objetos sigan siendo INSERT con definición BLOCK y espesores correctos. No entregar como corregida una planta que incumpla estas condiciones. Generar DXF editable y vistas PNG/SVG; revisar visualmente ambos fondos y sin hatch. Probar inserción directa y arrastre a CAD2D3D a escala 1:1, y confirmar conservación de atributos. Registrar resultados reales y limitaciones; no afirmar pruebas no ejecutadas. Mostrar al arquitecto para aprobación antes de sustituir versiones públicas; conservar originales e historial. Rechazar planos deficientes del catálogo.
