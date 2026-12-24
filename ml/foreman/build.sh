#!/bin/sh
# C++ a WebAssembly, sin bibliotecas: ml/foreman/build.sh
cd "$(dirname "$0")/../.." && clang++ --target=wasm32 -O3 -nostdlib -fno-exceptions -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=8192 -o axo/foreman-net.wasm ml/foreman/net.cpp
