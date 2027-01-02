/* CAD2D · Órdenes 2D adicionales con la lógica habitual de un CAD de escritorio (Nov 2026).
 * Implementación propia; los nombres de comandos son términos genéricos de dibujo.
 * Capas: CAPAISO/LAYISO, CAPAUNISO/LAYUNISO, CAPADES/LAYOFF, CAPAACT/LAYON, CAPABLOQ/LAYLCK,
 *        CAPADESBLOQ/LAYULK, CAPAACTUAL/LAYMCUR, CAPACAMBIAR/LAYMCH, CAPAFUSION/LAYMRG, CAPABORRAR/LAYDEL, PORCAPA/SETBYLAYER
 * Cotas: ACOCONT/DIMCONTINUE, ACOLINEABASE/DIMBASELINE, ACOARCO/DIMARC, ESPACIOCOTA/DIMSPACE, QLEADER/MLD
 * Texto: ESCALATEXTO/SCALETEXT
 * Dibujo: SPLINE, ARANDELA/DONUT, MARCACENTRO/CENTERMARK, LINEACENTRO/CENTERLINE, MATRIZCAMINO/ARRAYPATH
 * Vista/consulta: ZOOMOBJETO/ZO, CALC/CAL, BUSCAR/FIND, ESTADO/STATUS, AUDITAR/AUDIT
 * Shift + clic derecho: menú de referencias a objetos (OSNAP).
 */
