/* Blackline Axo · tapa del corte (24 dic 2026). Cada pieza cortada se cierra con su propia sección, así no se ve el hueco de los muros. */
import {solids,faces} from './model.mjs';
const SKIP=new Set(['line','person','plant','tree']);
/** Contornos cerrados que deja un sólido en el plano n·p = w, en coordenadas (u,v) del plano. */
export function loops(p,n,w){
 const seg=[],pts=new Map(),/* La coordenada del plano es la misma para todos: se saca, y el corrimiento evita que un punto quede justo entre dos valores. */key=q=>q.map((v,i)=>Math.round((v-n[i]*w)*5e3+.317)).join(),id=q=>{const k=key(q);if(!pts.has(k))pts.set(k,q);return k};
 faces(p,v=>{const d=v.map(q=>q[0]*n[0]+q[1]*n[1]+q[2]*n[2]-w),x=[];for(let i=0;i<v.length;i++){const j=(i+1)%v.length,a=d[i]>=0,b=d[j]>=0;if(a!==b){const t=d[i]/(d[i]-d[j]);x.push(v[i].map((q,k)=>q+(v[j][k]-q)*t))}}if(x.length===2){const a=id(x[0]),b=id(x[1]);if(a!==b)seg.push([a,b])}});
 const at=new Map();seg.forEach((s,i)=>s.forEach(k=>{if(!at.has(k))at.set(k,[]);at.get(k).push(i)}));const used=new Set(),out=[];
 seg.forEach((s,i)=>{if(used.has(i))return;used.add(i);const l=[s[0]];let k=s[1];while(k!==s[0]){l.push(k);const j=at.get(k).find(q=>!used.has(q));if(j===undefined)return;used.add(j);k=seg[j][0]===k?seg[j][1]:seg[j][0]}if(l.length>2)out.push(l.map(q=>pts.get(q)))});return out}
const area=l=>l.reduce((s,a,i)=>{const b=l[(i+1)%l.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2,inside=(q,l)=>{let c=false;for(let i=0,j=l.length-1;i<l.length;j=i++)if(l[i][1]>q[1]!==l[j][1]>q[1]&&q[0]<(l[j][0]-l[i][0])*(q[1]-l[i][1])/(l[j][1]-l[i][1])+l[i][0])c=!c;return c};
/** Triángulos de la tapa: [{f, tri:[[x,y,z]×3]}]. triangulate(contorno, huecos) devuelve índices, como el de three. */
export function caps(parts,n,w,triangulate){
 const flat=Math.abs(n[2])>.5?q=>[q[0],q[1]]:Math.abs(n[0])>.5?q=>[q[1],q[2]]:q=>[q[0],q[2]],out=[];
 for(const p of solids(parts)){if(SKIP.has(p.k))continue;const L=loops(p,n,w).map(l=>({l,q:l.map(flat)})).filter(o=>Math.abs(area(o.q))>1e-7);if(!L.length)continue;
  // Un contorno dentro de otro es un hueco: un tubo queda como anillo.
  for(const o of L)o.deep=L.filter(q=>q!==o&&inside(o.q[0],q.q)).length;for(const o of L){if(o.deep%2)continue;const holes=L.filter(h=>h.deep===o.deep+1&&inside(h.q[0],o.q)),all=[o,...holes].flatMap(h=>h.l),T=L.length===1&&o.l.length===4?[[0,1,2],[0,2,3]]:triangulate(o.q,holes.map(h=>h.q));for(const t of T)out.push({f:p.f||0,k:p.k||'',tri:t.map(i=>all[i])})}}
 return out}
/** Dónde cortar (en % del largo): por donde se atraviesan más ambientes, puertas, ventanas y escaleras, nunca a lo largo de un muro. i: 0 en x, 1 en y. */
export function clearAt(model,i,avoid=null){const b=model.bounds,L=b.max[i]-b.min[i]||1,A=[],C=[],S=[];for(const p of model.parts){if(p.k==='stair'&&p.t==='box'){const v=i?p.y:p.x,h=Math.max(p.w||0,p.d||0)/2;S.push([v-h*.6,v+h*.6]);continue}if(p.t!=='wall'||p.len<.3)continue;const r=((p.rot||0)+(p.along==='y'?90:0))*Math.PI/180,k=Math.abs(i?Math.sin(r):Math.cos(r)),c=i?p.y:p.x;if(k<.3){if(p.len>.6)A.push([c-p.th/2,c+p.th/2])}else if(k>.7){const h=p.len/2*k,g=i?Math.sin(r):Math.cos(r);C.push([c-h,c+h,(p.openings||[]).map(o=>[c+o.at*g-o.w/2,c+o.at*g+o.w/2]),i?p.x:p.y])}}
 if(A.length<2)return 50;const lo=Math.min(...A.map(q=>q[0])),hi=Math.max(...A.map(q=>q[1])),mid=(lo+hi)/2;let best=mid,score=-1/0;for(let v=lo+.35;v<hi-.35;v+=.05){/* Un segundo corte paralelo va lejos del primero. */if(avoid!==null&&Math.abs(v-avoid)<(hi-lo)*.22)continue;let near=9;for(const q of A)near=Math.min(near,q[0]<v&&q[1]>v?0:Math.min(Math.abs(q[0]-v),Math.abs(q[1]-v)));if(near<.18)continue;/* Muros casi encimados cuentan una vez. */const X=new Set();let open=0;for(const q of C)if(q[0]+.04<v&&q[1]-.04>v){X.add(Math.round(q[3]/.4));if(q[2].some(o=>o[0]+.08<v&&o[1]-.08>v))open++}const s=X.size+open*.7+(S.some(q=>q[0]<v&&q[1]>v)?3:0)+Math.min(near,1)*1.2-Math.abs(v-mid)/(hi-lo)*2.2;if(s>score+1e-9){score=s;best=v}}
 return Math.max(1,Math.min(99,(best-b.min[i])/L*100))}
