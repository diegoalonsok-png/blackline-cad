# Crear un módulo para Blackline OS

Para empezar con algo que ya funciona, bajá una plantilla y ejecutá `./compilar.sh`: [C++](https://blackline-cad.org/os/plantillas/blackline-modulo-cpp.zip) · [Rust](https://blackline-cad.org/os/plantillas/blackline-modulo-rust.zip).

Una carpeta en `modulos/` de la partición de datos, con un programa ejecutable estático (en cualquier lenguaje) y `module.json`:

```json
{"id":"mi-modulo","name":{"es":"Mi módulo","en":"My module"},"summary":{"es":"Qué hace","en":"What it does"},
 "version":"1.0.0","exec":"mi-modulo","plan":"free","permissions":["data"]}
```

El programa escribe una vista por línea y lee un evento por línea, en JSON:

```
→ {"title":"Hola","lines":["Texto"],"buttons":[{"id":"ok","label":"Aceptar"}],"input":"Escribí algo",
   "alert":"Aviso en rojo","chart":{"values":[1,2.5,2],"low":0,"high":3}}
← {"event":"button","id":"ok"}
← {"event":"text","text":"lo que escribió la persona"}
```

`BLOS_LANG` trae el idioma y, con el permiso `data`, `BLOS_DATA` la carpeta propia. Corre sin privilegios, sin red, con 256 MB de memoria como máximo y sin acceso a ningún otro archivo (Landlock, espacios de nombres y límites de recursos). El permiso `serial` agrega los puertos USB-serie conectados, en `BLOS_SERIAL`. `modules/unidades` es el ejemplo más corto en Rust.

## En C++

`sdk/blackline.hpp` es un solo archivo, sin dependencias. `modules/instrumentos` lo usa para leer un puerto serie:

```cpp
#include "blackline.hpp"
int main() {
    int n = 0; auto show = [&] { blackline::View v; v.title = "Contador"; v.lines = {std::to_string(n)}; v.buttons = {{"mas", "+1"}}; v.show(); };
    show(); return blackline::run([&](const blackline::Event& e) { if (e.id == "mas") n++; show(); });
}
```

Se compila con `g++ -std=c++17 -Os -static`. Ni el sistema ni los módulos están certificados como software médico (IEC 62304) ni para controlar maquinaria: sirven para registrar y desarrollar.

`BLOS_CLOCK=unset` indica que la hora del equipo no está confirmada: conviene avisarlo en lo que se registre.

`BLOS_VERSION` trae la versión del sistema. Límites del contrato: un objeto JSON por línea. Si el programa termina, el sistema cierra su ventana y vuelve a la lista.
