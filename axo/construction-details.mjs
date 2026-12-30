/* Model-only details for AXO sheets. Never derive structural designs or unmodelled geometry. */
import {solids,faces} from './model.mjs';
import {loops} from './caps.mjs';
export const DETAIL_KINDS={stair:['Stair','Escalera'],slab:['Slab','Losa'],beam:['Beam','Viga'],column:['Column','Columna'],footing:['Foundation','Fundación']};
const dot=(p,n)=>p.reduce((s,x,i)=>s+x*n[i],0);
const extent=(v,d)=>v.reduce(([lo,hi],p)=>{const n=dot(p,d);return [Math.min(lo,n),Math.max(hi,n)]},[Infinity,-Infinity]);
const sourcePart=(m,p)=>m.spec?.extra?.[p.own-1];
/** Group only geometrically connected individual treads from the known
 * native parametric house builder. Distinct levels/flights stay distinct.
 * Never infer a missing tread, landing, or stair from other object classes. */
function houseFlights(parts){
 const P=parts.filter(p=>p.t==='box'&&[p.x,p.y,p.z,p.w,p.d,p.h].every(Number.isFinite)&&p.h>.01),adj=P.map(()=>[]);
 const pair=(a,b)=>{
  if(Math.abs((a.rot||0)-(b.rot||0))>1e-5||a.along!==b.along)return false;
  const angle=((a.rot||0)+(a.along==='y'?90:0))*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),dx=b.x-a.x,dy=b.y-a.y,u=Math.abs(dx*c+dy*s),v=Math.abs(-dx*s+dy*c),rise=Math.abs((b.z+b.h)-(a.z+a.h)),axis=(along,cross,depth1,depth2,width1,width2)=>depth1>=.12&&depth2>=.12&&depth1<=.65&&depth2<=.65&&Math.abs(depth1-depth2)<.06&&Math.abs(width1-width2)<.06&&cross<=.05&&Math.abs(along-(depth1+depth2)/2)<=.08;
  return rise>=.04&&rise<=.35&&Math.abs(a.z-b.z)<=.36&&(axis(u,v,a.w,b.w,a.d,b.d)||axis(v,u,a.d,b.d,a.w,b.w))
 };
 for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++)if(pair(P[i],P[j])){adj[i].push(j);adj[j].push(i)}
 const seen=new Set(),groups=[];for(let i=0;i<P.length;i++){if(seen.has(i))continue;const walk=[i],ids=[];seen.add(i);while(walk.length){const x=walk.pop();ids.push(x);for(const y of adj[x])if(!seen.has(y)){seen.add(y);walk.push(y)}}
  // A connected monotonic chain of 3+ actual treads, not an isolated box.
  if(ids.length<3||ids.some(x=>adj[x].length>2)||ids.filter(x=>adj[x].length===1).length!==2)continue;
  const sorted=ids.map(x=>P[x]).sort((a,b)=>(a.z+a.h)-(b.z+b.h)),rise=sorted.slice(1).map((p,j)=>(p.z+p.h)-(sorted[j].z+sorted[j].h));if(rise.some(x=>x<.04||x>.35))continue;
  groups.push(sorted)
 }return groups
}
const isNativeStair=s=>!!s&&/^(?:stair|ustair|spiral|stair-[\\w-]+)$/.test(s.o||'');
/** Only classified solid parts, grouped by model object and instance. */
export function detailCandidates(m){
 const groups=Object.fromEntries(Object.keys(DETAIL_KINDS).map(k=>[k,[]])), map=new Map(),baseStairs=[];
 for(const p of solids(m.parts||[])){
  if(!Object.hasOwn(groups,p.k)||!['box','cyl','mesh','profile','bar'].includes(p.t))continue;
  const src=sourcePart(m,p);
  if(p.k==='column'&&src&&['stair','ustair'].includes(src.o))continue;
  if(p.k==='slab'&&src&&['plate','pool','roof','terrain','road'].includes(src.o))continue;
  if(p.k==='stair'){
    if(src?.o==='ramp')continue;
    if(!src&&!p.own&&m.spec?.type==='house'&&p.t==='box'){baseStairs.push(p);continue}
  }
  const native=p.k==='stair'&&isNativeStair(src)&&p.own;
  const id=p.k+':'+(p.own||'base')+':'+(native?'native-stair':p.g||'part'+map.size);
  if(!map.has(id)){const g={id,kind:p.k,parts:[],source:src};map.set(id,g);groups[p.k].push(g)}
  map.get(id).parts.push(p);
 }
 for(const P of houseFlights(baseStairs))groups.stair.push({id:'stair:base:flight'+groups.stair.length,kind:'stair',parts:P,measuredFlight:true});
 // One classified box is not evidence of a complete staircase; native mesh
 // or multiple sourced stair parts remain valid without inventing geometry.
 groups.stair=groups.stair.filter(g=>g.parts.length>1||g.parts.some(p=>p.t==='mesh'||p.t==='profile'));
 return groups;
}
function polygons(parts){
 const out=[];let limited=false;
 for(const p of parts){faces(p,v=>{if(out.length>=1800){limited=true;return}if(v.every(q=>q.every(Number.isFinite)))out.push(v)})}
 return limited?null:out;
}
const SCALE=[5,10,20,25,50,75,100,125,150,200,250,500,750,1000,2000];
const round=x=>Number(x.toFixed(3)).toString();
export function stairMeasure(g,u,v){
 if(!(g.source?.o==='stair'||g.measuredFlight===true)||g.parts.length<3||g.parts.some(p=>p.t!=='box'))return null;
 const P=g.parts.map(p=>({u:dot([p.x,p.y,0],u),v:dot([p.x,p.y,0],v),z:p.z+p.h})).sort((a,b)=>a.z-b.z),run=P.slice(1).map((p,i)=>p.v-P[i].v),rise=P.slice(1).map((p,i)=>p.z-P[i].z);
 const consistent=a=>a.every(x=>Math.abs(x-a[0])<.003);
 if(!consistent(run)||!consistent(rise)||!consistent(P.map(p=>p.u))||Math.abs(run[0])<.04||rise[0]<.04)return null;
 return {tread:Math.abs(run[0]),riser:rise[0],steps:P.length};
}
export function constructionCard(kind,g,t,cuts=[]){
 const title=t(...DETAIL_KINDS[kind]),W=205,prims=[],tx=(x,y,s,h=2.55,b=false)=>prims.push({p:[x,y],s,h,b}),line=(a,b,w=.18,dash=false)=>prims.push({t:'line',a,b,w,dash});
 const disclaimer=t('Model geometry only; not for construction.','Solo geometría del modelo; no apto para obra.');
 const finish=(H,note=disclaimer,metrics={})=>({construction:kind,title,W,H,note,prims,metrics});
 const missing=reason=>{tx(2,12,reason);tx(2,17,t('Pending: source geometry, materials, connections and checks.','Pendiente: geometría, materiales, uniones y verificaciones.'));if(kind==='footing')tx(2,22,t('Foundation type, ground and loads: not determined.','Tipo de fundación, suelo y cargas: sin determinar.'));return finish(31)};
 if(!g)return missing(t('No classified geometry in this model. No assumed shape.','Sin geometría clasificada en el modelo. No se supone una forma.'));
 const P=polygons(g.parts);if(!P?.length)return missing(t('Geometry incomplete or too complex to draw.','Geometría incompleta o demasiado compleja para dibujar.'));
 const points=P.flat(),a=(g.source?.r??g.parts[0]?.rot??0)*Math.PI/180,U=[Math.cos(a),Math.sin(a),0],V=[-Math.sin(a),Math.cos(a),0],Z=[0,0,1],X=extent(points,U),Y=extent(points,V),H=extent(points,Z),dx=X[1]-X[0],dy=Y[1]-Y[0],dz=H[1]-H[0],alongX=dx>=dy;
 const normal=kind==='stair'?(alongX?V:U):(alongX?U:V),tangent=normal===U?V:U,b=normal===U?X:Y,secW=(b[0]+b[1])/2;
 const sec=g.parts.flatMap(p=>loops(p,normal,secW));
 const section=sec.length>0, allSection=section?sec:P,planFaces=P.filter(p=>{const z=p.map(q=>q[2]);return Math.max(...z)-Math.min(...z)<1e-5});
 const plan=(planFaces.length?planFaces:P), xy=p=>[dot(p,U),-dot(p,V)],xz=p=>[dot(p,tangent),-p[2]], B=allSection.flat().map(xz),sx=Math.max(...B.map(p=>p[0]))-Math.min(...B.map(p=>p[0])),sz=Math.max(...B.map(p=>p[1]))-Math.min(...B.map(p=>p[1]));
 const kPlan=SCALE.find(k=>Math.max(dx,dy)*1000/k<=74),kSection=SCALE.find(k=>Math.max(sx,sz)*1000/k<=74);
 if(!kPlan||!kSection)return missing(t('Model geometry is too large for this detail.','Geometría demasiado grande para este detalle.'));
 const draw=(polys,proj,left,top,k)=>{const ps=polys.map(p=>p.map(proj)),all=ps.flat(),xx=all.map(p=>p[0]),yy=all.map(p=>p[1]),x0=Math.min(...xx),y0=Math.min(...yy),w=(Math.max(...xx)-x0)*1000/k,h=(Math.max(...yy)-y0)*1000/k;const map=p=>[left+(92-w)/2+(p[0]-x0)*1000/k,top+(76-h)/2+(p[1]-y0)*1000/k],seen=new Set();
 for(const q of ps)for(let i=0;i<q.length;i++){const a=map(q[i]),b=map(q[(i+1)%q.length]);if(Math.hypot(a[0]-b[0],a[1]-b[1])<.015)continue;const key=[a,b].map(p=>p.map(x=>x.toFixed(2)).join(',')).sort().join(';');if(seen.has(key))continue;seen.add(key);line(a,b,.22)}};
 const crossing=cuts.filter(c=>c.side?.length===4).filter(c=>{const e=extent(points,c.side.slice(0,3));return e[0]<c.side[3]&&e[1]>c.side[3]}).map(c=>c.id==='long'?'A–A':'B–B');
 tx(2,9,t('Model object · ', 'Objeto del modelo · ')+(crossing.length?t('intersects ','intersecta ')+crossing.join(', '):t('local detail','detalle local')));
 tx(2,14,t('Plan geometry','Geometría en planta')+' 1:'+kPlan,2.8,true);tx(105,14,(section?t('Local section','Corte local'):t('Projection (not cut)','Proyección (no corte)'))+' 1:'+kSection,2.8,true);
 draw(plan,xy,2,17,kPlan);draw(allSection,xz,105,17,kSection);
 tx(2,99,t('Model extent X × Y × Z: ','Extensión del modelo X × Y × Z: ')+[dx,dy,dz].map(round).join(' × ')+' m');
 let yy=104,stairs=null;
 if(kind==='stair'){stairs=stairMeasure(g,normal,tangent);tx(2,yy,stairs?t('Modeled tread/riser: ','Huella/contrahuella modelada: ')+round(stairs.tread)+' / '+round(stairs.riser)+' m':t('Tread/riser: verify source dimensions.','Huella/contrahuella: verificar medidas de origen.'));yy+=5}
 if(kind==='slab'){tx(2,yy,g.parts.length===1&&g.parts[0].t==='box'?t('Modeled thickness: ','Espesor modelado: ')+round(g.parts[0].h)+' m':t('Thickness: confirm in source; vertical extent above.','Espesor: confirmar en origen; arriba, extensión vertical.'));yy+=5}
 tx(2,yy,t('Pending: materials, connections, reinforcement and calculation.','Pendiente: materiales, uniones, armaduras y cálculo.'));yy+=5;
 if(kind==='footing'){tx(2,yy,t('Ground and loads: not verified.','Suelo y cargas: sin verificar.'));yy+=5}
 return finish(yy+5,disclaimer,{dx,dy,dz,kPlan,kSection,stairs,section,crossing});
}
