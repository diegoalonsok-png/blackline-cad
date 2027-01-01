/* Blackline Axo · cubierta de la casa (25 dic 2026). Una lámina técnica nunca sale sin techo: si la obra no lo trae, se arma una losa plana sobre el contorno de los muros más altos. */
const span=p=>{const a=((p.rot||0)+(p.along==='y'?90:0))*Math.PI/180,w=p.len/2,d=p.th/2,c=Math.abs(Math.cos(a)),n=Math.abs(Math.sin(a)),x=w*c+d*n,y=w*n+d*c;return [p.x-x,p.y-y,p.x+x,p.y+y]};
/** Muros que llegan a lo más alto de la casa, sin contar cercos ni muros sueltos bajos. */
export function top(parts){const W=parts.filter(p=>p.t==='wall'&&p.len>.3&&p.h>1.9);if(W.length<3)return null;const by=new Map();for(const w of W){const z=Math.round((w.z+w.h)*10)/10;by.set(z,(by.get(z)||0)+w.len)}const all=W.reduce((n,w)=>n+w.len,0),z=[...by].filter(q=>q[1]>all*.12).sort((a,b)=>b[0]-a[0])[0]?.[0];if(z===undefined)return null;const T=W.filter(w=>Math.abs(w.z+w.h-z)<.35);return {z:Math.max(...T.map(w=>w.z+w.h)),W:T}}
/** Rectángulos [x0,y0,x1,y1] que cubren el interior y los muros; los huecos de hasta 1,30 m entre muros se dan por cerrados. */
export function cover(W,exact=false){const S=.1,R=6,B=W.map(span),x0=Math.min(...B.map(b=>b[0]))-1.2,y0=Math.min(...B.map(b=>b[1]))-1.2,nx=Math.ceil((Math.max(...B.map(b=>b[2]))+1.2-x0)/S),ny=Math.ceil((Math.max(...B.map(b=>b[3]))+1.2-y0)/S);if(nx*ny>4e6)return [];
 const wall=new Uint8Array(nx*ny),near=new Uint8Array(nx*ny),out=new Uint8Array(nx*ny),open=new Uint8Array(nx*ny),put=(m,a,b,c,d)=>{for(let j=Math.max(0,b);j<=Math.min(ny-1,d);j++)for(let i=Math.max(0,a);i<=Math.min(nx-1,c);i++)m[j*nx+i]=1};
 for(const w of W){const a=((w.rot||0)+(w.along==='y'?90:0))*Math.PI/180,c=Math.cos(a),s=Math.sin(a),n=Math.max(1,Math.ceil(w.len/S)),m=Math.max(1,Math.ceil(w.th/S*1.5));for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){const u=(i/n-.5)*(w.len-.02),v=(j/m-.5)*(w.th-.02),X=Math.floor((w.x+u*c-v*s-x0)/S),Y=Math.floor((w.y+u*s+v*c-y0)/S);wall[Y*nx+X]=1}}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(wall[j*nx+i])put(near,i-R,j-R,i+R,j+R);const q=[0];out[0]=1;while(q.length){const k=q.pop(),i=k%nx,j=(k-i)/nx;for(const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]){const n=b*nx+a;if(a>=0&&b>=0&&a<nx&&b<ny&&!near[n]&&!out[n]){out[n]=1;q.push(n)}}}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(out[j*nx+i])put(open,i-R,j-R,i+R,j+R);
 const rows=[];for(let j=0;j<ny;j++){const l=[];for(let i=0;i<nx;i++)if(wall[j*nx+i]||!open[j*nx+i]&&!out[j*nx+i]){let e=i;while(e+1<nx&&(wall[j*nx+e+1]||!open[j*nx+e+1]&&!out[j*nx+e+1]))e++;if(e-i>2)l.push([i,e+1]);i=e}rows.push(l)}
 const done=[];let live=[];rows.push([]);rows.forEach((l,j)=>{const keep=[];for(const r of live){const m=l.find(s=>(exact?s[0]===r[0]&&s[1]===r[1]:Math.abs(s[0]-r[0])<=1&&Math.abs(s[1]-r[1])<=1)&&!s.got);if(m){m.got=1;keep.push(r)}else done.push([r[0],r[2],r[1],j])}for(const s of l)if(!s.got)keep.push([s[0],s[1],j]);live=keep});
 const ex=[...new Set(B.flatMap(b=>[b[0],b[2]]))],ey=[...new Set(B.flatMap(b=>[b[1],b[3]]))],snap=(v,L)=>{const n=L.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a,1e9);return Math.abs(n-v)<.16?n:v};
 return done.map(([a,b,c,d])=>[snap(x0+a*S,ex),snap(y0+b*S,ey),snap(x0+c*S,ex),snap(y0+d*S,ey)]).filter(r=>r[2]-r[0]>.15&&r[3]-r[1]>.15)}
