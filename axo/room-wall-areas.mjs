/* Shared interior wall face takeoff, metric. Only real wall faces; virtual
 * room closures are never counted. Opening deductions are physical hosted
 * rectangles, unioned so overlapping openings cannot count twice. */
const finite=Number.isFinite,eps=.00001;
const split=(intervals,[a,b])=>intervals.flatMap(([x,y])=>a>=y-eps||b<=x+eps?[[x,y]]:[[x,Math.min(a,y)],[Math.max(b,x),y]].filter(q=>q[1]-q[0]>eps));
function frame(w){const a=w.r*Math.PI/180,U=[Math.cos(a),Math.sin(a)];return {...w,U,N:[-U[1],U[0]]}}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
function cross(w,q,p){let lo=-w.w/2,hi=w.w/2;const v=[p[0]-q.x,p[1]-q.y];for(const [n,h] of [[q.U,q.w/2],[q.N,q.t/2]]){const a=dot(v,n),b=dot(w.U,n);if(Math.abs(b)<eps){if(Math.abs(a)>h+eps)return null;continue}let x=(-h-a)/b,y=(h-a)/b;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>=hi-eps)return null}return [lo,hi]}
function unionArea(rects){const X=[...new Set(rects.flatMap(q=>[q[0],q[2]]))].sort((a,b)=>a-b);let A=0;for(let i=1;i<X.length;i++){const x=(X[i]+X[i-1])/2,Y=rects.filter(q=>q[0]<=x&&q[2]>=x).map(q=>[q[1],q[3]]).sort((a,b)=>a[0]-b[0]);let lo=null,hi=null,h=0;for(const [a,b] of Y){if(lo===null){lo=a;hi=b}else if(a<=hi){hi=Math.max(hi,b)}else{h+=hi-lo;lo=a;hi=b}}if(lo!==null)h+=hi-lo;A+=(X[i]-X[i-1])*h}return A}
function openingArea(w,lo,hi){let uncertain=false;const rects=[],cut=[];for(const o of w.allOp||w.op||[]){if(![o.at,o.w,o.h].every(finite)||o.w<=0||o.h<=0){uncertain=true;continue}const a=Math.max(lo,o.at-o.w/2),b=Math.min(hi,o.at+o.w/2),c=Math.max(0,o.sill||0),d=Math.min(w.h,(o.sill||0)+o.h);if(b-a>eps&&d-c>eps){rects.push([a,c,b,d]);if(c<=eps)cut.push([a,0,b,1])}}return {area:unionArea(rects),baseCut:unionArea(cut),uncertain}}
/** Returns per-room measurements for actual available modelled faces. Gross
 * includes openings; net deducts their union. Both are indicative quantities
 * from the model, never inferred by multiplying a bounding-box perimeter. */
export function roomWallAreas(rooms,walls,levelZ=null){
 const metrics=new Map(rooms.map(r=>[r.id,{gross:0,net:0,length:0,skirting:0,baseUnknown:false,heights:[],unknown:false,partial:false}]));
 const seen=new Map(),W=walls.filter(w=>[w.x,w.y,w.z,w.h,w.w,w.t,w.r].every(finite)&&w.w>eps&&w.t>eps&&w.h>eps).map(frame).filter(w=>{const a=((w.r%180)+180)%180,k=[w.x,w.y,w.z,w.h,w.w,w.t,a].map(n=>n.toFixed(5)).join('|');if(seen.has(k)){const first=seen.get(k);if(JSON.stringify(first.allOp||first.op||[])!==JSON.stringify(w.allOp||w.op||[]))first.uncertainDuplicate=true;return false}seen.set(k,w);return true});
 if(typeof rooms.at!=='function'||W.reduce((n,w)=>n+Math.ceil(w.w/.035),0)>30000){for(const m of metrics.values()){m.gross=m.net=m.height=m.skirting=null;delete m.heights;delete m.unknown;delete m.partial;delete m.baseUnknown}return metrics}
 for(const w of W)for(const side of [-1,1]){
  let partial=false,runs=[[-w.w/2,w.w/2]];const face=[w.x+side*w.N[0]*w.t/2,w.y+side*w.N[1]*w.t/2];
  const nearby=W.filter(q=>q!==w&&Math.hypot(q.x-w.x,q.y-w.y)<(Math.hypot(q.w,q.t)+Math.hypot(w.w,w.t))/2+.2);
  for(const q of nearby){if(q===w||q.z>=w.z+w.h-eps||q.z+q.h<=w.z+eps)continue;const C=cross(w,q,face);if(!C)continue;if(q.z>w.z+eps||q.z+q.h<w.z+w.h-eps){partial=true;continue}const p=[face[0]-q.x,face[1]-q.y],parallel=Math.abs(dot(w.U,q.N))<eps,coplanar=parallel&&Math.abs(Math.abs(dot(p,q.N))-q.t/2)<eps;if(coplanar&&W.indexOf(q)>W.indexOf(w))continue;runs=split(runs,C)}
  for(const [lo,hi] of runs){const N=Math.max(1,Math.ceil((hi-lo)/.035)),step=(hi-lo)/N;let current=null,start=lo;
   const record=(r,a,b)=>{const m=metrics.get(r?.id);if(!m||b-a<=eps)return;const A=openingArea(w,a,b);m.length+=b-a;m.skirting+=Math.max(0,b-a-A.baseCut);m.baseUnknown||=finite(levelZ)&&Math.abs(levelZ-w.z)>.02;m.gross+=(b-a)*w.h;m.net+=Math.max(0,(b-a)*w.h-A.area);m.unknown||=A.uncertain||!!w.uncertainDuplicate;m.partial||=partial;m.heights.push(w.h)};
   for(let i=0;i<N;i++){const u=lo+(i+.5)*step,x=face[0]+u*w.U[0],y=face[1]+u*w.U[1];let r=null;for(const d of [.055,.10,.15]){const p=[x+side*w.N[0]*d,y+side*w.N[1]*d];if(nearby.some(q=>Math.abs(dot([p[0]-q.x,p[1]-q.y],q.U))<q.w/2-eps&&Math.abs(dot([p[0]-q.x,p[1]-q.y],q.N))<q.t/2-eps))break;r=rooms.at(...p);if(r)break}if(r!==current){record(current,start,lo+i*step);start=lo+i*step;current=r}}record(current,start,hi)
  }
 }
 for(const m of metrics.values()){const h=m.heights.length&&Math.max(...m.heights)-Math.min(...m.heights)<.011?m.heights[0]:null;m.height=h||null;if(m.length<=eps||m.partial){m.gross=m.net=m.skirting=null}else if(m.unknown)m.net=m.skirting=null;if(m.baseUnknown)m.skirting=null;delete m.baseUnknown;delete m.heights;delete m.unknown;delete m.partial}return metrics
}
