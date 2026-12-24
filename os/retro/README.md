# Blackline 8

El escritorio de Blackline OS para computadoras de 8 bits: Commodore 64 (y 128 en modo 64), ZX Spectrum 48K y 128K, y MSX. No es Blackline OS recortado: es un programa aparte, en C y ensamblador, de unos 20 KB, porque esas máquinas tienen un procesador de 8 bits y 48 o 64 KB de memoria.

Reloj, cuentas con decimales exactos, notas que se guardan en disco o cinta, calendario, un dibujo técnico simple, conversor de unidades, seis juegos de colores y en inglés o español (abre en inglés; I cambia el idioma). Teclado o mando.

| Máquina | Archivo en `bin/` | Cómo se carga |
| --- | --- | --- |
| Commodore 64 | `blackline-8-c64.d64` o `.prg` | `LOAD"*",8,1` y `RUN` |
| ZX Spectrum | `blackline-8-spectrum.tap` | `LOAD ""` |
| MSX | `blackline-8-msx.rom` | Cartucho de 32 KB |

- `b8.c` es el programa, igual para todas; `hal_*.c` y `crt_*.s`, lo propio de cada máquina; `num.c`, los decimales (`prueba-num.c` los contrasta con enteros de 128 bits: `gcc prueba-num.c num.c && ./a.out`).
- `armar.py unscii-8.hex` arma todo. Necesita `cc65`, `sdcc` y `vice`. La letra es Unscii 8, de dominio público (viznut.fi/unscii); los dibujos son propios.

Probado en emuladores: VICE con la ROM libre Open ROMs, Fuse con la ROM de 48K y openMSX con C-BIOS. Guardar y leer notas se probó en el C64; en el Spectrum, por separado: el emulador completó la grabación y leyó una nota desde una cinta armada aparte. En MSX no se pudo probar la cinta, porque C-BIOS no la tiene. No se probó en máquinas físicas.
