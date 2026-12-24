/* Blackline Hatches · from a repeating tile to pattern lines.
   A pattern is a lattice (two vectors, any angle) plus segments. Every segment that repeats on a lattice
   can be written exactly as a line family: angle, origin, shift along the line, distance between lines and dashes. */
const EPS=1e-7,R2D=180/Math.PI,D2R=Math.PI/180;
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const bez=(a,b)=>{if(!b)return [a<0?-1:1,0];const [x,y]=bez(b,a-Math.floor(a/b)*b);return [y,x-Math.floor(a/b)*y]};
const mod=(a,m)=>{const r=a%m;return r<0?r+m:r};
/** Coprime integers (p,q) with the direction of (x,y), or null when the direction never closes on the lattice. */
export function ratio(x,y,max=400){const m=Math.max(Math.abs(x),Math.abs(y));if(Math.abs(x)<m*EPS)return [0,1];if(Math.abs(y)<m*EPS)return [1,0];
 const s=x*y<0?-1:1,X=Math.abs(x),Y=Math.abs(y);for(let n=1;n<=max;n++){const [a,b]=X<=Y?[n*X/Y,n]:[n,n*Y/X],r=X<=Y?Math.round(a):Math.round(b);if(!r)continue;const err=Math.abs((X<=Y?a:b)-r)/n;if(err<2e-6){const p=X<=Y?r:n,q=X<=Y?n:r,g=gcd(p,q);return [p/g,s*q/g]}}return null}
/** tile {A,B,s:[[x1,y1,x2,y2]],N?,rot?} → [{a,x,y,dx,dy,d}] · N snaps vertices to 1/N of the lattice, so curves and rubble close exactly. */
export function weave({A,B,s,N=0,rot=0}){
 const area=A[0]*B[1]-A[1]*B[0];if(!(Math.abs(area)>EPS))throw Error('flat lattice');
 const inv=(x,y)=>[(x*B[1]-y*B[0])/area,(A[0]*y-A[1]*x)/area],pt=(u,v)=>[u*A[0]+v*B[0],u*A[1]+v*B[1]],snap=p=>{if(!N)return p;const [u,v]=inv(...p);return pt(Math.round(u*N)/N,Math.round(v*N)/N)};
 const G=new Map();
 for(const q of s){const a=snap([q[0],q[1]]),b=snap([q[2],q[3]]);let vx=b[0]-a[0],vy=b[1]-a[1];const len=Math.hypot(vx,vy);if(len<EPS)continue;
  const k=ratio(...inv(vx,vy));if(!k)throw Error('segment off the lattice '+q.map(n=>+n.toFixed(4)));let [m,n]=k,D=pt(m,n);
  // One direction per line: 0 ≤ angle < 180.
  if(D[1]<-EPS||Math.abs(D[1])<=EPS&&D[0]<0){m=-m;n=-n;D=pt(m,n)}
  const P=Math.hypot(...D),c=D[0]/P,z=D[1]/P,flip=vx*c+vy*z<0,o=flip?b:a;
  const [e,f]=bez(m,n),g=m*e+n*f;let W=pt(-f*g,e*g);let perp=-W[0]*z+W[1]*c,along=W[0]*c+W[1]*z;if(perp<0){perp=-perp;along=-along}along=mod(along+P*1e-9,P)-P*1e-9;
  let v=-o[0]*z+o[1]*c,t=o[0]*c+o[1]*z;const i=Math.floor(v/perp+1e-6);v-=i*perp;t=mod(t-i*along,P);
  const key=m+','+n;if(!G.has(key))G.set(key,{c,z,P,perp,along,L:[]});const L=G.get(key).L;let row=L.find(r=>Math.abs(r.v-v)<perp*1e-4+1e-7);if(!row)L.push(row={v,I:[]});row.I.push([t,Math.min(len,P)])}
 const out=[],cr=Math.cos(rot*D2R),sr=Math.sin(rot*D2R),emit=(g,v,t,dx,dy,d)=>{const x=t*g.c-v*g.z,y=t*g.z+v*g.c;let a=Math.atan2(g.z,g.c)*R2D+rot;a=mod(a,360);out.push({a,x:x*cr-y*sr,y:x*sr+y*cr,dx,dy,d})};
 for(const g of G.values()){const whole=[],parts=[];
  for(const r of g.L){ // union of the dashes on one line
   const I=[];for(const [t,l] of r.I){if(l>=g.P*(1-1e-6)){I.length=0;I.push([0,g.P]);break}if(t+l>g.P+1e-9){I.push([t,g.P],[0,t+l-g.P])}else I.push([t,t+l])}
   I.sort((a,b)=>a[0]-b[0]);const M=[];for(const q of I){const e=M[M.length-1];if(e&&q[0]<=e[1]+g.P*1e-6)e[1]=Math.max(e[1],q[1]);else M.push([...q])}
   if(M.length>1&&M[0][0]<=g.P*1e-6&&M[M.length-1][1]>=g.P*(1-1e-6)){const e=M.pop();M[0][0]=e[0]-g.P}
   if(M.length===1&&M[0][1]-M[0][0]>=g.P*(1-1e-6))whole.push(r.v);else parts.push([r.v,M])}
  whole.sort((a,b)=>a-b);const k=whole.length;
  if(k>1&&whole.every((v,i)=>Math.abs(v-whole[0]-i*g.perp/k)<g.perp*1e-5))emit(g,whole[0],0,0,g.perp/k,[]);else for(const v of whole)emit(g,v,0,0,g.perp,[]);
  // At most three dashes per family: the limit most programs accept.
  for(const [v,M] of parts)for(let i=0;i<M.length;i+=3){const q=M.slice(i,i+3),d=[];q.forEach((e,j)=>{const next=j+1<q.length?q[j+1][0]:q[0][0]+g.P;d.push(e[1]-e[0],-(next-e[1]))});emit(g,v,q[0][0],g.along,g.perp,d)}}
 return out}
