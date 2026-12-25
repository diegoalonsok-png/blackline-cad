/* Ejemplos para pensar sin palabras: los ambientes de cada planta de la biblioteca, sin rótulos ni muebles, y al lado qué eran de verdad.
   Uso: node ml/silent/dataset.mjs salida.json */
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import vm from 'node:vm';import {fileURLToPath} from 'node:url';
import {planOf,raiseOf,piecesOf} from '../../axo/plan.mjs';import {best} from '../../axo/check.mjs';import {build} from '../../axo/model.mjs';import {levelsOf} from '../../axo/sheets.mjs';import {sense,useOf,USES} from '../../mind/silent.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));globalThis.window=globalThis;vm.runInThisContext(readFileSync(root+'cad-dxf-parser.js','utf8'));const out=[];
for(const [set,d,re] of [['lib','assets/arq-tipologias/v1',/\.dxf\.gz$/],['ext','assets/arq-reference-dxf/v1',/\.dxf$/]])for(const f of readdirSync(root+d).filter(f=>re.test(f)).sort()){try{const raw=readFileSync(root+d+'/'+f),e=piecesOf(best(planOf(window.CAD2DDxfParser.parse((/gz$/.test(f)?gunzipSync(raw):raw).toString('utf8'),{explodeInserts:true,tagBlocks:true})),raiseOf)),q={type:'blank',extra:e},L=levelsOf(build(q),q)[0],s=sense(L),r=v=>[...v].map(x=>+x.toFixed(4));
 // Las variantes a, b, c de una misma vivienda van siempre juntas: si no, la prueba sería tramposa.
 out.push({set,group:set+f.replace(/[a-z]?\.dxf(\.gz)?$/,''),n:s.n,f:r(s.f),door:r(s.door),wall:r(s.wall),y:L.rooms.slice(0,s.n).map(useOf)})}catch(e){console.error(f,e.message)}}
writeFileSync(process.argv[2],JSON.stringify({uses:USES.map(u=>u[0]),plans:out}));console.log(out.length,'plans',new Set(out.map(p=>p.group)).size,'homes',out.reduce((s,p)=>s+p.n,0),'rooms',out.flatMap(p=>p.y).reduce((c,y)=>(c[y]=(c[y]||0)+1,c),{}));
