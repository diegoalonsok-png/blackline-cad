# Trazo: guía completa para una persona o una IA

Texto ASCII que corre directo: se lee, se controla y pasa a código de máquina en memoria al cargarse. No hay paso de compilación ni archivos intermedios. Cuando hace falta un programa suelto, `trazo compilar` lo entrega en WebAssembly.

## Órdenes
`node trazo.mjs correr a.trz` · `probar a.trz` · `json a.trz` (diagnóstico estructurado) · `vivir a.trz [--guardar]` (inventa, repara y mejora) · `compilar a.trz`

## Ciclo de trabajo para una IA
1. Escribir el texto con sus `prueba` y `siempre`. 2. `json`: cada falla trae `linea`, `que` y, si se conoce, `arreglo {desde, hasta, por}` sobre el texto. 3. Aplicar y repetir hasta `ok: true`. 4. `vivir` para los valores ajustables. Las pruebas y reglas no se cambian para que algo pase.

## Lenguaje
- Comentarios: `#` o `//`. El punto y coma es optativo; un renglón nuevo termina la orden.
- Datos: `sea x = 3` (fijo), `mut x = 3` (cambia). `x += 1`. Con tipo: `sea x: real = 3`.
- Tipos: `entero` (32 bits), `real` (64 bits), `logico`, una medida (`m`, `kN/m`, `MPa`, `m/s`), una lista `[real]`, un objeto.
- Medidas: la unidad va pegada al número, `3.5m`, `20kN`, `210GPa`, `9.5kN/m`. Se controlan antes de correr: sumar metros con segundos no se acepta. `valor(x)` quita la unidad, en SI.
- Operaciones: `+ - * / % ^`, `== != < > <= >=`, `&& || !`. `/` da real; `div(a, b)` da entero. `^` con medidas lleva un entero fijo.
- Control: `si c { } sino si d { } sino { }` · `mientras c { }` · `para i en 0..n { }` · `repetir n { }` · `romper` · `devolver x`.
- Función: `fn area(a: m, b: m) -> m2 { a * b }`. La última expresión es lo que devuelve.
- Listas: `[1.0, 2.0]`, `[0.0; 100]`, `a[i]`, `a.n`. Los límites se controlan siempre.
- Objetos: `objeto Viga : Pieza { largo: m; alto: m = 30cm; siempre alto > 0m; fn area() -> m2 { ... } }`. Crear: `Viga(largo: 4m)`. Un hijo puede cambiar un método del padre. `este` es el propio objeto.
- Memoria: `zona { }` libera al salir todo lo creado adentro. Lo creado en una zona no puede quedar afuera; se controla antes de correr.
- Propio: `raiz abs piso min max seno coseno tanh exp ln atan2 azar() reloj() real() valor() div() pi gravedad`. `escribir("a ", x en cm)`. `pintar(lista, ancho, alto)`.
- Las palabras también se aceptan en inglés: `object let if else while for in return test always tunable`.

## Lo que lo hace distinto
- `prueba "nombre" { exige cond }` y `siempre "nombre" cond`: los jueces. Toda copia tiene que pasarlos.
- `ajustable h = 30cm entre 20cm y 60cm paso 1cm` con `mejorar menor costo()` o `mejorar mayor ...`: el programa busca sus mejores valores y reescribe su texto.
- `inventar fn f(x: m) -> s { 1m -> 2.006s ... }`: escribe la función que explica los ejemplos combinando piezas propias.
- Nada sale de la máquina aislada: sin red, sin archivos, sin copiarse a otros equipos.

## Límites de hoy
Enteros de 32 bits; sin textos como dato, ni módulos, ni hilos, ni placa gráfica; la memoria se libera por zonas, no por dueño; `inventar` encuentra fórmulas cortas, no programas enteros. El traductor está escrito en JavaScript; el paso siguiente es escribirlo en el propio lenguaje.
