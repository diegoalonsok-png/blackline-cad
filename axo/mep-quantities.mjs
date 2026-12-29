import {cleanMepSymbol,mepSymbolGeometry,mepSymbolLayer} from './mep-symbols.mjs?v=1';
/* Source-based geometric inventory. No network interpretation, sizing or circuit design. */
import {SYSTEMS,mepSystem,nativeSystem,colourHex} from './mep-sheet.mjs?v=2';
const EPS=1e-6, finite=Number.isFinite, round=x=>Math.round(x*1e6)/1e6, v3=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,k)=>a.map(x=>x*k), dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0), norm=a=>Math.hypot(...a);
const floorOf=(z,levels)=>levels.filter(q=>q<=z+EPS).at(-1)??null;
const idOf=(e,i)=>'piece:'+String(i+1);
const label=(e,i)=>String(e.n||e.l||e.o||idOf(e,i));
function instances(e){
 const n=Math.min(200,Math.max(1,Math.floor(e.rep?.n||1)));
 return Array.from({length:n},(_,i)=>({origin:[(e.x||0)+(e.rep?.x||0)*i,(e.y||0)+(e.rep?.y||0)*i,(e.z||0)+(e.rep?.z||0)*i],angle:(e.r||0)+(e.rep?.a||0)*i,idx:i}));
}
function world(e,q,n){
 const sc=e.s||1,u=q[0]*sc*(e.m?-1:1),v=q[1]*sc,w=q[2]*sc;
 const ax=(e.rx||0)*Math.PI/180,ay=(e.ry||0)*Math.PI/180,az=n.angle*Math.PI/180;
 const Y=v*Math.cos(ax)-w*Math.sin(ax),Z=v*Math.sin(ax)+w*Math.cos(ax),X=u*Math.cos(ay)+Z*Math.sin(ay),z=-u*Math.sin(ay)+Z*Math.cos(ay);
 return add([X*Math.cos(az)-Y*Math.sin(az),X*Math.sin(az)+Y*Math.cos(az),z],n.origin);
}
function splitByFloor(a,b,levels){
 const t=[0,1],dz=b[2]-a[2];if(Math.abs(dz)>EPS)for(const level of levels){const f=(level-a[2])/dz;if(f>EPS&&f<1-EPS)t.push(f)}
 t.sort((x,y)=>x-y);const d=sub(b,a);
 return t.slice(1).map((f,i)=>{const p=add(a,mul(d,t[i])),q=add(a,mul(d,f));return {floor:floorOf((p[2]+q[2])/2,levels),a:p,b:q}});
}
function interval(s,dimension){
 const a=s.a.slice(0,dimension), b=s.b.slice(0,dimension), d=sub(b,a), len=norm(d);if(len<EPS)return null;
 let u=mul(d,1/len);if(u.find(x=>Math.abs(x)>EPS)<0)u=mul(u,-1);
 const l=dot(a,u),r=dot(b,u),anchor=sub(a,mul(u,l));
 return {key:[...u,...anchor].map(round).join(','),lo:Math.min(l,r),hi:Math.max(l,r),meta:s.meta,ref:s.ref};
}
/* Group collinear portions by equal line and sweep endpoints. Overlap in
 * one floor/system/source is counted once. If metadata conflicts, it is
 * expressly placed in REVIEW rather than added twice or assigned arbitrarily. */
