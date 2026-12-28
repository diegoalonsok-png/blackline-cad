/* Una revisión para el CAD, la mesa del capataz y la transferencia a Axo.
   Cada intento vuelve al trazado original. Ninguno modifica el archivo. */
import {raiseOf,stacked,piecesOf} from './plan.mjs';
import {best} from './check.mjs';
import {complete} from './muebles.mjs';
import {fix} from './verifica.mjs';
import {build} from './model.mjs';
import {placedOpenings,matches,overlaps} from './ventanas.mjs';
const close=(a,b)=>a.o===b.o&&matches(a,b)&&Math.abs((a.z||0)-(b.z||0))<.06;
function made(R,h){
 const model=build({type:'blank',ground:'none',extra:piecesOf(R,h)});
 return placedOpenings(model);
}
export function unresolved(R,actual){
 return (R.openings||[]).filter(o=>!actual.some(v=>close(o,v)));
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
 const {R,left}=fix(p,initial,4,preserves);
 // 4. Comprobar la ubicación de cada vano en la geometría construida.
 let actual=made(R,h),missing=unresolved(R,actual);
 if(missing.length&&R!==initial){
  const prev=made(initial,h);
  if(unresolved(initial,prev).length<missing.length&&actual.every(v=>prev.some(t=>close(t,v)))){
   return finish(initial,prev,fix(p,initial,0).left);
  }
 }
 return finish(R,actual,left);
}
function finish(R,actual,left){
 const loose=unresolved(R,actual);
 const issues=(R.review?.issues||[]).filter(q=>q.k!=='loose'&&!(q.k==='door'&&actual.some(o=>{
  if(o.o!=='door')return false;
  const a=o.r*Math.PI/180,x=q.x-o.x,y=q.y-o.y;
  return Math.abs(x*Math.sin(a)-y*Math.cos(a))<.16&&Math.abs(x*Math.cos(a)+y*Math.sin(a))<o.w/2+.06;
 })));
 R.review={...R.review,issues:[...issues,...loose.map(o=>({k:'loose',x:o.x,y:o.y}))]};
 R.pending=left.filter(q=>['wall','extra','piece','kind','door'].includes(q.k)).map(q=>({k:q.k,x:q.x,y:q.y}));
 return R;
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
