/* AXO roof geometry: a piecewise planar, closed vertical-thickness skin.
   Convex profiles and exact orthogonal L/T hip; no bounding-box substitution.
   Equal hip falls are the lower envelope of signed inward edge distances. */
import {MODELS,isModel,modelCells,roundOutline,skin} from './cubierta-modelos.mjs?v=1';
const EPS=1e-8, dot=(a,b)=>a[0]*b[0]+a[1]*b[1], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]], cross=(a,b)=>a[0]*b[1]-a[1]*b[0], dist=(a,b)=>Math.hypot(...sub(a,b));
export const area2=p=>p.reduce((s,a,i)=>s+cross(a,p[(i+1)%p.length]),0)/2;
const dedupe=p=>p.filter((q,i)=>!i||dist(q,p[i-1])>EPS).filter((q,i,a)=>i!==a.length-1||dist(q,a[0])>EPS);
export function convexOutline(input){
 if(!Array.isArray(input)||input.length<3||input.length>64||input.some(p=>!Array.isArray(p)||p.length<2||!p.slice(0,2).every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=10000)))return null;
 let p=dedupe(input.map(q=>q.slice(0,2)));if(p.length<3||Math.abs(area2(p))<.04)return null;if(area2(p)<0)p.reverse();
 for(let i=p.length-1;i>=0;i--){if(p.length<=3)break;const a=p[(i-1+p.length)%p.length],b=p[i],c=p[(i+1)%p.length];if(Math.abs(cross(sub(b,a),sub(c,b)))<EPS&&dot(sub(b,a),sub(c,b))>0)p.splice(i,1)}
 if(p.length<3)return null;
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],u=sub(b,a);if(dist(a,b)<.05)return null;for(let j=0;j<p.length;j++)if(j!==i&&j!==(i+1)%p.length&&cross(u,sub(p[j],a))<=EPS)return null}
 return p;
}
const edges=p=>p.map((a,i)=>{const u=sub(p[(i+1)%p.length],a),l=Math.hypot(...u),n=[-u[1]/l,u[0]/l];return {n,c:-dot(n,a)}});
const value=(f,p)=>dot(f.n,p)+f.c;
const crossLine=(a,b)=>{const d=cross(a.n,b.n);return Math.abs(d)<EPS?null:[(a.n[1]*b.c-b.n[1]*a.c)/d,(b.n[0]*a.c-a.n[0]*b.c)/d]};
export function eaveOutline(p,e){
 const f=edges(p).map(q=>({...q,c:q.c+e})),out=f.map((q,i)=>crossLine(f[(i-1+f.length)%f.length],q));
 if(out.some((q,i)=>!q||dist(q,p[i])>Math.max(.01,e*8+EPS))||!convexOutline(out))return null;
 return out;
}
function clip(p,F){const out=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],u=value(F,a),v=value(F,b);if(u<=EPS)out.push(a);if((u>EPS&&v<-EPS)||(u<-EPS&&v>EPS)){const t=u/(u-v);out.push(a.map((q,j)=>q+(b[j]-q)*t))}}return dedupe(out)}
const scaled=(f,k,b=0)=>({n:f.n.map(v=>v*k),c:f.c*k+b}),less=(a,b)=>({n:sub(a.n,b.n),c:a.c-b.c});
const bounds=(p,n)=>{const a=p.map(q=>dot(q,n));return [Math.min(...a),Math.max(...a)]};

