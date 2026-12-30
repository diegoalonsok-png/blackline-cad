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
// Clip closed section fills separately from visible outlines; never draw a false crop edge.
function cropPolygon(poly,box){
 for(const [axis,edge,sign] of [[0,box[0],1],[0,box[2],-1],[1,box[1],1],[1,box[3],-1]]){const next=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],A=(a[axis]-edge)*sign>=0,B=(b[axis]-edge)*sign>=0;if(A)next.push(a);if(A!==B){const t=(edge-a[axis])/(b[axis]-a[axis]);next.push(a.map((v,j)=>v+(b[j]-v)*t))}}poly=next;if(!poly.length)break}return poly
}
export function openingSectionGeometry(model,o,type){
 if(!o||!validOpeningDetailType(type,o.kind))return null;
 const {U,V,center,wall}=o,hor=type==='horizontal'||type.startsWith('jamb-'),local=q=>vec(q,center),proj=hor?q=>[fd(local(q),U),fd(local(q),V)]:q=>[fd(local(q),V),q[2]],n=hor?[0,0,1]:U;
 const plane=hor?(o.sill+o.height/2+.00037):fd(center,U)+.00037,context=.45,depth=o.thickness/2+.65,half=o.width/2,base=wall.z,top=wall.z+wall.h;
 const edge=type==='jamb-left'?-half:type==='jamb-right'?half:null;
 const extent=hor?[edge==null?-half-context:edge-context,-depth,edge==null?half+context:edge+context,depth]:[-depth,base,depth,top];
 const P=solids([wall]),support=[],segments=[],fills=[],seen=new Set();let slab=false,lower=false,upper=false,foundation=false,opening=false;
 if(!hor)for(const p of solids((model.parts||[]).filter(p=>['slab','roof','footing','foundation'].includes(p.k)&&p.t!=='wall'&&!['pool','terrain','road','plate'].includes(model.spec?.extra?.[p.own-1]?.o)))){
  let l=Infinity,h=-Infinity,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  faces(p,face=>{for(const q of face){const v=fd(q,n),[x,z]=proj(q);l=Math.min(l,v);h=Math.max(h,v);x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}});
  if(!(l<plane&&h>plane)||x0>o.thickness/2+.02||x1< -o.thickness/2-.02)continue;
  const foot=['footing','foundation'].includes(p.k),bot=foot?z1<=base+.1&&z1>=base-.65:z0<=base+.10&&z1>=base-.15&&z1<=base+.65,up=!foot&&z0<=top+.18&&z1>=top-.15&&z0>=top-.65;
  if(!bot&&!up)continue;
  const Q=loops(p,n,plane).map(L=>L.map(proj));if(!Q.some(L=>L.some((q,i)=>clip(q,L[(i+1)%L.length],[-depth,z0-.001,depth,z1+.001]))))continue;
  for(const L of Q){const clipped=cropPolygon(L,[-depth,z0-.001,depth,z1+.001]);if(clipped.length>=3){for(const q of clipped){extent[1]=Math.min(extent[1],q[1]);extent[3]=Math.max(extent[3],q[1])}}}
  support.push({p,bot,up,foot,Q})
 }
 for(const {p,bot,up,foot,Q} of [...P.map(p=>({p})),...support]){
  const k=p.k;if(!['wall','window','door','slab','roof','footing','foundation'].includes(k))continue;
  let lo=Infinity,hi=-Infinity;faces(p,face=>{for(const q of face){const v=fd(q,n);lo=Math.min(lo,v);hi=Math.max(hi,v)}});if(!(lo<plane&&hi>plane))continue;
  const loops2=Q||loops(p,n,plane).map(L=>L.map(proj));let has=false;
  for(const q of loops2){for(let i=0;i<q.length;i++){const l=clip(q[i],q[(i+1)%q.length],extent);if(!l)continue;const id=k+':'+l.map(v=>v.map(x=>Math.round(x*1e5)).join(',')).sort().join(';');if(seen.has(id))continue;seen.add(id);segments.push({kind:k,a:l[0],b:l[1]});has=true;if(k===o.kind)opening=true}}
  if(has&&['wall','slab','roof','footing','foundation'].includes(k)){const rings=loops2.map(L=>cropPolygon(L,extent)).filter(L=>L.length>=3);if(rings.length)fills.push({kind:k,rings})}
  if(has&&Q){if(k==='slab')slab=true;if(bot&&!foot)lower=true;if(up)upper=true;if(foot)foundation=true}
  if(segments.length>4000)return null
 }
 if(!segments.length)return null;
 return {type,hor,plane,extent,segments,fills,slab,lower,upper,foundation,opening,hostBase:base,hostTop:top,source:{key:o.key,width:o.width,height:o.height,thickness:o.thickness,sill:o.sill,top:o.top,sourceOwner:o.sourceOwner,hostOwner:o.hostOwner}}
}
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function openingDetailCard(record,opening,model,t){
 const scale=+record.scale;if(!OPENING_DETAIL_SCALES.includes(scale)||!opening)return null;
 const G=openingSectionGeometry(model,opening,record.openingType);if(!G)return null;
 const [x0,y0,x1,y1]=G.extent,u=1000/scale,dx=(x1-x0)*u,dy=(y1-y0)*u,W=Math.max(100,Math.ceil(dx+46)),H=Math.ceil(dy+30),at=p=>[6+(p[0]-x0)*u,12+(y1-p[1])*u],prims=[],dimensions=[];
 for(const q of G.segments)prims.push({t:'line',a:at(q.a),b:at(q.b),w:['wall','slab','roof','footing','foundation'].includes(q.kind)?.40:.20,layer:q.kind});
 const n=prims.length,txt=(x,y,s,h=2.4,b=false)=>prims.push({p:[x,y],s,h,b});
 const fmt=v=>m(v)+' m',dim=(a,b,label,kind)=>dimensions.push({a,b,label,kind});
 const verticalDim=(x,lo,hi,label,kind)=>{const a=at([x1,lo]),b=at([x1,hi]);dim([x,a[1]],[x,b[1]],label,kind)};
 if(!G.hor){
  verticalDim(dx+13,G.hostBase,G.hostTop,fmt(G.hostTop-G.hostBase),'host');
  verticalDim(dx+26,opening.sill,opening.top,fmt(opening.height),'opening');
  if(opening.sill>G.hostBase+.04)verticalDim(dx+26,G.hostBase,opening.sill,fmt(opening.sill-G.hostBase),'sill');
  const focus=record.openingType==='head'?opening.top:['sill','threshold'].includes(record.openingType)?opening.sill:null;
  if(focus!==null)dimensions.push({a:at([0,focus]),b:[dx+7,at([0,focus])[1]],kind:'focus',label:t(...TYPES[record.openingType]).split(' / ')[0]});
 }else if(record.openingType==='horizontal'){const a=at([-opening.width/2,0]),b=at([opening.width/2,0]);dim([a[0],dy+16],[b[0],dy+16],fmt(opening.width),'width')}
 const labels=[];if(!G.hor){if(!G.lower)labels.push(t('Base slab','Losa inferior'));if(!G.upper)labels.push(t('Upper slab','Losa superior'));if(G.hostBase<=.3&&!G.foundation)labels.push(t('Footing','Zapata'))}
 if(labels.length)txt(4,H-9,labels.join(' · ')+' '+t('not modeled','no modelado'),2.2);
 txt(4,H-5,t('Wall','Muro')+' '+fmt(opening.thickness)+' · '+t('Opening','Vano')+' '+fmt(opening.width)+' × '+fmt(opening.height),2.4);
 const caption=t(opening.kind==='door'?'Door':'Window',opening.kind==='door'?'Puerta':'Ventana')+' '+(opening.openingIndex+1)+' · '+t('Wall','Muro')+' '+(opening.wallIndex+1)+' · '+t(...TYPES[record.openingType]).split(' / ')[0];
 txt(4,8,t(G.hor?'Actual horizontal cut':'Actual wall-height section',G.hor?'Corte horizontal real':'Corte completo de muro')+' · 1:'+scale,2.8,true);
 return {cutDetail:true,opening:true,openingKind:opening.kind,openingType:record.openingType,openingKey:opening.key,detailId:record.id,detailRef:record.ref,detailScale:scale,detailTitle:record.title||'',title:record.title||caption,anchor:null,note:t('Model outlines; not for construction.','Geometría de origen. No es un detalle ejecutivo.'),prims,dimensions,fills:G.fills.map(q=>({kind:q.kind,rings:q.rings.map(L=>L.map(at))})),W,H,geometryCount:n,sectionHeight:y1-y0,source:G.source};
}
export function openingDetailArtwork(T,x=0,y=0,z=1){
 const X=n=>F(x+n*z),Y=n=>F(y+n*z),xy=p=>X(p[0])+' '+Y(p[1]),out=[],pid='opening-hatch-'+String(T.detailId).replace(/[^a-z0-9_-]/gi,'');
 out.push('<defs><pattern id="'+pid+'" width="2.8" height="2.8" patternUnits="userSpaceOnUse"><path d="M0 2.8L2.8 0" stroke="#999" stroke-width=".16"/></pattern></defs>');
 for(const q of T.fills||[]){const path=q.rings.map(L=>'M'+L.map(xy).join('L')+'Z').join('');out.push('<path d="'+path+'" fill="#eee" fill-rule="evenodd" stroke="none"/><path d="'+path+'" fill="url(#'+pid+')" fill-rule="evenodd" stroke="none" data-opening-poche="'+e(q.kind)+'"/>')}
 for(const d of T.dimensions||[]){const [a,b]=[d.a,d.b],vertical=Math.abs(a[0]-b[0])<.001,focus=d.kind==='focus',mid=a.map((v,i)=>(v+b[i])/2);if(focus){out.push('<path d="M'+xy(a)+'L'+xy(b)+'" fill="none" stroke="#555" stroke-width=".22" stroke-dasharray="2 1" data-opening-focus="true"/>');continue}
 const tick=p=>'M'+xy([p[0]-1,p[1]+1])+'L'+xy([p[0]+1,p[1]-1]);out.push('<path d="M'+xy(a)+'L'+xy(b)+tick(a)+tick(b)+'" fill="none" stroke="#555" stroke-width=".17" data-opening-dimension="'+e(d.kind)+'"/><text x="'+X(mid[0]+(vertical?2:0))+'" y="'+Y(mid[1]-(vertical?0:2))+'" font-size="'+F(2.3*z)+'"'+(vertical?' transform="rotate(-90 '+X(mid[0]+2)+' '+Y(mid[1])+')"':'')+' text-anchor="middle">'+e(d.label)+'</text>')}

 for(const q of T.prims){if(q.t==='line')out.push('<path d="M'+xy(q.a)+'L'+xy(q.b)+'" fill="none" stroke="#111" stroke-width="'+q.w+'" data-opening-layer="'+e(q.layer)+'"/>');else out.push('<text x="'+X(q.p[0])+'" y="'+Y(q.p[1])+'" font-size="'+F(q.h*z)+'"'+(q.b?' font-weight="600"':'')+'>'+e(q.s)+'</text>')}
 return '<g data-linked-cut-detail="'+e(T.detailRef)+'" data-opening-detail="'+e(T.openingKey)+'" data-opening-kind="'+e(T.openingKind)+'" data-opening-type="'+e(T.openingType)+'" data-opening-scale="'+T.detailScale+'" data-opening-section-height-m="'+F(T.sectionHeight)+'" data-opening-width-m="'+F(T.source.width)+'" data-opening-height-m="'+F(T.source.height)+'" data-opening-wall-thickness-m="'+F(T.source.thickness)+'"'+(T.source.sourceOwner!=null?' data-opening-owner="'+e(T.source.sourceOwner)+'"':'')+(T.source.hostOwner!=null?' data-opening-host="'+e(T.source.hostOwner)+'"':'')+'>'+out.join('')+'<text x="'+X(1)+'" y="'+Y(3.6)+'" font-size="'+F(3*z)+'" font-weight="600">'+e(T.title)+'</text><text x="'+X(1)+'" y="'+Y(T.H-.8)+'" font-size="'+F(2.4*z)+'">'+e(T.note)+'</text></g>'
}
