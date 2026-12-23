#!/bin/sh
# Compila el módulo y deja lista la carpeta mi-modulo/ para copiar en «modulos». Necesita Rust (Linux).
# Para una Raspberry Pi: TARGET=aarch64-unknown-linux-gnu ./compilar.sh, en la propia placa o con un compilador cruzado.
set -e
TARGET="${TARGET:-$(uname -m)-unknown-linux-gnu}"
RUSTFLAGS="-C target-feature=+crt-static" cargo build --release --target "$TARGET" --target-dir target
mkdir -p mi-modulo
cp "target/$TARGET/release/mi-modulo" module.json mi-modulo/
echo "Listo: copiá la carpeta mi-modulo en «modulos», dentro de los datos de Blackline OS, y reiniciá."