(function(){
'use strict';
const CORE=window.CAD2D_CORE,EXT=window.CAD2D_EXTENSIONS;if(!CORE||!EXT)return;
const P=(x,y)=>({x,y}),S=()=>CORE.state,$=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f=()=>1000/CORE.U[S().unit];
const ask=(label,def='')=>{const r=window.prompt(label,def);return r===null?null:r.trim()};
const num=r=>Number(String(r).replace(',','.'));
const sel=()=>{const st=S();return st.entities.filter(e=>st.selected.includes(e.id)&&!e.cadHidden)};
const unlocked=list=>list.filter(e=>!CORE.layerFor(e).locked);
const layerById=id=>S().layers.find(l=>l.id===id);
const layerByName=name=>S().layers.find(l=>l.name.toUpperCase()===String(name||'').trim().toUpperCase());
function add(e){const st=S(),o={...e,id:CORE.nextId()};if(!o.layer)o.layer=st.layerId;st.entities.push(o);return o}
function hint(t){const h=$('statusHint');if(h)h.textContent=t}
const C={};const reg=(names,fn)=>{for(const n of names)C[n]=fn};

/* ---------- Selector de puntos / objetos (independiente) ---------- */
const pk={on:false,mode:'points',pts:[],need:0,label:'',done:null,mouse:null,preview:null};
function pick(opts){Object.assign(pk,{on:true,pts:[],mouse:null,preview:null,need:1,mode:'points',...opts});CORE.setTool('select');hint(pk.label+' · Esc cancela');CORE.toast(pk.label)}
function endPick(){const id=pk.pointerId;pk.on=false;pk.pts=[];pk.pointerId=null;pk.lastScreen=null;if(id!=null&&CORE.canvas.hasPointerCapture?.(id))CORE.canvas.releasePointerCapture(id);CORE.schedule()}
CORE.canvas.addEventListener('pointerdown',ev=>{
 if(!pk.on||ev.button!==0)return;ev.preventDefault();ev.stopImmediatePropagation();
 const w=CORE.world(P(ev.offsetX,ev.offsetY));
 if(pk.mode==='sketch'){if(pk.pointerId!=null)return;pk.pointerId=ev.pointerId;pk.pts=[w];pk.lastScreen=P(ev.offsetX,ev.offsetY);CORE.canvas.setPointerCapture?.(ev.pointerId);CORE.schedule();return}
 if(pk.mode==='object'){const e=CORE.pick(w);if(!e)return CORE.toast('No hay objeto en ese punto');const done=pk.done;endPick();done(e,w);return}
 pk.pts.push(CORE.snapPoint(w));
 if(pk.mode==='multi'){hint(pk.label+' · '+pk.pts.length+' punto(s) · Enter termina');CORE.schedule();return}
 if(pk.pts.length>=pk.need){const pts=pk.pts.slice(),done=pk.done;if(pk.mode==='repeat'){pk.pts=[]}else endPick();done(pts)}
 CORE.schedule();
},true);
CORE.canvas.addEventListener('pointermove',ev=>{if(!pk.on)return;if(pk.mode==='sketch'){if(pk.pointerId!==ev.pointerId)return;ev.preventDefault();ev.stopImmediatePropagation();const q=P(ev.offsetX,ev.offsetY);if(pk.pts.length<4095&&Math.hypot(q.x-pk.lastScreen.x,q.y-pk.lastScreen.y)>=3){pk.pts.push(CORE.world(q));pk.lastScreen=q}pk.mouse=CORE.world(q);CORE.schedule();return}pk.mouse=CORE.snapPoint(CORE.world(P(ev.offsetX,ev.offsetY)));CORE.schedule()},true);
CORE.canvas.addEventListener('pointerup',ev=>{if(!pk.on||pk.mode!=='sketch'||pk.pointerId!==ev.pointerId)return;ev.preventDefault();ev.stopImmediatePropagation();const pts=[...pk.pts,CORE.world(P(ev.offsetX,ev.offsetY))],done=pk.done;endPick();done(pts)},true);
for(const name of ['pointercancel','lostpointercapture'])CORE.canvas.addEventListener(name,ev=>{if(pk.on&&pk.mode==='sketch'&&pk.pointerId===ev.pointerId)endPick()},true);
document.addEventListener('keydown',ev=>{
 if(!pk.on)return;
 if(ev.key==='Escape'){endPick();CORE.toast('Comando cancelado')}
 else if(ev.key==='Enter'&&!['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)){ev.preventDefault();ev.stopImmediatePropagation();const done=pk.done,pts=pk.pts.slice(),mode=pk.mode;endPick();if(mode==='multi'&&done)done(pts,true)}
},true);
EXT.overlays.push(ctx=>{
 if(!pk.on||!pk.mouse)return;
 ctx.setLineDash([5,4]);ctx.strokeStyle='#ffce78';ctx.lineWidth=1.2;
 if(pk.preview){const pts=pk.preview(pk.pts,pk.mouse);if(pts&&pts.length>1){ctx.beginPath();pts.forEach((p,i)=>{const s=CORE.screen(p);i?ctx.lineTo(s.x,s.y):ctx.moveTo(s.x,s.y)});ctx.stroke()}return}
 if(!pk.pts.length)return;const a=CORE.screen(pk.pts.at(-1)),b=CORE.screen(pk.mouse);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
});

/* ---------- CAPAS ---------- */
let layIsoBackup=null;
function layersOfSelection(){const ids=new Set(sel().map(e=>e.layer));return S().layers.filter(l=>ids.has(l.id))}
reg(['LAYISO','CAPAISO','AISLARCAPA'],()=>{
 const keep=layersOfSelection();if(!keep.length)return CORE.toast('CAPAISO: seleccioná objetos de las capas a aislar');
 const st=S();layIsoBackup=st.layers.map(l=>({id:l.id,visible:l.visible,locked:l.locked}));
 for(const l of st.layers)if(!keep.includes(l))l.visible=false;
 if(!keep.some(l=>l.id===st.layerId))st.layerId=keep[0].id;
 st.selected=[];CORE.updateAll();CORE.toast('Capas aisladas: '+keep.map(l=>l.name).join(', ')+' · CAPAUNISO restaura');
});
reg(['LAYUNISO','CAPAUNISO','RESTAURARCAPAS'],()=>{
 if(!layIsoBackup)return CORE.toast('CAPAUNISO: no hay aislamiento de capas activo');
 for(const b of layIsoBackup){const l=layerById(b.id);if(l){l.visible=b.visible;l.locked=b.locked}}
 layIsoBackup=null;CORE.updateAll();CORE.toast('Estado de capas restaurado');
});
reg(['LAYOFF','CAPADES','DESACTIVARCAPA','LAYFRZ','CAPACONG','INUTILIZARCAPA'],()=>{
 const ls=layersOfSelection();if(!ls.length)return pick({mode:'object',label:'CAPADES · elegí un objeto de la capa a desactivar',done:e=>{offLayers([layerById(e.layer)])}});
 offLayers(ls);
});
function offLayers(ls){const st=S();for(const l of ls)l.visible=false;if(ls.some(l=>l.id===st.layerId)){const other=st.layers.find(l=>l.visible);if(other)st.layerId=other.id}st.selected=[];CORE.updateAll();CORE.toast('Capa(s) desactivada(s): '+ls.map(l=>l.name).join(', ')+' · CAPAACT las enciende')}
reg(['LAYON','CAPAACT','ACTIVARCAPAS','LAYTHW','CAPADESCONG'],()=>{for(const l of S().layers)l.visible=true;CORE.updateAll();CORE.toast('Todas las capas visibles')});
reg(['LAYLCK','CAPABLOQ','BLOQUEARCAPA'],()=>{
 const run=ls=>{for(const l of ls)l.locked=true;S().selected=[];CORE.updateAll();CORE.toast('Capa(s) bloqueada(s): '+ls.map(l=>l.name).join(', '))};
 const ls=layersOfSelection();if(ls.length)return run(ls);pick({mode:'object',label:'CAPABLOQ · elegí un objeto de la capa a bloquear',done:e=>run([layerById(e.layer)])});
});
reg(['LAYULK','CAPADESBLOQ','DESBLOQUEARCAPA'],()=>{
 const name=ask('CAPADESBLOQ · nombre de capa a desbloquear (* = todas)\nBloqueadas: '+S().layers.filter(l=>l.locked).map(l=>l.name).join(', '),'*');if(name===null)return;
 const ls=name==='*'?S().layers:[layerByName(name)].filter(Boolean);if(!ls.length)return CORE.toast('Capa inexistente');
 for(const l of ls)l.locked=false;CORE.updateAll();CORE.toast('Desbloqueada(s): '+ls.map(l=>l.name).join(', '));
});
reg(['LAYMCUR','CAPAACTUAL','CAPAOBJ'],()=>{
 const run=e=>{const l=layerById(e.layer);if(!l)return;S().layerId=l.id;CORE.updateAll();CORE.toast('Capa actual: '+l.name)};
 const s=sel();if(s.length)return run(s[0]);pick({mode:'object',label:'CAPAACTUAL · elegí un objeto',done:run});
});
reg(['LAYMCH','CAPACAMBIAR','IGUALARCAPA'],()=>{
 const s=unlocked(sel());if(!s.length)return CORE.toast('CAPACAMBIAR: seleccioná los objetos a mover de capa');
 pick({mode:'object',label:'CAPACAMBIAR · elegí un objeto de la capa destino',done:t=>{CORE.saveHistory();for(const e of s)e.layer=t.layer;CORE.updateAll();CORE.toast(s.length+' objeto(s) → capa '+layerById(t.layer)?.name)}});
});
reg(['LAYMRG','CAPAFUSION','FUSIONARCAPAS'],()=>{
 const names=S().layers.map(l=>l.name).join(', ');
 const a=layerByName(ask('CAPAFUSION · capa a fusionar (desaparece)\nCapas: '+names));if(!a)return CORE.toast('Capa de origen inexistente');
 const b=layerByName(ask('CAPAFUSION · capa destino','0'));if(!b||b===a)return CORE.toast('Capa destino inválida');
 if(a.id==='0')return CORE.toast('La capa 0 no se puede fusionar');
 const st=S();CORE.saveHistory();let n=0;for(const e of st.entities)if(e.layer===a.id){e.layer=b.id;n++}
 if(st.layerId===a.id)st.layerId=b.id;st.layers.splice(st.layers.indexOf(a),1);CORE.updateAll();CORE.toast('Capa '+a.name+' fusionada en '+b.name+' · '+n+' objeto(s)');
});
reg(['LAYDEL','CAPABORRAR','BORRARCAPA'],()=>{
 const a=layerByName(ask('CAPABORRAR · capa a eliminar con TODOS sus objetos\nCapas: '+S().layers.map(l=>l.name).join(', ')));if(!a)return CORE.toast('Capa inexistente');
 if(a.id==='0')return CORE.toast('La capa 0 no se puede borrar');
 const st=S(),n=st.entities.filter(e=>e.layer===a.id).length;
 if(!window.confirm('Se eliminará la capa '+a.name+' y '+n+' objeto(s). Ctrl+Z deshace. ¿Continuar?'))return;
 CORE.saveHistory();st.entities=st.entities.filter(e=>e.layer!==a.id);if(st.layerId===a.id)st.layerId='0';st.layers.splice(st.layers.indexOf(a),1);
 st.selected=[];CORE.updateAll();CORE.toast('Capa '+a.name+' eliminada');
});
reg(['SETBYLAYER','PORCAPA'],()=>{
 const s=unlocked(sel());if(!s.length)return CORE.toast('PORCAPA: seleccioná objetos');
 CORE.saveHistory();for(const e of s){delete e.color;delete e.linetype}CORE.updateAll();CORE.toast('Color y tipo de línea por capa en '+s.length+' objeto(s)');
});

/* ---------- COTAS CONTINUAS Y DE LÍNEA BASE ---------- */
const LINEAR=new Set(['aligned','horizontal','vertical']);
function lastLinearDim(){
 const st=S(),s=sel().filter(e=>e.type==='dimension'&&LINEAR.has(e.mode));
 if(s.length)return s.at(-1);
 for(let i=st.entities.length-1;i>=0;i--){const e=st.entities[i];if(e.type==='dimension'&&LINEAR.has(e.mode)&&!e.cadHidden)return e}
 return null;
}
function dimFrom(base,a,b,offsetExtra=0){
 const o={type:'dimension',a:{...a},b:{...b},mode:base.mode,style:JSON.parse(JSON.stringify(base.style||{})),dimStyleName:base.dimStyleName||'',layer:base.layer};
 if(base.label!==undefined)o.label='';
 if(base.mode==='horizontal'){const sg=Math.sign(base.p.y-base.a.y)||1;o.p=P(b.x,base.p.y+sg*offsetExtra)}
 else if(base.mode==='vertical'){const sg=Math.sign(base.p.x-base.a.x)||1;o.p=P(base.p.x+sg*offsetExtra,b.y)}
 else{
  const dx=base.b.x-base.a.x,dy=base.b.y-base.a.y,L=Math.hypot(dx,dy)||1,n=P(-dy/L,dx/L);
  const off=(base.p.x-base.a.x)*n.x+(base.p.y-base.a.y)*n.y,sg=Math.sign(off)||1;
  o.p=P(b.x+n.x*(off+sg*offsetExtra),b.y+n.y*(off+sg*offsetExtra));
 }
 return o;
}
function dimSeries(kind){
 let base=lastLinearDim();if(!base)return CORE.toast(kind+': primero dibujá una cota alineada, horizontal o vertical');
 const step=Math.max(Number(base.style?.textHeight||base.style?.height||0)*3,.35*f());
 pick({mode:'repeat',need:1,label:(kind==='ACOCONT'?'ACOCONT · siguiente origen de línea de referencia':'ACOLINEABASE · siguiente punto')+' · Enter termina',
  done:([q])=>{
   CORE.saveHistory();
   const d=kind==='ACOCONT'?dimFrom(base,base.b,q,0):dimFrom(base,base.a,q,step);
   base=add(d);CORE.updateAll();
  }});
}
reg(['DIMCONTINUE','DCO','ACOCONT','COTACONTINUA'],()=>dimSeries('ACOCONT'));
reg(['DIMBASELINE','DBA','ACOLINEABASE','COTABASE'],()=>dimSeries('ACOLINEABASE'));


/* ---------- COTAS AUTOMÁTICAS DE SELECCIÓN ---------- */
// Pure geometry: drawing units in, native editable DIMENSION entities out.
// Explicit room contours or verified wall faces only; never infer rooms from furniture.
function autoDimMode(raw){
 const q=String(raw||'').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\s_-]+/g,'');
 if(/^(?:DIMEXT|COTASEXT|COTASEXTERIORES|DIMENSIONEXTERIOR|EXTERIORDIMENSIONS)$/.test(q))return 'exterior';
 if(/^(?:DIMINT|COTASINT|COTASINTERIORES|COTAINTERIOR|COTARINTERIOR|DIMENSIONINTERIOR|DIMENSIONESINTERIORES|INTERIORDIMENSIONS)$/.test(q))return 'interior';
 if(/^(?:DIMAUTO|AUTODIM|AUTODIMENSION|COTAAUTO|COTAS|COTAR|ACOTAR|DIMENSION|DIMENSIONS|DIMENCION|COTASAMBAS|COTASCOMPLETAS|COTASAUTOMATICAS|COTARPLANTA|COTARSELECCION)$/.test(q))return 'both';
 return null;
}
function autoDimGeometry(rows,k,mode,opts={}){
 if(!Number.isFinite(k)||k<=0||!['exterior','interior','both'].includes(mode))throw Error('Unidades o modo inválidos.');
 if(!Array.isArray(rows)||rows.length>12000)throw Error('Selección demasiado grande.');
 const eps=.002*k,min=1*k,step=Math.max(.35*k,Number(opts.textHeight||0)*3),result=[],segments=[],contours=[],all=[],walls=[],doors=[];
 const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 const box=pts=>({minX:Math.min(...pts.map(p=>p.x)),maxX:Math.max(...pts.map(p=>p.x)),minY:Math.min(...pts.map(p=>p.y)),maxY:Math.max(...pts.map(p=>p.y))});
 const valid=b=>b&&[b.minX,b.maxX,b.minY,b.maxY].every(Number.isFinite)&&b.maxX-b.minX>eps&&b.maxY-b.minY>eps;
 const corners=b=>[P(b.minX,b.minY),P(b.maxX,b.minY),P(b.maxX,b.maxY),P(b.minX,b.maxY)];
 const addSeg=(a,b)=>{if(!point(a)||!point(b))return;if(Math.abs(a.y-b.y)<=eps&&Math.abs(a.x-b.x)>eps)segments.push({h:true,c:(a.y+b.y)/2,lo:Math.min(a.x,b.x),hi:Math.max(a.x,b.x)});else if(Math.abs(a.x-b.x)<=eps&&Math.abs(a.y-b.y)>eps)segments.push({h:false,c:(a.x+b.x)/2,lo:Math.min(a.y,b.y),hi:Math.max(a.y,b.y)});};
 const isRect=pts=>pts.length===4&&pts.every((p,i)=>{const q=pts[(i+1)%4];return (Math.abs(p.x-q.x)<=eps)!==(Math.abs(p.y-q.y)<=eps)})&&valid(box(pts))&&new Set(pts.map(p=>Math.round(p.x/eps)+','+Math.round(p.y/eps))).size===4;
 for(const row of rows){
  const e=row.entity||row,b=row.bounds,layer=String(row.layerName||'').toUpperCase();
  if(e.cadHidden||['dimension','text','mtext','hatch','point','leader'].includes(e.type))continue;
  const isWall=!!e.wall2d||/(?:^|[^A-Z])(?:WALLS?|MUROS?|PAREDES?|TABIQ(?:UE|UES)?|MURS?)(?:[^A-Z]|$)/.test(layer);
  const isRoom=/(?:^|[^A-Z])(?:ROOMS?|AMBIENTES?|ESPACIOS?|SPACES?)(?:[^A-Z]|$)/.test(layer);
  if(/(?:^|[^A-Z])(?:DOORS?|PUERTAS?)(?:[^A-Z]|$)/.test(layer)&&e.type==='blockRef'&&valid(b))doors.push(b);
  const skip=/(?:FURNITURE|FIXTURES|MOBILIARIO|MUEBLES|SANITARIOS|ABERTURAS|OPENINGS|DOORS|WINDOWS|PUERTAS|VENTANAS|COTAS|DIMENSION)/.test(layer);
  if(skip&&!isWall&&!isRoom)continue;
  let pts=e.type==='rect'&&valid(b)?corners(b):e.type==='polyline'&&e.closed&&Array.isArray(e.pts)&&!e.splineFit&&!e.bulge&&!e.bulges?.some(v=>v!==0)&&e.pts.every(p=>point(p)&&!p.bulge)?e.pts.slice():null;
  if(pts&&pts.length>4&&Math.hypot(pts[0].x-pts.at(-1).x,pts[0].y-pts.at(-1).y)<=eps)pts.pop();
  if(e.type==='line'&&point(e.a)&&point(e.b)){all.push(e.a,e.b);if(isWall){walls.push(e.a,e.b);addSeg(e.a,e.b)}}
  else if(pts&&pts.length>=3){all.push(...pts);if(isWall){walls.push(...pts);pts.forEach((p,i)=>addSeg(p,pts[(i+1)%pts.length]))}if(isRoom){if(isRect(pts))contours.push(box(pts));else pts.forEach((p,i)=>addSeg(p,pts[(i+1)%pts.length]));}}
  else if(e.type==='polyline'&&isWall&&Array.isArray(e.pts)&&!e.splineFit&&!e.bulge&&!e.bulges?.some(v=>v!==0)&&e.pts.every(p=>point(p)&&!p.bulge)){all.push(...e.pts);walls.push(...e.pts);for(let i=1;i<e.pts.length;i++)addSeg(e.pts[i-1],e.pts[i]);}
  else if(e.type==='blockRef'&&valid(b)){all.push(...corners(b));if(isWall)walls.push(...corners(b));}
 }
 const source=walls.length?walls:all;
 if(!source.length)throw Error('Seleccioná muros, un perímetro o una planta CAD.');
 const outer=box(source);
 if(!valid(outer))throw Error('La selección no tiene una envolvente 2D válida.');
 const make=(a,b,p,mode,kind)=>({type:'dimension',a,b,p,mode,autoDimensionKind:kind});
 if(mode!=='interior'){
  const {minX:x,maxX:X,minY:y,maxY:Y}=outer;
  result.push(make(P(x,y),P(X,y),P((x+X)/2,y-step*2),'horizontal','exterior'),make(P(x,y),P(x,Y),P(x-step*2,(y+Y)/2),'vertical','exterior'));
 }
 // Merge collinear wall coverage, allowing no fabricated door gaps in untagged DWG.
 const axes=h=>{
  const list=segments.filter(s=>s.h===h).sort((a,b)=>a.c-b.c),groups=[];
  for(const s of list){let g=groups.at(-1);if(!g||Math.abs(g.c-s.c)>eps){g={c:s.c,r:[]};groups.push(g)}g.r.push([s.lo,s.hi]);}
  for(const g of groups){g.r.sort((a,b)=>a[0]-b[0]);const merged=[];for(const r of g.r){const a=merged.at(-1);if(a&&r[0]<=a[1]+eps)a[1]=Math.max(a[1],r[1]);else merged.push(r.slice())}g.r=merged}
  return groups;
 };
 const H=axes(true),V=axes(false);
 const covers=(g,lo,hi)=>g&&g.r.some(r=>r[0]<=lo+eps&&r[1]>=hi-eps);
 const support=(g,lo,hi)=>g?g.r.reduce((n,r)=>n+Math.max(0,Math.min(hi,r[1])-Math.max(lo,r[0])),0)/(hi-lo):0;
 const near=(groups,v)=>groups.find(g=>Math.abs(g.c-v)<=eps);
 // A single interrupted wall face is allowed only when a selected door block
 // overlaps the one interior gap. Both jamb-side fragments must be present.
 const doorGap=(g,lo,hi,h)=>{
  if(!g||support(g,lo,hi)<.40)return false;
  const r=g.r.filter(a=>a[1]>lo+eps&&a[0]<hi-eps);
  if(r.length!==2||r[0][0]>lo+eps||r[1][1]<hi-eps)return false;
  const a=r[0][1],b=r[1][0],w=b-a;
  if(w<.45*k||w>1.3*k)return false;
  return doors.some(d=>{
   const along=h?[d.minX,d.maxX]:[d.minY,d.maxY],across=h?[d.minY,d.maxY]:[d.minX,d.maxX];
   return across[0]<=g.c+.12*k&&across[1]>=g.c-.12*k&&along[0]<=a+.12*k&&along[1]>=b-.12*k;
  });
 };
 const side=(g,lo,hi,h)=>covers(g,lo,hi)?2:doorGap(g,lo,hi,h)?1:0;
 const rooms=[];
 const pushRoom=b=>{if(!valid(b)||b.maxX-b.minX<min||b.maxY-b.minY<min)return;if(rooms.some(r=>['minX','maxX','minY','maxY'].every(k=>Math.abs(r[k]-b[k])<=eps)))return;rooms.push(b)};
 if(mode!=='exterior'){
  for(const b of contours)pushRoom(b);
  // Stored ARQASSIST clear dimensions must still agree with current wall faces.
  for(const b of opts.rooms||[]){
   if(!valid(b))continue;const {minX:x,maxX:X,minY:y,maxY:Y}=b;
   if([support(near(H,y),x,X),support(near(H,Y),x,X),support(near(V,x),y,Y),support(near(V,X),y,Y)].every(v=>v>=.55))pushRoom(b);
  }
  // Find small, fully enclosed orthogonal cells from explicitly identified wall faces.
  // Limit work on imported plans; no assumptions about door gaps or unlabeled furniture.
  if(H.length<=45&&V.length<=45){
   const candidates=[];
   for(let i=0;i<V.length;i++)for(let j=i+1;j<V.length;j++){
    const x=V[i].c,X=V[j].c;if(X-x<min)continue;
    const hs=H.filter(g=>side(g,x,X,true));
    for(let a=0;a<hs.length;a++)for(let b=a+1;b<hs.length;b++){
     const y=hs[a].c,Y=hs[b].c;if(Y-y<min)continue;
     const sides=[side(hs[a],x,X,true),side(hs[b],x,X,true),side(V[i],y,Y,false),side(V[j],y,Y,false)];
     if(sides.some(v=>!v)||sides.filter(v=>v===1).length>1)continue;
     if(hs.slice(a+1,b).some(g=>covers(g,x,X))||V.slice(i+1,j).some(g=>covers(g,y,Y)))continue;
     candidates.push({minX:x,maxX:X,minY:y,maxY:Y});if(candidates.length>250)break;
    }
    if(candidates.length>250)break;
   }
   const area=b=>(b.maxX-b.minX)*(b.maxY-b.minY);
   const overlap=(a,b)=>Math.min(a.maxX,b.maxX)-Math.max(a.minX,b.minX)>eps&&Math.min(a.maxY,b.maxY)-Math.max(a.minY,b.minY)>eps;
   candidates.sort((a,b)=>area(a)-area(b));
   for(const b of candidates){if(rooms.length>=100)break;if(!rooms.some(r=>overlap(r,b)))pushRoom(b)}
  }
  for(const b of rooms){
   const {minX:x,maxX:X,minY:y,maxY:Y}=b,dy=Math.min(step,(Y-y)*.25),dx=Math.min(step,(X-x)*.25);
   result.push(make(P(x,y),P(X,y),P((x+X)/2,y+dy),'horizontal','interior'),make(P(x,y),P(x,Y),P(x+dx,(y+Y)/2),'vertical','interior'));
  }
 }

 // Orthogonal bounded-face fallback: flood connected free cells, never use
 // the bounding box of a concave room as its clear dimension.
 let extraRoomCount=0;
 if(mode!=='exterior'&&H.length>=2&&V.length>=2&&H.length<=100&&V.length<=100){
  const xs=[V[0].c-k,...V.map(g=>g.c),V.at(-1).c+k],ys=[H[0].c-k,...H.map(g=>g.c),H.at(-1).c+k];
  const nx=xs.length-1,ny=ys.length-1,seen=new Uint8Array(nx*ny);
  const closed=(g,lo,hi,h)=>{
   if(!g)return false;
   if(covers(g,lo,hi))return true;
   const r=g.r;
   let end=-Infinity;
   for(let i=0;i<r.length;i++){
    const [a,b]=r[i];
    if(a<=lo+eps&&b>=lo-eps)end=Math.max(end,b);
    else if(end>=lo-eps&&a>end+eps&&a-end>=.45*k&&a-end<=1.3*k&&doors.some(d=>{
      const along=h?[d.minX,d.maxX]:[d.minY,d.maxY],across=h?[d.minY,d.maxY]:[d.minX,d.maxX];
      return across[0]<=g.c+.12*k&&across[1]>=g.c-.12*k&&along[0]<=end+.12*k&&along[1]>=a-.12*k;
    }))end=b;
    if(end>=hi-eps)return true;
   }
   // A grid edge can lie entirely inside a verified door gap.
   for(let i=1;i<r.length;i++){
    const a=r[i-1][1],b=r[i][0];
    if(b-a<.45*k||b-a>1.3*k||lo<a-eps||hi>b+eps)continue;
    if(doors.some(d=>{const along=h?[d.minX,d.maxX]:[d.minY,d.maxY],across=h?[d.minY,d.maxY]:[d.minX,d.maxX];return across[0]<=g.c+.12*k&&across[1]>=g.c-.12*k&&along[0]<=a+.12*k&&along[1]>=b-.12*k;}))return true;
   }
   return false;
  };
  // Cache barriers, with door closures restricted to tagged door blocks.
  const vb=Array.from({length:nx-1},(_,x)=>Array.from({length:ny},(_,y)=>closed(V[x],ys[y],ys[y+1],false)));
  const hb=Array.from({length:ny-1},(_,y)=>Array.from({length:nx},(_,x)=>closed(H[y],xs[x],xs[x+1],true)));
  for(let sy=0;sy<ny&&extraRoomCount+rooms.length<100;sy++)for(let sx=0;sx<nx&&extraRoomCount+rooms.length<100;sx++){
   const start=sy*nx+sx;if(seen[start])continue;
   const q=[start];seen[start]=1;let exterior=false;
   for(let i=0;i<q.length;i++){
    const id=q[i],x=id%nx,y=Math.floor(id/nx);
    if(x===0||y===0||x===nx-1||y===ny-1)exterior=true;
    const add=(a,b,blocked)=>{if(a<0||b<0||a>=nx||b>=ny||blocked)return;const n=b*nx+a;if(!seen[n]){seen[n]=1;q.push(n)}};
    add(x-1,y,x>0&&vb[x-1][y]);add(x+1,y,x<nx-1&&vb[x][y]);add(x,y-1,y>0&&hb[y-1][x]);add(x,y+1,y<ny-1&&hb[y][x]);
   }
   if(exterior)continue;
   const cell=new Set(q),has=(x,y)=>cell.has(y*nx+x)&&x>=0&&x<nx&&y>=0&&y<ny;
   // Skip rooms already measured by the existing rectangular detector.
   if(q.some(id=>{const x=id%nx,y=Math.floor(id/nx),a=(xs[x]+xs[x+1])/2,b=(ys[y]+ys[y+1])/2;return rooms.some(r=>a>r.minX+eps&&a<r.maxX-eps&&b>r.minY+eps&&b<r.maxY-eps)}))continue;
   // A valid space must contain at least a 1 m by 1 m clear orthogonal
   // rectangle; thin wall cavities and rings must not become rooms.
   let substantial=false;
   for(let y=0;y<ny&&!substantial;y++){
    let Y=y;while(Y<ny&&ys[Y+1]-ys[y]<min-eps)Y++;
    if(Y>=ny)continue;
    let width=0;
    for(let x=0;x<nx;x++){
     let ok=true;for(let j=y;j<=Y;j++){if(!has(x,j)||(j>y&&hb[j-1][x])){ok=false;break}}
     if(ok&&width&&Array.from({length:Y-y+1},(_,j)=>vb[x-1][y+j]).some(Boolean))width=0;
     width=ok?width+xs[x+1]-xs[x]:0;if(width>=min-eps){substantial=true;break}
    }
   }
   if(!substantial)continue;
   const spans=new Map();
   const record=(h,a,b,c0,c1)=>{
    if(b-a<min-eps)return;
    const key=[h,a,b].join(':');const list=spans.get(key)||[];
    const last=list.at(-1);if(last&&Math.abs(last.c1-c0)<=eps)last.c1=c1;else list.push({h,a,b,c0,c1});
    spans.set(key,list);
   };
   for(let y=0;y<ny;y++)for(let x=0;x<nx;){
    if(!has(x,y)){x++;continue}const a=x;while(x+1<nx&&has(x+1,y)&&!vb[x][y])x++;record(true,xs[a],xs[x+1],ys[y],ys[y+1]);x++;
   }
   for(let x=0;x<nx;x++)for(let y=0;y<ny;){
    if(!has(x,y)){y++;continue}const a=y;while(y+1<ny&&has(x,y+1)&&!hb[y][x])y++;record(false,ys[a],ys[y+1],xs[x],xs[x+1]);y++;
   }
   // Use a real unobstructed cross-section, selecting its widest support band.
   const chosen=[...spans.values()].map(a=>a.sort((u,v)=>(v.c1-v.c0)-(u.c1-u.c0))[0]);
   if(!chosen.some(v=>v.h)||!chosen.some(v=>!v.h))continue;
   // Bound clutter on very complex rooms; no fictional dimensions.
   for(const v of chosen.sort((a,b)=>(b.b-b.a)-(a.b-a.a)).slice(0,24)){
    const c=(v.c0+v.c1)/2,offset=Math.min(step,(v.c1-v.c0)*.2);
    result.push(v.h?make(P(v.a,c),P(v.b,c),P((v.a+v.b)/2,c+offset),'horizontal','interior'):make(P(c,v.a),P(c,v.b),P(c+offset,(v.a+v.b)/2),'vertical','interior'));
   }
   extraRoomCount++;
  }
 }
 return {dimensions:result,roomCount:rooms.length+extraRoomCount,exteriorBasis:walls.length?'wall-faces':'selected-geometry',warning:mode!=='exterior'&&!rooms.length&&!extraRoomCount?'No se identificaron ambientes cerrados verificables. En DWG, seleccioná muros identificados por capa o contornos de ambientes.':''};
}
function runAutoDimensions(mode){
 const st=S(),selection=sel();
 if(st.tool!=='select'||st.stage?.length)return CORE.toast('Terminá el comando actual antes de acotar.');
 if(!selection.length)return CORE.toast('Seleccioná una planta o sus muros antes de acotar.');
 try{
  const k=f(),rows=selection.map(entity=>({entity,bounds:CORE.boundsEntity(entity),layerName:CORE.layerFor(entity)?.name||''}));
  const rooms=[],batches=new Set(selection.map(e=>e.arqBatch).filter(Boolean));
  for(const batch of batches){
   const m=st.entities.find(e=>e.arqBatch===batch&&e.arqPlan)?.arqPlan;
   if(!m?.origin||m.unit!==st.unit||!Array.isArray(m.rooms))continue;
   for(const r of m.rooms){if(!Array.isArray(r.clearBounds)||r.clearBounds.length!==4)continue;const [x,y,w,d]=r.clearBounds;rooms.push({minX:m.origin.x+x*k,minY:m.origin.y+y*k,maxX:m.origin.x+(x+w)*k,maxY:m.origin.y+(y+d)*k})}
  }
  const style=st.dimStyles?.[st.activeDimStyle]||{},plan=autoDimGeometry(rows,k,mode,{rooms,textHeight:style.textHeight||style.height});
  if(!plan.dimensions.length)return CORE.toast(plan.warning||'No se encontraron cotas verificables.');
  const equal=(a,b)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<=.002*k;
  const existing=st.entities.filter(e=>e.type==='dimension');
  const fresh=plan.dimensions.filter(d=>!existing.some(e=>e.mode===d.mode&&((equal(e.a,d.a)&&equal(e.b,d.b))||(equal(e.b,d.a)&&equal(e.a,d.b)))&&equal(e.p,d.p)));
  if(!fresh.length)return CORE.toast('Las cotas ya existen. '+plan.warning);
  let layer=layerByName('DIMENSIONS')||layerByName('COTAS');
  if(layer&&(layer.locked||layer.visible===false))return CORE.toast('Desbloqueá y mostrá la capa de cotas.');
  CORE.saveHistory();
  if(!layer){layer={id:'autodim-'+CORE.nextId(),name:'DIMENSIONS',color:'#a5d7e8',visible:true,locked:false,width:.13,linetype:'CONTINUOUS'};st.layers.push(layer)}
  for(const d of fresh)add({...d,layer:layer.id,style:JSON.parse(JSON.stringify(style)),dimStyleName:st.activeDimStyle||''});
  CORE.updateAll();CORE.toast('DIMAUTO · '+fresh.length+' cotas editables · '+plan.roomCount+' ambientes. '+(plan.exteriorBasis==='selected-geometry'&&mode!=='interior'?'Exterior = envolvente de selección. ':'')+plan.warning);
 }catch(e){CORE.toast('DIMAUTO: '+e.message)}
}
for(const names of [['DIMEXT','COTASEXT','COTASEXTERIORES','COTAS EXTERIORES','EXTERIOR DIMENSIONS'],['DIMINT','COTASINT','COTASINTERIORES','COTAS INTERIORES','COTAINTERIOR','COTA INTERIOR','COTARINTERIOR','COTAR INTERIOR','DIMENSION INTERIOR','DIMENSIONES INTERIORES','INTERIOR DIMENSIONS'],['DIMAUTO','AUTODIM','AUTODIMENSION','AUTO DIMENSION','COTAAUTO','COTAS','COTAR','ACOTAR','DIMENSION','DIMENSIONS','DIMENCION','COTASAMBAS','COTAS AMBAS','COTASCOMPLETAS','COTAS COMPLETAS','COTAS AUTOMATICAS','COTAR PLANTA','COTAR SELECCION']])reg(names,()=>runAutoDimensions(autoDimMode(names[0])));
window.CAD2D_AUTO_DIM=Object.freeze({mode:autoDimMode,run:runAutoDimensions,geometry:autoDimGeometry});

/* ---------- SPLINE (curva suave por puntos, guardada como polilínea editable) ---------- */
function catmull(pts,closed=false,seg=12){
 if(pts.length<3)return pts.slice();
 const out=[],n=pts.length,get=i=>closed?pts[(i+n)%n]:pts[Math.max(0,Math.min(n-1,i))];
 const last=closed?n:n-1;
 for(let i=0;i<last;i++){const p0=get(i-1),p1=get(i),p2=get(i+1),p3=get(i+2);
  for(let k=0;k<seg;k++){const t=k/seg,t2=t*t,t3=t2*t;
   out.push(P(.5*((2*p1.x)+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3),
              .5*((2*p1.y)+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3)))}}
 if(!closed)out.push(pts[n-1]);return out;
}
reg(['SPLINE','SPL','CURVA'],()=>pick({mode:'multi',label:'SPLINE · marcá puntos de ajuste',preview:(pts,m)=>pts.length?catmull([...pts,m]):null,
 done:pts=>{if(pts.length<2)return CORE.toast('SPLINE: al menos 2 puntos');CORE.saveHistory();add({type:'polyline',pts:catmull(pts),closed:false,splineFit:pts.map(p=>({...p}))});CORE.updateAll();CORE.toast('SPLINE creada con '+pts.length+' puntos de ajuste')}}));

/* ---------- ARANDELA ---------- */
reg(['DONUT','ARANDELA','DO'],()=>{
 const k=f(),di=num(ask('ARANDELA · diámetro interior ('+S().unit+')',String(+(0.05*k).toPrecision(3))));if(!(di>=0))return;
 const de=num(ask('ARANDELA · diámetro exterior ('+S().unit+')',String(+(0.10*k).toPrecision(3))));if(!(de>di))return CORE.toast('El exterior debe ser mayor que el interior');
 pick({mode:'repeat',need:1,label:'ARANDELA · centro (Enter termina)',done:([c])=>{
  const ring=[],N=48;for(let i=0;i<=N;i++){const t=i/N*Math.PI*2;ring.push(P(c.x+de/2*Math.cos(t),c.y+de/2*Math.sin(t)))}
  if(di>0)for(let i=N;i>=0;i--){const t=i/N*Math.PI*2;ring.push(P(c.x+di/2*Math.cos(t),c.y+di/2*Math.sin(t)))}
  CORE.saveHistory();add({type:'hatch',pts:ring,color:'#d9dde2',width:.05,hatchStyle:'solid',hatchSpacing:.25,hatchAngle:0});
  add({type:'circle',c,r:de/2});if(di>0)add({type:'circle',c,r:di/2});CORE.updateAll();
 }});
});

/* ---------- MARCAS Y LÍNEAS DE CENTRO ---------- */
reg(['CENTERMARK','CM','MARCACENTRO'],()=>{
 const s=unlocked(sel()).filter(e=>e.type==='circle'||e.type==='arc');if(!s.length)return CORE.toast('MARCACENTRO: seleccioná círculos o arcos');
 CORE.saveHistory();for(const e of s){const r=e.r*1.15;add({type:'line',a:P(e.c.x-r,e.c.y),b:P(e.c.x+r,e.c.y),linetype:'CENTER',layer:e.layer,width:.09});add({type:'line',a:P(e.c.x,e.c.y-r),b:P(e.c.x,e.c.y+r),linetype:'CENTER',layer:e.layer,width:.09})}
 CORE.updateAll();CORE.toast('Marcas de centro: '+s.length);
});
reg(['CENTERLINE','CL','LINEACENTRO','EJE'],()=>{
 const s=unlocked(sel()).filter(e=>e.type==='line');if(s.length!==2)return CORE.toast('LINEACENTRO: seleccioná exactamente 2 líneas');
 let [l1,l2]=s;let a2=l2.a,b2=l2.b;if(CORE.dist(l1.a,a2)+CORE.dist(l1.b,b2)>CORE.dist(l1.a,b2)+CORE.dist(l1.b,a2))[a2,b2]=[b2,a2];
 const a=P((l1.a.x+a2.x)/2,(l1.a.y+a2.y)/2),b=P((l1.b.x+b2.x)/2,(l1.b.y+b2.y)/2),dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1,ext=.10*f();
 CORE.saveHistory();add({type:'line',a:P(a.x-dx/L*ext,a.y-dy/L*ext),b:P(b.x+dx/L*ext,b.y+dy/L*ext),linetype:'CENTER',layer:l1.layer,width:.09});CORE.updateAll();CORE.toast('Línea de centro creada');
});

/* ---------- MATRIZ SOBRE CAMINO ---------- */
function samplePath(e){
 if(e.type==='line')return [e.a,e.b];if(e.type==='polyline')return e.closed?[...e.pts,e.pts[0]]:e.pts;
 if(e.type==='rect')return [P(e.a.x,e.a.y),P(e.b.x,e.a.y),P(e.b.x,e.b.y),P(e.a.x,e.b.y),P(e.a.x,e.a.y)];
 if(e.type==='circle'||e.type==='arc'){let a0=e.type==='arc'?e.a0:0,sw=e.type==='arc'?e.a1-e.a0:Math.PI*2;while(sw<=0)sw+=Math.PI*2;const o=[];for(let i=0;i<=128;i++){const t=a0+sw*i/128;o.push(P(e.c.x+e.r*Math.cos(t),e.c.y+e.r*Math.sin(t)))}return o}
 return null;
}
function along(pts,d){for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=CORE.dist(a,b);if(d<=l+1e-12){const t=l?d/l:0;return P(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)}d-=l}return pts.at(-1)}
function moved(e,dx,dy){const o=JSON.parse(JSON.stringify(e));delete o.id;for(const k of Object.keys(o)){const v=o[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&Number.isFinite(v.x)&&Number.isFinite(v.y))o[k]={x:v.x+dx,y:v.y+dy}}if(Array.isArray(o.pts))o.pts=o.pts.map(p=>({x:p.x+dx,y:p.y+dy}));return o}
reg(['ARRAYPATH','MATRIZCAMINO','MATRIZTRAYECTORIA'],()=>{
 const items=unlocked(sel());if(!items.length)return CORE.toast('MATRIZCAMINO: seleccioná los objetos a repetir');
 pick({mode:'object',label:'MATRIZCAMINO · elegí la línea, polilínea, arco o círculo guía',done:path=>{
  const pts=samplePath(path);if(!pts)return CORE.toast('Camino no compatible');
  const n=Math.round(num(ask('MATRIZCAMINO · cantidad total de elementos','6')));if(!(n>=2&&n<=500))return CORE.toast('Entre 2 y 500');
  let L=0;for(let i=1;i<pts.length;i++)L+=CORE.dist(pts[i-1],pts[i]);
  const b=CORE.getBounds(items),base=P((b.minX+b.maxX)/2,(b.minY+b.maxY)/2),closed=CORE.dist(pts[0],pts.at(-1))<1e-9;
  CORE.saveHistory();for(let i=0;i<n;i++){const q=along(pts,L*i/(closed?n:n-1));if(i===0&&CORE.dist(q,base)<1e-9)continue;for(const e of items)add(moved(e,q.x-base.x,q.y-base.y))}
  CORE.updateAll();CORE.toast('MATRIZCAMINO: '+n+' elementos sobre '+path.type);
 }});
});
reg(['ARRAYRECT','MATRIZRECT'],()=>CORE.command('ARRAY'));
reg(['MLINE','LINEAMULTIPLE','MULTILINEA'],()=>CORE.command('WALL'));
reg(['COPYM','COPIAMULTIPLE'],()=>CORE.command('COPY'));

/* ---------- VISTA Y CONSULTA ---------- */
reg(['ZOOMOBJECT','ZO','ZOOMOBJETO'],()=>{
 const s=sel();if(!s.length)return CORE.toast('ZOOMOBJETO: seleccioná objetos');
 const b=CORE.getBounds(s),c=CORE.canvas,w=c.clientWidth,h=c.clientHeight,dx=Math.max(b.maxX-b.minX,1e-6),dy=Math.max(b.maxY-b.minY,1e-6);
 const v=S().view,scale=Math.min(w*.8/dx,h*.8/dy);if(!(scale>0&&scale<1e8))return;
 v.scale=scale;v.ox=w/2-(b.minX+b.maxX)/2*scale;v.oy=h/2+(b.minY+b.maxY)/2*scale;CORE.schedule();CORE.toast('Zoom a '+s.length+' objeto(s)');
});
function calc(expr){
 const src=String(expr).toLowerCase().replace(/,/g,'.').replace(/\^/g,'**').replace(/π/g,'pi');
 if(!/^[0-9+\-*/().\s%a-z;]*$/.test(src))throw Error('caracteres no permitidos');
 const words=src.match(/[a-z]+/g)||[],okw=new Set(['sqrt','sin','cos','tan','asin','acos','atan','abs','pi','round','floor','ceil','log','ln','exp','min','max','deg','rad']);
 for(const w of words)if(!okw.has(w))throw Error('función desconocida: '+w);
 // Evaluador propio (sin eval / new Function): + - * / % **, paréntesis, funciones y pi.
 const D=Math.PI/180,F={sqrt:Math.sqrt,abs:Math.abs,round:Math.round,floor:Math.floor,ceil:Math.ceil,exp:Math.exp,log:Math.log10,ln:Math.log,
  sin:x=>Math.sin(x*D),cos:x=>Math.cos(x*D),tan:x=>Math.tan(x*D),asin:x=>Math.asin(x)/D,acos:x=>Math.acos(x)/D,atan:x=>Math.atan(x)/D,deg:x=>x/D,rad:x=>x*D,min:Math.min,max:Math.max};
 const tk=src.match(/\*\*|\d*\.?\d+(?:e[+-]?\d+)?|[a-z]+|[-+*/%(),;]/g)||[];let i=0;
 const peek=()=>tk[i],take=t=>{if(t&&tk[i]!==t)throw Error('se esperaba '+t);return tk[i++]};
 const prim=()=>{const t=take();if(t===undefined)throw Error('expresión incompleta');
  if(t==='(' ){const v=add();take(')');return v}
  if(t==='-')return -pw();if(t==='+')return pw();
  if(/^[\d.]/.test(t))return Number(t);
  if(t==='pi')return Math.PI;
  if(F[t]){take('(');const args=[add()];while(peek()===';'){take(';');args.push(add())}take(')');return F[t](...args)}
  throw Error('símbolo inesperado: '+t)};
 const pw=()=>{const b=prim();if(peek()==='**'){take();return b**unary()}return b};
 const unary=()=>{if(peek()==='-'){take();return -unary()}if(peek()==='+'){take();return unary()}return pw()};
 const mul=()=>{let v=unary();while(['*','/','%'].includes(peek())){const o=take(),r=unary();v=o==='*'?v*r:o==='/'?v/r:v%r}return v};
 const add=()=>{let v=mul();while(['+','-'].includes(peek())){const o=take(),r=mul();v=o==='+'?v+r:v-r}return v};
 const r=add();if(i<tk.length)throw Error('símbolo inesperado: '+tk[i]);
 if(!Number.isFinite(r))throw Error('resultado no numérico');return r;
}
reg(['CAL','CALC','QUICKCALC','QC','CALCULADORA'],()=>{
 const e=ask('CALCULADORA · expresión (ángulos en grados). Ej: 2.40*3.15 + sqrt(2) · (4+3)/2','');if(!e)return;
 try{const r=calc(e),t=+r.toPrecision(12);navigator.clipboard?.writeText(String(t)).catch(()=>{});const cmd=$('command');if(cmd){cmd.value=String(t)}
  CORE.log('CAL '+e+' = '+t);CORE.toast(e+' = '+t+' · copiado y listo en la línea de comandos')}catch(err){CORE.toast('CAL: '+err.message)}
});
reg(['FIND','BUSCAR','REEMPLAZAR'],()=>{
 const st=S(),texts=st.entities.filter(e=>e.type==='text'&&!e.cadHidden);if(!texts.length)return CORE.toast('BUSCAR: el dibujo no tiene textos');
 const q=ask('BUSCAR · texto a buscar');if(!q)return;const hits=texts.filter(e=>String(e.text).toLowerCase().includes(q.toLowerCase()));
 if(!hits.length)return CORE.toast('Sin coincidencias para «'+q+'»');
 const rep=ask(hits.length+' coincidencia(s). Reemplazar por (vacío = solo seleccionar):','');
 if(rep){const lk=hits.filter(e=>!CORE.layerFor(e).locked);CORE.saveHistory();const rx=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');for(const e of lk)e.text=String(e.text).replace(rx,rep);CORE.toast(lk.length+' texto(s) reemplazado(s)')}
 else CORE.toast(hits.length+' texto(s) seleccionado(s)');
 st.selected=hits.map(e=>e.id);CORE.updateAll();C.ZO();
});
function dialog(title,html){
 $('cadPlusDlg')?.remove();const d=document.createElement('div');d.id='cadPlusDlg';
 d.style.cssText='position:fixed;inset:0;z-index:9200;background:rgba(5,9,13,.6);display:flex;align-items:center;justify-content:center';
 d.innerHTML='<div style="background:#141c24;border:1px solid #4d6676;border-radius:10px;padding:14px;min-width:320px;max-width:560px;max-height:80vh;overflow:auto;color:#e5eef7;font-size:12px"><b>'+esc(title)+'</b>'+html+'<div style="text-align:right;margin-top:8px"><button class="btn" type="button">Cerrar</button></div></div>';
 document.body.append(d);d.querySelector('button').onclick=()=>d.remove();d.addEventListener('pointerdown',e=>{if(e.target===d)d.remove()});
 const k=e=>{if(e.key==='Escape'){d.remove();document.removeEventListener('keydown',k,true)}};document.addEventListener('keydown',k,true);
}
reg(['STATUS','ESTADO','TIME','TIEMPO'],()=>{
 const st=S(),by={};for(const e of st.entities)by[e.type]=(by[e.type]||0)+1;const b=CORE.getBounds(),u=st.unit;
 const rows=Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([t,n])=>'<tr><td>'+esc(t)+'</td><td>'+n+'</td></tr>').join('');
 dialog('ESTADO DEL DIBUJO','<table style="width:100%;border-collapse:collapse;margin:8px 0">'+
  '<tr><td>Archivo</td><td>'+esc(st.file)+'</td></tr><tr><td>Unidades</td><td>'+u+'</td></tr>'+
  '<tr><td>Extensión</td><td>'+(b.maxX-b.minX).toFixed(2)+' × '+(b.maxY-b.minY).toFixed(2)+' '+u+'</td></tr>'+
  '<tr><td>Capas</td><td>'+st.layers.length+' ('+st.layers.filter(l=>!l.visible).length+' apagadas, '+st.layers.filter(l=>l.locked).length+' bloqueadas)</td></tr>'+
  '<tr><td>Capa actual</td><td>'+esc(layerById(st.layerId)?.name||st.layerId)+'</td></tr>'+
  '<tr><td>Bloques definidos</td><td>'+Object.keys(st.blocks||{}).length+'</td></tr><tr><td>Objetos ocultos</td><td>'+st.entities.filter(e=>e.cadHidden).length+'</td></tr>'+
  '<tr><td>Ahora</td><td>'+new Date().toLocaleString('es-AR')+'</td></tr><tr><th colspan=2 style="text-align:left;padding-top:8px">Objetos por tipo · '+st.entities.length+'</th></tr>'+rows+'</table>');
});
function inspectDrawingAudit(st){
 const bad=[],orphan=[],layers=new Set(st.layers.map(l=>l.id));
 const point=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 for(const e of st.entities){
  if(!e||typeof e!=='object'){bad.push(e);continue;}
  let ok=['a','b','c','p'].every(k=>e[k]===undefined||point(e[k]));
  if(e.pts!==undefined)ok=ok&&Array.isArray(e.pts)&&e.pts.every(point);
  if(['circle','arc'].includes(e.type))ok=ok&&point(e.c)&&Number.isFinite(e.r)&&e.r>0;
  if(e.type==='arc')ok=ok&&Number.isFinite(e.a0)&&Number.isFinite(e.a1);
  if(e.type==='line')ok=ok&&point(e.a)&&point(e.b)&&(e.a.x!==e.b.x||e.a.y!==e.b.y);
  if(e.type==='blockRef'&&!Object.prototype.hasOwnProperty.call(st.blocks||{},e.blockName))ok=false;
  if(!ok)bad.push(e);
  else if(!layers.has(e.layer))orphan.push(e);
 }
 return {bad,orphan,hasDefault:layers.has('0')};
}
reg(['AUDIT','AUDITAR','REVISAR'],()=>{
 const st=S(),{bad,orphan,hasDefault}=inspectDrawingAudit(st);
 if(!bad.length&&!orphan.length)return CORE.toast('AUDITAR: '+st.entities.length+' objetos revisados · sin errores');
 if(orphan.length&&!hasDefault)return CORE.toast('AUDITAR: falta la capa 0; no se modificó el dibujo.');
 if(!window.confirm('AUDITAR: '+bad.length+' objeto(s) dañados y '+orphan.length+' con capa inexistente. ¿Eliminar dañados y reasignar capas a 0? Ctrl+Z deshace.'))return;
 CORE.saveHistory();
 const damaged=new Set(bad);st.entities=st.entities.filter(e=>!damaged.has(e));
 for(const e of orphan)e.layer='0';
 CORE.updateAll();CORE.toast('AUDITAR: '+bad.length+' eliminados · '+orphan.length+' capas corregidas');
});
// Diagnostic only: coincidence is not proof that a BIM or drawing entity can be deleted.
function coincidentLineReport(entities){
 const groups=new Map();let inspected=0;
 const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 for(const e of entities){
  if(e?.type!=='line'||!point(e.a)||!point(e.b)||typeof e.layer!=='string')continue;
  if(e.a.x===e.b.x&&e.a.y===e.b.y)continue;
  inspected++;
  const a=[e.a.x,e.a.y],b=[e.b.x,e.b.y];
  const forward=a[0]<b[0]||(a[0]===b[0]&&a[1]<=b[1]);
  const key=JSON.stringify([e.layer,...(forward?[a,b]:[b,a])]);
  const g=groups.get(key);if(g)g.push(e);else groups.set(key,[e]);
 }
 const coincident=[...groups.values()].filter(g=>g.length>1);
 return {inspected,groups:coincident,excess:coincident.reduce((n,g)=>n+g.length-1,0)};
}
reg(['DUPCHECK','REVISARDUPLICADOS'],()=>{
 const st=S(),selected=sel(),report=coincidentLineReport(selected.length?selected:st.entities);
 CORE.toast('DUPCHECK: '+report.inspected+' líneas · '+report.groups.length+' grupos coincidentes · '+report.excess+' coincidencias adicionales. Solo diagnóstico; no se eliminó nada.');
});
// Read-only site analysis: snapshot the selected polygon before loading the geometry module.
reg(['SITEANALYZE','ANALIZARTERRENO'],async()=>{
 try{
  const st=S(),selected=sel();
  if(selected.length!==1||selected[0].type!=='polyline')return CORE.toast('SITEANALYZE: seleccioná una sola polilínea cerrada.');
  const e=selected[0],snapshot={type:e.type,closed:e.closed,pts:Array.isArray(e.pts)?e.pts.map(p=>p&&({...p})):null,bulge:e.bulge,bulges:Array.isArray(e.bulges)?e.bulges.slice():e.bulges,splineFit:!!e.splineFit};
  const units=CORE.U[st.unit];
  if(!window.BlacklineSiteIntelligence)await import('./architecture/site-intelligence.js');
  const api=window.BlacklineSiteIntelligence;
  if(!api?.parcelFromCad)throw Error('Motor de implantación no disponible.');
  const p=api.parcelFromCad(snapshot,units),[x0,y0,x1,y1]=p.bounds;
  CORE.toast('SITEANALYZE: '+p.area.toFixed(2)+' m² · '+p.vertices.length+' vértices · envolvente '+(x1-x0).toFixed(2)+' × '+(y1-y0).toFixed(2)+' m · sin verificar retiros.');
 }catch(e){CORE.toast('SITEANALYZE: '+String(e?.message||e))}
});
/* ---------- COTA DE LONGITUD DE ARCO (DIMARC) ---------- */
function dimTextH(){const st=S(),ds=st.dimStyles?.[st.activeDimStyle];const h=Number(ds?.textHeight||ds?.height||0);return h>0?h:.20*f()}
function fmtLen(v){const pr=Math.max(0,Math.min(6,Number(S().precision??2)));return v.toFixed(pr)}
reg(['DIMARC','DAR','ACOARCO','COTAARCO'],()=>{
 pick({mode:'object',label:'DIMARC · elegí un arco',done:arc=>{
  if(arc.type!=='arc')return CORE.toast('DIMARC: el objeto debe ser un arco');
  pick({need:1,label:'DIMARC · ubicación de la línea de cota',done:([q])=>{
   let sw=arc.a1-arc.a0;while(sw<=0)sw+=Math.PI*2;const L=arc.r*sw;
   const R=Math.max(CORE.dist(arc.c,q),1e-9),gap=.05*f(),ext=.08*f(),out=R>=arc.r?1:-1,h=dimTextH();
   const pt=(r,t)=>P(arc.c.x+r*Math.cos(t),arc.c.y+r*Math.sin(t)),group='dimarc-'+Date.now().toString(36);
   CORE.saveHistory();const lay=arc.layer;
   for(const t of [arc.a0,arc.a0+sw])add({type:'line',a:pt(arc.r+out*gap,t),b:pt(R+out*ext,t),layer:lay,width:.09,dimGroup:group});
   add({type:'arc',c:{...arc.c},r:R,a0:arc.a0,a1:arc.a0+sw,layer:lay,width:.09,dimGroup:group});
   const tm=arc.a0+sw/2,tp=pt(R+out*h*1.1,tm);let rot=(tm*180/Math.PI)-90;if(rot>90)rot-=180;if(rot<-90)rot+=180;
   const label='⌒'+fmtLen(L),w=label.length*h*.62,rr=rot*Math.PI/180,tx=P(Math.cos(rr),Math.sin(rr)),ny=P(-tx.y,tx.x);
   add({type:'text',text:label,p:P(tp.x-tx.x*w/2-ny.x*h/2,tp.y-tx.y*w/2-ny.y*h/2),h,rotation:rot,fontFamily:'Arial',layer:lay,dimGroup:group});
   CORE.updateAll();CORE.toast('DIMARC · longitud de arco '+fmtLen(L)+' '+S().unit);
  }});
 }});
});

/* ---------- ESPACIADO DE COTAS PARALELAS (DIMSPACE) ---------- */
function dimNormal(d){
 if(d.mode==='horizontal')return P(0,1);if(d.mode==='vertical')return P(1,0);
 if(d.mode==='aligned'||!d.mode){const dx=d.b.x-d.a.x,dy=d.b.y-d.a.y,L=Math.hypot(dx,dy);return L?P(-dy/L,dx/L):null}
 return null;
}
reg(['DIMSPACE','ESPACIOCOTA','ACOESPACIO'],()=>{
 const st=S(),dims=unlocked(sel()).filter(e=>e.type==='dimension'&&e.a&&e.b&&e.p&&dimNormal(e));
 if(dims.length<2)return CORE.toast('DIMSPACE: seleccioná 2 o más cotas lineales paralelas (la más cercana al objeto queda fija)');
 const n=dimNormal(dims[0]);
 const par=dims.filter(d=>{const m=dimNormal(d);return Math.abs(m.x*n.y-m.y*n.x)<1e-6});
 if(par.length<2)return CORE.toast('DIMSPACE: las cotas deben ser paralelas');
 const off=d=>{const m=dimNormal(d),s=Math.sign(m.x*n.x+m.y*n.y)||1;return ((d.p.x-d.a.x)*n.x+(d.p.y-d.a.y)*n.y)};
 const sign=Math.sign(par.reduce((t,d)=>t+off(d),0))||1;
 // posición absoluta de cada línea de cota sobre la normal común
 const pos=d=>d.p.x*n.x+d.p.y*n.y;par.sort((x,y)=>sign*(pos(x)-pos(y)));
 const auto=dimTextH()*2.2,r=ask('DIMSPACE · separación ('+st.unit+') · vacío = automático, 0 = alinear',String(+auto.toPrecision(3)));if(r===null)return;
 const gap=r===''?auto:num(r);if(!(gap>=0))return CORE.toast('Separación inválida');
 CORE.saveHistory();const p0=pos(par[0]);
 par.forEach((d,i)=>{const target=p0+sign*gap*i,delta=target-pos(d);d.p=P(d.p.x+n.x*delta,d.p.y+n.y*delta);if(CORE.cadAssociateDim)try{CORE.cadAssociateDim(d)}catch(e){}});
 CORE.updateAll();CORE.toast('DIMSPACE · '+par.length+' cotas a '+fmtLen(gap)+' '+st.unit);
});

/* ---------- DIRECTRIZ (alias de escritorio) ---------- */
reg(['QLEADER','QLE','MLD','DIRECTRIZRAPIDA'],()=>CORE.setTool('dimLeader'));

/* ---------- ESCALA DE TEXTO (SCALETEXT) ---------- */
reg(['SCALETEXT','ESCALATEXTO','TEXTSCALE'],()=>{
 const s=unlocked(sel()).filter(e=>e.type==='text');if(!s.length)return CORE.toast('SCALETEXT: seleccioná textos');
 const r=ask('SCALETEXT · nueva altura ('+S().unit+') o factor con x (ej. x0.5)',String(s[0].h||dimTextH()));if(!r)return;
 const factor=/^x/i.test(r)?num(r.slice(1)):null,h=factor?null:num(r);
 if(factor!==null?!(factor>0):!(h>0))return CORE.toast('Valor inválido');
 CORE.saveHistory();for(const e of s)e.h=factor!==null?(e.h||dimTextH())*factor:h;CORE.updateAll();CORE.toast('SCALETEXT · '+s.length+' texto(s)');
});

/* ---------- PUNTO ---------- */
reg(['POINT','PO','PUNTO','PUNTOS'],()=>pick({mode:'repeat',need:1,label:'PUNTO · indicá la ubicación (Enter termina)',done:([p])=>{CORE.saveHistory();add({type:'point',p:P(p.x,p.y)});CORE.updateAll()}}));

/* BLACKLINE_REVISION_DIVIDE_V1 · Native editable revision clouds and point division.
   Rectangular cloud sampled from outward semicircles; division uses exact distances on supported geometry. */
function revisionCloudPoints(a,b,nominal){
 if(!a||!b||![a.x,a.y,b.x,b.y,nominal].every(Number.isFinite)||nominal<=0)return null;
 const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),w=Math.abs(a.x-b.x),h=Math.abs(a.y-b.y);
 if(w<1e-9||h<1e-9)return null;
 const corners=[P(x,y),P(x+w,y),P(x+w,y+h),P(x,y+h)],out=[];
 for(let edge=0;edge<4;edge++){
  const p=corners[edge],q=corners[(edge+1)%4],dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L;
  const n=Math.max(1,Math.min(100,Math.round(L/nominal))),step=L/n,r=step/2;
  for(let j=0;j<n;j++){
   const cx=p.x+ux*(j+.5)*step,cy=p.y+uy*(j+.5)*step;
   for(let i=0;i<12;i++){const t=Math.PI*i/12;out.push(P(cx-ux*r*Math.cos(t)+uy*r*Math.sin(t),cy-uy*r*Math.cos(t)-ux*r*Math.sin(t)))}
  }
 }
 return out;
}
const editableActiveLayer=()=>{const l=layerById(S().layerId);return l&&!l.locked&&!l.frozen&&l.visible!==false};
reg(['REVCLOUD','REVC','NUBEREVISION'],()=>{
 const raw=ask('REVCLOUD · ancho nominal de arco ('+S().unit+')',String(+(0.25*f()).toPrecision(5)));
 if(raw===null)return;const size=num(raw);if(!Number.isFinite(size)||size<=0)return CORE.toast('REVCLOUD: tamaño inválido');
 pick({need:2,label:'REVCLOUD · indicá dos esquinas opuestas',preview:(pts,m)=>{const p=pts.length?revisionCloudPoints(pts[0],m,size):null;return p?[...p,p[0]]:null},done:([a,b])=>{
  const pts=revisionCloudPoints(a,b,size);if(!pts)return CORE.toast('REVCLOUD: rectángulo inválido');
  if(!editableActiveLayer())return CORE.toast('REVCLOUD: capa actual no editable');
  CORE.saveHistory();const e=add({type:'polyline',pts,closed:true});S().selected=[e.id];CORE.updateAll();CORE.toast('REVCLOUD · nube de revisión editable');
 }});
});
function divisionPath(e){
 if(!e)return null;
 if(e.type==='circle'&&Number.isFinite(e.r)&&e.r>0&&e.c&&[e.c.x,e.c.y].every(Number.isFinite)){
  return {length:2*Math.PI*e.r,closed:true,at:d=>P(e.c.x+e.r*Math.cos(d/e.r),e.c.y+e.r*Math.sin(d/e.r))};
 }
 if(e.bulge||e.bulges?.some(v=>Math.abs(Number(v))>1e-12))return null;
 let pts=e.type==='line'?[e.a,e.b]:e.type==='rect'&&e.a&&e.b?[e.a,P(e.b.x,e.a.y),e.b,P(e.a.x,e.b.y)]:e.type==='polyline'?e.pts:null;
 if(!Array.isArray(pts)||pts.length<2||!pts.every(p=>p&&[p.x,p.y].every(Number.isFinite)))return null;
 const closed=e.type==='rect'||!!e.closed,segments=[];let length=0;
 for(let i=0;i<pts.length-1+(closed?1:0);i++){
  const a=pts[i],b=pts[(i+1)%pts.length],n=Math.hypot(b.x-a.x,b.y-a.y);if(n<=1e-12)continue;
  segments.push({a,b,start:length,n});length+=n;
 }
 if(!Number.isFinite(length)||length<=0)return null;
 return {length,closed,at:d=>{const s=segments.find(s=>d<=s.start+s.n+1e-10)||segments.at(-1),t=Math.max(0,Math.min(1,(d-s.start)/s.n));return P(s.a.x+(s.b.x-s.a.x)*t,s.a.y+(s.b.y-s.a.y)*t)}};
}
function placeDivisionPoints(e,mode){
 const path=divisionPath(e);if(!path)return CORE.toast(mode+': admitidos LINE, CIRCLE, RECTANG y polilíneas sin arcos');
 if(!editableActiveLayer())return CORE.toast(mode+': capa actual no editable');
 const raw=ask(mode==='DIVIDE'?'DIVIDE · número de partes iguales (2–1000)':'MEASURE · separación en '+S().unit,mode==='DIVIDE'?'5':String(+(0.5*f()).toPrecision(5)));
 if(raw===null||!raw)return;const v=num(raw);
 if(!Number.isFinite(v)||v<=0||(mode==='DIVIDE'&&(!Number.isInteger(v)||v<2||v>1000)))return CORE.toast(mode+': valor inválido');
 const step=mode==='DIVIDE'?path.length/v:v;
 const limit=mode==='DIVIDE'?v-1:Math.ceil(path.length/step-1e-10)-1;
 if(limit<1||limit>1000)return CORE.toast(mode+': cantidad fuera de rango (1–1000 puntos interiores)');
 const pts=[];if(mode==='DIVIDE'&&path.closed)pts.push(path.at(0));
 for(let i=1;i<=limit;i++)pts.push(path.at(i*step));
 if(pts.length>1000||!pts.every(p=>[p.x,p.y].every(Number.isFinite)))return CORE.toast(mode+': geometría inválida');
 CORE.saveHistory();S().selected=pts.map(p=>add({type:'point',p}).id);CORE.updateAll();CORE.toast(mode+' · '+pts.length+' puntos · objeto original conservado');
}
for(const [mode,aliases] of [['DIVIDE',['DIVIDE','DIV','DIVIDIR']],['MEASURE',['MEASURE','ME','MEDIRINTERVALOS']]])reg(aliases,()=>{
 const s=sel();if(s.length===1)return placeDivisionPoints(s[0],mode);
 pick({mode:'object',label:mode+' · seleccioná una línea, círculo, rectángulo o polilínea recta',done:e=>placeDivisionPoints(e,mode)});
});
window.CAD2D_REVISION_DIVISION=Object.freeze({revisionCloudPoints,divisionPath});

