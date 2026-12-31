/* AXO linked construction details: only geometry already intersected by the selected section.
 * No design, assumed reinforcement, dimensions, or invented foundation geometry. */
import {solids,faces} from './model.mjs';
import {loops} from './caps.mjs';
export const CUT_DETAIL_NAMES={
 'wall-slab':['Wall / slab encounter','Encuentro muro / losa'], 'wall-beam':['Wall / beam encounter','Encuentro muro / viga'],
 'wall-column':['Wall / column encounter','Encuentro muro / columna'], 'wall-roof':['Wall / roof encounter','Encuentro muro / cubierta'], 'column-slab':['Column / slab encounter','Encuentro columna / losa'], 'column-beam':['Column / beam encounter','Encuentro columna / viga'], 'stair-wall':['Stair / wall encounter','Encuentro escalera / muro'],
 'window-head':['Window head / lintel zone','Cabezal / zona de dintel de ventana'], 'window-sill':['Window sill','Antepecho de ventana'], 'window-jamb':['Window jamb','Jamba de ventana'], 'door-head':['Door head / lintel zone','Cabezal / zona de dintel de puerta'], 'door-threshold':['Door threshold','Umbral de puerta'], 'door-jamb':['Door jamb','Jamba de puerta'], roof:['Roof in cut','Cubierta en corte'],
 'roof-eave':['Modelled roof overhang edge','Borde de alero modelado'], 'roof-parapet':['Modelled roof parapet base','Base de parapeto modelado'], 'slab-step':['Adjacent slab level transition','Transición de niveles entre losas'], 'stair-landing':['Modelled staircase landing','Descanso de escalera modelado'], 'wall-paving':['Wall / paving encounter','Encuentro muro / solado'], 'paving':['Paving in cut','Solado en corte'],
 'wall-footing':['Wall / foundation encounter','Encuentro muro / fundación'], 'stair-slab':['Stair / slab encounter','Encuentro escalera / losa'],
 window:['Window in cut','Ventana en corte'],door:['Door in cut','Puerta en corte'],stair:['Stair in cut','Escalera en corte'],
 beam:['Beam in cut','Viga en corte'],column:['Column in cut','Columna en corte'],footing:['Foundation in cut','Fundación en corte'],
 slab:['Slab in cut','Losa en corte'],wall:['Wall in cut','Muro en corte']
};
export const CUT_DETAIL_SCALES=[5,10,20,25,50,75,100];
const allowed=new Set(['wall','slab','beam','column','footing','stair','window','door','roof']);
const B=ps=>ps.flat().reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[Infinity,Infinity,-Infinity,-Infinity]);
const mid=b=>[(b[0]+b[2])/2,(b[1]+b[3])/2],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),gap=(a,b)=>Math.hypot(Math.max(0,a[0]-b[2],b[0]-a[2]),Math.max(0,a[1]-b[3],b[1]-a[3]));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,x)=>a.map(y=>x*y);
const nearest=(p,a,b)=>{const d=sub(b,a),l=dot(d,d);return add(a,mul(d,l?Math.max(0,Math.min(1,dot(sub(p,a),d)/l)):0))};
function edgeContact(a,b,c,d){const ab=sub(b,a),cd=sub(d,c),q=sub(c,a),det=cross(ab,cd);if(Math.abs(det)>1e-10){const ua=cross(q,cd)/det,ub=cross(q,ab)/det;if(ua>=0&&ua<=1&&ub>=0&&ub<=1)return {d:0,p:add(a,mul(ab,ua))}}const L=[[a,nearest(a,c,d)],[b,nearest(b,c,d)],[c,nearest(c,a,b)],[d,nearest(d,a,b)]];let best={d:Infinity};for(const [x,y] of L){const q=dist(x,y);if(q<best.d)best={d:q,p:mul(add(x,y),.5)}}return best}
const segments=ps=>ps.flatMap(p=>p.map((a,i)=>[a,p[(i+1)%p.length]]));
function contact(a,b,tol=.035){if(gap(a.bounds,b.bounds)>tol)return null;let best={d:Infinity};for(const p of a.edge)for(const q of b.edge){const c=edgeContact(...p,...q);if(c.d<best.d)best=c;if(best.d<1e-6)return best.p}return best.d<=tol?best.p:null}
const kindOrder=['wall-slab','wall-beam','wall-footing','stair-slab','window','door','stair','beam','column','footing','slab','wall','wall-column','wall-roof','column-slab','column-beam','stair-wall','window-head','window-sill','window-jamb','door-head','door-threshold','door-jamb','roof','roof-eave','roof-parapet','slab-step','stair-landing','wall-paving','paving'];
const idOf=(p,i)=>String(p.own??'base')+':'+String(p.g??i);
export function sectionGeometry(model,side){
 if(!side?.length||side.length!==4||!side.every(Number.isFinite))return {groups:[],candidates:[],axis:0,side:null};
 const axis=Math.abs(side[1])>=Math.abs(side[0])?0:1,n=side.slice(0,3),w=side[3]-.0008,groups=new Map(),extraEdges=[],P=solids(model?.parts||[]);
 let edgeCount=0;
 for(const [i,p] of P.entries()){
  if(!allowed.has(p.k))continue;
  const src=model.spec?.extra?.[p.own-1];if(p.k==='slab'&&src&&['pool','terrain','road'].includes(src.o))continue;if(p.k==='column'&&src&&['stair','ustair'].includes(src.o))continue;
  let lo=Infinity,hi=-Infinity;faces(p,v=>{for(const q of v){const v=dot(q,n);lo=Math.min(v,lo);hi=Math.max(v,hi)}});if(!(lo<w&&hi>w))continue;
  const ps=loops(p,n,w).map(l=>l.map(q=>[q[axis],q[2]])).filter(l=>l.length>=3&&l.every(p=>p.every(Number.isFinite)));
  if(!ps.length)continue;
  edgeCount+=ps.reduce((s,l)=>s+l.length,0);if(edgeCount>15000)return {groups:[],candidates:[],axis,side,limited:true};
  const kind=p.k==='slab'&&src?.o==='roof'?'roof':p.k==='slab'&&src?.o==='plate'?'paving':p.k;
  const key=kind+':'+idOf(p,i);
  if(!groups.has(key))groups.set(key,{key,kind,source:p.own??null,polys:[]});
  groups.get(key).polys.push(...ps);
  // The exact source piece and actual cut outline are both required. Never infer a
  // parapet or overhang from a generic roof silhouette.
  const q=B(ps),z0=src?.z??0,h=src?.p?.h,b=src?.p?.b;const at=(target)=>segments(ps).map(([a,b])=>nearest(target,a,b)).sort((a,b)=>dist(a,target)-dist(b,target))[0];
  if(kind==='roof'&&src?.o==='flatroof'&&Number.isFinite(h)&&Number.isFinite(b)&&b>0&&Math.abs(q[1]-(z0+h))<.002&&Math.abs(q[3]-q[1]-b)<.002){const anchor=at([(q[0]+q[2])/2,q[1]]);if(anchor)extraEdges.push({key:'roof-parapet:'+key+'|'+q.map(x=>Math.round(x*1000)).join(','),kind:'roof-parapet',anchor,scale:20});}
  if(kind==='roof'&&src?.o==='roofskin'&&Number.isFinite(src.p?.eave)&&src.p.eave>0)for(const [x,tag] of [[q[0],'left'],[q[2],'right']]){const points=ps.flat().filter(a=>Math.abs(a[0]-x)<.001).sort((a,b)=>a[1]-b[1]);if(points.length)extraEdges.push({key:'roof-eave:'+key+'|'+tag,kind:'roof-eave',anchor:points[0],scale:20});}
  // The native U-stair explicitly builds a full-width landing box. Use its actual
  // width/depth/height ratios, invariant under uniform scale, not a guessed landing.
  if(kind==='stair'&&src?.o==='ustair'&&p.t==='box'&&Number.isFinite(src.p?.w)&&src.p.w>0&&Number.isFinite(src.p?.gap)&&p.d>0&&Math.abs(p.w/p.d-(2+src.p.gap/src.p.w))<1e-6&&[.15,.2].some(t=>Math.abs(p.h/p.d-t/src.p.w)<1e-6)){const anchor=at([(q[0]+q[2])/2,q[3]]);if(anchor)extraEdges.push({key:'stair-landing:'+key+'|landing',kind:'stair-landing',anchor,scale:20});}
 }
 const all=[...groups.values()].map(g=>({...g,bounds:B(g.polys),edge:segments(g.polys)})),candidates=[];
 // Junctions are only between real intersected outlines within 35 mm on this cut.
 // This identifies local adjacency, not a structural load path or an engineered connection.
 for(const [a,b,k] of [['wall','slab','wall-slab'],['wall','beam','wall-beam'],['wall','footing','wall-footing'],['stair','slab','stair-slab']]){
  for(const u of all.filter(x=>x.kind===a))for(const v of all.filter(x=>x.kind===b)){
   if(candidates.length>=40)break;
   const p=contact(u,v);if(p)candidates.push({key:k+':'+u.key+'|'+v.key,kind:k,anchor:p,scale:10});
  }
 }
 for(const g of all){
  if(g.kind==='paving')continue;
  if(candidates.length>=80)break;
  const box=g.bounds,max=Math.max(box[2]-box[0],box[3]-box[1]),s=g.kind==='stair'?25:g.kind==='beam'||g.kind==='slab'?20:10;
  const anchor=mid(box);candidates.push({key:g.key,kind:g.kind,anchor,scale:max>3&&g.kind==='stair'?50:s});
 }
 // Add further junctions only where original cut edges actually meet.
 for(const [a,b,k] of [['wall','column','wall-column'],['wall','roof','wall-roof'],['column','slab','column-slab'],['column','beam','column-beam'],['stair','wall','stair-wall']]){
  let n=0;for(const u of all.filter(x=>x.kind===a))for(const v of all.filter(x=>x.kind===b)){
   if(n>=12)break;const p=contact(u,v);if(p){candidates.push({key:k+':'+u.key+'|'+v.key,kind:k,anchor:p,scale:20});n++}
  }
 }
 // Older grouped window/door IDs can contain several openings in the same wall;
 // split their section outlines into spatially connected components without changing legacy IDs.
 for(const g of all.filter(q=>q.kind==='window'||q.kind==='door')){
  const todo=g.polys.map((p,i)=>({p,i,b:B([p])}));let idx=0;
  while(todo.length&&idx<24){const first=todo.shift(),component=[first];let changed=true;
   while(changed){changed=false;for(let i=todo.length-1;i>=0;i--)if(component.some(q=>gap(q.b,todo[i].b)<=.035)){component.push(todo.splice(i,1)[0]);changed=true}}
   const ps=component.map(q=>q.p),b=B(ps),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,keys=g.kind==='window'?['window-head','window-sill','window-jamb']:['door-head','door-threshold','door-jamb'];
   const walls=all.filter(q=>q.kind==='wall'),supports=all.filter(q=>['wall','slab','roof'].includes(q.kind));
   // Each target is an actual point on the opening boundary. Label a jamb only if an intersected wall adjoins it.
   const edges=segments(ps),edgeAt=p=>edges.map(([a,b])=>nearest(p,a,b)).sort((a,b)=>dist(a,p)-dist(b,p))[0];
   for(const [name,target,nearby,suffix] of [[keys[0],[cx,b[3]],walls,'top'],[keys[1],[cx,b[1]],supports,'bottom'],[keys[2],[b[0],cy],walls,'left'],[keys[2],[b[2],cy],walls,'right']]){
    const p=edgeAt(target);if(!p||dist(p,target)>.035)continue;
    const hasNeighbor=nearby.some(q=>q.edge.some(([a,b])=>dist(p,nearest(p,a,b))<=.035));if(!hasNeighbor)continue;
    candidates.push({key:name+':'+g.key+'|'+b.map(v=>Math.round(v*1000)).join(',')+'|'+suffix,kind:name,anchor:p,scale:20});
   }idx++;
  }
 }
 // New local source encounters, retaining the old catalogue and its references.
 // Slab steps need a lateral meeting of two distinct intersected slabs with different top levels;
 // vertically stacked layers or merely nearby separated slabs are not called a transition.
 const slabs=all.filter(g=>g.kind==='slab'&&g.source!==null),newKeys=new Set(),n0=candidates.length;
 for(const g of extraEdges)if(candidates.length-n0<40&&!newKeys.has(g.key)){newKeys.add(g.key);candidates.push(g)}
 for(const [i,u] of slabs.entries())for(const v of slabs.slice(i+1)){
  if(candidates.length-n0>=40||u.source===v.source)continue;const a=u.bounds,b=v.bounds,overlap=Math.min(a[2],b[2])-Math.max(a[0],b[0]);
  if(Math.abs(a[3]-b[3])<.02||Math.abs(overlap)>.002)continue;const anchor=contact(u,v,.002);if(anchor)candidates.push({key:'slab-step:'+u.key+'|'+v.key,kind:'slab-step',anchor,scale:20});
 }
 for(const u of all.filter(g=>g.kind==='wall'))for(const v of all.filter(g=>g.kind==='paving')){if(candidates.length-n0>=40)continue;const anchor=contact(u,v,.002);if(anchor)candidates.push({key:'wall-paving:'+u.key+'|'+v.key,kind:'wall-paving',anchor,scale:20});}
 candidates.sort((a,b)=>kindOrder.indexOf(a.kind)-kindOrder.indexOf(b.kind)||a.anchor[0]-b.anchor[0]||a.anchor[1]-b.anchor[1]);
 return {groups:all,candidates,axis,side};
}
// Clip an original segment at the rectangular viewport boundary without inventing a closing edge.
function clip(a,b,r){let lo=0,hi=1;const d=sub(b,a);for(let j=0;j<2;j++){const min=r[j],max=r[j+2];if(Math.abs(d[j])<1e-12){if(a[j]<min||a[j]>max)return null;continue}const t0=(min-a[j])/d[j],t1=(max-a[j])/d[j];lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));if(lo>hi)return null}const p=add(a,mul(d,lo)),q=add(a,mul(d,hi));return dist(p,q)>1e-7?[p,q]:null}
// Neutral graphic hatch: the diagonal line is clipped against the actual section
// polygons (even-odd) and crop. It does not claim any material or new geometry.
const GRAPHIC_KINDS=new Set(['wall-slab','wall-beam','door-head','door-jamb','stair-wall','roof-eave','roof-parapet','slab-step','stair-landing','wall-paving']);
const HATCH_KINDS=new Set(['wall','slab','roof','beam','column','footing','stair','paving']);
function graphicHatch(g,r,step){const out=[];for(let c=Math.ceil((r[0]+r[1])/step)*step;c<r[2]+r[3];c+=step){const hits=[];for(const [a,b] of g.edge){const A=a[0]+a[1],B=b[0]+b[1];if((A<=c&&B>c)||(B<=c&&A>c))hits.push(a[0]+(b[0]-a[0])*(c-A)/(B-A))}hits.sort((a,b)=>a-b);for(let i=0;i+1<hits.length;i+=2){const x=hits[i],y=hits[i+1],p=clip([x,c-x],[y,c-y],r);if(p&&dist(...p)>step*.08)out.push(p)}}return out}
export function linkedCutCard(record,section,t){
 const found=section?.candidates?.find(q=>q.key===record.key),title=record.title||t(...(CUT_DETAIL_NAMES[record.kind]||CUT_DETAIL_NAMES.wall)),W=166,H=104,prims=[];
 const ref=record.ref,cut=record.cutLabel,scale=CUT_DETAIL_SCALES.includes(+record.scale)?+record.scale:20,note=t('Source geometry only; not for construction.','Solo geometría de origen; no apto para obra.');
 const tx=(x,y,s,h=2.55,b=false)=>prims.push({p:[x,y],s,h,b}),line=(a,b,w=.18,dash=false)=>prims.push({t:'line',a,b,w,dash});
 const card={cutDetail:true,detailId:record.id,detailRef:ref,detailScale:scale,detailTitle:record.title||'',title:ref+' · '+title,W,H,note,prims,anchor:null};
 tx(2,10,t('Reference ','Referencia ')+ref+' · '+cut+' · 1:'+scale,2.7,true);
 if(!found){tx(2,23,t('No matching geometry intersects the current cut.','No hay geometría coincidente interceptada por este corte.'),3,true);tx(2,30,t('Adjust the cut or choose another source element.','Ajustá el corte o elegí otro elemento de origen.'));tx(2,37,t('No shape or dimension has been assumed.','No se supuso ninguna forma ni dimensión.'));return card}
 const c=found.anchor,u=1000/scale,bw=154,bh=68,r=[c[0]-bw/2/u,c[1]-bh/2/u,c[0]+bw/2/u,c[1]+bh/2/u],at=p=>[6+(p[0]-r[0])*u,15+(r[3]-p[1])*u];
 // Actual contours only. Dashed frame denotes viewport crop, not material.
 const edge=[[6,15],[160,15],[160,83],[6,83]];edge.forEach((p,i)=>line(p,edge[(i+1)%4],.12,true));
 const focus=g=>found.key===g.key||found.key.startsWith(found.kind+':'+g.key+'|')||found.key.endsWith('|'+g.key),seen=new Set();let count=0;
 for(const g of [...section.groups].sort((a,b)=>Number(focus(b))-Number(focus(a)))){if(gap(g.bounds,r)>0)continue;for(const [a,b] of g.edge){
  const q=clip(a,b,r);if(!q)continue;const [x,y]=q.map(at),key=[x,y].map(p=>p.map(v=>Math.round(v*100)).join(',')).sort().join(';');
  if(seen.has(key))continue;seen.add(key);line(x,y,['window','door'].includes(g.kind)?focus(g)?.24:.16:focus(g)?.45:.25);prims[prims.length-1].layer=g.kind;count++;
 }}
 if(GRAPHIC_KINDS.has(record.kind)){
  const has=new Set();for(const g of section.groups){if(!HATCH_KINDS.has(g.kind)||gap(g.bounds,r)>0)continue;for(const q of graphicHatch(g,r,(g.kind==='paving'?3.5:5)/u)){const [a,b]=q.map(at),key=[a,b].map(p=>p.map(v=>Math.round(v*100)).join(',')).sort().join(';');if(has.has(key))continue;has.add(key);line(a,b,.09);Object.assign(prims.at(-1),{layer:g.kind+'-hatch',cutHatch:true});}}
  tx(2,87,t('Hatch indicates cut surface only, not material.','Trama de superficie cortada, no identifica material.'),2.35);
  const labels={wall:t('Wall','Muro'),slab:t('Slab','Losa'),roof:t('Roof','Cubierta'),beam:t('Beam','Viga'),column:t('Column','Columna'),footing:t('Foundation','Fundación'),stair:t('Stair','Escalera'),paving:t('Paving','Solado'),window:t('Window','Ventana'),door:t('Door','Puerta')},used=[...new Set(prims.filter(p=>p.layer).map(p=>p.layer.replace(/-hatch$/,'')))].map(k=>labels[k]).filter(Boolean).slice(0,4);
  tx(2,93,t('Crop: ','Recorte: ')+(bw/u).toFixed(2)+' × '+(bh/u).toFixed(2)+' m · '+used.join(' / '));
  tx(2,98,t('Materials, joints and calculations must be verified.','Materiales, uniones y cálculos por verificar.'));
 }else{tx(2,89,t('Detail crop: ','Recorte del detalle: ')+(bw/u).toFixed(2)+' × '+(bh/u).toFixed(2)+' m');
 tx(2,94,t('Materials, joints and calculations must be verified.','Materiales, uniones y cálculos por verificar.'));}
 card.anchor=[...c];card.geometryCount=count;card.crop=r;return card
}