// Equal-pitch orthogonal hip roof (single L/T outline). The inward square
// wavefront is exact for an orthogonal polygon: its time at a point equals
// L-infinity distance to the boundary. A segment distance is max of four
// axis-affine functions, and the wavefront time is min over those maxima.
// Split at all affine equality lines, so each cell lies on one exact plane.
const OROOT=1e-7;
const pointIn=(p,q)=>{let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside};
/* free: cualquier contorno ortogonal simple (U, Z, varias alas); si no, sólo L y T. */
function orthFrame(input,free=false){
 if(!Array.isArray(input)||input.length<6||input.length>(free?40:16)||input.some(q=>!Array.isArray(q)||q.length!==2||q.some(v=>!Number.isFinite(v)||Math.abs(v)>10000)))return null;
 let p=dedupe(input.map(q=>q.slice()));if(p.length<6||Math.abs(area2(p))<.04)return null;if(area2(p)<0)p.reverse();
 const origin=p[0],u=sub(p[1],origin),L=Math.hypot(...u);if(L<.05)return null;const ex=u.map(v=>v/L),ey=[-ex[1],ex[0]],local=q=>[dot(sub(q,origin),ex),dot(sub(q,origin),ey)],world=q=>[origin[0]+q[0]*ex[0]+q[1]*ey[0],origin[1]+q[0]*ex[1]+q[1]*ey[1]];
 p=p.map(local);
 // Tolerate only numerical rotation noise, not approximate diagonal walls.
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],v=sub(b,a);if(Math.min(Math.abs(v[0]),Math.abs(v[1]))>OROOT||Math.hypot(...v)<.05)return null}
 const xs=[],ys=[];for(const q of p){for(const [i,S] of [[0,xs],[1,ys]]){const old=S.find(v=>Math.abs(v-q[i])<OROOT);if(old===undefined)S.push(q[i]);else q[i]=old}}
 for(let i=p.length-1;i>=0;i--){const a=p[(i-1+p.length)%p.length],b=p[i],c=p[(i+1)%p.length];if(Math.abs(cross(sub(b,a),sub(c,b)))<EPS&&dot(sub(b,a),sub(c,b))>0)p.splice(i,1)}
 if(!(free?p.length>=6&&p.length<=20:[6,8].includes(p.length))||!simpleOrth(p))return null;if(free)return {p,ex,ey,origin,world};
 const reflex=p.filter((q,i)=>cross(sub(q,p[(i-1+p.length)%p.length]),sub(p[(i+1)%p.length],q))<0);
 // Six vertices = L. Eight with two reflex vertices: only T (both
 // reflex corners at opposite ends of the same central crossbar side).
 if(p.length===6&&reflex.length!==1||p.length===8&&reflex.length!==2)return null;
 if(p.length===8){const a=reflex[0],b=reflex[1],axis=Math.abs(a[1]-b[1])<OROOT?0:Math.abs(a[0]-b[0])<OROOT?1:-1;if(axis<0)return null;const d=.001,missing=q=>[[1,1],[1,-1],[-1,1],[-1,-1]].find(s=>!pointIn(p,[q[0]+s[0]*d,q[1]+s[1]*d])),A=missing(a),B=missing(b),sign=Math.sign(b[axis]-a[axis]);if(!A||!B||A[axis]!==-sign||B[axis]!==sign||A[1-axis]!==B[1-axis])return null;}
 return {p,ex,ey,origin,world};
}
function simpleOrth(p){
 if(p.length<4||area2(p)<.04)return false;
 const seg=p.map((a,i)=>[a,p[(i+1)%p.length]]);
 for(let i=0;i<seg.length;i++){const [a,b]=seg[i],d=sub(b,a),prev=sub(a,p[(i+p.length-1)%p.length]);if(Math.hypot(...d)<.05||Math.min(Math.abs(d[0]),Math.abs(d[1]))>OROOT||Math.abs(cross(prev,d))<EPS)return false;
  for(let j=i+1;j<seg.length;j++){if(j===i+1||i===0&&j===seg.length-1)continue;const [c,e]=seg[j];
   if([0,1].every(k=>Math.max(Math.min(a[k],b[k]),Math.min(c[k],e[k]))<=Math.min(Math.max(a[k],b[k]),Math.max(c[k],e[k]))+OROOT))return false;
  }
 }
 return true;
}
export function roofOutline(input,mode='hip',free=false){
 const c=convexOutline(input);if(c)return c;
 const f=mode==='hip'||free?orthFrame(input,free):null;return f?f.p.map(f.world):null;
}
const hull=p=>{const U=[];for(const q of p)if(!U.some(v=>dist(v,q)<EPS))U.push(q);const a=U.sort((u,v)=>Math.round(u[0]/EPS)-Math.round(v[0]/EPS)||Math.round(u[1]/EPS)-Math.round(v[1]/EPS)),walk=S=>{const L=[];for(const q of S){while(L.length>=2&&cross(sub(L.at(-1),L.at(-2)),sub(q,L.at(-1)))<=EPS)L.pop();L.push(q)}L.pop();return L};return [...walk(a),...walk(a.slice().reverse())]};
function orthHip(f,{pitch,eave,thick,mode='hip',direction=90}){
 const P=f.p,E=edges(P),rim=E.map((q,i)=>crossLine({...E[(i+E.length-1)%E.length],c:E[(i+E.length-1)%E.length].c+eave},{...q,c:q.c+eave}));
 if(rim.some(q=>!q)||!simpleOrth(rim)||area2(rim)+EPS<area2(P)||P.some(q=>!pointIn(rim,q)&&eave>OROOT))return {error:'eave'};
 const flat=mode!=='hip',k=flat?1:pitch/100,rise=pitch/100,seg=rim.map((a,i)=>{const b=rim[(i+1)%rim.length];return [{n:[1,0],c:-Math.max(a[0],b[0])},{n:[-1,0],c:Math.min(a[0],b[0])},{n:[0,1],c:-Math.max(a[1],b[1])},{n:[0,-1],c:Math.min(a[1],b[1])}]});
 const F=[];let top=false;if(flat){/* Una agua, dos aguas o mariposa: planos sobre todo el contorno. */const a=direction*Math.PI/180,w=[Math.cos(a),Math.sin(a)],n=[dot(w,f.ex),dot(w,f.ey)],[lo,hi]=bounds(P,n),mid=(lo+hi)/2,m=n.map(v=>-v);top=mode==='butterfly';F.push(...(mode==='shed'?[scaled({n,c:-lo},rise)]:mode==='gable'?[scaled({n,c:-lo},rise),scaled({n:m,c:hi},rise)]:[scaled({n,c:-mid},rise),scaled({n:m,c:mid},rise)]))}else for(const s of seg)for(const g of s)if(!F.some(q=>dist(q.n,g.n)<EPS&&Math.abs(q.c-g.c)<EPS))F.push(g);
 const pairs=F=>{const lines=[];for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++){const d=less(F[i],F[j]),L=Math.hypot(...d.n);if(L<EPS)continue;const a=d.n[0]<-EPS||Math.abs(d.n[0])<EPS&&d.n[1]<0?-1/L:1/L;const g=scaled(d,a);if(!lines.some(q=>dist(q.n,g.n)<EPS&&Math.abs(q.c-g.c)<EPS))lines.push(g)}return lines},lines=flat||rim.length<=8?pairs(F):[];
 const X=[...new Set(rim.map(q=>q[0]))].sort((a,b)=>a-b),Y=[...new Set(rim.map(q=>q[1]))].sort((a,b)=>a-b),cells=[],winner=q=>flat?F.reduce((a,b)=>(value(a,q)<=value(b,q))!==top?a:b):seg.map(s=>s.reduce((a,b)=>value(a,q)>=value(b,q)?a:b)).reduce((a,b)=>value(a,q)<=value(b,q)?a:b),edge=flat?0:eave,evalZ=q=>k*(value(winner(q),q)-edge);
 for(let i=0;i+1<X.length;i++)for(let j=0;j+1<Y.length;j++){const x=X[i],y=Y[j],X1=X[i+1],Y1=Y[j+1];if(!pointIn(rim,[(x+X1)/2,(y+Y1)/2]))continue;
  let S=[[[x,y],[X1,y],[X1,Y1],[x,Y1]]],near=lines;
  if(!flat&&rim.length>8){/* Sólo cuentan los lados que pueden ganar en esta celda: la distancia varía a lo sumo lo que se avanza. */const c=[(x+X1)/2,(y+Y1)/2],w=Math.max(X1-x,Y1-y)/2,D=seg.map(s=>Math.max(...s.map(g=>value(g,c)))),m=Math.min(...D),G=[];seg.forEach((s,i)=>{if(D[i]-w<=m+w+EPS)for(const g of s)if(!G.some(q=>dist(q.n,g.n)<EPS&&Math.abs(q.c-g.c)<EPS))G.push(g)});near=pairs(G)}
  for(const l of near)S=S.flatMap(p=>{const a=p.map(q=>value(l,q));if(Math.max(...a)<=EPS||Math.min(...a)>=-EPS)return [p];return [clip(p,l),clip(p,scaled(l,-1))].filter(q=>q.length>=3&&area2(q)>EPS)});
  for(const xy of S){const q=xy.reduce((s,v)=>[s[0]+v[0]/xy.length,s[1]+v[1]/xy.length],[0,0]),g=winner(q);if(xy.some(v=>Math.abs(value(g,v)*k-edge*k-evalZ(v))>1e-6))return {error:'partition'};cells.push({xy,f:scaled(g,k,-edge*k)})}
 }
 if(Math.abs(cells.reduce((s,c)=>s+area2(c.xy),0)-area2(rim))>Math.max(1e-6,area2(rim)*1e-7))return {error:'partition'};
 // Coalesce exact coplanar adjacent cells only if their union is convex.
 // Nonconvex face regions retain the mathematically necessary subdivision.
 let changed=true;while(changed){changed=false;outer:for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){const a=cells[i],b=cells[j];if(dist(a.f.n,b.f.n)>EPS||Math.abs(a.f.c-b.f.c)>EPS)continue;const h=hull([...a.xy,...b.xy]),sum=area2(a.xy)+area2(b.xy);if(Math.abs(area2(h)-sum)>Math.max(1e-7,sum*1e-8))continue;cells[i]={f:a.f,xy:h};cells.splice(j,1);changed=true;break outer}}
 // Conform all T-junctions before closing the solid and its fascia; shared
 // edge segments have identical endpoints even when coplanar cells merged.
 const pts=[];for(const p of [...cells.map(c=>c.xy),rim])for(const q of p)if(!pts.some(a=>dist(a,q)<EPS))pts.push(q);
 const split=p=>p.flatMap((a,i)=>{const b=p[(i+1)%p.length],u=sub(b,a),L=dot(u,u);return pts.map(q=>({q,t:dot(sub(q,a),u)/L,line:Math.abs(cross(sub(q,a),u))/Math.sqrt(L)})).filter(q=>q.t>=-EPS&&q.t<1-EPS&&q.line<EPS).sort((a,b)=>a.t-b.t).map(q=>q.q)});
 for(const c of cells)c.xy=split(c.xy);
 const ring=split(rim),xyz=(q,top)=>[...f.world(q),evalZ(q)+(top?thick:0)],faces=[];
 for(const c of cells)faces.push(c.xy.map(q=>xyz(q,true)),c.xy.map(q=>xyz(q,false)).reverse());
 for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];faces.push([xyz(a,false),xyz(b,false),xyz(b,true),xyz(a,true)])}
 const edgeMap=new Map(),key=q=>q.map(v=>Math.round(v*1e7)).join(','),edgeKey=(a,b)=>[key(a),key(b)].sort().join('|');
 for(const c of cells)for(let i=0;i<c.xy.length;i++){const a=c.xy[i],b=c.xy[(i+1)%c.xy.length],id=edgeKey(a,b);if(!edgeMap.has(id))edgeMap.set(id,[]);edgeMap.get(id).push({a,b,f:c.f})}
 if([...edgeMap.values()].some(a=>a.length>2)||ring.some((a,i)=>edgeMap.get(edgeKey(a,ring[(i+1)%ring.length]))?.length!==1)||[...edgeMap.values()].filter(a=>a.length===1).length!==ring.length)return {error:'partition'};
 const creases=[...edgeMap.values()].filter(a=>a.length===2&&(dist(a[0].f.n,a[1].f.n)>EPS||Math.abs(a[0].f.c-a[1].f.c)>EPS)).map(a=>[f.world(a[0].a),f.world(a[0].b)]);
 const localZ=cells.flatMap(c=>c.xy.map(evalZ)),worldCells=cells.map(c=>({xy:c.xy.map(f.world),f:{n:[c.f.n[0]*f.ex[0]+c.f.n[1]*f.ey[0],c.f.n[0]*f.ex[1]+c.f.n[1]*f.ey[1]],c:c.f.c-dot([c.f.n[0]*f.ex[0]+c.f.n[1]*f.ey[0],c.f.n[0]*f.ex[1]+c.f.n[1]*f.ey[1]],f.origin)}}));
 return {faces,cells:worldCells,rim:rim.map(f.world),area:area2(rim),zMin:Math.min(...localZ),zMax:Math.max(...localZ)+thick,mode,orthogonal:true,creases};
}

