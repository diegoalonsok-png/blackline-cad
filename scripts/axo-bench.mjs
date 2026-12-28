/* node scripts/axo-bench.mjs [salida.json] [--extended]
   No medir el resultado contra sí mismo. La ficha del catálogo se lee por
   separado y se contrasta con los huecos del modelo ya construido. */
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
import {stockDXF} from '../assets/stock-layers.mjs';
import {planOf,piecesOf} from '../axo/plan.mjs';
import {revised,checksFor,unresolved} from '../axo/revision.mjs';
import {review3D} from '../axo/revision-3d.mjs';
import {build} from '../axo/model.mjs';
import {placedOpenings} from '../axo/ventanas.mjs';
import {level2D,correct,look} from '../axo/obra.mjs';
globalThis.window=globalThis;
createRequire(import.meta.url)('../cad-dxf-parser.js');
const at=f=>new URL('../'+f,import.meta.url),D=Math.PI/180;
function compare(source,p,model){
 const pool=placedOpenings(model).filter(q=>q.o!=='opening'),diff=[];
 for(const v of source.openings){
  const {a,b}=source.walls.find(w=>w.id===v.host),r=Math.atan2(b[1]-a[1],b[0]-a[0]);
  const x=a[0]+Math.cos(r)*v.offset-p.at.c[0],y=a[1]+Math.sin(r)*v.offset-p.at.c[1];
  const dist=o=>Math.hypot(o.x-x,o.y-y);
  const q=pool.filter(o=>Math.abs(Math.sin(r-o.r*D))<.03).sort((a,b)=>dist(a)-dist(b))[0];
  const o=v.kind==='framed-window'?'window':'door';
  if(!q||dist(q)>.24){diff.push({k:'missing',x,y,o});continue}
  pool.splice(pool.indexOf(q),1);
  const style=model.spec.extra[q.own-1]?.p?.st;
  const k=q.o!==o?'type':v.kind==='double-door'&&style!=='double'?'leaves':
   Math.abs(q.w-v.width)>.045?'width':dist(q)>.045?'position':null;
  if(k)diff.push({k,x,y,o,w:v.width,actual:q});
 }
 return {expected:source.openings.length,diff:diff.concat(pool.map(actual=>({k:'extra',actual})))};
}
const args=process.argv.slice(2),out={},files=['arq-tipologias','ambientes'];
if(args.includes('--extended'))files.push('arq-reference-dxf','plans-vectorized');
for(const name of files){
 const dir='assets/'+name+'/v1/';
 for(const item of readdirSync(at(dir)).filter(f=>/\.dxf(\.gz)?$/.test(f)).sort()){
  const f=dir+item;
  try{
   const bin=readFileSync(at(f)),raw=item.endsWith('.gz')?gunzipSync(bin).toString():bin.toString('latin1');
   const t=stockDXF(raw,f),d=CAD2DDxfParser.parse(t,{explodeInserts:true,tagBlocks:true}),p=planOf(d),R=revised(p);
   const model=build({type:'blank',checks:checksFor(R),extra:piecesOf(R,2.7,{roof:true})});
   const flat=level2D(d),a=review3D(model,{repair:true}),b=review3D(a.model,{repair:true});
   const actual=placedOpenings(b.model);
   const loose=(R.per||[R]).flatMap((q,i)=>unresolved(q,actual.filter(o=>Math.abs(o.z-(R.levels?.[i]?.z||0))<.05).map(o=>({...o,z:0}))));
   const native=name==='arq-tipologias'?compare(JSON.parse(readFileSync(at(f.replace('.dxf.gz','.json')))),p,b.model):null;
   out[f]={layers:t!==raw,walls:R.walls.length,read:R.openings.length,hosted:actual.length,
    doors:actual.filter(o=>o.o==='door').length,windows:actual.filter(o=>o.o==='window').length,
    flights:model.spec.extra?.filter(e=>/stair/.test(e.o)).map(e=>e.o)||[],
    rail:model.parts.some(p=>p.k==='railing'),source:checksFor(R).map(v=>v.k),loose,native,
    flat:flat?look(correct(flat,4).L).length:null,initial:a.levels?a.initial.length:null,
    fixed:a.fixed,again:b.fixed,remaining:b.levels?b.left.map(q=>q.es):null};
  }catch(e){out[f]={error:e.message};process.exitCode=1}
 }
 const all=Object.entries(out).filter(([k])=>k.startsWith(dir)).map(([,v])=>v);
 const sum=fn=>all.reduce((s,v)=>s+(+fn(v)||0),0);
 console.log(name,{files:all.length,errors:sum(t=>!!t.error),layers:sum(t=>t.layers),expected:sum(t=>t.native?.expected),doors:sum(t=>t.doors),windows:sum(t=>t.windows),differences:sum(t=>t.native?.diff.length),loose:sum(t=>t.loose?.length),stairs:sum(t=>t.flights?.length),noLevel:sum(t=>t.initial===null),alertsBefore:sum(t=>t.initial),alertsAfter:sum(t=>t.remaining?.length),again:sum(t=>t.again)});
}
const path=args.find(k=>!k.startsWith('--'));if(path)writeFileSync(path,JSON.stringify(out,null,1));