/** Lines of a pattern in drawing units, the way the CAD and DXF store them. */
export const toLines=(lines,k=1,turn=0)=>lines.map(l=>{const a=l.a+turn,c=Math.cos(a*D2R),s=Math.sin(a*D2R),C=Math.cos(turn*D2R),S=Math.sin(turn*D2R);return {a:mod(a,360),bx:(l.x*C-l.y*S)*k,by:(l.x*S+l.y*C)*k,ox:(l.dx*c-l.dy*s)*k,oy:(l.dx*s+l.dy*c)*k,d:l.d.map(v=>v*k)}});
const f=(v,n=6)=>{const r=+v.toFixed(n);return String(Object.is(r,-0)?0:r)};
/** Pattern file text. Millimetres. */
export const toPat=(p,k=1)=>{const L=['*'+p.pat+', '+p.en.replace(/×/g,'x').replace(/Ø/g,'dia. ').replace(/°/g,' deg').slice(0,44)];
 // Lines stay under 80 characters, a limit of some programs: dashes lose decimals first, spacing last.
 for(const l of p.lines){let t='';for(const [m,n] of [[5,6],[4,6],[3,6],[3,5],[2,5],[2,4]]){t=[f(l.a),f(l.x*k,m),f(l.y*k,m),f(l.dx*k,n),f(l.dy*k,n),...l.d.map(v=>f(v*k,m))].join(',');if(t.length<=80)break}L.push(t)}return L.join('\r\n')+'\r\n'};
/** Segments of a pattern inside the box 0,0–w,h (preview and tests). */
export function fill(lines,w,h,limit=60000){const out=[];for(const l of toLines(lines)){const r=l.a*D2R,c=Math.cos(r),s=Math.sin(r),dv=-l.ox*s+l.oy*c,du=l.ox*c+l.oy*s,bu=l.bx*c+l.by*s,bv=-l.bx*s+l.by*c,Q=[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>[x*c+y*s,-x*s+y*c]),V=Q.map(q=>q[1]),period=l.d.reduce((a,x)=>a+Math.abs(x),0);
  for(let n=Math.ceil((Math.min(...V)-bv)/dv-1e-9);n<=(Math.max(...V)-bv)/dv+1e-9;n++){const v=bv+n*dv,xs=[];for(let i=0;i<4;i++){const p=Q[i],q=Q[(i+1)%4];if((p[1]<=v)!==(q[1]<=v))xs.push(p[0]+(v-p[1])*(q[0]-p[0])/(q[1]-p[1]))}if(xs.length<2)continue;xs.sort((a,b)=>a-b);
   const add=(a,b)=>{if(b-a>1e-9)out.push([a*c-v*s,a*s+v*c,b*c-v*s,b*s+v*c])};if(!period)add(xs[0],xs[1]);else{let u=bu+n*du;u+=Math.floor((xs[0]-u)/period)*period;while(u<xs[1])for(const d of l.d){if(d>=0)add(Math.max(u,xs[0]),Math.min(u+d,xs[1]));u+=Math.abs(d)}}if(out.length>limit)return out}}return out}
