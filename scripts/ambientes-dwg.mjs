/* DXF → DWG de los ambientes, con el mismo motor que usa el CAD. node scripts/ambientes-dwg.mjs [prefijo] (con prefijo, sólo esos archivos) */
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
const D=new URL('../assets/ambientes/v1/',import.meta.url),m=await import('../dwg-wasm/pkg/blackline_dwg.js');await m.default({module_or_path:readFileSync(new URL('../dwg-wasm/pkg/blackline_dwg_bg.wasm',import.meta.url))});
let n=0;for(const f of readdirSync(D).filter(f=>f.endsWith('.dxf')&&f.startsWith(process.argv[2]||''))){const o=m.dxf_to_dwg(new Uint8Array(readFileSync(new URL(f,D))));if(!o?.length)throw Error(f);writeFileSync(new URL(f.replace('.dxf','.dwg'),D),o);const b=m.dwg_to_dxf(o);if(!b?.length)throw Error('vuelta '+f);n++}console.log(n+' DWG')
