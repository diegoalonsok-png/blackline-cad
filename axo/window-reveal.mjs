/* Architectural reveal ink, not a solar simulation. Subdivide only visible glazing
 * faces, preserving their plane ID and depth. Width derives from the measured
 * distance between the glazing face and wall face (not arbitrary pixel width).
 * Free-standing glazing uses a small graphical accent, never fake geometry. */
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
export function openingReveal(w,o){const a=((w.rot||0)+(w.along==='y'?90:0))*Math.PI/180;return {center:[w.x,w.y],axis:[Math.cos(a),Math.sin(a)],at:o.at,z:w.z+o.sill,width:o.w,height:Math.min(o.h,w.h-o.sill),th:w.th};}
const clip=(v,measure,limit,lower)=>{const out=[];for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length],x=measure(a)-limit,y=measure(b)-limit,ia=lower?x<=0:x>=0,ib=lower?y<=0:y>=0;if(ia)out.push(a);if(ia!==ib){const t=x/(x-y);out.push(a.map((q,j)=>q+(b[j]-q)*t))}}return out;};
export function revealFaces(p,v,n){const plain=[{v,ink:0}];if(p.t!=='box'||p.c!==6||!['window','door'].includes(p.k)||Math.abs(n[2])>.01)return plain;
 const a=(p.rot||0)*Math.PI/180,axis=p.w>=p.d?[Math.cos(a),Math.sin(a)]:[-Math.sin(a),Math.cos(a)];const r=p.reveal,N=[-axis[1],axis[0]];if(Math.abs(dot(n,N))<.99)return plain;
 const U=q=>r?dot([q[0]-r.center[0],q[1]-r.center[1]],r.axis)-r.at:dot([q[0]-p.x,q[1]-p.y],axis),Z=q=>q[2];const uv=v.map(U),zv=v.map(Z),lo=r?-r.width/2:Math.min(...uv),hi=r?r.width/2:Math.max(...uv),bot=r?r.z:Math.min(...zv),top=r?r.z+r.height:Math.max(...zv);if(!(hi>lo&&top>bot))return plain;
 const depth=r?r.th/2-dot([v[0][0]-r.center[0],v[0][1]-r.center[1]],n):.04;
 if(!Number.isFinite(depth)||depth<=.012)return plain;const d=Math.min(.28,depth*1.7,(hi-lo)*.21,(top-bot)*.21);if(d<.012)return plain;
 let rest=v,result=[];for(const [measure,limit,lower,ink] of [[Z,top-d,false,.27],[U,lo+d*.78,true,.20],[U,hi-d*.55,false,.13],[Z,bot+d*.45,true,.10]]){const band=clip(rest,measure,limit,lower);if(band.length>=3)result.push({v:band,ink});rest=clip(rest,measure,limit,!lower);if(rest.length<3)break;}if(rest.length>=3)result.push({v:rest,ink:0});return result.length?result:plain;
}
/* Merge collinear projected vector overlay segments; retain independent top and
 * bottom edges at genuinely different levels. No projected near-neighbour snapping. */
export function unionSpans(spans,tol=.0001){const s=spans.filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&b-a>tol).map(q=>q.slice()).sort((a,b)=>a[0]-b[0]);const out=[];for(const q of s){const p=out.at(-1);if(p&&q[0]<=p[1]+tol)p[1]=Math.max(p[1],q[1]);else out.push(q)}return out;}

export function orthogonalInk(segments){const groups=new Map(),F=v=>+v.toFixed(2);for(const [x0,y0,x1,y1] of segments){const h=F(y0)===F(y1),v=F(x0)===F(x1);if(h===v)continue;const c=h?F(y0):F(x0),key=(h?'H':'V')+c;if(!groups.has(key))groups.set(key,[]);const a=h?F(x0):F(y0),b=h?F(x1):F(y1);groups.get(key).push([Math.min(a,b),Math.max(a,b)])}let d='';for(const [key,spans] of groups){const h=key[0]==='H',c=key.slice(1);for(const [a,b] of unionSpans(spans))d+=h?`M${a} ${c}H${b}`:`M${c} ${a}V${b}`}return d;}

// Coplanar slab and roof fragments do not form a visible seam just because
// their BIM owners differ. Actual separate planes, colours, gaps and picking
// IDs are preserved by the caller's plane hash and owner buffer.
export const planeOwner=p=>['wall','slab','roof'].includes(p.k)?0:p.own||0;
