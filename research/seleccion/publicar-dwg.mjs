import fs from 'fs'; import path from 'path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), OUT = path.join(ROOT, 'assets/seleccion/v1');
const m = await import(path.join(ROOT, 'dwg-wasm/pkg/blackline_dwg.js')); m.initSync({ module: fs.readFileSync(path.join(ROOT, 'dwg-wasm/pkg/blackline_dwg_bg.wasm')) });
let n = 0; for (const f of fs.readdirSync(OUT).filter((x) => x.endsWith('.dxf'))) { fs.writeFileSync(path.join(OUT, f.replace(/dxf$/, 'dwg')), m.dxf_to_dwg(new Uint8Array(fs.readFileSync(path.join(OUT, f))))); n++; } console.log(n, 'DWG');