/* Modelos compuestos: mismos paños planos y misma piel cerrada, armados en cubierta-modelos.mjs. */
function modelRoof(input,{mode,pitch,direction,eave,thick,free}){
 if(![pitch,direction,eave,thick].every(Number.isFinite)||pitch<5||pitch>150||eave<0||eave>3||thick<.02||thick>1)return {error:'parameters'};
 let p=convexOutline(input);const o=!p&&free&&!MODELS.find(m=>m[0]===mode)[4]?orthFrame(input,true):null;if(!p&&!o)return {error:'convex'};
 if(p&&/^cone/.test(mode))p=convexOutline(roundOutline(p));if(!p&&!o)return {error:'convex'};
 let rim,pieces,P,to=q=>q,back=f=>f,dir=direction;
 if(p){P=p;rim=eaveOutline(p,eave);if(!rim)return {error:'eave'};pieces=[rim]}
 else{P=o.p;const E=edges(P);rim=E.map((q,i)=>crossLine({...E[(i+E.length-1)%E.length],c:E[(i+E.length-1)%E.length].c+eave},{...q,c:q.c+eave}));if(rim.some(q=>!q)||!simpleOrth(rim))return {error:'eave'};to=o.world;const X=[...new Set(rim.map(q=>q[0]))].sort((a,b)=>a-b),Y=[...new Set(rim.map(q=>q[1]))].sort((a,b)=>a-b);pieces=[];for(let i=0;i+1<X.length;i++)for(let j=0;j+1<Y.length;j++)if(pointIn(rim,[(X[i]+X[i+1])/2,(Y[j]+Y[j+1])/2]))pieces.push([[X[i],Y[j]],[X[i+1],Y[j]],[X[i+1],Y[j+1]],[X[i],Y[j+1]]]);
  back=f=>{const n=[f.n[0]*o.ex[0]+f.n[1]*o.ey[0],f.n[0]*o.ex[1]+f.n[1]*o.ey[1]];return {n,c:f.c-dot(n,o.origin)}};dir=direction-Math.atan2(o.ex[1],o.ex[0])*180/Math.PI}
 const C=modelCells(mode,P,rim,pieces,{pitch,direction:dir,eave});if(!C?.length)return {error:'partition'};const r=skin(C.map(c=>({xy:c.xy.map(to),f:back(c.f)})),rim.map(to),thick);
 if(!r||Math.abs(r.area-Math.abs(area2(rim)))>Math.max(1e-3,Math.abs(area2(rim))*1e-5))return {error:'partition'};return {...r,mode,support:P.map(to)}}
