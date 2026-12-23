# Blackline OS

Sistema operativo del ecosistema Blackline: núcleo Linux y todo lo demás escrito en Rust. Un único programa (`blos`) es el primer proceso, dibuja la interfaz y ejecuta los módulos.

| Parte | Archivo | Qué hace |
| --- | --- | --- |
| Arranque | `blos/src/init.rs` | Monta el sistema, carga controladores, busca los datos y vigila la interfaz: si falla, la reinicia; tras tres fallas en un minuto, inicio seguro sin módulos |
| Interfaz | `blos/src/shell.rs` | Inicio, archivos, notas, módulos, sistema y cuenta; apaisada o vertical; español e inglés |
| Pantalla y entrada | `canvas.rs`, `screen.rs`, `input.rs` | Dibujo por programa sobre el framebuffer; teclado, ratón y táctil |
| Módulos | `module.rs` | Programas aparte, aislados |
| Licencia | `license.rs` | Verifica sin conexión el comprobante Pro |

## Compilar y probar

```
os/build.sh x86_64        # ISO para PC en os/out/x86_64/
os/build.sh aarch64       # ISO para ARM64 con UEFI
os/build.sh raspi         # imagen de tarjeta para Raspberry Pi
os/build-web.sh           # versión en línea (os/app/) y portátil (os/out/blackline-os-portatil.html)
os/test-boot.py x86_64    # arranca la imagen en QEMU, la usa y comprueba el resultado
```

`test-boot.py` escribe una nota, apaga y la lee del disco; registra un instrumento USB emulado; ejecuta un módulo que intenta salirse del aislamiento; prueba la pantalla vertical con toques, el arranque de la ISO y la instalación en un disco vacío, que después arranca solo. Con `raspi` arranca una Raspberry Pi 3 emulada dos veces. `.github/workflows/blackline-os.yml` repite todo en x86_64 y ARM64.

## Dónde se probó

Máquinas emuladas QEMU: x86_64 (BIOS y UEFI), ARM64 (UEFI) y Raspberry Pi 3; la versión en línea, en Chrome. **Todavía no se probó en equipos físicos.** La imagen de Raspberry Pi incluye el firmware y las descripciones de placa de los modelos 3, 4, 400, 5, 500, CM y Zero 2 W, pero en el emulador sólo existe la 3.

| Equipo | Camino |
| --- | --- |
| PC, Mac con Intel | ISO x86_64 desde pendrive, o instalada en disco (UEFI, sin Arranque Seguro: GRUB no está firmado) |
| Mac con chip Apple | Versión en línea, o ISO ARM64 en una máquina virtual |
| Raspberry Pi | Imagen de tarjeta |
| iPad, iPhone | Versión en línea agregada a la pantalla de inicio. El arranque está cerrado por el fabricante |
| Android | Versión en línea. El arranque nativo exige un teléfono desbloqueable y una imagen por modelo |

No hay red, sonido ni aceleración gráfica en esta versión.

## Datos

El sistema corre desde memoria. Los datos van a la partición con la etiqueta `BLOSDATA` (ext4 o FAT32) de cualquier disco; el instalador y la imagen de Raspberry Pi la crean. Sin ella se pierden al apagar, y la pantalla Sistema lo avisa. Sólo se escribe una tabla de particiones en dos casos: la instalación confirmada con la palabra BORRAR y la primera vez que enciende una tarjeta grabada con la imagen propia.

## Crear un módulo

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

### En C++

`sdk/blackline.hpp` es un solo archivo, sin dependencias. `modules/instrumentos` lo usa para leer un puerto serie:

```cpp
#include "blackline.hpp"
int main() {
    int n = 0; auto show = [&] { blackline::View v; v.title = "Contador"; v.lines = {std::to_string(n)}; v.buttons = {{"mas", "+1"}}; v.show(); };
    show(); return blackline::run([&](const blackline::Event& e) { if (e.id == "mas") n++; show(); });
}
```

Se compila con `g++ -std=c++17 -Os -static`. Ni el sistema ni los módulos están certificados como software médico (IEC 62304) ni para controlar maquinaria: sirven para registrar y desarrollar.

## Gratis y Pro

El sistema es gratuito. Pro es un pago único (19,99 €, impuestos incluidos) que habilita Superficies y el gráfico, las estadísticas y las alarmas de Instrumentos. La persona compra en `/os/`, sin crear cuenta; `billing/worker.js` confirma el pago con Stripe, firma la licencia (Ed25519, sin vencimiento) y la entrega en `/os/licencia/` y por correo. En el equipo es el archivo `licencia.txt`, en la partición de datos o en un pendrive, y se verifica sin conexión.

Los módulos con `"plan":"pro"` sólo abren con licencia; los demás reciben `BLOS_PRO=1` si está activa. La clave pública se incluye al compilar con `BLOS_LICENSE_KEY` (la da `GET /api/os-key`); sin ella, la copia trae sólo la parte gratuita.

## Licencias de terceros

- Núcleo Linux y controladores: paquetes de Ubuntu 24.04 sin modificar, GPL-2.0. GRUB: GPL-3.0. Cada versión publicada adjunta su código fuente.
- Tipografía Inter: SIL OFL 1.1 (`blos/assets/Inter-LICENSE.txt`).
- Firmware de arranque de Raspberry Pi: paquete linux-firmware-raspi, redistribuible sin modificar; su licencia va en la tarjeta como `LICENCIA-firmware.txt`.
- Bibliotecas de Rust: MIT, Apache-2.0 o BSD; versiones exactas en `Cargo.lock`.
- El código propio de esta carpeta sigue la licencia general del repositorio.
