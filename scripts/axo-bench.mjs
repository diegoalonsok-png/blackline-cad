/* Banco de Axo sobre las plantas DXF de Plans (tipologías y ambientes): para cada una, lo que la comparación planta↔3D deja sin resolver
 * después de corregir. node scripts/axo-bench.mjs [salida.json] */
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createRequire} from 'node:module';
globalThis.window=globalThis;createRequire(import.meta.url)('../cad-dxf-parser.js');
const P=await import('../axo/plan.mjs'),{revised}=await import('../axo/revision.mjs');
const at=f=>new URL('../'+f,import.meta.url),files=[];
for(const f of readdirSync(at('assets/arq-tipologias/v1/')).filter(f=>f.endsWith('.dxf.gz')))files.push('assets/arq-tipologias/v1/'+f);
for(const f of readdirSync(at('assets/ambientes/v1/')).filter(f=>f.endsWith('.dxf')))files.push('assets/ambientes/v1/'+f);
const out={};let ok=0,bad=0;
for(const f of files.sort()){const b=readFileSync(at(f)),t=f.endsWith('.gz')?gunzipSync(b).toString('utf8'):b.toString('latin1');
 try{const p=P.planOf(CAD2DDxfParser.parse(t,{explodeInserts:true,tagBlocks:true})),R=revised(p),F={R,left:(R.per||[R]).flatMap(q=>[...Object.entries(q.verify?.by||{}).flatMap(([k,n])=>Array.from({length:n},()=>({k}))),...(q.review?.issues||[]).filter(t=>['window','windowConflict','loose'].includes(t.k))])};
  out[f]={left:F.left.map(d=>d.k).sort().join(','),walls:F.R.walls.length,openings:F.R.openings.length,things:(F.R.things||[]).map(t=>t.o).sort().join(',')};F.left.length?bad++:ok++}catch(e){out[f]={error:e.message};bad++}}
console.log(files.length+' plantas · '+ok+' sin diferencias · '+bad+' con diferencias');if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(out,null,1));