export function roofSkin(input,{mode='hip',pitch=35,direction=90,eave=.3,thick=.18,free=false}={}){
 if(isModel(mode))return modelRoof(input,{mode,pitch,direction,eave,thick,free});
 const p=convexOutline(input),orth=!p&&(mode==='hip'||free&&mode!=='mansard')?orthFrame(input,free):null;if(!p&&!orth)return {error:'convex'};
 if(!['shed','gable','hip','butterfly','mansard'].includes(mode)||![pitch,direction,eave,thick].every(Number.isFinite)||pitch<5||pitch>150||eave<0||eave>3||thick<.02||thick>1)return {error:'parameters'};
 if(orth)return orthHip(orth,{pitch,eave,thick,mode,direction});
 const rim=eaveOutline(p,eave);if(!rim)return {error:'eave'};
 const k=pitch/100,a=direction*Math.PI/180,n=[Math.cos(a),Math.sin(a)],[lo,hi]=bounds(p,n),mid=(lo+hi)/2;
 let F,max=false;
 if(mode==='shed')F=[scaled({n,c:-lo},k)];
 else if(mode==='gable')F=[scaled({n,c:-lo},k),scaled({n:n.map(v=>-v),c:hi},k)];
 else if(mode==='butterfly'){F=[scaled({n,c:-mid},k),scaled({n:n.map(v=>-v),c:mid},k)];max=true}
 else if(mode==='mansard'){const E=edges(p),l=Math.min(...E.map(q=>Math.max(...p.map(v=>value(q,v)))))*.22;F=E.flatMap(q=>[scaled(q,k),scaled(q,k*.28,l*k*.72)])}
 else F=edges(p).map(q=>scaled(q,k));
 const evalZ=q=>(max?Math.max:Math.min)(...F.map(f=>value(f,q))),cells=F.map((f,i)=>({f,xy:F.reduce((q,g,j)=>i===j?q:clip(q,max?less(g,f):less(f,g)),rim)})).filter(q=>q.xy.length>=3&&area2(q.xy)>EPS);
 const total=cells.reduce((s,q)=>s+area2(q.xy),0);if(Math.abs(total-area2(rim))>Math.max(1e-5,area2(rim)*1e-7))return {error:'partition'};
 // Shared breakpoints on the eaves are included on the fascia; no gap at gables/valleys.
 const xyz=(q,up)=>[q[0],q[1],evalZ(q)+(up?thick:0)],faces=[];
 for(const {xy} of cells){faces.push(xy.map(q=>xyz(q,true)),xy.map(q=>xyz(q,false)).reverse())}
 for(let i=0;i<rim.length;i++){const a=rim[i],b=rim[(i+1)%rim.length],u=sub(b,a),L2=dot(u,u),ts=[0,1];
  for(const {xy} of cells)for(const v of xy){const w=sub(v,a),t=dot(w,u)/L2;if(Math.abs(cross(w,u))<1e-6&&t>EPS&&t<1-EPS)ts.push(t)}
  ts.sort((a,b)=>a-b);const T=ts.filter((t,i)=>!i||t-ts[i-1]>EPS);
  for(let j=0;j<T.length-1;j++){const at=t=>a.map((v,k)=>v+u[k]*t),c=at(T[j]),d=at(T[j+1]);faces.push([xyz(c,false),xyz(d,false),xyz(d,true),xyz(c,true)])}
 }
 return {faces,cells,rim,area:area2(rim),zMin:Math.min(...cells.flatMap(q=>q.xy.map(evalZ))),zMax:Math.max(...cells.flatMap(q=>q.xy.map(evalZ)))+thick,mode};
}
/* Conservative automatic footprint: highest walls in one orthogonal frame; all
   four outer runs must span the perimeter. Any L, courtyard or multiple masses
   needing a concave roof must be explicitly split / outlined, never filled. */