export function unionSegments(segments,dimension=3){
 const buckets=new Map(), results=new Map();
 let raw=0;
 for(const s of segments){const x=interval(s,dimension);if(!x)continue;raw+=x.hi-x.lo;const l=buckets.get(x.key)||[];l.push(x);buckets.set(x.key,l)}
 for(const l of buckets.values()){
  const events=[];l.forEach((x,i)=>events.push([x.lo,1,i],[x.hi,-1,i]));events.sort((a,b)=>a[0]-b[0]);
  const active=new Set();let previous=null,k=0;
  while(k<events.length){
   const at=events[k][0];if(previous!==null&&at-previous>EPS&&active.size){
    const values=[...active].map(i=>l[i]), keys=[...new Set(values.map(x=>JSON.stringify(x.meta)))];
    const meta=keys.length===1?values[0].meta:{kind:'review-overlap',diameter:null,section:null};
    const key=JSON.stringify(meta),out=results.get(key)||{meta,length:0,refs:new Set()};
    out.length+=at-previous;for(const x of values)out.refs.add(x.ref);results.set(key,out);
   }
   while(k<events.length&&Math.abs(events[k][0]-at)<=EPS){const [_,s,i]=events[k++];if(s>0)active.add(i);else active.delete(i)}
   previous=at;
  }
 }
 const rows=[...results.values()].map(r=>({...r,length:round(r.length),refs:[...r.refs].sort()})),length=round(rows.reduce((n,r)=>n+r.length,0));
 return {length,raw:round(raw),removed:round(Math.max(0,raw-length)),rows};
}
const fixtureTypes=new Set(['light','socket','board','wc','bidet','basin','tub','shower','sink','heater','radiator','aircon','sprinkler','waterHeater','laundrySink','vanitoryDoble','tocador','duchaFija']);
const routeTypes=new Set(['water','downpipe','duct']);
const clipped=s=>String(s??'').trim().slice(0,100);
export const CIRCUIT_FIELDS=Object.freeze(['id','floor','description','cableType','sectionMm2','voltageV','currentA','protection','sourceRef']);
export function cleanCircuitRows(rows){
 return (Array.isArray(rows)?rows:[]).slice(0,500).map(r=>{
  const row={};for(const k of CIRCUIT_FIELDS)row[k]=clipped(r?.[k]);
  for(const k of ['sectionMm2','voltageV','currentA']){const s=row[k].replace(',','.');row[k]=s&&/^\d+(?:\.\d+)?$/.test(s)&&finite(+s)&&(k==='sectionMm2'?+s>0:+s>=0)?String(+s):''}
  return {...row,provenance:'user-entered / requires review'};
 }).filter(r=>CIRCUIT_FIELDS.some(k=>r[k]));
}
const REF_NOTE='Graphic lengths are projected 2D linework, may include symbols and annotations, not confirmed pipe/conductor lengths. Modeled route lengths are centerline geometry only, not supply or installed quantities. No network connectivity, load, pressure, sizing, protection or compliance verification. Review with qualified professional.';
export function mepQuantities(model,{spec=model?.spec,levels=[],circuits=[]}={}){
 const L=[...new Set(levels.map(x=>typeof x==='number'?x:x?.z).filter(finite))].sort((a,b)=>a-b),floors=L.length?L:[0];
 const groups=new Map(),issues=[],fixtures=new Map(),fixtureSeen=new Set(),symbols=new Map(),symbolSeen=new Set(),missingSymbols=new Set(),refs=new Map();
 const issue=(code,ref,detail)=>issues.push({code,ref,detail});
 const bucket=(f,s,source)=>{const k=JSON.stringify([f,s,source]);if(!groups.has(k))groups.set(k,{floor:f,system:s,source,segments:[],layers:new Set(),colours:new Set()});return groups.get(k)};
 const append=(floor,system,source,a,b,meta,ref,layer,rgb)=>{if(!v3(a)||!v3(b)||norm(sub(a,b))<EPS)return;const q=bucket(floor,system,source);q.segments.push({a,b,meta,ref});if(layer)q.layers.add(layer);if(colourHex(rgb))q.colours.add(colourHex(rgb))};
 const extras=spec?.extra||[];
 for(let i=0;i<extras.length;i++){
  const e=extras[i];if(!e)continue;const ref=idOf(e,i),layer=clipped(e.l),system=nativeSystem(e)||mepSystem(layer);
  refs.set(ref,label(e,i));
  const symbol=e.o==='group'&&cleanMepSymbol(e.mepSymbol);
  if(symbol){
   refs.set(ref,[label(e,i),symbol.id,symbol.source,symbol.sourceRef].filter(Boolean).join(' · '));
   if((e.s&&e.s!==1)||e.rx||e.ry)issue('symbol-display-transform',ref,'Graphic display scaling or tilt does not change the explicitly entered dimension.');
   for(const n of instances(e)){
    const f=floorOf(n.origin[2],floors);
    if(symbol.kind==='run'){
     const G=mepSymbolGeometry(symbol,100),q=G.modelPorts,transform={...e,s:1,rx:0,ry:0},a=world(transform,[...q[0],0],n),b=world(transform,[...q[1],0],n);
     append(f,symbol.system,'explicit-graphic-run',a,b,{kind:'graphic-run',diameter:symbol.diameterM??null,section:null},ref,mepSymbolLayer(symbol.system),symbol.rgb);
     continue;
    }
    const k=JSON.stringify([f,symbol.system,symbol.kind,n.origin.map(round),round(((n.angle%360)+360)%360)]);
    if(symbolSeen.has(k)){issue('coincident-symbol',ref,'Coincident same-type schematic symbol omitted; review intent/size.');continue}symbolSeen.add(k);
    const key=JSON.stringify([f,symbol.system,symbol.kind,symbol.diameterM??null,symbol.otherDiameterM??null,symbol.source]),R=symbols.get(key)||{floor:f,system:symbol.system,kind:symbol.kind,diameter:symbol.diameterM??null,otherDiameter:symbol.otherDiameterM??null,source:symbol.source,count:0,refs:[]};
    R.count++;R.refs.push(ref);symbols.set(key,R);
   }
   continue;
  }
  if(routeTypes.has(e.o)){
   if(!system){issue('unclassified-route',ref,'Native route has no unequivocal installation-system layer.');continue}
   let local=null;
   const d=finite(e.p?.w)&&e.p.w>0?e.p.w*(e.s||1):null;
   if(e.o==='downpipe'&&finite(e.p?.h)&&e.p.h>0)local=[[0,0,0],[0,0,e.p.h]];
   else if(e.o!=='downpipe'&&Array.isArray(e.pts)&&e.pts.length>1&&e.pts.every(q=>Array.isArray(q)&&q.length===2&&q.every(finite))&&finite(e.p?.z)&&finite(e.p?.w)&&e.p.w>0)local=e.pts.map(q=>[q[0],q[1],e.p.z+e.p.w/2]);
   if(!local){issue('route-geometry-required',ref,'Centerline or native height/section not explicit; default display geometry not measured.');continue}
   const meta={kind:e.o,diameter:e.o==='duct'?null:d,section:e.o==='duct'?d:null};
   if(d===null)issue('route-size-unknown',ref,'Diameter/section not explicitly provided.');
   for(const n of instances(e))for(let k=1;k<local.length;k++){const a=world(e,local[k-1],n),b=world(e,local[k],n);for(const seg of splitByFloor(a,b,floors))append(seg.floor,system,'modeled-centerline',seg.a,seg.b,meta,ref,layer,null)}
  }else if(fixtureTypes.has(e.o)){
   // Individual native fixture identities, not polygon faces or inferred connections.
   const s=['light','socket','board'].includes(e.o)?nativeSystem(e):mepSystem(layer);
   for(const n of instances(e)){
    const f=floorOf(n.origin[2],floors),k=JSON.stringify([f,s||'unassigned',e.o,n.origin.map(round),round(((n.angle%360)+360)%360)]);
    if(fixtureSeen.has(k)){issue('coincident-fixture',ref,'Coincident same-type fixture omitted; review if intentional.');continue}fixtureSeen.add(k);
    const key=JSON.stringify([f,s||'unassigned',e.o]),r=fixtures.get(key)||{floor:f,system:s||'unassigned',kind:e.o,count:0,refs:[]};r.count++;r.refs.push(ref);fixtures.set(key,r);
   }
  }
 }
 let tags=0;
 for(const e of extras) if(e?.o==='group'&&Array.isArray(e.mepLabels))tags+=e.mepLabels.length;
 if(tags)issue('source-tags-not-circuit-assignment','DXF source',tags+' text labels present. No route-to-circuit assignment inferred.');
 // Graphic bars from explicit source layers only. Height .006 of imported DXF is display-only.
 for(const [i,p] of (model?.parts||[]).entries()){
  if(p.t!=='bar'||p.k!=='line'||!v3(p.a)||!v3(p.b))continue;
  const e=extras[p.own-1];if(e&&routeTypes.has(e.o))continue;if(p.mepRole==='symbol'||e?.mepSymbol){if(!cleanMepSymbol(e?.mepSymbol)&&!missingSymbols.has(p.own)){missingSymbols.add(p.own);issue('symbol-metadata-missing',e?idOf(e,p.own-1):'graphic symbol','Graphic symbol lacks valid typed metadata; strokes not measured as route.')}continue;}
  const layer=clipped(p.lay||p.l||e?.l),system=mepSystem(layer);if(!system)continue;
  const ref=e?idOf(e,p.own-1)+':trace:'+String(i+1):'model-trace:'+String(i+1);
  refs.set(ref,layer);
  append(floorOf(Math.min(p.a[2],p.b[2]),floors),system,'graphic-2d',p.a,p.b,{kind:'graphic',diameter:null,section:null},ref,layer,p.mepRGB);
 }
 const rows=[];
 for(const g of groups.values()){
  const projected=unionSegments(g.segments,2), threeD=g.source==='modeled-centerline'?unionSegments(g.segments,3):null;
  const chosen=threeD||projected;
  if(chosen.rows.some(r=>r.meta.kind==='review-overlap'))issue('conflicting-overlap',g.system,'Coincident modeled geometry has conflicting size/type; unique length kept in review group.');
  if(g.floor===null)issue('floor-unassigned',g.system,'Geometry below first declared level; no floor assigned.');
  rows.push({floor:g.floor,system:g.system,source:g.source,projectedM:projected.length,true3DM:threeD?.length??null,overlapRemovedM:chosen.removed,layers:[...g.layers].sort(),colours:[...g.colours].sort(),legend:SYSTEMS[g.system].colour,sourceCount:g.segments.length,details:chosen.rows});
 }
 rows.sort((a,b)=>(a.floor??-Infinity)-(b.floor??-Infinity)||a.system.localeCompare(b.system)||a.source.localeCompare(b.source));
 return {rows,fixtures:[...fixtures.values()],symbols:[...symbols.values()],issues,refs:Object.fromEntries(refs),circuits:cleanCircuitRows(circuits),note:REF_NOTE,levels:floors,levelsEstimated:!L.length};
}
