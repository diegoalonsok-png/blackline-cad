/* Read-only audit for explicit Blackline architecture plans in metres.
 * It does not infer rooms from raw CAD lines or certify building regulations. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BlacklinePlanAuditor=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const EPS=1e-7;
 const rect=r=>Array.isArray(r)&&r.length===4&&r.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6)&&r[2]>EPS&&r[3]>EPS;
 const overlap=(a,b)=>Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0])>EPS&&Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1])>EPS;
 const inside=(a,b)=>a[0]>=b[0]-EPS&&a[1]>=b[1]-EPS&&a[0]+a[2]<=b[0]+b[2]+EPS&&a[1]+a[3]<=b[1]+b[3]+EPS;
 function audit(plan,requirements={}){
  if(plan?.units!=='m'||!Array.isArray(plan.rooms)||!Array.isArray(plan.blocks)||!Array.isArray(plan.connections)||plan.rooms.length>500||plan.blocks.length>3000||plan.connections.length>5000)throw Error('Se requiere un modelo arquitectónico explícito en metros dentro de los límites de auditoría.');
  if(plan.variants?.length>1)throw Error('Auditar cada variante por separado.');
  const issues=[],rooms=new Map(),counts=Object.create(null),graph=new Map();
  const add=(code,ids,detail,severity='error')=>issues.push({code,ids,detail,severity});
  for(const r of plan.rooms){
   if(!r||typeof r.id!=='string'||!r.id||typeof r.kind!=='string'||!rect(r.clearBounds)){add('invalid-room',[r?.id],'Ambiente sin geometría rectangular válida.');continue}
   if(rooms.has(r.id)){add('duplicate-room-id',[r.id],'Identificador repetido.');continue}
   rooms.set(r.id,r);graph.set(r.id,new Set());counts[r.kind]=(counts[r.kind]||0)+1;
  }
  const valid=[...rooms.values()];
  for(let i=0;i<valid.length;i++)for(let j=i+1;j<valid.length;j++)if(overlap(valid[i].clearBounds,valid[j].clearBounds))add('room-overlap',[valid[i].id,valid[j].id],'Intersección de superficies útiles.');
  const blocks=plan.blocks.filter((b,i)=>{if(!rect(b?.envelope)){add('unknown-block-envelope',[i],'Sin envolvente verificable.','warning');return false}return true});
  for(const b of blocks)if(!valid.some(r=>inside(b.envelope,r.clearBounds)))add('block-outside-room',[plan.blocks.indexOf(b)],'Bloque fuera de los límites útiles de un ambiente.');
  for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++)if(overlap(blocks[i].envelope,blocks[j].envelope))add('block-overlap',[plan.blocks.indexOf(blocks[i]),plan.blocks.indexOf(blocks[j])],'Envolventes de bloques superpuestas; revisar alturas y uso.','warning');
  const walls=new Map((Array.isArray(plan.walls)?plan.walls:[]).filter(w=>w&&typeof w.id==='string').map(w=>[w.id,w]));
  const doors=new Set((Array.isArray(plan.openings)?plan.openings:[]).filter(o=>o&&o.kind==='swing-door'&&walls.has(o.host)&&Number.isFinite(o.width)&&o.width>0&&Number.isFinite(o.offset)).map(o=>o.host));
  for(const c of plan.connections){
   if(!c||!rooms.has(c.from)||!rooms.has(c.to)||c.from===c.to){add('invalid-connection',[c?.from,c?.to],'Conexión sin dos ambientes válidos.');continue}
   if(!c.via||!doors.has(c.via)){add('unverified-connection',[c.from,c.to],'Conexión declarada sin puerta anfitriona verificable.','warning');continue}
   graph.get(c.from).add(c.to);graph.get(c.to).add(c.from);
  }
  if(requirements.entryRoom!==undefined){
   if(!rooms.has(requirements.entryRoom))add('unknown-entry',[requirements.entryRoom],'Acceso indicado no identificado.');
   else{const visited=new Set([requirements.entryRoom]),queue=[requirements.entryRoom];for(let i=0;i<queue.length;i++)for(const id of graph.get(queue[i]))if(!visited.has(id)){visited.add(id);queue.push(id)}
    for(const id of rooms.keys())if(!visited.has(id))add('unverified-access',[id],'No se verifica recorrido desde el ambiente de acceso.','warning');
   }
  }
  for(const [kind,n] of Object.entries(requirements.counts||{})){
   if(!Number.isInteger(n)||n<0||n>500)throw Error('Cantidad requerida inválida.');
   if((counts[kind]||0)!==n)add('room-count-mismatch',[kind],'Solicitados '+n+'; encontrados '+(counts[kind]||0)+'.');
  }
  const netArea=valid.reduce((n,r)=>n+r.clearBounds[2]*r.clearBounds[3],0);
  const circulationArea=valid.filter(r=>r.kind==='circulation').reduce((n,r)=>n+r.clearBounds[2]*r.clearBounds[3],0);
  return {status:issues.some(i=>i.severity==='error')?'issues-found':issues.length?'review-required':'no-detected-issues',issues,metrics:{roomCount:valid.length,counts:{...counts},netArea,circulationArea,circulationRatio:netArea?circulationArea/netArea:null},limitations:['Rectangular clear bounds only; areas are summed, not unioned.','Block envelopes do not establish real three-dimensional collision.','Connection metadata does not prove a traversable path, wall geometry, accessibility, lighting, ventilation or regulatory compliance.','No raw CAD recognition; no modification of the plan.']};
 }
 return Object.freeze({audit});
});
