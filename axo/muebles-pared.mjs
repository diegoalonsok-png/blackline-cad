/* Los muebles que van contra una pared llegan hasta la pared (31 dic 2026). Un placar, una cama, un sillón o una bacha que en el plano
   quedó a unos centímetros del muro se arrima a su cara. No toca lo que va suelto (mesas, sillas, islas), lo que ya apoya de espaldas
   ni lo que al correrse pisaría otro mueble. Módulo puro: devuelve la misma lista si no hay nada que corregir. Metros. */
const REACH={wardrobe:.4,shelf:.4,desk:.35,bed:.35,sofa:.35,armchair:.45,kitchen:.3,fridge:.3,washer:.3,basin:.3,wc:.3,bidet:.3,tub:.3,shower:.3,tv:.35};
const near=(a,b)=>Math.abs((((a-b)%180)+270)%180-90)<1.5;
const boxOf=e=>{const h=near(e.r||0,0),w=h?e.p.w:e.p.d,d=h?e.p.d:e.p.w;return [e.x-w/2,e.y-d/2,e.x+w/2,e.y+d/2]};
const cross=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
const square=e=>(near(e.r||0,0)||near(e.r||0,90))&&!e.rx&&!e.ry;
export function toWalls(extra){
 if(!Array.isArray(extra))return extra;
 const walls=extra.filter(e=>e.o==='wall'&&e.p?.w>.3&&!e.rx&&!e.ry&&square(e)&&(e.p.h??2.7)>1.5).map(e=>({z:e.z||0,b:boxOf({...e,p:{w:e.p.w,d:e.p.t??e.p.d??.15}})}));
 if(!walls.length)return extra;
 const solid=e=>e.p?.w>0&&e.p?.d>0&&(REACH[e.o]||['dining','table','box','chair','coffee','island','car'].includes(e.o)),out=[...extra];let moved=0;
 for(let i=0;i<out.length;i++){const e=out[i],most=REACH[e.o];if(!most||!(e.p?.w>0&&e.p?.d>0)||!square(e))continue;
  const b=boxOf(e),z=e.z||0,W=walls.filter(w=>Math.abs(w.z-z)<.6);if(!W.length)continue;
  /* La espalda es el lado del fondo: con el mueble a 0° o 180° se mira arriba y abajo; a 90°, a los costados. */
  const j=near(e.r||0,0)?1:0,k=1-j,mid=(b[j]+b[j+2])/2,span=b[k+2]-b[k];let best=null,rests=false;
  for(const w of W){const lap=Math.min(b[k+2],w.b[k+2])-Math.max(b[k],w.b[k]);if(lap<span*.45)continue;
   const g=(w.b[j]+w.b[j+2])/2<mid?b[j]-w.b[j+2]:w.b[j]-b[j+2],s=(w.b[j]+w.b[j+2])/2<mid?-1:1;
   if(Math.abs(g)<.015){rests=true;break}if(g>0&&g<=most&&(!best||g<best.g))best={g,s}}
  if(rests||!best)continue;
  const n={...e,[j?'y':'x']:+((j?e.y:e.x)+best.s*best.g).toFixed(4)},q=boxOf(n);
  if(out.some((o,m)=>m!==i&&solid(o)&&Math.abs((o.z||0)-z)<.6&&square(o)&&cross(q,boxOf(o))>cross(b,boxOf(o))+.004))continue;
  out[i]=n;moved++}
 return moved?out:extra}
/** Una edición conserva casi todas las piezas en su lugar; una casa recién abierta o levantada, no. En una edición manda quien dibuja. */
export function sameHouse(a,b){if(!a?.length||!b?.length)return false;const K=e=>[e.o,e.x,e.y,e.z,e.r,e.p?.w,e.p?.d].join('|'),S=new Set(a.map(K));let n=0;for(const e of b)if(S.has(K(e)))n++;return n>=Math.min(a.length,b.length)*.3}
