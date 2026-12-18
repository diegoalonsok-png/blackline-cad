# Luz, cómputos y simetría en CAD2D3D BIM

[Abrir el pabellón editable](https://blackline-cad.org/?mode=3d&example=pabellon)

El ejemplo carga en una pestaña con su propia copia de seguridad 3D. Si ya estás en el CAD, también podés escribir `RENDERDEMO` en un modelo vacío. Para trabajar sobre tu modelo, usá `RENDER` en la vista 3D.

## Comparar la luz de tarde y de noche

Estas dos imágenes se calcularon con la misma cámara y las ocho luces del [modelo](../../assets/pabellon.3djson) en calidad Alta, a 1280 × 720 y 12 muestras por píxel.

![Pabellón a las 17.45 con sol simulado](Pabellon-tarde.png)

![Pabellón de noche con las luces encendidas](Pabellon-noche.png)

1. Elegí **Noche**. Apagá y volvé a encender **Luces del modelo** para distinguir los aportes de las luminarias y del cielo.
2. Ajustá **Exposición** si necesitás aclarar el interior. Podés cambiar la exposición sin volver a calcular los rayos.
3. Para ubicar la cámara, cerrá la ventana de render, movete en el modelo y volvé a abrir **Render**. Desactivá **Ajustar encuadre al modelo** si querés conservar una vista de detalle.
4. Empezá con **Normal**. Para exportar, elegí **Alta** o **Máxima** y esperá a que termine antes de descargar el PNG.

El trazado se calcula en el navegador. La hora simula un recorrido del sol y sirve para estudiar la iluminación de forma visual. Para cálculos de asoleamiento reglamentario hacen falta coordenadas, fecha y orientación verificadas. Si hay más de 320.000 triángulos visibles, aislá capas para reducir el modelo.

## Actualizar una planilla

En 2D usá `TABLEIN`, elegí la tabla del modelo 3D y ubicá la esquina superior izquierda. Después de editar el modelo, volvé al dibujo y ejecutá `BIMUPDATE`. Si hay varias planillas, seleccioná una celda de la que querés actualizar. La actualización reemplaza las ediciones manuales y se puede deshacer en un solo paso.

Las áreas de muro descuentan los vanos y no corrigen los encuentros entre muros. En las losas, el área se proyecta en planta. Los campos sin cómputo quedan vacíos. El límite de esta tabla es de 499 filas de datos. Para inventarios mayores usá `BIMCSV` en 3D.

## Reflejar objetos

- En 2D, seleccioná los objetos, escribí `MI` y marcá dos puntos del eje. Enter conserva los originales. La opción **Sí** los reemplaza. En muros con vanos seleccioná también las carpinterías y las jambas vinculadas.
- En 3D, `MIRROR3D X 0 COPY` crea una copia al otro lado de X = 0. Para reemplazar la selección, cambiá `COPY` por `REPLACE`. En muros y losas usá los planos X o Y. La copia de una malla IFC conserva sus datos descriptivos sin reutilizar el identificador global del original.

Guardá una copia del proyecto editable antes de intercambiar DWG o DXF. Al abrir el archivo en destino, controlá una medida conocida, los atributos, las capas y las referencias a bloques.
