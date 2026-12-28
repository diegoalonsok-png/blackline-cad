/* Capataz en AXO. Trabajar sobre una copia y verificar los vanos después de
   resolver las esquinas. La guía 2D guardada es la referencia, no una caja
   de la fachada ni las líneas de una lámina. */
import {build} from './model.mjs';
import {knit,piecesOf} from './plan.mjs';
import {framesOf,frameStyle,placedOpenings,windowIssues,overlaps,matches} from './ventanas.mjs';

export function windowOrder(q){
 const s=q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 return /^(?:(?:capataz|foreman)[,: ]+)?(?:arregl\w*|correg\w*|corrig\w*|repar\w*|recuper\w*|completa\w*|fix|repair|restore|recover) (?:(?:todas|las?|los|the|all|missing) )*(?:ventanas?|ventanales?|windows?)(?: (?:faltantes?|que faltan|del plano|de la planta|missing))*[.!]?$/.test(s);
}

export function recoverWindows(model){
 const {spec}=model,extra=spec.extra||[],segs=[],ids=new Set(),walls=[],old=placedOpenings(model);
 for(const p of model.parts){
  if(p.t==='bar'&&p.k==='line'&&/^(Plan|Plano)$/.test(p.l)&&Math.abs(p.a[2])<.08&&Math.abs(p.b[2])<.08){
   if(Number.isInteger(p.win))ids.add(p.win);
   segs.push([p.a[0],p.a[1],p.b[0],p.b[1],p.lay||'',p.win??-1]);
  }
  if(p.t==='wall'&&Math.abs(p.z)<.05)walls.push({x:p.x,y:p.y,w:p.len,t:p.th,r:(p.rot||0)+(p.along==='y'?90:0),h:p.h});
 }
 // Las guías antiguas sólo conservan la planta de base. No replicar vanos
 // en pisos superiores. Ante dudas conservar la abertura y señalarla.
 const frames=framesOf({segs,windowIds:ids}),level=old.filter(o=>Math.abs(o.z)<.05);
 const pending=windowIssues(frames,level);
 const keep={extra,n:0,issues:pending,checked:frames.length};
 if(!pending.length||walls.length<3||spec.lock?.some(l=>l==='walls'||l==='openings'||l==='windows'))return keep;
 const add=[],spans=[],resize=new Map();
 for(const f of frames){
  const existing=level.filter(o=>overlaps(f,o,.02));
  if(existing.length){
   // En versiones anteriores el vano se prolongaba hasta el siguiente muro.
   // Reponer el filo sólo con dos jambas, un extremo coincidente y una única
   // corrediza de piso a techo sin personalizar. Conservar su resto de datos.
   const q=existing[0],e=extra[q.own-1];
   if(!f.blockOnly&&existing.length===1&&q.o==='window'&&q.w-f.w>.085&&
      e?.o==='window'&&!e.l&&!e.rep&&!e.s&&!e.m&&!e.rx&&!e.ry&&!e.kit&&!e.mt&&
      e.p.st==='sliding'&&e.p.h===2.3&&e.p.sill===0&&Math.abs(e.z)<.05&&
      Math.hypot(q.x-e.x,q.y-e.y)<.012&&
      Math.abs(Math.hypot(q.x-f.x,q.y-f.y)-(q.w-f.w)/2)<.012&&
      frames.filter(b=>overlaps(b,q,-.02)).length===1)resize.set(q.own,f);
   continue;
  }
  if(add.some(o=>overlaps(f,o,.02)))continue;
  // No duplicar una pieza suelta, ni inventar una fachada lejos de la casa.
  if(extra.some(e=>['window','door','glassdoor','opening','curtain'].includes(e.o)&&Math.abs(e.z)<.05&&overlaps(f,{...e,w:e.p.w})))continue;
  const host=walls.find(w=>overlaps(w,f));
  const near=host||walls.find(w=>{
   const a=w.r*Math.PI/180,dx=f.x-w.x,dy=f.y-w.y;
   return Math.hypot(Math.max(0,Math.abs(dx*Math.cos(a)+dy*Math.sin(a))-w.w/2),
    Math.max(0,Math.abs(dy*Math.cos(a)-dx*Math.sin(a))-w.t/2))<f.w/2+.2;
  });
  if(!near||near.h<2.1||(!host&&f.blockOnly))continue;
  if(!host)spans.push({...f,w:f.w+.08,h:near.h});
  add.push({...f,o:'window',...frameStyle(f)});
 }
 if(!add.length&&!resize.size)return keep;
 const revised=extra.map((e,i)=>{
  const f=resize.get(i+1);
  return f?{...e,x:f.x,y:f.y,p:{...e.p,w:f.w}}:e;
 });
 const plus=piecesOf({walls:knit(spans).walls,openings:add,glass:[],cols:[]},Math.max(...walls.map(w=>w.h)));
 const next=build({...spec,extra:[...revised,...plus]}),all=placedOpenings(next);
 // Nada suelto, desplazado ni superpuesto. Si el armado altera otro vano
 // se deja la propuesta pendiente y se conserva íntegro el modelo anterior.
 if(all.length<old.length+add.length||
    !old.every(o=>all.some(q=>q.own===o.own&&q.o===o.o&&q.z===o.z&&matches(resize.get(o.own)||o,q)))||
    !add.every(f=>all.some(q=>q.own>extra.length&&q.o==='window'&&Math.abs(q.z)<.05&&matches(f,q))))return keep;
 return {extra:next.spec.extra,n:add.length+resize.size,restored:add.length,resized:resize.size,issues:windowIssues(frames,all.filter(o=>Math.abs(o.z)<.05)),checked:frames.length};
}