/** Piezas de losa que le faltan a la casa; [] si ya tiene cubierta o si no hay casa que cubrir. */
export const EAVE=.3;
/** Une rectángulos que se pisan y los devuelve sin superponerse, en la menor cantidad de paños. */
export function join(L,exact=false){const u=i=>[...new Set(L.flatMap(r=>[r[i],r[i+2]]).map(v=>+v.toFixed(3)))].sort((a,b)=>a-b).filter((v,k,a)=>exact||!k||v-a[k-1]>.02),X=u(0),Y=u(1),out=[];let live=[];for(let j=0;j+1<Y.length;j++){const y=(Y[j]+Y[j+1])/2,row=[];for(let i=0;i+1<X.length;i++){const x=(X[i]+X[i+1])/2;if(!L.some(r=>x>r[0]&&x<r[2]&&y>r[1]&&y<r[3]))continue;const z=row.at(-1);if(z&&z[1]===X[i])z[1]=X[i+1];else row.push([X[i],X[i+1]])}const keep=[];for(const q of live){const m=row.find(r=>r[0]===q[0]&&r[1]===q[2]);if(m){m.got=1;q[3]=Y[j+1];keep.push(q)}else out.push(q)}for(const r of row)if(!r.got)keep.push([r[0],Y[j],r[1],Y[j+1]]);live=keep}return [...out,...live]}
/** Las piezas que puso este programa: si la casa cambió, se vuelven a hacer sobre el contorno nuevo. */
export const isAuto=e=>e?.o==='flatroof'&&e.p?.h===.2&&e.p?.b===0&&!e.r;
/** Un ambiente suelto con un lado abierto (una cocina que da al estar) no cierra: su techo es el rectángulo de sus muros, si los muros lo rodean por tres lados. */
function sides(W){const B=W.map(span),x0=Math.min(...B.map(b=>b[0])),y0=Math.min(...B.map(b=>b[1])),x1=Math.max(...B.map(b=>b[2])),y1=Math.max(...B.map(b=>b[3])),on=(k,v)=>B.filter(b=>Math.abs(b[k]-v)<.12&&(k%2?b[2]-b[0]:b[3]-b[1])>.3).reduce((n,b)=>n+(k%2?b[2]-b[0]:b[3]-b[1]),0);const n=[on(0,x0)/(y1-y0),on(2,x1)/(y1-y0),on(1,y0)/(x1-x0),on(3,y1)/(x1-x0)].filter(f=>f>.5).length;return n>=3&&(x1-x0)*(y1-y0)>=4?[[x0,y0,x1,y1]]:[]}
/** Rectángulos de L sin lo que tapan los de M. */
const less=(L,M)=>M.reduce((R,m)=>R.flatMap(r=>{if(m[0]>=r[2]-1e-6||m[2]<=r[0]+1e-6||m[1]>=r[3]-1e-6||m[3]<=r[1]+1e-6)return [r];const y0=Math.max(r[1],m[1]),y1=Math.min(r[3],m[3]);return [[r[0],r[1],r[2],y0],[r[0],y1,r[2],r[3]],[r[0],y0,Math.max(r[0],m[0]),y1],[Math.min(r[2],m[2]),y0,r[2],y1]].filter(q=>q[2]-q[0]>.01&&q[3]-q[1]>.01)}),L);
/** Un ambiente con un frente abierto, vidriado entero o que da a una galería: alcanza con que los muros lo cierren por tres lados. */
export function halfOpen(W,M){const B=W.map(span).map(b=>({b,h:b[2]-b[0]>=b[3]-b[1]})),all=B.reduce((a,{b})=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])],[1/0,1/0,-1/0,-1/0]),lap=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
 const cut=r=>{for(const {b,h} of B){const [i,j,k,l]=h?[1,3,0,2]:[0,2,1,3];if(lap(r[k],r[l],b[k],b[l])<(r[l]-r[k])*.7)continue;for(const v of [b[i],b[j]])if(v>r[i]+.4&&v<r[j]-.4){const p=[...r],q=[...r];p[j]=v;q[i]=v;return [...cut(p),...cut(q)]}}return [r]};
 const side=(r,i)=>{const h=i%2===1,[k,l]=h?[0,2]:[1,3];return B.filter(q=>q.h===h&&q.b[i%2]<r[i]+.65&&q.b[i%2+2]>r[i]-.65).reduce((n,{b})=>n+lap(r[k],r[l],b[k],b[l]),0)/(r[l]-r[k])>.5};
 return join(less([all],M)).flatMap(cut).filter(r=>Math.min(r[2]-r[0],r[3]-r[1])>1&&[0,1,2,3].filter(i=>side(r,i)).length>=3)}
