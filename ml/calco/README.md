# Calco con IA propia

Modelo propio de CAD2D3D que lee una planta (imagen o PDF rasterizado) y marca, píxel por píxel,
**muro, puerta, ventana, mueble/artefacto y texto/cota**. Después, el agente del calco convierte eso en
muros paramétricos, aberturas como bloques dinámicos y locales, con la escala sacada de una cota.

- **Datos:** 100 % propios y sintéticos (`dibujar_dataset.py` + motor de ARQ Assist). Sin conjuntos de
  terceros (los públicos más usados tienen licencia no comercial).
- **Modelo:** `CalcoNet`, U-Net liviana (~0,7 M parámetros, ~2,6 MB ONNX). Corre en el navegador del
  usuario (onnxruntime-web, WebAssembly): costo cero por plano, el plano no sale de su computadora.
- **Entrenamiento:** `Calco_entrenamiento.ipynb` en Google Colab con GPU gratuita (2–3 h).

Archivos:
- `generar_plantas.cjs` — plantas del motor de ARQ Assist (`plantas_motor.jsonl`, ya generado).
- `dibujar_dataset.py` — dibuja plantas en estilos variados con su máscara y su JSON vectorial.
- `entrenar.py` — entrena y exporta `calco.onnx`.

Prueba local rápida (CPU): `python3 dibujar_dataset.py --salida /tmp/ds --cantidad 600 --lado 384`
y `python3 entrenar.py --datos /tmp/ds --epocas 3 --lado 256 --minutos 8 --salida /tmp/calco.onnx`.

## Laboratorio aislado CalcoNet

El workflow `calconet-training-lab.yml` ejecuta un piloto acotado en CPU, con 160 plantas procedimentales propias, semilla fija y validación separada. Entrena la U-Net real durante hasta tres épocas (límite aproximado de tres minutos de entrenamiento, más preparación y validación). Exporta ONNX, revisa su estructura y conserva pesos y métricas como artefactos experimentales durante tres días. No despliega el modelo ni modifica el motor de calco del CAD, no usa imágenes de clientes y no ejecuta servicios pagos. Se ejecuta al revisar cambios del laboratorio o manualmente una vez integrado. No constituye un entrenamiento continuo ni una evaluación de DXF; el IoU de máscaras sintéticas no demuestra precisión vectorial en plantas reales. Antes de promover pesos, exigir un corpus autorizado independiente, evaluación por clase, métricas de muros/vanos/cotas y verificación CAD.

El segundo ensayo retoma el checkpoint de la primera fase durante hasta 12 épocas y conserva el mejor IoU de validación, incluida la referencia inicial. Registra IoU por clase y época seleccionada; ambos checkpoints permanecen experimentales. La validación usada para seleccionar el modelo no es un test independiente de generalización. Para continuar entre ejecuciones futuras es necesario recuperar un checkpoint experimental verificado, conservar el conjunto de referencia y no promover pesos automáticamente.