/* ---------- CAPA ACTUAL PARA LOS OBJETOS ---------- */
reg(['LAYCUR','CAPAAACTUAL','PASARACAPAACTUAL'],()=>{
 const s=unlocked(sel());if(!s.length)return CORE.toast('LAYCUR: seleccioná los objetos que pasan a la capa actual');
 const st=S(),l=layerById(st.layerId);CORE.saveHistory();for(const e of s)e.layer=st.layerId;CORE.updateAll();CORE.toast(s.length+' objeto(s) → capa actual '+(l?.name||''));
});
/* ---------- Equivalencias de órdenes de uso habitual ---------- */
const same=(names,target)=>reg(names,()=>CORE.command(target));
same(['TEXTEDIT'],'DDEDIT');same(['BE'],'BEDIT');same(['XR','ATTACH'],'XREF');same(['DOR'],'DIMORDINATE');
same(['LINETYPE'],'LTYPE');same(['COL'],'COLOR');same(['SN'],'SNAP');same(['MS'],'MSPACE');same(['PS'],'PSPACE');
same(['PAGESETUP'],'PLOT');same(['EXPORT'],'EXPORTMENU');same(['DXFOUT'],'SAVE');
same(['GRADIENT'],'HATCH');same(['DS','DSETTINGS'],'OSNAP');same(['LW','LWEIGHT'],'PROPERTIES');
/* Órdenes de arquitectura con sus nombres habituales: llevan a la herramienta equivalente de CAD2D3D. */
same(['WALLADD'],'MURO');same(['OPENINGADD'],'VANO');same(['SPACEADD','SPACEAUTOGENERATE'],'LOCAL');
same(['AECSCHEDULEADD'],'SUPERFICIES');
/* Simetría de órdenes (2 ene 2027): abreviaturas estándar que faltaban, hacia órdenes que ya existen. */
same(['DST'],'DIMSTYLE');same(['TB'],'TABLE');same(['COLOUR'],'COLOR');same(['LE'],'QLEADER');same(['MEA','MEASUREGEOM'],'DIST');same(['STAIRADD'],'ESCALERA');same(['AECDIMADD'],'DIMCONTINUE');
reg(['DOORADD','WINDOWADD','PUERTA','PUERTAS','VENTANAS'],()=>{try{document.querySelector('[data-tool="blockgallery"]')?.click()}catch(e){}CORE.toast('Elegí una puerta o ventana en la paleta BLOQUES → Openings: se alinea y corta el muro sola')});
// Si el 3D está disponible, la orden se abre allí directamente (como en un CAD de escritorio); si no, se explica dónde está.
const in3D=(names,what,cmd3d)=>reg(names,()=>{
 const run=window.BlacklineCAD3D?.run;
 if(cmd3d&&typeof run==='function'){CORE.toast(what+' · abriendo el 3D: '+cmd3d);run(cmd3d).catch(e=>CORE.toast(String(e?.message||e)));return}
 if(cmd3d&&!window.BlacklineCAD3D&&typeof window.BlacklineCAD3DLoad==='function'){
  window.BlacklineCAD3DLoad();CORE.toast(what+' · cargando el 3D…');
  let n=0;const t=setInterval(()=>{if(window.BlacklineCAD3D?.run){clearInterval(t);window.BlacklineCAD3D.run(cmd3d).catch(e=>CORE.toast(String(e?.message||e)))}else if(++n>60){clearInterval(t);CORE.toast(what+' se modela en el 3D (botón 3D).')}},250);return}
 CORE.toast(what+' se modela en el 3D (botón 3D). Para llevarlo al plano: panel Sección → «Enviar corte a 2D».');
});
in3D(['SLABADD','LOSA'],'La losa','SLABADD');in3D(['ROOFADD','TECHO'],'El techo','ROOFADD');in3D(['RAILINGADD','BARANDA'],'La baranda','RAILINGADD');
in3D(['CURTAINWALLADD'],'El muro cortina','CURTAINWALLADD');in3D(['COLUMNGRIDADD'],'La grilla de ejes','COLUMNGRIDADD');in3D(['COLUMNA'],'La columna','COLUMNADD');
in3D(['BLDGSECTIONLINEADD','BLDGELEVATIONLINEADD','CORTE','ALZADO'],'El corte o la vista');
/* Órdenes que CAD2D3D no tiene: en lugar de «desconocida», se indica la alternativa. */
const alt=(names,msg)=>reg(names,()=>{CORE.toast(msg);CORE.log?.(names[0]+': '+msg)});
/* ---------- BREAKLINE: símbolo de corte (línea quebrada) entre dos puntos, como polilínea editable ---------- */
function breaklinePoints(a,b,size){
 const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);if(!(L>1e-9)||!(size>0))return null;
 const s=Math.min(size,L*.8),u=P(dx/L,dy/L),n=P(-u.y,u.x),m=P((a.x+b.x)/2,(a.y+b.y)/2),at=(k,h)=>P(m.x+u.x*k+n.x*h,m.y+u.y*k+n.y*h);
 return [P(a.x,a.y),at(-s/2,0),at(-s/6,s*.6),at(s/6,-s*.6),at(s/2,0),P(b.x,b.y)];
}
reg(['BREAKLINE','BRKLINE','LINEACORTE','LINEAQUEBRADA'],()=>{
 const raw=ask('BREAKLINE · tamaño del quiebre ('+S().unit+')',String(+(0.3*f()).toPrecision(5)));
 if(raw===null)return;const size=num(raw);if(!Number.isFinite(size)||size<=0)return CORE.toast('BREAKLINE: tamaño inválido');
 pick({need:2,label:'BREAKLINE · primer y segundo punto de la línea de corte',preview:(pts,m)=>pts.length&&m?breaklinePoints(pts[0],m,size):null,done:([a,b])=>{
  const pts=breaklinePoints(a,b,size);if(!pts)return CORE.toast('BREAKLINE: puntos coincidentes');
  if(!editableActiveLayer())return CORE.toast('BREAKLINE: capa actual no editable');
  CORE.saveHistory();const e=add({type:'polyline',pts,closed:false});S().selected=[e.id];CORE.updateAll();CORE.toast('BREAKLINE · línea de corte editable');
 }});
});
/* ---------- TILEMODE: 1 = espacio modelo, 0 = lámina ---------- */
reg(['TILEMODE'],()=>{
 const cur=CORE.layout?.active==='layout'?'0':'1',v=ask('TILEMODE · 1 = modelo, 0 = lámina',cur==='1'?'0':'1');
 if(v===null)return;if(v!=='0'&&v!=='1')return CORE.toast('TILEMODE: 0 o 1');
 CORE.layout?.switchTo(v==='1'?'model':'layout');CORE.toast('TILEMODE = '+v);
});
alt(['REGION','REG'],'REGION no existe: las polilíneas cerradas ya funcionan como regiones (área, sombreado, contorno con BOUNDARY).');
/* ---------- COBERTURA: tapa lo que está debajo (sombreados, líneas) para que un texto o un bloque se lea limpio ---------- */
reg(['WIPEOUT','COBERTURA','WO'],()=>{
 const make=pts=>{if(pts.length<3)return CORE.toast('COBERTURA: al menos 3 puntos');CORE.saveHistory();
  const e=add({type:'hatch',pts:pts.map(p=>P(p.x,p.y)),hatchStyle:'solid',color:'#ffffff',wipeout:true,onTop:true});
  CORE.updateAll();CORE.toast('Cobertura creada · lo que dibujes después queda encima · ALFRENTE / ALFONDO para reordenar');return e};
 const poly=sel().filter(e=>e.type==='polyline'&&e.closed&&!e.bulges&&e.pts?.length>2);
 if(poly.length){CORE.saveHistory();let n=0;const st=S();for(const pl of poly){const i=st.entities.indexOf(pl),e={type:'hatch',pts:pl.pts.map(p=>P(p.x,p.y)),hatchStyle:'solid',color:'#ffffff',wipeout:true,onTop:true,layer:pl.layer,id:CORE.nextId()};st.entities.splice(i,0,e);n++}
  CORE.updateAll();return CORE.toast(n+' cobertura(s) desde polilíneas cerradas (quedan debajo de la polilínea)')}
 pick({mode:'multi',label:'COBERTURA · marcá el contorno (Enter cierra) · o seleccioná antes una polilínea cerrada',preview:(pts,m)=>pts.length?[...pts,m,pts[0]]:null,done:make});
});
reg(['WIPEOUTFRAME','MARCOCOBERTURA'],()=>{const st=S();st.wipeoutFrame=!st.wipeoutFrame;CORE.schedule();CORE.toast('Marco de coberturas '+(st.wipeoutFrame?'visible':'oculto')+' (no se imprime)')});
// Freehand strokes become bounded, editable polylines. No drawing mutation until release.
function sketchStroke(pts){
 if(!Array.isArray(pts)||pts.length<2||pts.length>4096||pts.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;
 const out=[];for(const p of pts){const q=out.at(-1);if(!q||p.x!==q.x||p.y!==q.y)out.push({x:p.x,y:p.y})}
 return out.length>=2?out:null;
}
reg(['SKETCH','BOCETO'],()=>pick({mode:'sketch',label:'SKETCH · presioná y arrastrá para dibujar · soltá para guardar',preview:(pts,m)=>pts.length?[...pts,m]:null,done:raw=>{
 const pts=sketchStroke(raw),layer=layerById(S().layerId);
 if(!pts)return CORE.toast('SKETCH: trazo demasiado corto');
 if(!layer||layer.locked||layer.frozen||layer.visible===false)return CORE.toast('SKETCH: capa actual no editable');
 CORE.saveHistory();const e=add({type:'polyline',pts,closed:false});S().selected=[e.id];CORE.updateAll();CORE.toast('SKETCH · polilínea editable · '+pts.length+' puntos');
}}));
alt(['SPLINEDIT'],'Las splines se editan con pinzamientos en sus puntos de ajuste o con PEDIT.');
// BLEND: cubic Bezier with endpoint tangency, stored as an editable sampled polyline.
function blendCurve(e1,p1,e2,p2){
 const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 function end(e,p){
  if(!point(p)||!e||e.closed||e.xref||e.wall2d||e.splineFit||e.bulge||e.bulges?.some(v=>v!==0)||e.holes?.length)throw Error('BLEND: elegí líneas o polilíneas abiertas rectas');
  const a=e.type==='line'?[e.a,e.b]:e.type==='polyline'?e.pts:null;
  if(!Array.isArray(a)||a.length<2||!a.every(q=>point(q)&&!q.z&&!q.bulge))throw Error('BLEND: geometría incompatible');
  const dist=q=>Math.hypot(q.x-p.x,q.y-p.y);
  const first=dist(a[0])<=dist(a.at(-1)),q=first?a[0]:a.at(-1),n=first?a[1]:a.at(-2);
  const len=Math.hypot(q.x-n.x,q.y-n.y);
  if(!Number.isFinite(len)||len<=0)throw Error('BLEND: extremo degenerado');
  return {q:{x:q.x,y:q.y},u:{x:(q.x-n.x)/len,y:(q.y-n.y)/len}};
 }
 if(e1===e2||e1?.id!=null&&e1.id===e2?.id)throw Error('BLEND: seleccioná dos objetos diferentes');
 const a=end(e1,p1),b=end(e2,p2),d=Math.hypot(b.q.x-a.q.x,b.q.y-a.q.y);
 if(!Number.isFinite(d)||d<=0)throw Error('BLEND: los extremos coinciden');
 const h=d/3,A=a.q,D=b.q,B={x:A.x+h*a.u.x,y:A.y+h*a.u.y},C={x:D.x+h*b.u.x,y:D.y+h*b.u.y};
 if(![B,C].every(point))throw Error('BLEND: coordenadas fuera de rango');
 const pts=[A];
 for(let i=1;i<48;i++){const t=i/48,s=1-t;pts.push({x:s*s*s*A.x+3*s*s*t*B.x+3*s*t*t*C.x+t*t*t*D.x,y:s*s*s*A.y+3*s*s*t*B.y+3*s*t*t*C.y+t*t*t*D.y});}
 pts.push(D);if(!pts.every(point)||pts.some((q,i)=>i>0&&q.x===pts[i-1].x&&q.y===pts[i-1].y))throw Error('BLEND: curva no representable');
 return pts;
}
reg(['BLEND','UNIRCURVAS'],()=>{
 const allowed=e=>e&&!e.cadHidden&&CORE.layerFor(e)?.visible!==false&&!CORE.layerFor(e)?.frozen;
 pick({mode:'object',label:'BLEND · elegí el primer objeto cerca del extremo',done:(a,p)=>{
  if(!allowed(a))return CORE.toast('BLEND: objeto no disponible');
  pick({mode:'object',label:'BLEND · elegí el segundo objeto cerca del extremo',done:(b,q)=>{
   try{
    if(!S().entities.includes(a)||!S().entities.includes(b)||!allowed(a)||!allowed(b))throw Error('BLEND: objeto no disponible');
    const layer=S().layers.find(l=>l.id===S().layerId);
    if(!layer||layer.locked||layer.frozen||layer.visible===false)throw Error('BLEND: capa actual bloqueada u oculta');
    const pts=blendCurve(a,p,b,q);
    CORE.saveHistory();const entity=add({type:'polyline',pts,closed:false});S().selected=[entity.id];CORE.updateAll();CORE.toast('BLEND · curva tangencial aproximada; originales conservados');
   }catch(e){CORE.toast(e.message)}
  }});
 }});
});
alt(['JUSTIFYTEXT'],'La justificación del texto se cambia en PROPIEDADES.');
alt(['TOLERANCE'],'Esta variante de cota todavía no está disponible.');
reg(['LAYWALK','RECORRERCAPAS'],()=>{
 const st=S();if(!st.layers.length)return CORE.toast('Sin capas');
 if(document.getElementById('cadLayerWalkDialog'))return;
 const dlg=document.createElement('dialog');dlg.id='cadLayerWalkDialog';dlg.style.cssText='width:min(420px,90vw);max-height:80vh;background:#f8f2e4;color:#26343d;border:1px solid #ad9e83;padding:12px;border-radius:8px';
 dlg.innerHTML='<form method="dialog"><b>LAYWALK · Recorrer capas</b><p>Explorá las capas y sus cantidades. Aplicar conserva la selección de capas visibles; Cancelar no cambia el dibujo.</p><select multiple size="12" style="width:100%"></select><p data-count></p><p><button value="apply">Aplicar visibilidad</button> <button value="cancel">Cancelar</button></p></form>';
 const original=st.layers,select=dlg.querySelector('select'),counts=new Map();for(const e of st.entities)counts.set(String(e.layer),(counts.get(String(e.layer))||0)+1);
 for(const l of original){const o=new Option(l.name+' · '+(counts.get(String(l.id))||0)+' objetos',String(l.id));o.selected=!!l.visible;select.append(o)}
 const chosen=()=>new Set(Array.from(select.selectedOptions,o=>o.value));const refresh=()=>{const ids=chosen();dlg.querySelector('[data-count]').textContent=ids.size+' capas · '+Array.from(ids).reduce((n,id)=>n+(counts.get(id)||0),0)+' objetos';};select.addEventListener('change',refresh);refresh();
 dlg.addEventListener('close',()=>{if(dlg.returnValue==='apply'&&S().layers===original){const ids=chosen();if(original.some(l=>!!l.visible!==ids.has(String(l.id)))){CORE.saveHistory();for(const l of original)l.visible=ids.has(String(l.id));CORE.updateAll();}}dlg.remove();},{once:true});
 document.body.append(dlg);dlg.showModal();
});
alt(['LIMITS'],'No hace falta definir límites: el dibujo es ilimitado y las láminas definen el papel.');
alt(['CLOSE'],'El dibujo se guarda solo; para empezar otro usá NEW.');
alt(['OPTIONS','OP'],'Las opciones están en el menú de cada barra de estado (▾) y en Workspace / Background.');
reg(['IMAGE','IMAGEATTACH','ADJUNTARIMAGEN'],()=>{
 if(typeof window.CAD2D_IMPORT_FILE!=='function')return CORE.toast('Importador de imágenes no disponible');
 const input=document.createElement('input');input.type='file';input.accept='.png,.jpg,.jpeg,.webp,.gif,.bmp';input.addEventListener('change',async()=>{const f=input.files?.[0];if(f)await window.CAD2D_IMPORT_FILE(f)},{once:true});input.click();
});

/* ---------- Blackline Script: bounded declarative CAD geometry, no eval ---------- */
function parseBlacklineScript(source,layers,current){
 const fail=(line,msg)=>{throw Error('Line / Línea '+line+': '+msg)};
 if(typeof source!=='string'||source.length>100000)throw Error('Maximum script size: 100 KB');
 const rows=source.split(/\r?\n/);if(rows.length>2000)throw Error('Maximum 2000 lines');
 let layer=layers.find(l=>l.id===current);const entities=[];
 const usable=(l,n)=>{if(!l||l.locked||l.visible===false)fail(n,'Layer missing, hidden or locked / Capa inexistente, oculta o bloqueada');return l};
 const p=(x,y)=>({x,y});
 for(let i=0;i<rows.length;i++){
  const n=i+1,line=rows[i].trim();
  if(!line||line.startsWith('#')||line.startsWith('//'))continue;
  const m=line.match(/^(\S+)(?:\s+(.+))?$/),cmd=m[1].toUpperCase(),tail=(m[2]||'').trim();
  if(cmd==='LAYER'||cmd==='CAPA'){
   const name=tail.toLowerCase();if(!name)fail(n,'Layer name required');
   layer=usable(layers.find(l=>String(l.name).toLowerCase()===name),n);continue;
  }
  const args=tail?tail.split(/\s+/):[];
  if(args.some(a=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(a)))fail(n,'Use numeric coordinates separated by spaces (decimal point)');
  const v=args.map(Number);if(v.some(a=>!Number.isFinite(a)||Math.abs(a)>1e9))fail(n,'Coordinate outside supported range');
  const arity=k=>{if(v.length!==k)fail(n,'Expected '+k+' numeric values')};
  let e;
  switch(cmd){
   case 'LINE':case 'LINEA':
    arity(4);if(v[0]===v[2]&&v[1]===v[3])fail(n,'Zero-length line');
    e={type:'line',a:p(v[0],v[1]),b:p(v[2],v[3])};break;
   case 'RECT':case 'RECTANGLE':case 'RECTANGULO':
    arity(4);if(v[0]===v[2]||v[1]===v[3])fail(n,'Zero-area rectangle');
    e={type:'polyline',pts:[p(v[0],v[1]),p(v[2],v[1]),p(v[2],v[3]),p(v[0],v[3])],closed:true};break;
   case 'CIRCLE':case 'CIRCULO':
    arity(3);if(v[2]<=0)fail(n,'Radius must be positive');e={type:'circle',c:p(v[0],v[1]),r:v[2]};break;
   case 'POINT':case 'PUNTO':
    arity(2);e={type:'point',p:p(v[0],v[1])};break;
   case 'POLYLINE':case 'PLINE':case 'POLILINEA':case 'POLYGON':case 'POLIGONO':{
    const closed=cmd==='POLYGON'||cmd==='POLIGONO';
    if(v.length%2||v.length<(closed?6:4)||v.length>400)fail(n,'Invalid vertex count (maximum 200)');
    const pts=[];for(let j=0;j<v.length;j+=2){const q=p(v[j],v[j+1]);if(pts.length&&pts.at(-1).x===q.x&&pts.at(-1).y===q.y)fail(n,'Repeated consecutive vertex');pts.push(q);}
    if(closed){if(pts[0].x===pts.at(-1).x&&pts[0].y===pts.at(-1).y)fail(n,'Do not repeat the first vertex');let area=0;for(let k=0;k<pts.length;k++){const a=pts[k],b=pts[(k+1)%pts.length];area+=a.x*b.y-a.y*b.x}if(Math.abs(area)<1e-12)fail(n,'Zero-area polygon');}
    e={type:'polyline',pts,closed};break;
   }
   default:fail(n,'Unsupported command: '+cmd);
  }
  entities.push({...e,layer:usable(layer,n).id});if(entities.length>1000)fail(n,'Maximum 1000 entities');
 }
 if(!entities.length)throw Error('No geometry / Sin geometría');
 return entities;
}
function runBlacklineScript(source){
 const st=S();
 if(pk.on||CORE.blockEdit?.()||st.tool!=='select'||st.stage.length)throw Error('Finish the active command / Terminá el comando activo');
 const entities=parseBlacklineScript(source,st.layers,st.layerId);
 CORE.saveHistory();
 for(const e of entities)add(e);
 CORE.updateAll();
 return entities.length;
}
function openBlacklineScript(){
 if($('cadBlacklineScript'))return;
 const dialog=document.createElement('dialog');dialog.id='cadBlacklineScript';
 dialog.style.cssText='width:min(680px,92vw);max-height:85vh;overflow:auto;background:var(--panel,#faf7ee);color:var(--text,#25313b);border:1px solid #82929b;border-radius:8px;padding:16px';
 const es=()=>{try{return /^es/i.test(localStorage.getItem('cad2d-alias-language')||'')}catch(e){return false}};
 const L=(a,b)=>es()?a:b;
 const title=document.createElement('h2');title.textContent='Blackline Script';
 const help=document.createElement('p');help.textContent=L('Coordenadas en unidades actuales. Una orden por línea, números separados por espacios y punto decimal. CAPA nombre, LINE, RECT, CIRCLE, POINT, POLYLINE, POLYGON. # comentario.','Current drawing units. One command per line, numbers separated by spaces and decimal point. LAYER name, LINE, RECT, CIRCLE, POINT, POLYLINE, POLYGON. # comment.');
 const area=document.createElement('textarea');area.rows=12;area.setAttribute('aria-label','Blackline Script');area.spellcheck=false;area.style.cssText='box-sizing:border-box;width:100%;font:13px monospace;resize:vertical';area.placeholder='# Example / Ejemplo\nRECT 0 0 10 5\nLINE 0 0 10 5\nCIRCLE 2 2 0.5';
 const status=document.createElement('p');status.setAttribute('role','status');
 const button=(text,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=text;b.onclick=fn;return b};
 const validate=()=>{try{const st=S(),v=parseBlacklineScript(area.value,st.layers,st.layerId);status.textContent=v.length+L(' entidades válidas (sin modificar el dibujo)',' valid entities (drawing unchanged)')}catch(e){status.textContent=e.message}};
 const run=()=>{try{const n=runBlacklineScript(area.value);CORE.toast('Blackline Script · '+n+' entities');dialog.close()}catch(e){status.textContent=e.message}};
 const load=document.createElement('input');load.type='file';load.accept='.txt,.bls,text/plain';load.setAttribute('aria-label',L('Abrir script','Open script'));
 load.onchange=async()=>{try{const file=load.files?.[0];if(!file)return;if(file.size>100000)throw Error('Maximum script size: 100 KB');area.value=await file.text();validate()}catch(e){status.textContent=e.message}};
 const save=()=>{try{if(area.value.length>100000)throw Error('Maximum script size: 100 KB');const url=URL.createObjectURL(new Blob([area.value],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='blackline-script.bls';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){status.textContent=e.message}};
 const actions=document.createElement('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px';actions.append(button(L('Validar','Validate'),validate),button(L('Ejecutar','Run'),run),button(L('Guardar script','Save script'),save),button(L('Cerrar','Close'),()=>dialog.close()));
 dialog.append(title,help,area,load,status,actions);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();area.focus();
}
reg(['BLSCRIPT','BLACKLINESCRIPT','MACROCAD'],openBlacklineScript);
window.CAD2D_SCRIPT=Object.freeze({parse:parseBlacklineScript,run:runBlacklineScript});

Object.assign(EXT.commands,C);

/* ---------- Shift + clic derecho: referencias a objetos ---------- */
const OSN={END:'Punto final',MID:'Punto medio',INT:'Intersección',CENTER:'Centro',QUAD:'Cuadrante',TAN:'Tangente',PERP:'Perpendicular',NEAREST:'Cercano',POINT:'Vértice / nodo',EXT:'Extensión',PAR:'Paralelo'};
function osnapMenu(x,y){
 $('cadOsnapMenu')?.remove();if(!CORE.osnap)return;
 const m=document.createElement('div');m.id='cadOsnapMenu';m.setAttribute('role','menu');
 m.style.cssText='position:fixed;z-index:9100;background:#141c24;border:1px solid #4d6676;border-radius:8px;padding:5px;display:grid;gap:2px;min-width:200px;box-shadow:0 10px 30px rgba(0,0,0,.45);font-size:12px';
 m.innerHTML='<div style="font-size:10px;color:#9cb1bc;padding:2px 6px">REFERENCIAS A OBJETOS · Shift + clic derecho</div>';
 const item=(label,fn,checked)=>{const b=document.createElement('button');b.type='button';b.className='btn';b.style.textAlign='left';b.setAttribute('role','menuitemcheckbox');b.setAttribute('aria-checked',String(!!checked));b.textContent=(checked?'✓ ':'   ')+label;b.onclick=()=>{fn();m.remove()};m.append(b)};
 for(const t of CORE.osnap.types())item(OSN[t]||t,()=>CORE.osnap.toggle(t),CORE.osnap.has(t));
 item('Todas',()=>CORE.osnap.set(CORE.osnap.types()));item('Ninguna',()=>CORE.osnap.set([]));
 document.body.append(m);m.style.left=Math.min(x,innerWidth-m.offsetWidth-8)+'px';m.style.top=Math.min(y,innerHeight-m.offsetHeight-8)+'px';
 const away=e=>{if(!m.contains(e.target)){m.remove();document.removeEventListener('pointerdown',away,true)}};setTimeout(()=>document.addEventListener('pointerdown',away,true),0);
}
CORE.canvas.addEventListener('contextmenu',ev=>{if(!ev.shiftKey)return;ev.preventDefault();ev.stopImmediatePropagation();osnapMenu(ev.clientX,ev.clientY)},true);
// Point-picking commands finish their own selection before the main canvas handler.
CORE.canvas.addEventListener('contextmenu',ev=>{
 if(ev.shiftKey||ev.ctrlKey||!pk.on)return;
 ev.preventDefault();ev.stopImmediatePropagation();
 const done=pk.done,pts=pk.pts.slice(),mode=pk.mode;endPick();
 if(mode==='multi'&&done)done(pts,true);
},true);

/* ---------- Menú contextual ---------- */
EXT.context.push(({item,active,count})=>{
 if(active){
  const t=S().tool,n=S().stage.length,opt=(label,key)=>item(label+' ['+key+']',()=>CORE.command(key));
  const OPTS={
   line:n?[opt('Undo','U'),opt('Close','C')]:[],polyline:n?[opt('Undo','U'),opt('Close','C')]:[],
   wall2d:[opt('Thickness','T'),opt('Justify','J'),...(n?[opt('Undo','U')]:[])],
   circle:n===1?[opt('Diameter','D'),opt('Radius','R')]:[],rect:n===1?[opt('Dimensions','D')]:[],
   arc:n?[]:[opt('Center','C')],fillet:[opt('Radius','R')],chamfer:[opt('Distance','D')],
   zoomWindow:[opt('Extents','E'),opt('Previous','P'),opt('Zoom out','-'),opt('Zoom in','+')]
  };
  const extra=OPTS[t]||[];
  const recent=[...new Set(CORE.commandHistory().slice().reverse())].filter(x=>!/^[0-9.,@<+\-]/.test(x)).slice(0,5);
  return {top:extra,bottom:[item('Referencias a objetos… · Shift+clic derecho',()=>{const r=CORE.canvas.getBoundingClientRect();osnapMenu(r.left+r.width/2,r.top+r.height/2)}),...recent.map(r=>item('↻ Entrada reciente: '+r,()=>CORE.command(r)))]};
 }
 const out=[],s=sel();
 if(count){
  out.push(item('Capa: aislar · CAPAISO',()=>C.CAPAISO()),item('Capa: desactivar · CAPADES',()=>C.CAPADES()),item('Capa: hacer actual · CAPAACTUAL',()=>C.CAPAACTUAL()),item('Zoom a objeto · ZO',()=>C.ZO()),item('Color y línea por capa · PORCAPA',()=>C.PORCAPA()));
  if(s.some(e=>e.type==='dimension'))out.push(item('Cota continua · ACOCONT',()=>C.ACOCONT()),item('Cota línea base · ACOLINEABASE',()=>C.ACOLINEABASE()));
  if(s.some(e=>e.type==='circle'||e.type==='arc'))out.push(item('Marca de centro · MARCACENTRO',()=>C.MARCACENTRO()));
  if(s.filter(e=>e.type==='line').length===2)out.push(item('Línea de centro · LINEACENTRO',()=>C.LINEACENTRO()));
  out.push(item('Matriz sobre camino · MATRIZCAMINO',()=>C.MATRIZCAMINO()));
 }else{
  if(layIsoBackup)out.push(item('Restaurar capas · CAPAUNISO',()=>C.CAPAUNISO()));
  if(S().layers.some(l=>!l.visible))out.push(item('Encender todas las capas · CAPAACT',()=>C.CAPAACT()));
  out.push(item('Calculadora · CAL',()=>C.CAL()),item('Buscar y reemplazar texto · BUSCAR',()=>C.BUSCAR()),item('Estado del dibujo · ESTADO',()=>C.ESTADO()));
 }
 return out;
});
window.CAD2D_PLUS=Object.freeze({calc,catmull,pick,commands:Object.keys(C)});
})();
