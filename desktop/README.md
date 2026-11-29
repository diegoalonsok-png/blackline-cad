# Blackline Desktop & Offline — development specification

Status: proposed architecture; no signed installer or full offline certification yet.

## Goals
- Preserve the current web interface, drawing engine and local DWG/DXF conversion.
- Ship macOS Intel / Apple Silicon and Windows x64 installers; evaluate Windows ARM64 separately.
- Work offline with locally installed, version-matched CAD, WASM, BIM, library and AI assets.
- Cloudflare Pages remains web deployment; R2 synchronization is optional and explicit. Never upload drawings by default.
- No paid services, subscriptions or signing fees without owner approval. Do not bypass existing licensing or account controls.

## Phase 1: portable development launcher
Use a loopback-only static server bound to 127.0.0.1 and an ephemeral port. Serve a curated app asset directory, never credentials, source control, backend configuration, private drawings or arbitrary filesystem paths. Bundle a versioned asset manifest and verify hashes. This is a developer prototype, not a native installer.

## Phase 2: native desktop wrapper
Evaluate Electron first for browser compatibility, Tauri/Rust for lower overhead. Bundle assets at build time; no remote webview navigation for the CAD UI. Electron: sandbox renderer, disable nodeIntegration, enable contextIsolation, restrictive IPC with explicit file selection. Separate expensive conversion into cancellable worker processes; avoid duplicate buffers. Provide file dialogs, autosave, recovery and safe atomic replacement. No automatic remote code execution. Sign/notarize release builds when authorized.

## Phase 3: large drawings
Current local batch converter reads the full file, caps input at 64 MiB and times out after 180 s. Do not raise limits blindly. Measure read, conversion, parse, insert, first frame, pan/zoom, selection, undo and peak memory separately. Use reproducible fixtures of 5, 25, 50, 100 and 250 MiB plus entity-count/complexity variations; larger files are research targets, not supported-size claims. Prefer transferable buffers, bounded worker queues, incremental parser, spatial index, viewport culling, command-delta undo and disk-backed cache. R2 storage alone does not solve memory constraints. Segment only when geometry, blocks, units and references survive reconstruction. Cancel without modifying the current drawing.

## Phase 4: offline assets
Audit index.html scripts/styles and dynamic imports, DWG WASM JS/binary pairs, locally vendored Three.js, parser workers, BIM, fonts, ArqAssist grammar/solver, Pyodide/ONNX models and library catalogs. Cache or bundle versioned dependency groups atomically; do not mix JS/WASM versions. Optional library/model packs with size/hash/license metadata. No cache of private assets, account requests, payment or analytics. Offline status must accurately distinguish missing optional assets from available tools. Do not claim complete offline support until disconnected cold-start tests pass.

## Acceptance
- Cold launch with network disabled on supported macOS/Windows.
- Open/edit/save/reopen representative DWG and DXF; verify scale 1:1, layers, blocks and geometry.
- Run CAD2D, CAD3D, BIM, offline ArqAssist, PDF export, autosave and recovery.
- Measure performance and cancellation on medium/large fixtures; ensure original model remains intact on failure.
- Compare desktop and web behavior on same revision, verify Cloudflare Pages separately, and keep user project files local unless expressly synced.
- Keep all existing CI checks; no production changes until tested and approved.
