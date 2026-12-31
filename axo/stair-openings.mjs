import {isSpiral,spiralSpec} from './spiral-stair.mjs';
/* Derived stair voids in actual floor slabs. Recomputed from editable stairs
 * and slabs on each build; never infer structural properties or code compliance.
 * 2.00 m is a geometric visualization clearance, not a regulatory certification. */
const EPS=1e-7,CLEARANCE=2,rad=Math.PI/180,area=P=>Math.abs(P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-p[1]*q[0]},0))/2;
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const tidy=P=>{let R=P.filter((p,i)=>!i||Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1])>EPS);if(R.length>1&&Math.hypot(R[0][0]-R.at(-1)[0],R[0][1]-R.at(-1)[1])<EPS)R.pop();return R.length>=3&&area(R)>1e-8?R:[]};
function hull(points){const P=[...new Map(points.map(p=>[p.map(x=>Math.round(x*1e7)).join('/'),p])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(P.length<3)return [];const half=L=>{const H=[];for(const p of L){while(H.length>1&&cross(H.at(-2),H.at(-1),p)<=EPS)H.pop();H.push(p)}return H.slice(0,-1)};return tidy([...half(P),...half([...P].reverse())])}
const bbox=P=>[Math.min(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))];
const gap=(a,b)=>Math.hypot(Math.max(0,a[0]-b[2],b[0]-a[2]),Math.max(0,a[1]-b[3],b[1]-a[3]));
const overlaps=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>EPS&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>EPS;
function clip(P,a,b,inside){if(!P.length)return [];const result=[],side=p=>cross(a,b,p);for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],d=side(p),e=side(q),A=inside?d>=-EPS:d<=EPS,B=inside?e>=-EPS:e<=EPS;if(A)result.push(p);if(A!==B){const t=d/(d-e);result.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}}return tidy(result)}
function intersect(P,H){let R=P;for(let i=0;i<H.length&&R.length;i++)R=clip(R,H[i],H[(i+1)%H.length],true);return R}
// Convex difference: collect the disjoint exterior of each supporting edge.
function subtract(P,H){if(!overlaps(bbox(P),bbox(H))||!intersect(P,H).length)return [P];let rest=P,result=[];for(let i=0;i<H.length&&rest.length;i++){const a=H[i],b=H[(i+1)%H.length],outer=clip(rest,a,b,false);if(outer.length)result.push(outer);rest=clip(rest,a,b,true)}return result}
function rectangle(p){const a=(p.rot||0)*rad,c=Math.cos(a),s=Math.sin(a);return [[-p.w/2,-p.d/2],[p.w/2,-p.d/2],[p.w/2,p.d/2],[-p.w/2,p.d/2]].map(([u,v])=>[p.x+u*c-v*s,p.y+u*s+v*c])}
function fragment(p,P){const a=(p.rot||0)*rad,c=Math.cos(a),s=Math.sin(a),local=P.map(([x,y])=>[(x-p.x)*c+(y-p.y)*s,-(x-p.x)*s+(y-p.y)*c]),B=bbox(local),w=B[2]-B[0],d=B[3]-B[1],u=(B[0]+B[2])/2,v=(B[1]+B[3])/2;
 if(Math.abs(area(local)-w*d)<1e-6&&w>EPS&&d>EPS)return {...p,x:p.x+u*c-v*s,y:p.y+u*s+v*c,w,d,autoStairCut:true};
 const low=P.map(q=>[...q,p.z]),high=P.map(q=>[...q,p.z+p.h]),polys=[low.slice().reverse(),high];for(let i=0;i<P.length;i++){const j=(i+1)%P.length;polys.push([low[i],low[j],high[j],high[i]])}return {...p,t:'mesh',polys,autoStairCut:true};
}
function fuseFragments(p,cells){const parts=cells.map(q=>fragment(p,q)),solid=parts.filter(q=>q.t==='box'),mesh=parts.filter(q=>q.t!=='box'),a=(p.rot||0)*rad,c=Math.cos(a),s=Math.sin(a),local=q=>{const dx=q.x-p.x,dy=q.y-p.y,u=dx*c+dy*s,v=-dx*s+dy*c;return [u-q.w/2,v-q.d/2,u+q.w/2,v+q.d/2]},R=solid.map(local),eq=(a,b)=>Math.abs(a-b)<1e-6;
 for(let change=true;change;){change=false;outer:for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i],b=R[j],x=eq(a[0],b[0])&&eq(a[2],b[2])&&(eq(a[3],b[1])||eq(b[3],a[1])),y=eq(a[1],b[1])&&eq(a[3],b[3])&&(eq(a[2],b[0])||eq(b[2],a[0]));if(x||y){R[i]=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];R.splice(j,1);change=true;break outer}}}
 return [...R.map(([x0,y0,x1,y1])=>{const u=(x0+x1)/2,v=(y0+y1)/2;return {...p,x:p.x+u*c-v*s,y:p.y+u*s+v*c,w:x1-x0,d:y1-y0,autoStairCut:true}}),...mesh];
}
export function cutSlab(p,polys){const P=rectangle(p),start=area(P);let cells=[P];for(const H of polys){if(!overlaps(bbox(P),bbox(H)))continue;cells=cells.flatMap(q=>subtract(q,H));if(cells.length>2048)return {parts:[p],area:0,limited:true};if(!cells.length)break}const removed=start-cells.reduce((n,q)=>n+area(q),0);return removed>1e-7?{parts:fuseFragments(p,cells),area:removed}:{parts:[p],area:0}}
const explicit=e=>!!e&&(/^(?:stair|ustair|spiral|stair-[\w-]+)$/.test(e.o));
const isSlab=p=>p.t==='box'&&['slab','roof'].includes(p.k)&&!p.room&&p.h>.025&&p.h<1.3&&p.w>.02&&p.d>.02&&(p.k!=='roof'||p.w>.5&&p.d>.5)&&Number.isFinite(p.z);
const targetSlab=(p,spec)=>{const src=spec.extra?.[p.own-1];return isSlab(p)&&!(src&&['plate','pool','terrain','road'].includes(src.o))&&p.l!=='paving'&&p.lay!=='paving'};
const zTop=p=>p.z+p.h;
function boundsPart(p,faces){const pts=[];faces(p,V=>{for(const v of V)if(v.every(Number.isFinite))pts.push(v)});if(!pts.length)return null;const P=hull(pts.map(v=>v.slice(0,2)));return P.length?{p,P,z0:Math.min(...pts.map(v=>v[2])),z1:Math.max(...pts.map(v=>v[2]))}:null}
/* El ojo entre los dos tramos es vacío, no losa: va hasta donde los dos tramos están abiertos. */
function wellEye(src,polygons){if(src?.o!=='ustair'&&!(src?.o==='stair-editable'&&src.p?.shape==='u')||!(src.p?.gap>.005))return null;const a=(src.r||0)*rad,c=Math.cos(a),s=Math.sin(a),h=src.p.gap/2*(src.s||1),out=[[1/0,-1/0],[1/0,-1/0]];for(const P of polygons){const L=P.map(([x,y])=>[(x-src.x)*c+(y-src.y)*s,-(x-src.x)*s+(y-src.y)*c]),B=bbox(L);if(B[0]<-h&&B[2]>h)continue;const I=out[B[2]<=0?0:1];I[0]=Math.min(I[0],B[1]);I[1]=Math.max(I[1],B[3])}const y0=Math.max(out[0][0],out[1][0]),y1=Math.min(out[0][1],out[1][1]);if(!(y1-y0>.05))return null;const e=.002;return [[-h-e,y0],[h+e,y0],[h+e,y1],[-h-e,y1]].map(([u,v])=>[src.x+u*c-v*s,src.y+u*s+v*c])}
/** Each physical stair group connects only its own start and its target landing.
 * Non-explicit stairs cannot cut a roof. No slab on a future level is touched. */
