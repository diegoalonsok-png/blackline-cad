/* Blackline Axo · tapa del corte (24 dic 2026). Cada pieza cortada se cierra con su propia sección, así no se ve el hueco de los muros. */
import {solids,faces} from './model.mjs';
const SKIP=new Set(['line','person','plant','tree']);
/** Contornos cerrados que deja un sólido en el plano n·p = w, en coordenadas (u,v) del plano. */
export function loops(p,n,w){
 const seg=[],pts=new Map(),key=q=>q.map(v=>Math.round(v*5e3)).join(),id=q=>{const k=key(q);if(!pts.has(k))pts.set(k,q);return k};
 faces(p,v=>{const d=v.map(q=>q[0]*n[0]+q[1]*n[1]+q[2]*n[2]-w),x=[];for(let i=0;i<v.length;i++){const j=(i+1)%v.length,a=d[i]>=0,b=d[j]>=0;if(a!==b){const t=d[i]/(d[i]-d[j]);x.push(v[i].map((q,k)=>q+(v[j][k]-q)*t))}}if(x.length===2){const a=id(x[0]),b=id(x[1]);if(a!==b)seg.push([a,b])}});
 const at=new Map();seg.forEach((s,i)=>s.forEach(k=>{if(!at.has(k))at.set(k,[]);at.get(k).push(i)}));const used=new Set(),out=[];
 seg.forEach((s,i)=>{if(used.has(i))return;used.add(i);const l=[s[0]];let k=s[1];while(k!==s[0]){l.push(k);const j=at.get(k).find(q=>!used.has(q));if(j===undefined)return;used.add(j);k=seg[j][0]===k?seg[j][1]:seg[j][0]}if(l.length>2)out.push(l.map(q=>pts.get(q)))});return out}
const area=l=>l.reduce((s,a,i)=>{const b=l[(i+1)%l.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2,inside=(q,l)=>{let c=false;for(let i=0,j=l.length-1;i<l.length;j=i++)if(l[i][1]>q[1]!==l[j][1]>q[1]&&q[0]<(l[j][0]-l[i][0])*(q[1]-l[i][1])/(l[j][1]-l[i][1])+l[i][0])c=!c;return c};
/** Triángulos de la tapa: [{f, tri:[[x,y,z]×3]}]. triangulate(contorno, huecos) devuelve índices, como el de three. */
export function caps(parts,n,w,triangulate){
 const flat=Math.abs(n[2])>.5?q=>[q[0],q[1]]:Math.abs(n[0])>.5?q=>[q[1],q[2]]:q=>[q[0],q[2]],out=[];
 for(const p of solids(parts)){if(SKIP.has(p.k))continue;const L=loops(p,n,w).map(l=>({l,q:l.map(flat)})).filter(o=>Math.abs(area(o.q))>1e-7);if(!L.length)continue;
  // Un contorno dentro de otro es un hueco: un tubo queda como anillo.
  for(const o of L)o.deep=L.filter(q=>q!==o&&inside(o.q[0],q.q)).length;for(const o of L){if(o.deep%2)continue;const holes=L.filter(h=>h.deep===o.deep+1&&inside(h.q[0],o.q)),all=[o,...holes].flatMap(h=>h.l),T=L.length===1&&o.l.length===4?[[0,1,2],[0,2,3]]:triangulate(o.q,holes.map(h=>h.q));for(const t of T)out.push({f:p.f||0,tri:t.map(i=>all[i])})}}
 return out}
/** Dónde cortar (en % del largo): cerca del medio, pero sin caer a lo largo de un muro, que taparía toda la vista. i: 0 en x, 1 en y. */
export function clearAt(model,i){const b=model.bounds,L=b.max[i]-b.min[i]||1,along=model.parts.filter(p=>{if(p.t!=='wall')return false;const r=((p.rot||0)+(p.along==='y'?90:0))*Math.PI/180;return Math.abs(i?Math.sin(r):Math.cos(r))<.3}).map(p=>[(i?p.y:p.x)-p.th/2-.12,(i?p.y:p.x)+p.th/2+.12]);for(let k=0;k<=20;k++)for(const s of k?[1,-1]:[1]){const q=50+s*k*1.5,v=b.min[i]+L*q/100;if(!along.some(w=>v>w[0]&&v<w[1]))return q}return 50}