/** El ala baja de una casa de varias plantas también lleva su losa: lo que no tapa la planta de arriba ni una losa ya puesta. */
function wings(parts,thick){const T=top(parts);if(!T)return [];const by=new Map(),out=[];
 for(const w of parts)if(w.t==='wall'&&w.len>.3&&w.h>1.9&&w.z+w.h<T.z-1.5){const z=Math.round((w.z+w.h)*5)/5;if(!by.has(z))by.set(z,[]);by.get(z).push(w)}
 for(const W of by.values()){if(W.length<3||W.reduce((n,w)=>n+w.len,0)<6)continue;const z=Math.max(...W.map(w=>w.z+w.h)),flat=parts.filter(p=>/^(roof|slab)$/.test(p.k||'')&&Math.abs((p.z??z)-z)<.5);if(flat.some(p=>p.t!=='box'||Math.abs(Math.sin((p.rot||0)*Math.PI/90))>.01))continue;
  const up=parts.filter(w=>w.t==='wall'&&w.h>1.9&&w.z>z-.4&&w.z<z+.9),M=[...flat.map(p=>span({...p,len:p.w,th:p.d})),...(up.length>2?cover(up):[])],C=cover(W),bare=join([...less(C,M),...halfOpen(W,[...C,...M])]).filter(r=>Math.min(r[2]-r[0],r[3]-r[1])>.6);
  if(bare.reduce((n,r)=>n+(r[2]-r[0])*(r[3]-r[1]),0)<4)continue;
  for(const r of join(less(bare.map(r=>[r[0]-EAVE,r[1]-EAVE,r[2]+EAVE,r[3]+EAVE]),M)))if(Math.min(r[2]-r[0],r[3]-r[1])>.12)out.push({o:'flatroof',x:+((r[0]+r[2])/2).toFixed(3),y:+((r[1]+r[3])/2).toFixed(3),z:+z.toFixed(3),p:{w:+(r[2]-r[0]).toFixed(3),d:+(r[3]-r[1]).toFixed(3),h:thick,b:0}})}
 return out.length>24?[]:out}
/** Muebles que sólo están bajo techo: donde hay uno, aunque falte un cerramiento, hay casa y no patio. */
export const DENTRO=/^(?:kitchen|fridge|hob|oven|bed|bunk|crib|wc|bidet|basin|shower|tub|sofa|sofal|tv|wardrobe|closet|nightstand|washer|bookcase)$/;
export const roofFor=(parts,thick=.2,{extra=[]}={})=>[...mainRoof(parts,thick,extra.filter(e=>DENTRO.test(e?.o||'')&&!(e.z>1))),...wings(parts,thick)];
/** Lo que cierran los muros y, además, el estar con un frente abierto o vidriado entero, si adentro hay muebles de interior. */
export function coverIn(W,extra=[],exact=false){const R=cover(W,exact),adentro=extra.filter(e=>DENTRO.test(e?.o||'')&&!(e.z>1));if(!R.length||!adentro.length)return R;const suelto=adentro.filter(e=>!R.some(r=>e.x>r[0]&&e.x<r[2]&&e.y>r[1]&&e.y<r[3])),H=suelto.length?halfOpen(W,R).filter(r=>suelto.some(e=>e.x>r[0]&&e.x<r[2]&&e.y>r[1]&&e.y<r[3])):[];return H.length?join([...R,...H],exact):R}
function mainRoof(parts,thick=.2,adentro=[]){const T=top(parts);if(!T)return [];let R=coverIn(T.W,adentro);

 const area=l=>l.reduce((n,r)=>n+(r[2]-r[0])*(r[3]-r[1]),0);if(area(R)<6)R=sides(T.W);const A=area(R);if(A<4)return [];
 const inside=(p,q)=>R.some(r=>p>r[0]&&p<r[2]&&q>r[1]&&q<r[3]);let has=0;for(const p of parts){/* El techo de un piso de abajo no cubre la casa. */if(!(p.k==='roof'||p.k==='slab')||(p.t==='box'||p.k==='slab')&&p.z<T.z-.45)continue;if(p.t!=='box'){has+=A;break}if(inside(p.x,p.y)||p.w*p.d>A*.3)has+=p.w*p.d}
 if(has>A*.5)return [];const L=R.length<=24?R:[T.W.map(span).reduce((a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])])];
 /* La losa de techo siempre vuela hacia afuera: protege el muro y da sombra en la fachada. */const E=EAVE;return join(L.map(r=>[r[0]-E,r[1]-E,r[2]+E,r[3]+E])).map(r=>({o:'flatroof',x:+((r[0]+r[2])/2).toFixed(3),y:+((r[1]+r[3])/2).toFixed(3),z:+T.z.toFixed(3),p:{w:+(r[2]-r[0]).toFixed(3),d:+(r[3]-r[1]).toFixed(3),h:thick,b:0}}))}
