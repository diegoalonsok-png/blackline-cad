#!/bin/sh
# Rust a WebAssembly (navegador) y a biblioteca nativa (entrenamiento): ml/mind/build.sh
set -e;cd "$(dirname "$0")/callosum"
rustc --edition 2021 --crate-type cdylib --crate-name callosum -C opt-level=s -C panic=abort -C lto --target wasm32-unknown-unknown -C link-arg=-zstack-size=16384 -C link-arg=--strip-all -o ../../../mind/callosum.wasm src/lib.rs
rustc --edition 2021 --crate-type cdylib --crate-name callosum -O -o /tmp/libcallosum.so src/lib.rs
