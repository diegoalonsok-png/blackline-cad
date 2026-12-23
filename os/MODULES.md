# Creating a module for Blackline OS

To start from something that already works, download a template and run `./compilar.sh`: [C++](https://blackline-cad.org/os/plantillas/blackline-modulo-cpp.zip) · [Rust](https://blackline-cad.org/os/plantillas/blackline-modulo-rust.zip).

A folder inside `modulos/` on the data partition, with a static executable (in any language) and `module.json`:

```json
{"id":"my-module","name":{"es":"Mi módulo","en":"My module"},"summary":{"es":"Qué hace","en":"What it does"},
 "version":"1.0.0","exec":"my-module","plan":"free","permissions":["data"]}
```

The program writes one view per line and reads one event per line, in JSON:

```
→ {"title":"Hello","lines":["Text"],"buttons":[{"id":"ok","label":"OK"}],"input":"Type something",
   "alert":"Red notice","chart":{"values":[1,2.5,2],"low":0,"high":3}}
← {"event":"button","id":"ok"}
← {"event":"text","text":"what the person typed"}
```

`BLOS_LANG` carries the language (`es` or `en`) and, with the `data` permission, `BLOS_DATA` is the module's own folder. It runs without privileges, without network, with at most 256 MB of memory and no access to any other file (Landlock, namespaces and resource limits). The `serial` permission adds the connected USB-serial ports, in `BLOS_SERIAL`. `BLOS_CLOCK=unset` means the device time is not confirmed. `modules/unidades` is the shortest example in Rust.

## In C++

`sdk/blackline.hpp` is a single file with no dependencies. `modules/instrumentos` uses it to read a serial port:

```cpp
#include "blackline.hpp"
int main() {
    int n = 0; auto show = [&] { blackline::View v; v.title = "Contador"; v.lines = {std::to_string(n)}; v.buttons = {{"mas", "+1"}}; v.show(); };
    show(); return blackline::run([&](const blackline::Event& e) { if (e.id == "mas") n++; show(); });
}
```

Build it with `g++ -std=c++17 -Os -static`. Neither the system nor its modules are certified as medical software (IEC 62304) or to control machinery: they are for logging and development.

`BLOS_VERSION` carries the system version. Contract limits: one JSON object per line. If the program ends, the system closes its window and goes back to the list.
