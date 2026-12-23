#!/bin/sh
# Compila el módulo y deja lista la carpeta mi-modulo/ para copiar en «modulos». Necesita g++ (Linux).
# Para una Raspberry Pi desde una PC: CXX=aarch64-linux-gnu-g++ ./compilar.sh
set -e
mkdir -p mi-modulo
${CXX:-g++} -std=c++17 -Os -s -static -Wall -Wextra -o mi-modulo/mi-modulo main.cpp
cp module.json mi-modulo/
echo "Listo: copiá la carpeta mi-modulo en «modulos», dentro de los datos de Blackline OS, y reiniciá."
