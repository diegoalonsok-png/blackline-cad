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
os/build.sh x86_64        # imagen en os/out/x86_64/
os/test-boot.py x86_64    # la arranca en QEMU, la usa y comprueba el resultado
```

`test-boot.py` escribe una nota, apaga el equipo y la lee del disco; ejecuta un módulo que intenta salirse del aislamiento; prueba la pantalla vertical con toques y el arranque de la ISO. `.github/workflows/blackline-os.yml` repite todo en x86_64 y ARM64.

## Dónde se probó

Máquinas emuladas QEMU x86_64 (BIOS y UEFI) y ARM64 (UEFI). **Todavía no se probó en equipos físicos.** Lo que hace falta para cada familia:

- **PC de 64 bits:** la ISO incluye controladores de teclado, ratón, táctil USB/I²C, discos y vídeo por el modo que deja el firmware. Con Arranque Seguro activado no inicia: GRUB no está firmado.
- **Placas ARM con firmware propio:** necesitan el núcleo y los archivos de arranque de su fabricante, no la ISO.
- **Teléfonos:** sólo los que permiten desbloquear el arranque y tienen soporte en el núcleo Linux principal; cada modelo lleva su imagen.
- **Portátiles ARM de arranque cerrado:** como máquina virtual con la imagen ARM64.

No hay red, sonido ni aceleración gráfica en esta versión.

## Datos

El sistema corre desde memoria. Para conservar archivos, creá en cualquier disco o pendrive una partición ext4 o FAT32 con la etiqueta `BLOSDATA`. Sin ella, los datos se pierden al apagar, y la pantalla Sistema lo avisa. El sistema nunca formatea ni modifica otros discos.

## Crear un módulo

Una carpeta en `modulos/` de la partición de datos, con un programa ejecutable estático (en cualquier lenguaje) y `module.json`:

```json
{"id":"mi-modulo","name":{"es":"Mi módulo","en":"My module"},"summary":{"es":"Qué hace","en":"What it does"},
 "version":"1.0.0","exec":"mi-modulo","plan":"free","permissions":["data"]}
```

El programa escribe una vista por línea y lee un evento por línea, en JSON:

```
→ {"title":"Hola","lines":["Texto"],"buttons":[{"id":"ok","label":"Aceptar"}],"input":"Escribí algo"}
← {"event":"button","id":"ok"}
← {"event":"text","text":"lo que escribió la persona"}
```

`BLOS_LANG` trae el idioma y, con el permiso `data`, `BLOS_DATA` la carpeta propia. Corre sin privilegios, sin red, con 256 MB de memoria como máximo y sin acceso a ningún otro archivo (Landlock, espacios de nombres y límites de recursos). `modules/unidades` es el ejemplo más corto.

## Gratis y Pro

El sistema es gratuito. Los módulos con `"plan":"pro"` usan la suscripción Pro o Estudio de CAD2D3D BIM; no hay un cobro aparte. El Worker de `billing/` firma un comprobante (`GET /api/os-license`, Ed25519, 35 días) que la persona guarda como `licencia.txt` en la partición de datos.

La emisión se activa con dos valores, que salen del mismo par de claves:
- `OS_LICENSE_KEY`: secreto del Worker `cad2d-billing`, clave privada PKCS#8 en base64. Nunca va al repositorio.
- `BLOS_LICENSE_KEY`: variable del repositorio en GitHub, clave pública en base64url. Se incluye al compilar.

Sin ellos, el sistema funciona completo en su parte gratuita.

## Licencias de terceros

- Núcleo Linux y controladores: paquetes de Ubuntu 24.04 sin modificar, GPL-2.0. GRUB: GPL-3.0. Cada versión publicada adjunta su código fuente.
- Tipografía Inter: SIL OFL 1.1 (`blos/assets/Inter-LICENSE.txt`).
- Bibliotecas de Rust: MIT, Apache-2.0 o BSD; versiones exactas en `Cargo.lock`.
- El código propio de esta carpeta sigue la licencia general del repositorio.