export function stairOpenings(parts,spec,faces){const slabs=parts.filter(p=>targetSlab(p,spec)),groups=new Map(),reports=[];
 for(const p of parts){if(p.k!=='stair'||p.t==='bar'||p.spiralPost||p.fin||!p.own&&spec.type!=='house')continue;const q=boundsPart(p,faces);if(!q)continue;const src=spec.extra?.[p.own-1],key=p.own?'o'+p.own+':'+(p.g||''):spec.type==='house'?'house:'+p.f:'base:'+p.f+':'+(p.g||'');if(!groups.has(key))groups.set(key,{key,src,items:[]});groups.get(key).items.push(q)}
 for(const g of groups.values()){
  const {src,items}=g,lo=Math.min(...items.map(q=>q.z0)),hi=Math.max(...items.map(q=>q.z1));if(hi-lo<.44)continue;
  let landing=hi,base=lo,known=explicit(src)&&Number.isFinite(src.p?.h);if(known){const rep=src.rep?.z||0,repeat=rep?Math.max(0,Math.min((src.rep?.n||1)-1,Math.round((lo-src.z)/rep))):0;base=src.z+repeat*rep;landing=base+src.p.h*(src.s||1)}else if(!src&&spec.type==='house'&&spec.p.floors>1){base=lo;landing=lo+spec.p.fh}
  const spiral=isSpiral(src?.o)?spiralSpec(src.o,src.p):null;if(spiral&&(Math.abs(src.rx||0)>EPS||Math.abs(src.ry||0)>EPS))continue;const allowRoof=known&&(!spiral||src.p.roofAccess===true);
  const near=slabs.filter(p=>(p.k!=='roof'||allowRoof)&&zTop(p)>base+.45&&Math.abs(zTop(p)-landing)<=(spiral ? .05 : .24)&&items.some(q=>gap(bbox(q.P),bbox(rectangle(p)))<=.16)).sort((a,b)=>Math.abs(zTop(a)-landing)-Math.abs(zTop(b)-landing)||Number(a.k==='roof')-Number(b.k==='roof'));
  if(!near.length)continue;const target=zTop(near[0]),same=slabs.filter(p=>(p.k!=='roof'||allowRoof)&&Math.abs(zTop(p)-target)<.035),bottom=Math.min(...same.map(p=>p.z));
  const selected=items.filter(q=>q.z1>=bottom-CLEARANCE-EPS&&q.z1>base+.08),polygons=spiral&&Math.abs(spiral.turn)>=2*Math.PI-1e-6?[hull(items.flatMap(q=>q.P))]:selected.map(q=>q.P);if(!polygons.length)continue;const eye=wellEye(src,polygons);if(eye)polygons.push(eye);
  reports.push({source:g.key,base,target,clearance:CLEARANCE,polygons,roofAccess:allowRoof&&near[0].k==='roof'});
 }
 const out=[];let areaRemoved=0,slabsCut=0,limited=0;for(const p of parts){if(!targetSlab(p,spec)){out.push(p);continue}const polys=reports.filter(r=>Math.abs(zTop(p)-r.target)<.035&&(p.k!=='roof'||r.roofAccess)).flatMap(r=>r.polygons);if(!polys.length){out.push(p);continue}const q=cutSlab(p,polys);out.push(...q.parts);areaRemoved+=q.area;if(q.area)slabsCut++;if(q.limited)limited++}
 return {parts:out,openings:reports,stats:{slabsCut,areaRemoved,limited}};
}
// Rendering-only floor finishes must not bridge the physically open stairwell
// or a pre-existing patio between verified slab panels. No change to the model.
export function trimFloorFinishes(parts,openings=[],physical=null,baseZ=Infinity){
 const low=physical?Math.min(baseZ,...physical.filter(p=>p.t==='wall').map(p=>p.z)):Infinity;
 const slabs=physical?.filter(p=>p.k==='slab'&&p.h>.06&&!p.room&&p.l!=='paving'&&p.lay!=='paving'&&Number.isFinite(p.z))||[];
 return parts.flatMap(p=>{const P=rectangle(p),holes=openings.filter(r=>Math.abs(p.z-r.target)<.30).flatMap(r=>r.polygons),near=p.z>low+.5?slabs.filter(q=>Math.abs(zTop(q)-p.z)<.10):[];if(!holes.length&&!near.length)return [p];let cells=[P];
  if(near.length){let remaining=[P],covered=[];for(const q of near){const top=q.t==='box'?[rectangle(q)]:(q.polys||[]).filter(v=>v.every(a=>Math.abs(a[2]-zTop(q))<EPS)).map(v=>hull(v.map(a=>a.slice(0,2))));for(const H of top){if(!H.length||!overlaps(bbox(P),bbox(H)))continue;for(const c of remaining){const hit=intersect(c,H);if(hit.length)covered.push(hit)}remaining=remaining.flatMap(c=>subtract(c,H));if(!remaining.length)break}if(!remaining.length)break}cells=covered}
  for(const H of holes)cells=cells.flatMap(q=>subtract(q,H));return cells.map(q=>fragment(p,q));
 });
}
