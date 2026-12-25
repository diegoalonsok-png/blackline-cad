#!/bin/sh
# Los dos motores que piensan sin palabras, a WebAssembly: ml/silent/build.sh
set -e;cd "$(dirname "$0")"
clang++ --target=wasm32 -O3 -nostdlib -fno-exceptions -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=8192 -o ../../mind/form.wasm form.cpp
rustc --edition 2021 --crate-type cdylib --crate-name bonds -C opt-level=s -C panic=abort -C lto --target wasm32-unknown-unknown -C link-arg=-zstack-size=16384 -C link-arg=--strip-all -o ../../mind/bonds.wasm bonds.rs
