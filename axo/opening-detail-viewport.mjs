/* Native AXO opening detail viewports. Every edge is an actual intersection
 * of the hosted model geometry; a presentation crop does not infer profiles,
 * seals, lintels, reinforcement, properties or materials. */
import {solids,faces} from './model.mjs';
import {loops} from './caps.mjs';
export const OPENING_DETAIL_SCALES=[10,15,20,25,50,75,100];
const TYPES={vertical:['Whole vertical section','Corte vertical completo'],head:['Head / lintel zone','Dintel / zona de cabezal'],sill:['Sill / lower reveal','Antepecho / encuentro inferior'],threshold:['Threshold','Umbral'],horizontal:['Whole horizontal section','Corte horizontal completo'],'jamb-left':['Left jamb in plan','Jamba izquierda en planta'],'jamb-right':['Right jamb in plan','Jamba derecha en planta']};
export const openingDetailTypes=kind=>['vertical','head',kind==='door'?'threshold':'sill','horizontal','jamb-left','jamb-right'].map(id=>({id,n:TYPES[id]}));
export const validOpeningDetailType=(type,kind)=>openingDetailTypes(kind).some(x=>x.id===type);
const finite=Number.isFinite,fd=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),vec=(a,b)=>a.map((v,i)=>v-b[i]),F=x=>+x.toFixed(4),m=x=>String(+x.toFixed(3));
function axes(w){const a=(w.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return w.along==='y'?{U:[-s,c,0],V:[c,s,0]}:{U:[c,s,0],V:[-s,c,0]}}
/** Actual hosted openings only; no inferred opening from an unclassified line. */
export function hostedOpenings(model,level=null){
 const result=[];for(const [wi,w] of (model?.parts||[]).entries()){
  if(w.t!=='wall'||!['x','y'].includes(w.along)||![w.x,w.y,w.z,w.len,w.th,w.h].every(finite)||!(w.len>.1&&w.th>.01&&w.h>.1))continue;
  if(finite(level)&&Math.abs(w.z-level)>.16)continue;
  const {U,V}=axes(w);
  for(const [oi,o] of (w.openings||[]).entries()){
   if(o.void||![o.at,o.w,o.h,o.sill].every(finite)||o.w<=.05||o.h<=.05||o.sill<0||Math.abs(o.at)+o.w/2>w.len/2+.005||o.sill>=w.h)continue;
   const h=Math.min(o.h,w.h-o.sill);if(h<.05)continue;
   const center=[w.x+U[0]*o.at,w.y+U[1]*o.at,w.z],kind=o.door?'door':'window',key='w'+wi+'-o'+oi;
   result.push({key,kind,wall:w,opening:o,wallIndex:wi,openingIndex:oi,sourceOwner:finite(o.own)?o.own:finite(w.own)?w.own:null,hostOwner:finite(w.own)?w.own:null,U,V,center,width:o.w,height:h,sill:w.z+o.sill,top:w.z+o.sill+h,level:w.z,thickness:w.th})
  }
 }return result
}
export const openingLabel=(o,t)=>t(o.kind==='door'?'Door':'Window',o.kind==='door'?'Puerta':'Ventana')+' '+(o.openingIndex+1)+' · '+t('wall','muro')+' '+(o.wallIndex+1)+' · '+m(o.width)+' × '+m(o.height)+' m · '+t('level','nivel')+' '+m(o.level)+' m';
/** Clip only existing edge segments; never add a line along the clipping rectangle. */
function clip(a,b,box){
 let lo=0,hi=1;const d=[b[0]-a[0],b[1]-a[1]],P=[-d[0],d[0],-d[1],d[1]],Q=[a[0]-box[0],box[2]-a[0],a[1]-box[1],box[3]-a[1]];
 for(let i=0;i<4;i++){if(Math.abs(P[i])<1e-12){if(Q[i]<0)return null;continue}const t=Q[i]/P[i];if(P[i]<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return null}
 const p=[a[0]+lo*d[0],a[1]+lo*d[1]],q=[a[0]+hi*d[0],a[1]+hi*d[1]];return Math.hypot(q[0]-p[0],q[1]-p[1])>1e-6?[p,q]:null
}
export function openingSectionGeometry(model,o,type){
 if(!o||!validOpeningDetailType(type,o.kind))return null;
 const {U,V,center,wall}=o,hor=type==='horizontal'||type.startsWith('jamb-'),local=q=>vec(q,center),proj=hor?q=>[fd(local(q),U),fd(local(q),V)]:q=>[fd(local(q),V),q[2]],n=hor?[0,0,1]:U;
 // A small section probe epsilon avoids coincident faces, not physical offsets.
 const plane=hor?(o.sill+o.height/2+.00037):fd(center,U)+.00037,context=.22,depth=Math.max(o.thickness/2,.05)+.12,half=o.width/2;
 const z=type==='head'?o.top:type==='sill'||type==='threshold'?o.sill:null,edge=type==='jamb-left'?-half:type==='jamb-right'?half:null;
 const extent=hor?[edge==null?-half-context:edge-context,-depth,edge==null?half+context:edge+context,depth]:[-depth,z==null?o.sill-context:z-context,depth,z==null?o.top+context:z+context];
 const P=solids([wall]),extra=hor||!(type==='vertical'||type==='sill'||type==='threshold')?[]:(model.parts||[]).filter(p=>p.k==='slab'&&p.t!=='wall'&&!['pool','terrain','road','roof','plate','flatroof','roofskin'].includes(model.spec?.extra?.[p.own-1]?.o));
 const segments=[],seen=new Set();let slab=false,opening=false;
 for(const p of [...P,...extra]){
  const k=p.k;if(!['wall','window','door','slab'].includes(k)||k==='slab'&&!extra.includes(p))continue;
  // The wall is evaluated with every actual opening intact; local crop selects
  // the named opening region, so neighbors are not filled in or fabricated.
  let lo=Infinity,hi=-Infinity;faces(p,face=>{for(const q of face){const v=fd(q,n);lo=Math.min(lo,v);hi=Math.max(hi,v)}});if(!(lo<plane&&hi>plane))continue;
  for(const L of loops(p,n,plane)){const q=L.map(proj);for(let i=0;i<q.length;i++){const l=clip(q[i],q[(i+1)%q.length],extent);if(!l)continue;const id=k+':'+l.map(v=>v.map(x=>Math.round(x*1e5)).join(',')).sort().join(';');if(seen.has(id))continue;seen.add(id);segments.push({kind:k,a:l[0],b:l[1]});if(k==='slab')slab=true;if(k===o.kind)opening=true}}
  if(segments.length>4000)return null
 }
 if(!segments.length)return null;
 return {type,hor,plane,extent,segments,slab,opening,source:{key:o.key,width:o.width,height:o.height,thickness:o.thickness,sill:o.sill,top:o.top,sourceOwner:o.sourceOwner,hostOwner:o.hostOwner}}
}
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function openingDetailCard(record,opening,model,t){
 const scale=+record.scale;if(!OPENING_DETAIL_SCALES.includes(scale)||!opening)return null;
 const G=openingSectionGeometry(model,opening,record.openingType);if(!G)return null;
 const [x0,y0,x1,y1]=G.extent,u=1000/scale,dx=(x1-x0)*u,dy=(y1-y0)*u,W=Math.max(182,Math.ceil(dx+32)),H=Math.ceil(dy+53),at=p=>[12+(p[0]-x0)*u,22+(y1-p[1])*u],prims=[];
 for(const q of G.segments)prims.push({t:'line',a:at(q.a),b:at(q.b),w:q.kind==='wall'||q.kind==='slab'?.35:.20,layer:q.kind});
 const n=prims.length,txt=(x,y,s,h=2.6,b=false)=>prims.push({p:[x,y],s,h,b});
 txt(3,9,t('Native hosted opening · local section','Abertura alojada en muro · corte local')+' · 1:'+scale,3,true);
 txt(3,15,openingLabel(opening,t),2.7);
 // Source dimensional labels, not inferred profile dimensions.
 txt(3,H-24,t('Host wall thickness: ','Espesor de muro de origen: ')+m(opening.thickness)+' m · '+t('Sill/threshold above host base: ','Base del vano sobre muro: ')+m(opening.sill-opening.level)+' m');
 if(!G.opening)txt(3,H-19,t('No frame/leaf intersects this exact cut.','Ningún marco/hoja intersecta este corte exacto.'));
 else txt(3,H-19,t('Modeled outlines only; profile material/assembly not established.','Contornos modelados; perfiles, material y montaje no verificados.'));
 if(['sill','threshold','vertical'].includes(record.openingType))txt(3,H-14,G.slab?t('Actual slab geometry intersects this local section.','Geometría de losa real intersectada en este corte.'):t('Support/threshold build-up not modeled in this cut.','Apoyo/composición del umbral no modelado en este corte.'));
 return {cutDetail:true,opening:true,openingKind:opening.kind,openingType:record.openingType,openingKey:opening.key,detailId:record.id,detailRef:record.ref,detailScale:scale,detailTitle:record.title||'',title:record.title||openingLabel(opening,t)+' · '+t(...TYPES[record.openingType]),anchor:null,note:t('Model geometry only; check and adapt before execution. Not a construction specification.','Solo geometría del modelo; verificar y adaptar. No es un detalle ejecutivo.'),prims,W,H,geometryCount:n,source:G.source};
}
export function openingDetailArtwork(T,x=0,y=0,z=1){
 const X=n=>F(x+n*z),Y=n=>F(y+n*z),xy=p=>X(p[0])+' '+Y(p[1]),out=[];
 for(const q of T.prims){if(q.t==='line')out.push('<path d="M'+xy(q.a)+'L'+xy(q.b)+'" fill="none" stroke="#111" stroke-width="'+q.w+'" data-opening-layer="'+e(q.layer)+'"/>');else out.push('<text x="'+X(q.p[0])+'" y="'+Y(q.p[1])+'" font-size="'+F(q.h*z)+'"'+(q.b?' font-weight="600"':'')+'>'+e(q.s)+'</text>')}
 return '<g data-linked-cut-detail="'+e(T.detailRef)+'" data-opening-detail="'+e(T.openingKey)+'" data-opening-kind="'+e(T.openingKind)+'" data-opening-type="'+e(T.openingType)+'" data-opening-scale="'+T.detailScale+'" data-opening-width-m="'+F(T.source.width)+'" data-opening-height-m="'+F(T.source.height)+'" data-opening-wall-thickness-m="'+F(T.source.thickness)+'"'+(T.source.sourceOwner!=null?' data-opening-owner="'+e(T.source.sourceOwner)+'"':'')+(T.source.hostOwner!=null?' data-opening-host="'+e(T.source.hostOwner)+'"':'')+'>'+out.join('')+'<text x="'+X(1)+'" y="'+Y(3.6)+'" font-size="'+F(3*z)+'" font-weight="600">'+e(T.title)+'</text><text x="'+X(1)+'" y="'+Y(T.H-.8)+'" font-size="'+F(2.4*z)+'">'+e(T.note)+'</text></g>'
}
