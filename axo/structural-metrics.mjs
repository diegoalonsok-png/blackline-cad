/* Geometry-only takeoff for the real AXO model, after stair voids. No structural
 * calculations or material inference. Units m/m²/m³; unknown stays null.
 * Deduplicate coincident projected faces, and union matching vertical prisms.
 * Unsupported/open shells or ambiguous intersecting solids never yield a
 * purported complete volume. */
const EPS=1e-7, CAP=1600, near=(a,b)=>Math.abs(a-b)<EPS, sum=a=>a.reduce((s,n)=>s+n,0);
const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
const area=P=>sum(P.map((p,i)=>{const q=P[(i+1)%P.length];return p[0]*q[1]-p[1]*q[0]}))/2;
const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const bounds=P=>[Math.min(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))];
const overlap=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>EPS&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>EPS;
const tidy=P=>{let p=P.filter((q,i)=>!i||Math.hypot(...sub(q,P[i-1]))>EPS);if(p.length>1&&Math.hypot(...sub(p[0],p.at(-1)))<EPS)p.pop();const a=area(p);return p.length<3||Math.abs(a)<EPS?[]:a<0?p.reverse():p};
const convex=P=>P.every((p,i)=>P.every(q=>side(p,P[(i+1)%P.length],q)>=-EPS));
function clip(P,a,b,inside){const out=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],u=side(a,b,p),v=side(a,b,q),A=inside?u>=-EPS:u<=EPS,B=inside?v>=-EPS:v<=EPS;if(A)out.push(p);if(A!==B&&Math.abs(u-v)>EPS*EPS){const r=u/(u-v);out.push(p.map((x,j)=>x+(q[j]-x)*r))}}return tidy(out)}
function intersect(P,H){if(!overlap(bounds(P),bounds(H)))return [];for(let i=0;i<H.length&&P.length;i++)P=clip(P,H[i],H[(i+1)%H.length],true);return P}
function subtract(P,H){if(!intersect(P,H).length)return [P];const out=[];for(let i=0;i<H.length&&P.length;i++){const a=H[i],b=H[(i+1)%H.length],q=clip(P,a,b,false);if(q.length)out.push(q);P=clip(P,a,b,true)}return out}
function union(P){let cells=[];for(const p of P){let add=[p];for(const h of cells){add=add.flatMap(q=>subtract(q,h));if(add.length+cells.length>CAP)return null;if(!add.length)break}cells.push(...add);if(cells.length>CAP)return null}return {cells,area:sum(cells.map(area))}}
const round=x=>Math.round(x*1e6),key=p=>p.map(round).join(','),pk=p=>p.map(key).sort().join(';');
const plane=(v,n)=>{const a=-n[0]/n[2],b=-n[1]/n[2];return [a,b,v[0][2]-a*v[0][0]-b*v[0][1]]};
const samePlane=(a,b)=>a.every((q,i)=>Math.abs(q-b[i])<1e-6);
const zAt=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2];
// Manifold certification with collinear T-junction splitting (shared eaves
// may be subdivided on one face only). Reject nonmanifold/uncertain winding.
function closed(F){let V=[...new Map(F.flatMap(q=>q.v).map(p=>[key(p),p])).values()];if(V.length>768||F.length>512)return false;const M=new Map();
 for(const {v} of F)for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length],u=sub(b,a),L=dot(u,u);if(L<EPS*EPS)continue;const T=V.flatMap(p=>{const w=sub(p,a),t=dot(w,u)/L;return t>EPS&&t<1-EPS&&Math.hypot(...cross(w,u))/Math.sqrt(L)<EPS?[{p,t}]:[]}).sort((x,y)=>x.t-y.t).map(x=>x.p),P=[a,...T,b];for(let j=1;j<P.length;j++){const x=key(P[j-1]),y=key(P[j]);if(x===y)continue;const k=x<y?x+'|'+y:y+'|'+x,entry=M.get(k)||[0,0];entry[x<y?0:1]++;M.set(k,entry)}}
 return M.size>0&&[...M.values()].every(([a,b])=>a===1&&b===1);
}
function record(p,model,faces){const e=model.spec?.extra?.[p.own-1],explicit=!!e&&['slab','roofskin','flatroof','gable','shed','hip'].includes(e.o);
 if(!['slab','roof'].includes(p.k)||p.room||p.l==='paving'||p.lay==='paving'||['plate','pool','terrain','road'].includes(e?.o))return null;
 // FLATROOF also tags parapets and green substrate as roof; only its deck
 // belongs to the roof takeoff. A stair-cut fragment preserves z/h/owner.
 if(e&&(Math.abs(e.rx||0)>EPS||Math.abs(e.ry||0)>EPS))return {unsupported:true,kind:p.k,why:'tilted'};
 if(e?.o==='flatroof'){const scale=e.s||1,th=e.p.h*scale,step=e.rep?.z||0,index=step?Math.round((p.z-e.z)/step):0;if(!Number.isFinite(p.z)||!near(p.h,th)||!near(e.z+index*step,p.z))return null}
 if(!explicit&&p.k==='slab'&&p.t==='box'&&p.h<.025)return null;
 if(!['box','mesh','profile'].includes(p.t))return {unsupported:true,kind:p.k,why:'shape'};
 const F=[];let bad=false;faces(p,(v,n,c)=>{if(c||v.length<3||!v.every(q=>q.length===3&&q.every(Number.isFinite))||!n.every(Number.isFinite)){bad=true;return}const o=v[0];if(v.some(q=>Math.abs(dot(n,sub(q,o)))>1e-5)){bad=true;return}F.push({v,n})});
 if(bad||!F.length)return {unsupported:true,kind:p.k,why:'surface'};
 const P=F.flatMap(q=>q.v),lo=Math.min(...P.map(q=>q[2])),hi=Math.max(...P.map(q=>q[2])),B=bounds(P);
 const toFace=({v,n})=>{const xy=tidy(v.map(q=>q.slice(0,2)));return xy.length&&convex(xy)?{xy,plane:plane(v,n)}:null};
 const top=F.filter(q=>q.n[2]>EPS).map(toFace),bot=F.filter(q=>q.n[2]<-EPS).map(toFace);if(!top.length||top.some(q=>!q)||bot.some(q=>!q))return {unsupported:true,kind:p.k,why:'surface'};
 const footprint=union(top.map(q=>q.xy));if(!footprint)return {unsupported:true,kind:p.k,why:'complexity'};
 const origin=P[0],v=sum(F.flatMap(({v})=>v.slice(1,-1).map((b,i)=>dot(sub(v[0],origin),cross(sub(b,origin),sub(v[i+2],origin)))/6))),sealed=p.t==='box'||closed(F),volume=sealed&&v>EPS?v:null;
 // Prove common vertical thickness from matched planar faces, never simply
 // use the total height of an inclined/folded roof as its thickness.
 const depths=top.map(q=>{const match=bot.find(b=>pk(b.xy)===pk(q.xy)&&samePlane(b.plane.slice(0,2),q.plane.slice(0,2)));return match?q.plane[2]-match.plane[2]:null});
 const thickness=volume!==null&&depths.every(d=>Number.isFinite(d)&&d>EPS&&near(d,depths[0]))&&Math.abs(volume-footprint.area*depths[0])<1e-5*Math.max(1,volume)?depths[0]:null;
 const prisms=thickness===null?null:top.map(q=>({xy:q.xy,bottom:[q.plane[0],q.plane[1],q.plane[2]-thickness],top:q.plane}));
 return {kind:p.k,explicit,owner:p.own||null,level:p.f??null,material:p.m||null,lo,hi,B,top,footprint,volume,thickness,prisms,signature:F.map(q=>pk(q.v)).sort().join('|')};
}
// Planar arrangement: disjoint convex regions with all contributors noted.
function arrangement(items){let cells=[];for(const item of items){let add=[item.xy],next=[];for(const c of cells){const I=intersect(c.xy,item.xy);if(!I.length){next.push(c);continue}next.push({xy:I,items:[...c.items,item]},...subtract(c.xy,item.xy).map(xy=>({xy,items:c.items})));add=add.flatMap(xy=>subtract(xy,c.xy));if(next.length+add.length>CAP)return null}cells=[...next,...add.map(xy=>({xy,items:[item]}))];if(cells.length>CAP)return null}return cells}
function clipPlane(P,a,positive){const out=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],u=zAt(a,p),v=zAt(a,q),A=positive?u>=-EPS:u<=EPS,B=positive?v>=-EPS:v<=EPS;if(A)out.push(p);if(A!==B&&Math.abs(u-v)>EPS*EPS){const r=u/(u-v);out.push(p.map((x,j)=>x+(q[j]-x)*r))}}return tidy(out)}
function splitByPlanes(c,planes){let parts=[c];for(let i=0;i<planes.length;i++)for(let j=0;j<i;j++){const d=sub(planes[i],planes[j]);if(Math.hypot(d[0],d[1])<EPS)continue;const next=[];for(const P of parts){const z=P.map(q=>zAt(d,q));if(Math.min(...z)<-EPS&&Math.max(...z)>EPS){next.push(...[clipPlane(P,d,true),clipPlane(P,d,false)].filter(q=>q.length))}else next.push(P);if(next.length>CAP)return null}parts=next}return parts}
// Polygon centroid by triangles; integrals of affine height use exact centroid.
function center(P){let A=0,X=0,Y=0;for(let i=1;i<P.length-1;i++){const T=[P[0],P[i],P[i+1]],w=area(T);A+=w;X+=w*sum(T.map(q=>q[0]))/3;Y+=w*sum(T.map(q=>q[1]))/3}return [X/A,Y/A]}
function volumeOf(rows){if(rows.some(r=>r.volume===null))return null;const P=rows.filter(r=>r.prisms),other=rows.filter(r=>!r.prisms);
 // A non-prismatic shell (e.g. a closed attic solid) is measurable only if
 // disjoint from other solids; overlapping arbitrary shells need a full CSG.
 for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){const a=rows[i],b=rows[j];if(a.prisms&&b.prisms||Math.min(a.hi,b.hi)-Math.max(a.lo,b.lo)<=EPS||!overlap(a.B,b.B))continue;if(a.footprint.cells.some(p=>b.footprint.cells.some(q=>intersect(p,q).length)))return null}
 const cells=arrangement(P.flatMap(r=>r.prisms));if(!cells)return null;let V=sum(other.map(r=>r.volume)),budget=0;
 for(const {xy,items} of cells){if(items.length>64)return null;const planes=items.flatMap(p=>[p.bottom,p.top]),parts=splitByPlanes(xy,planes);if(!parts||(budget+=parts.length)>CAP*4)return null;for(const q of parts){const at=center(q),intervals=items.map(p=>[zAt(p.bottom,at),zAt(p.top,at)]).sort((a,b)=>a[0]-b[0]);let h=0,[lo,hi]=intervals[0];for(const [a,b] of intervals.slice(1)){if(a>hi){h+=hi-lo;lo=a;hi=b}else hi=Math.max(hi,b)}h+=hi-lo;V+=area(q)*h}}
 return V;
}
function summarize(rows,kind){const planes=[];for(const r of rows)for(const q of r.top){let f=planes.find(p=>samePlane(p.plane,q.plane));if(!f)planes.push(f={plane:q.plane,polys:[]});f.polys.push(q.xy)}
 // Compute the upper geometric envelope for overlapping panels on the
 // same physical level; each XY region is assigned once to its highest face.
 // This is not the sum of concealed material layers.
 const patches=arrangement(planes.flatMap((p,i)=>p.polys.map(xy=>({xy,plane:p.plane,index:i})))),faces=planes.map(p=>({plane:p.plane,cells:[],projected:0,surface:0,slope:100*Math.hypot(p.plane[0],p.plane[1]),zMin:Infinity,zMax:-Infinity}));let valid=!!patches,ambiguous=false,budget=0;
 if(valid)for(const {xy,items} of patches){const I=[...new Map(items.map(q=>[q.index,q])).values()];if(I.length>64){valid=false;break}if(I.length>1)ambiguous=true;const parts=splitByPlanes(xy,I.map(q=>q.plane));if(!parts||(budget+=parts.length)>CAP*4){valid=false;break}for(const q of parts){const at=center(q),best=I.reduce((a,b)=>zAt(a.plane,at)>=zAt(b.plane,at)?a:b),f=faces[best.index],A=area(q),Z=q.map(v=>zAt(f.plane,v));f.projected+=A;f.surface+=A*Math.hypot(1,f.plane[0],f.plane[1]);f.zMin=Math.min(f.zMin,...Z);f.zMax=Math.max(f.zMax,...Z)}}
 const U=union(rows.flatMap(r=>r.footprint.cells));
 const mats=[...new Set(rows.map(r=>r.material))],th=[...new Set(rows.map(r=>r.thickness===null?null:round(r.thickness)/1e6))];
 return {kind,count:rows.length,projected:U?.area??null,surface:valid?sum(faces.map(f=>f.surface)):null,volume:volumeOf(rows),material:mats.length===1?mats[0]:null,materials:mats,thickness:th.length===1?th[0]:null,thicknesses:th,
   source:rows.every(r=>r.explicit)?'piece-parameters':'model-derived',zMin:Math.min(...rows.map(r=>r.lo)),zMax:Math.max(...rows.map(r=>r.hi)),facets:valid?faces.filter(f=>f.projected>EPS).map(({cells,plane,...f})=>f):[],ambiguous};
}
export function structuralMetrics(model,faces){const seen=new Map(),groups=[],rows=[],unsupported=[];let duplicates=0;if(!model?.parts)return {rows,unsupported,duplicates,totals:{}};
 for(const p of model.parts){if(rows.length>=500&&['slab','roof'].includes(p.k)){if(!unsupported.some(r=>r.why==='complexity'&&r.kind===p.k))unsupported.push({kind:p.k,unsupported:true,why:'complexity'});continue}const r=record(p,model,faces);if(!r)continue;if(r.unsupported){unsupported.push(r);continue}
 const signature=r.kind+'|'+r.signature;if(seen.has(signature)){duplicates++;const old=seen.get(signature);if(old.material!==r.material)old.material=null;old.explicit=old.explicit&&r.explicit;continue}seen.set(signature,r);rows.push(r);
 // Use geometry, not potentially stale floor indices. Merge overlapping
 // vertical intervals into one physical level. Touch-only stacked decks
 // remain separate. Roofs at the same eave/level are grouped.
 const match=g=>g[0].kind===r.kind&&g.some(q=>Math.min(q.hi,r.hi)-Math.max(q.lo,r.lo)>EPS||Math.abs(q.hi-r.hi)<1e-5);
 const compatible=groups.filter(match);if(!compatible.length)groups.push([r]);else{const G=compatible[0];G.push(r);for(const q of compatible.slice(1)){G.push(...q);groups.splice(groups.indexOf(q),1)}}}
 const result=groups.map((g,i)=>({id:g[0].kind+':'+i,...summarize(g,g[0].kind),level:g.every(q=>q.level===g[0].level)?g[0].level:null})).sort((a,b)=>a.kind.localeCompare(b.kind)||a.zMax-b.zMax);
 const totals={};for(const kind of ['slab','roof']){const R=rows.filter(r=>r.kind===kind),Q=result.filter(r=>r.kind===kind);if(!R.length&&!unsupported.some(r=>r.kind===kind))continue;const partial=unsupported.some(r=>r.kind===kind);totals[kind]={projected:partial||Q.some(q=>q.projected===null)?null:sum(Q.map(q=>q.projected)),surface:partial||Q.some(q=>q.surface===null)?null:sum(Q.map(q=>q.surface)),volume:partial?null:volumeOf(R),supported:R.length,partial}}
 const combined=totals.slab?.volume!=null&&totals.roof?.volume!=null?volumeOf(rows):null,crossOverlap=combined==null?null:Math.max(0,totals.slab.volume+totals.roof.volume-combined);
 return {rows:result,unsupported,duplicates,totals,crossOverlap};
}
