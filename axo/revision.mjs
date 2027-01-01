/* Una revisión para el CAD, la mesa del capataz y la transferencia a Axo.
   Cada intento vuelve al trazado original. Ninguno modifica el archivo. */
import {fieles,puertasFieles} from './muros-declarados.mjs?v=1';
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
 /* Muros y vanos declarados por el plano: no se corrigen contra sus propias líneas. */if(p.declared){const D=p.declared,R=finish({...initial,things:fieles(D,initial.things||[])},made(initial,h),[],p);R.openings=puertasFieles(D,R.openings);R.things=fieles(D,R.things||[]);return R}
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
/** Puertas (regla del estudio): el ancho es el de la hoja dibujada, y las de los dormitorios salen todas iguales.
    Sólo queda distinta la que el dibujante marcó distinta en 10 cm o más. Después, en el modelo, cada una se cambia a mano y así queda. */
export function sameDoors(p,R){const D=R.openings||[];if(!D.some(o=>o.o==='door'))return R;const walls=R.walls||[],out=D.map(o=>{if(o.o!=='door')return o;const a=(o.r||0)*Math.PI/180,u=[Math.cos(a),Math.sin(a)];let best=null;for(const q of p.arcs||[]){const [x,y,r,m]=q;if(!(r>=.55&&r<=1.3)||r>o.w*1.3||r<o.w*.55)continue;const dx=x-o.x,dy=y-o.y,l=dx*u[0]+dy*u[1],n=Math.abs(-dx*u[1]+dy*u[0]);if(n>.24||Math.abs(Math.abs(l)-o.w/2)>.34)continue;const s=Math.sign(Math.cos(m)*u[0]+Math.sin(m)*u[1]);if(!s||s*l>0)continue;const c=l+s*r/2,v=n+Math.abs(c);if(!best||v<best.v)best={v,r,c}}if(!best||Math.abs(best.r-o.w)<.004)return {...o,drawn:best?.r};return {...o,w:+best.r.toFixed(3),x:+(o.x+u[0]*best.c).toFixed(4),y:+(o.y+u[1]*best.c).toFixed(4),drawn:best.r}});
 /* De dormitorio: de un lado se ve la cama o el nombre, y del otro no hay un baño ni un placard. */const near=(list,re)=>(p.labels||[]).filter(l=>re.test(String(l.s||l.text||''))).map(l=>[l.x,l.y]).concat(list),beds=near((R.things||[]).filter(t=>/^bed/.test(t.o||'')).map(t=>[t.x,t.y]),/dormitorio|habitaci|bed ?room|\bsuite|rec[aá]mara|alcoba|schlaf|chambre|camera|quarto/i),wet=near((R.things||[]).filter(t=>/^(wc|bidet|tub|shower)$/.test(t.o||'')).map(t=>[t.x,t.y]),/ba[ñn]o|toilet|bath|vestidor|walk.?in|closet/i);
 const cut=(a,b,c,d)=>{const f=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return f(a,b,c)*f(a,b,d)<0&&f(c,d,a)*f(c,d,b)<0},lines=walls.map(w=>{const a=(w.r||0)*Math.PI/180,x=Math.cos(a)*w.w/2,y=Math.sin(a)*w.w/2;return [[w.x-x,w.y-y],[w.x+x,w.y+y]]}),sees=(q,L)=>L.some(b=>Math.hypot(b[0]-q[0],b[1]-q[1])<7&&!lines.some(l=>cut(q,b,...l))),room=out.map(o=>{if(o.o!=='door')return false;const a=(o.r||0)*Math.PI/180,S=[-.45,.45].map(d=>[o.x-Math.sin(a)*d,o.y+Math.cos(a)*d]);return S.some((q,i)=>sees(q,beds)&&!sees(S[1-i],wet))});
 const W=out.filter((_,i)=>room[i]).map(o=>o.w);if(!W.length)return {...R,openings:out};const vote=new Map();for(const w of W){const k=Math.round(w*20)/20;vote.set(k,(vote.get(k)||0)+1)}/* Empate: la medida más cercana a 80 cm. */const top=[...vote].sort((a,b)=>b[1]-a[1]||Math.abs(a[0]-.8)-Math.abs(b[0]-.8))[0][0],w0=top>=.65&&top<=1.05?top:.8;
 return {...R,bedroomDoor:w0,openings:out.map((o,i)=>{if(!room[i])return o;const own=o.drawn&&Math.abs(o.drawn-w0)>=.095&&o.drawn>=.65&&o.drawn<=1.1;return own?{...o,bedroom:true}:{...o,w:w0,bedroom:true}})}}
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
 const review=reviewBathroomFixtures(p,R);review.R.pending.push(...review.doubtful);review.R.fixtureCorrections=review.corrected;return sameDoors(p,review.R);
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
