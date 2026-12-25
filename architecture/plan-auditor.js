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

 // Design heuristics: separate from basic geometry and regulatory compliance.
 function auditDesign(plan,options={}){
  audit(plan);
  const rooms=plan.rooms.filter(r=>rect(r.clearBounds)),beds=rooms.filter(r=>r.kind==='bedroom'),baths=rooms.filter(r=>r.kind==='bathroom'),area=r=>r.clearBounds[2]*r.clearBounds[3];
  const gap=options.maxWallGap??.22,minEdge=options.minSharedEdge??.6;
  if(!Number.isFinite(gap)||gap<0||gap>.6||!Number.isFinite(minEdge)||minEdge<=0)throw Error('Invalid design tolerance');
  const issues=[],add=(code,ids,detail,severity='warning')=>issues.push({code,ids,detail,severity});
  const shared=(a,b)=>{const [x,y,w,d]=a.clearBounds,[X,Y,W,D]=b.clearBounds;
   return ((Math.abs(x+w-X)<=gap||Math.abs(X+W-x)<=gap)&&Math.min(y+d,Y+D)-Math.max(y,Y)>=minEdge)||
    ((Math.abs(y+d-Y)<=gap||Math.abs(Y+D-y)<=gap)&&Math.min(x+w,X+W)-Math.max(x,X)>=minEdge);
  };
  const roomMap=new Map(rooms.map(r=>[r.id,r])),walls=new Map((plan.walls||[]).map(w=>[w.id,w]));
  const openings=(plan.openings||[]).flatMap(o=>{
   const w=walls.get(o.host);if(!w||!Array.isArray(w.a)||!Array.isArray(w.b)||!Number.isFinite(o.offset)||!Number.isFinite(o.width)||o.width<=0)return [];
   const dx=w.b[0]-w.a[0],dy=w.b[1]-w.a[1],l=Math.hypot(dx,dy);if(!Number.isFinite(l)||l<=EPS||o.offset-o.width/2< -EPS||o.offset+o.width/2>l+EPS)return [];
   return [{o,w,x:w.a[0]+dx*o.offset/l,y:w.a[1]+dy*o.offset/l,half:(w.thickness||.15)/2+.025,h:Math.abs(dy)<EPS,v:Math.abs(dx)<EPS}];
  });
  const touches=(r,a)=>{
   const [x,y,w,d]=r.clearBounds;
   return a.h&&a.x>=x-EPS&&a.x<=x+w+EPS&&(Math.abs(a.y-y)<=a.half||Math.abs(a.y-y-d)<=a.half)||
   a.v&&a.y>=y-EPS&&a.y<=y+d+EPS&&(Math.abs(a.x-x)<=a.half||Math.abs(a.x-x-w)<=a.half);
  };
  const access=new Map(rooms.map(r=>[r.id,[]]));
  for(const a of openings.filter(x=>x.o.kind==='swing-door'))for(const r of rooms.filter(r=>touches(r,a)))access.get(r.id).push(a);
  const wet=rooms.filter(r=>['bathroom','kitchen','laundry'].includes(r.kind)||['living','dining'].includes(r.kind)&&plan.blocks.some(b=>['sink','range'].includes(b.role)&&rect(b.envelope)&&inside(b.envelope,r.clearBounds)));
  const wetLinks=[];for(let i=0;i<wet.length;i++)for(let j=i+1;j<wet.length;j++)if(shared(wet[i],wet[j]))wetLinks.push([wet[i].id,wet[j].id]);
  if(wet.length>1)for(const r of wet)if(!wetLinks.some(l=>l.includes(r.id)))add('isolated-wet-room',[r.id],'Considerar agrupar instalaciones con otro núcleo húmedo.');
  const suites=[];
  for(const b of baths){
   const linked=(plan.connections||[]).filter(c=>c.from===b.id||c.to===b.id);
   const privateLinks=linked.filter(c=>c.private===true);
   for(const c of privateLinks){const other=roomMap.get(c.from===b.id?c.to:c.from);
    if(!other||other.kind!=='bedroom'||!access.get(b.id).some(a=>a.o.host===c.via&&touches(other,a)))add('unverified-suite',[b.id,other?.id],'Suite sin puerta directa verificada al dormitorio.','error');
    else{ suites.push({bedroom:other.id,bathroom:b.id});if(area(b)>area(other))add('bath-larger-than-bedroom',[b.id,other.id],'Baño privado mayor que su dormitorio; revisar proporción.');}
   }
   if(!privateLinks.length&&beds.length&&area(b)>beds.map(area).sort((a,b)=>a-b)[Math.floor((beds.length-1)/2)])add('bath-larger-than-typical-bedroom',[b.id],'Baño común mayor que el dormitorio típico; revisar proporción.');
   if(privateLinks.length&&linked.some(c=>c.private!==true))add('suite-shared-access',[b.id],'Baño privado con acceso común declarado.','error');
   if(privateLinks.length&&access.get(b.id).some(a=>!privateLinks.some(c=>c.via===a.o.host)))add('suite-extra-door',[b.id],'Baño privado con otra puerta; revisar privacidad.','error');
   if(!privateLinks.length&&linked.length&&linked.every(c=>roomMap.get(c.from===b.id?c.to:c.from)?.kind==='bedroom'))add('shared-bath-through-bedroom',[b.id],'Baño común accesible únicamente a través de dormitorios.','error');
  }
  const windowKinds=new Set(['framed-window','window']);
  const exteriorWindow=r=>openings.some(a=>windowKinds.has(a.o.kind)&&touches(r,a)&&!rooms.some(s=>s.id!==r.id&&touches(s,a)));
  const enclosed=rooms.filter(r=>!['circulation','courtyard','terrace','gallery'].includes(r.kind));
  for(const r of enclosed){
   if(!access.get(r.id).length)add('room-without-door',[r.id],'No se verifica puerta en el perímetro del ambiente.','error');
   if(!exteriorWindow(r))add('room-without-exterior-window',[r.id],'Sin ventana exterior verificable; revisar iluminación/ventilación y excepciones permitidas.');
  }
  const groups=new Map();for(const r of beds){const [x,y,w,d]=r.clearBounds,k=[w,d].map(a=>a.toFixed(3)).join('x');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
  const tandem=[];for(const list of groups.values()){
   const visited=new Set();for(const r of list){if(visited.has(r.id))continue;const cluster=[r];visited.add(r.id);
    for(let i=0;i<cluster.length;i++)for(const s of list){const a=cluster[i].clearBounds,b=s.clearBounds;
     if(!visited.has(s.id)&&shared(cluster[i],s)&&(Math.abs(a[0]-b[0])<EPS||Math.abs(a[1]-b[1])<EPS)){visited.add(s.id);cluster.push(s);}}
    if(cluster.length>1)tandem.push(cluster.map(r=>r.id));
   }
  }
  return {issues,metrics:{wetRooms:wet.length,wetLinks,isolatedWetRooms:wet.filter(r=>!wetLinks.some(l=>l.includes(r.id))).length,suites,tandem,enclosedRooms:enclosed.length,roomsWithDoor:enclosed.filter(r=>access.get(r.id).length).length,roomsWithExteriorWindow:enclosed.filter(exteriorWindow).length},limitations:['Shared edges approximate wet-core adjacency, not pipe routing.','Opening checks use host wall and rectangular boundaries; daylight, ventilation performance and building code not verified.','Tandem is a project-specific label for aligned repeated rooms.','Internal bathrooms, storage and similar rooms may have permitted mechanical ventilation or other exceptions.']};
 }
 return Object.freeze({audit,auditDesign});
});
