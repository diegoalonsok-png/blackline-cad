/* Biblioteca de detalles de Axo: DXF con el generador actual y DWG con el motor local. Uso: node scripts/build-detail-library.mjs
   Después, python3 scripts/check-detail-library.py audita con ezdxf y escribe axo/detail-library/validation.json. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';import {DETAIL_LIBRARY,exampleCard,detailDXF} from '../axo/detail-catalog.mjs';
const at=f=>new URL('../axo/detail-library/'+f,import.meta.url),M=await import('../dwg-wasm/pkg/blackline_dwg.js');M.initSync({module:readFileSync(new URL('../dwg-wasm/pkg/blackline_dwg_bg.wasm',import.meta.url))});
for(const kind of DETAIL_LIBRARY){const dxf=detailDXF(exampleCard({kind,id:'catalogue',ref:kind.toUpperCase(),scale:20,title:''},(a,b)=>b));if(existsSync(at(kind+'.dxf'))&&readFileSync(at(kind+'.dxf'),'utf8')===dxf)continue;const dwg=M.dxf_to_dwg(new TextEncoder().encode(dxf));writeFileSync(at(kind+'.dxf'),dxf);writeFileSync(at(kind+'.dwg'),dwg);console.log(kind)}
for(const kind of DETAIL_LIBRARY)writeFileSync('/tmp/detail-'+kind+'.dxf',M.dwg_to_dxf(new Uint8Array(readFileSync(at(kind+'.dwg')))));
