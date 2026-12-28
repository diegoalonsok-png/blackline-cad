/* Una revisión para el CAD, la mesa del capataz y la transferencia a Axo.
   Cada intento vuelve al trazado original. Ninguno modifica el archivo. */
import {raiseOf,stacked,piecesOf} from './plan.mjs';
import {best} from './check.mjs';
import {complete} from './muebles.mjs';
import {fix} from './verifica.mjs';
import {build} from './model.mjs';
import {reviewBathroomFixtures} from './bath-fixtures.mjs';
import {placedOpenings,matches,overlaps,doubleLeaves,windowIssues} from './ventanas.mjs';
const close=(a,b)=>a.o===b.o&&matches(a,b)&&Math.abs((a.z||0)-(b.z||0))<.06;
function made(R,h){
 const model=build({type:'blank',ground:'none',extra:piecesOf(R,h)});
 return placedOpenings(model);
}
export function unresolved(R,actual){
 const available=new Set(actual);
 return (R.openings||[]).filter(o=>{
  let nearest,dist=Infinity;
  for(const v of available)if(close(o,v)){
   const d=Math.hypot(o.x-v.x,o.y-v.y)+Math.abs(o.w-v.w);
   if(d<dist){nearest=v;dist=d}
  }
  return !available.delete(nearest);
 });
}
// No perder una puerta, un vano respaldado por rieles o un artefacto
// identificado por su bloque para ganar unas líneas de muro.
export function preserves(a,b){
 for(const o of a.openings||[]){
  if(o.o==='door'&&!b.openings.some(q=>q.o==='door'&&overlaps(q,o,.02)))return false;
  if(o.o==='window'&&a.frames?.some(q=>matches(o,q))&&!b.openings.some(q=>close(o,q)))return false;
 }
 return (a.things||[]).every(t=>!t.ids?.length||!['kitchen','fridge','wc','washer','bidet','basin'].includes(t.o)||
  b.things?.some(q=>q.o===t.o&&q.ids?.some(i=>t.ids.includes(i))));
}
function one(p,h){
 // 1. Leer ejes, aberturas y capas ya normalizadas por planOf.
 const a=best(p,raiseOf);
 // 2. Reconocer equipamiento por ambiente y completar los símbolos sueltos.
 const initial=complete(p,a);
 // 3. Cotejar con las caras del dibujo, rectificar y volver a medir.
 const {R:fixed,left}=fix(p,initial,4,preserves);
 const R={...fixed,openings:[...fixed.openings],frames:[...(fixed.frames||[])]};
 // 4. Comprobar la ubicación de cada vano en la geometría construida.
 doubleLeaves(p,R);
 const actual=made(R,h),missing=unresolved(R,actual);
 if(missing.length&&fixed!==initial){
  const prev=made(initial,h);
  if(unresolved(initial,prev).length<missing.length&&actual.every(v=>prev.some(t=>close(t,v)))){
   return finish(initial,prev,fix(p,initial,0).left,p);
  }
 }
 return finish(R,actual,left,p);
}
function finish(R,actual,left,p){
 const loose=unresolved(R,actual),windows=windowIssues(R.frames||[],actual);
 const issues=(R.review?.issues||[]).filter(q=>!['loose','window','windowConflict'].includes(q.k)&&!(q.k==='door'&&actual.some(o=>{
  if(o.o!=='door')return false;
  const a=o.r*Math.PI/180,x=q.x-o.x,y=q.y-o.y;
  return Math.abs(x*Math.sin(a)-y*Math.cos(a))<.16&&Math.abs(x*Math.cos(a)+y*Math.sin(a))<o.w/2+.06;
 })));
 R.review={...R.review,issues:[...issues,...windows,...loose.map(o=>({k:'loose',x:o.x,y:o.y}))]};
 R.pending=left.filter(q=>['wall','extra','piece','kind','door'].includes(q.k)).map(q=>({k:q.k,x:q.x,y:q.y}));
 R.pending.push(...loose.map(o=>({k:'loose',x:o.x,y:o.y})));
 const review=reviewBathroomFixtures(p,R);review.R.pending.push(...review.doubtful);review.R.fixtureCorrections=review.corrected;return review.R;
}
// Guardar sólo avisos localizables en cada planta, incluso al reabrir el proyecto.
export function checksFor(R){
 return (R.per||[R]).flatMap((q,i)=>[
  ...(q.pending||[]),...(q.review?.issues||[]).filter(v=>v.k==='window'||v.k==='windowConflict')
 ].map(v=>({...v,z:R.levels?.[i]?.z||0})));
}
export function revised(p,{h=2.7,levels=true}={}){
 if(levels&&p.levels){
  const s=stacked(p,q=>one(q,h));
  if(s?.walls.length){
   s.verify={left:s.per.reduce((a,q)=>a+(q.verify?.left||0),0)};
   return s;
  }
 }
 return one(p,h);
}
