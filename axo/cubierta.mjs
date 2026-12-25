/* Blackline Axo · cubierta de la casa (25 dic 2026). Una lámina técnica nunca sale sin techo: si la obra no lo trae, se arma una losa plana sobre el contorno de los muros más altos. */
const span=p=>{const a=((p.rot||0)+(p.along==='y'?90:0))*Math.PI/180,w=p.len/2,d=p.th/2,c=Math.abs(Math.cos(a)),n=Math.abs(Math.sin(a)),x=w*c+d*n,y=w*n+d*c;return [p.x-x,p.y-y,p.x+x,p.y+y]};
/** Muros que llegan a lo más alto de la casa, sin contar cercos ni muros sueltos bajos. */
function top(parts){const W=parts.filter(p=>p.t==='wall'&&p.len>.3&&p.h>1.9);if(W.length<3)return null;const by=new Map();for(const w of W){const z=Math.round((w.z+w.h)*10)/10;by.set(z,(by.get(z)||0)+w.len)}const all=W.reduce((n,w)=>n+w.len,0),z=[...by].filter(q=>q[1]>all*.12).sort((a,b)=>b[0]-a[0])[0]?.[0];if(z===undefined)return null;const T=W.filter(w=>Math.abs(w.z+w.h-z)<.35);return {z:Math.max(...T.map(w=>w.z+w.h)),W:T}}
/** Rectángulos [x0,y0,x1,y1] que cubren el interior y los muros; los huecos de hasta 1,30 m entre muros se dan por cerrados. */
export function cover(W){const S=.1,R=6,B=W.map(span),x0=Math.min(...B.map(b=>b[0]))-1.2,y0=Math.min(...B.map(b=>b[1]))-1.2,nx=Math.ceil((Math.max(...B.map(b=>b[2]))+1.2-x0)/S),ny=Math.ceil((Math.max(...B.map(b=>b[3]))+1.2-y0)/S);if(nx*ny>4e6)return [];
 const wall=new Uint8Array(nx*ny),near=new Uint8Array(nx*ny),out=new Uint8Array(nx*ny),open=new Uint8Array(nx*ny),put=(m,a,b,c,d)=>{for(let j=Math.max(0,b);j<=Math.min(ny-1,d);j++)for(let i=Math.max(0,a);i<=Math.min(nx-1,c);i++)m[j*nx+i]=1};
 for(const w of W){const a=((w.rot||0)+(w.along==='y'?90:0))*Math.PI/180,c=Math.cos(a),s=Math.sin(a),n=Math.max(1,Math.ceil(w.len/S)),m=Math.max(1,Math.ceil(w.th/S*1.5));for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){const u=(i/n-.5)*(w.len-.02),v=(j/m-.5)*(w.th-.02),X=Math.floor((w.x+u*c-v*s-x0)/S),Y=Math.floor((w.y+u*s+v*c-y0)/S);wall[Y*nx+X]=1}}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(wall[j*nx+i])put(near,i-R,j-R,i+R,j+R);const q=[0];out[0]=1;while(q.length){const k=q.pop(),i=k%nx,j=(k-i)/nx;for(const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]){const n=b*nx+a;if(a>=0&&b>=0&&a<nx&&b<ny&&!near[n]&&!out[n]){out[n]=1;q.push(n)}}}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(out[j*nx+i])put(open,i-R,j-R,i+R,j+R);
 const rows=[];for(let j=0;j<ny;j++){const l=[];for(let i=0;i<nx;i++)if(wall[j*nx+i]||!open[j*nx+i]&&!out[j*nx+i]){let e=i;while(e+1<nx&&(wall[j*nx+e+1]||!open[j*nx+e+1]&&!out[j*nx+e+1]))e++;if(e-i>2)l.push([i,e+1]);i=e}rows.push(l)}
 const done=[];let live=[];rows.push([]);rows.forEach((l,j)=>{const keep=[];for(const r of live){const m=l.find(s=>Math.abs(s[0]-r[0])<=1&&Math.abs(s[1]-r[1])<=1&&!s.got);if(m){m.got=1;keep.push(r)}else done.push([r[0],r[2],r[1],j])}for(const s of l)if(!s.got)keep.push([s[0],s[1],j]);live=keep});
 const ex=[...new Set(B.flatMap(b=>[b[0],b[2]]))],ey=[...new Set(B.flatMap(b=>[b[1],b[3]]))],snap=(v,L)=>{const n=L.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a,1e9);return Math.abs(n-v)<.16?n:v};
 return done.map(([a,b,c,d])=>[snap(x0+a*S,ex),snap(y0+b*S,ey),snap(x0+c*S,ex),snap(y0+d*S,ey)]).filter(r=>r[2]-r[0]>.15&&r[3]-r[1]>.15)}
/** Piezas de losa que le faltan a la casa; [] si ya tiene cubierta o si no hay casa que cubrir. */
/** Las piezas que puso este programa: si la casa cambió, se vuelven a hacer sobre el contorno nuevo. */
export const isAuto=e=>e?.o==='flatroof'&&e.p?.h===.2&&e.p?.b===0&&!e.r;
export function roofFor(parts,thick=.2){const T=top(parts);if(!T)return [];const R=cover(T.W),area=l=>l.reduce((n,r)=>n+(r[2]-r[0])*(r[3]-r[1]),0),A=area(R);if(A<6)return [];
 const inside=(p,q)=>R.some(r=>p>r[0]&&p<r[2]&&q>r[1]&&q<r[3]);let has=0;for(const p of parts){if(p.k!=='roof'&&!(p.k==='slab'&&p.z>=T.z-.45)&&!(p.k==='roof'))continue;if(p.t!=='box'){has+=A;break}if(inside(p.x,p.y)||p.w*p.d>A*.3)has+=p.w*p.d}
 if(has>A*.5)return [];const L=R.length<=24?R:[T.W.map(span).reduce((a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])])];
 return L.map(r=>({o:'flatroof',x:+((r[0]+r[2])/2).toFixed(3),y:+((r[1]+r[3])/2).toFixed(3),z:+T.z.toFixed(3),p:{w:+(r[2]-r[0]).toFixed(3),d:+(r[3]-r[1]).toFixed(3),h:thick,b:0}}))}
