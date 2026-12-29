/* AXO roof geometry: a piecewise planar, closed vertical-thickness skin.
   Convex contours only; no bounding-box substitution for a concave outline.
   Equal hip falls are the lower envelope of signed inward edge distances. */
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
export function roofSkin(input,{mode='hip',pitch=35,direction=90,eave=.3,thick=.18}={}){
 const p=convexOutline(input);if(!p)return {error:'convex'};
 if(!['shed','gable','hip','butterfly','mansard'].includes(mode)||![pitch,direction,eave,thick].every(Number.isFinite)||pitch<5||pitch>150||eave<0||eave>3||thick<.02||thick>1)return {error:'parameters'};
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
