/* Ejemplos para el ojo del capataz: cada mueble de las plantas de la biblioteca en su lugar, y el mismo mueble puesto mal a propósito.
   Usa la misma lectura que Axo y que el CAD 3D. Uso: node ml/foreman/dataset.mjs salida.json */
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import vm from 'node:vm';import {fileURLToPath} from 'node:url';
import {planOf,raiseOf,piecesOf} from '../../axo/plan.mjs';import {best} from '../../axo/check.mjs';import {build} from '../../axo/model.mjs';import {levelsOf} from '../../axo/sheets.mjs';import {review} from '../../axo/foreman.mjs';import {scene,look,KINDS} from '../../axo/eye.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));globalThis.window=globalThis;vm.runInThisContext(readFileSync(root+'cad-dxf-parser.js','utf8'));
let seed=20261224;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,pick=l=>l[Math.floor(rnd()*l.length)];
const list=(d,re)=>readdirSync(root+d).filter(f=>re.test(f)).sort().map(f=>[root+d+'/'+f,f]),T=list('assets/arq-tipologias/v1',/\.dxf\.gz$/),E=list('assets/arq-reference-dxf/v1',/\.dxf$/),rows=[];let plans=0,failed=0;
const SYM=new Set(['table','shower']);
for(const [set,files] of [['lib',T],['ext',E]])for(const [path,name] of files){let S,L;try{const raw=readFileSync(path),d=window.CAD2DDxfParser.parse((/gz$/.test(name)?gunzipSync(raw):raw).toString('utf8'),{explodeInserts:true,tagBlocks:true}),R=best(planOf(d),raiseOf);L=levelsOf(build({type:'blank',extra:piecesOf(R)}),{type:'blank',extra:piecesOf(R)})[0];S=scene(L)}catch(e){failed++;if(failed<4)console.error(name,e.message);continue}plans++;
 // Las variantes a, b, c de una misma vivienda van siempre juntas: si no, la prueba sería tramposa.
 const group=name.replace(/[a-z]?\.dxf(\.gz)?$/,''),put=(q,y,how)=>{const f=look(S,q);rows.push({set,group,k:q.k,y,how,f:[...f].map(v=>+v.toFixed(4)),...(set==='ext'||how==='own'?{}:{}),q:undefined,rule:undefined,at:[q.x,q.y,q.r],id:q.id,p:plans})};
 for(const q of S.items){if(q.k<0||!S.rooms.at?.(q.x,q.y))continue;const kind=KINDS[q.k][0],r=S.rooms.at(q.x,q.y),a=q.r*Math.PI/180;put(q,1,'own');const far=n=>Math.hypot(n.x-q.x,n.y-q.y)>.35||Math.abs(Math.sin((n.r-q.r)*Math.PI/360))>.3,bad=(n,how)=>{const m={...q,...n};if(far(m))put(m,0,how)};
  if(!SYM.has(kind))bad({r:q.r+pick([90,180,180,270])},'turned');if(!SYM.has(kind)){const e=.3+rnd()*.9;bad({x:q.x+Math.sin(a)*e,y:q.y-Math.cos(a)*e},'off-wall')}
  const inR=t=>{const s=t.spans?.[0];return s?{x:s.x0+.2+rnd()*Math.max(.1,s.x1-s.x0-.4),y:s.y0+.2+rnd()*Math.max(.1,s.y1-s.y0-.4),r:pick([0,90,180,270])}:null};
  {const n=inR(r);if(n)bad(n,'moved')}const other=S.rooms.filter(t=>t!==r&&t.area>2.5);if(other.length){const n=inR(pick(other));if(n)bad(n,'other-room')}
  const ds=S.doors.filter(d=>Math.hypot(d.x-q.x,d.y-q.y)<7);if(ds.length){const d=pick(ds),g=pick([-1,1])*(.3+rnd()*.35+d.t/2);bad({x:d.x+d.n[0]*g,y:d.y+d.n[1]*g,r:pick([0,90,180,270])},'at-door')}}}
writeFileSync(process.argv[2],JSON.stringify({plans,failed,kinds:KINDS.map(k=>k[0]),rows}));const c={};for(const r of rows)c[r.set+' '+r.how]=(c[r.set+' '+r.how]||0)+1;console.log({plans,failed,rows:rows.length,...c});const kk={};for(const r of rows)if(r.y)kk[r.set+' '+KINDS[r.k][0]]=(kk[r.set+' '+KINDS[r.k][0]]||0)+1;console.log(kk);