export function wallRectangle(parts){
 const W=parts.filter(p=>p.t==='wall'&&p.len>.2&&p.h>1.9);if(W.length<4)return null;
 const top=Math.max(...W.map(p=>p.z+p.h)),L=W.filter(p=>Math.abs(p.z+p.h-top)<.12);if(L.length<4)return null;
 const angle=p=>((p.rot||0)+(p.along==='y'?90:0))*Math.PI/180,a=angle(L.slice().sort((u,v)=>v.len-u.len)[0]),u=[Math.cos(a),Math.sin(a)],v=[-u[1],u[0]];
 if(L.some(p=>Math.min(Math.abs(Math.sin(angle(p)-a)),Math.abs(Math.cos(angle(p)-a)))>.012))return null;
 const R=L.map(p=>{const x=dot([p.x,p.y],u),y=dot([p.x,p.y],v),parallel=Math.abs(Math.sin(angle(p)-a))<.012,dx=(parallel?p.len:p.th)/2,dy=(parallel?p.th:p.len)/2;return {parallel,b:[x-dx,y-dy,x+dx,y+dy]}});
 const B=[Math.min(...R.map(r=>r.b[0])),Math.min(...R.map(r=>r.b[1])),Math.max(...R.map(r=>r.b[2])),Math.max(...R.map(r=>r.b[3]))];if(B[2]-B[0]<1||B[3]-B[1]<1)return null;
 const covered=(i,j)=>{const side=R.filter(r=>r.parallel===(i%2===1)&&Math.abs(r.b[i]-B[i])<.12).map(r=>[r.b[j],r.b[j+2]]).sort((a,b)=>a[0]-b[0]);let x=B[j];for(const [lo,hi] of side){if(lo>x+.24)return false;x=Math.max(x,hi)}return x>=B[j+2]-.24};
 if(!covered(0,1)||!covered(2,1)||!covered(1,0)||!covered(3,0))return null;
 // A rectangular outer loop can enclose a court. If detected room rectangles
 // are unavailable we do not infer a roof over its interiors: flag internal
 // closed perimeter evidence for manual outline. Walls crossing the whole
 // width/depth are internal partitions, not courtyard evidence.
 const lines=parallel=>{const A=[];for(const r of R.filter(r=>r.parallel===parallel)){const i=parallel?1:0,j=1-i,m=(r.b[i]+r.b[i+2])/2;if(m<B[i]+.3||m>B[i+2]-.3)continue;let q=A.find(q=>Math.abs(q.m-m)<.07);if(!q)A.push(q={m,runs:[]});q.runs.push([r.b[j],r.b[j+2]])}return A.sort((a,b)=>a.m-b.m)};
 const X=lines(false),Y=lines(true);if(X.length>40||Y.length>40)return null;
 const spans=(q,lo,hi)=>{let x=lo;for(const [a,b] of q.runs.slice().sort((u,v)=>u[0]-v[0])){if(b<x-.1)continue;if(a>x+.1)return false;x=Math.max(x,b);if(x>=hi-.1)return true}return false};
 // Any inner closed orthogonal loop may be a court or an enclosed room.
 // Without source coverage metadata, require a manually confirmed contour.
 for(let i=0;i<X.length;i++)for(let j=i+1;j<X.length;j++){const x0=X[i].m,x1=X[j].m;if(x1-x0<.6)continue;for(let k=0;k<Y.length;k++)for(let l=k+1;l<Y.length;l++){const y0=Y[k].m,y1=Y[l].m;if(y1-y0<.6)continue;if(spans(X[i],y0,y1)&&spans(X[j],y0,y1)&&spans(Y[k],x0,x1)&&spans(Y[l],x0,x1))return null}}
 const world=(x,y)=>[u[0]*x+v[0]*y,u[1]*x+v[1]*y];
 return {pts:[[B[0],B[1]],[B[2],B[1]],[B[2],B[3]],[B[0],B[3]]].map(q=>world(...q)),z:top,direction:((a*180/Math.PI)+90+360)%360,f:Math.max(...L.map(p=>p.f||0))};
}
