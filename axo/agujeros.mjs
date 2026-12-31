/* Axo · agujeros en losas y cubiertas (31 dic 2026). Cada agujero es un contorno en planta, en los ejes de la pieza,
 * que la atraviesa de lado a lado. Sirve para losas, techos planos y cubiertas con pendiente. Puro. */
import {ears,faces,solids} from './model.mjs';import {cutSlab} from './stair-openings.mjs?v=3';
const E=1e-7,cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),area=P=>P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2;
export const HOLED=new Set(['slab','flatroof','roofskin','plate']);
/** Contorno limpio y antihorario, o null. */
export function cleanHole(P){if(!Array.isArray(P)||P.length<3||P.length>120)return null;let o=P.map(q=>[+q?.[0],+q?.[1]]);if(o.some(q=>!q.every(v=>Number.isFinite(v)&&Math.abs(v)<1e4)))return null;o=o.filter((q,i)=>{const r=o[(i+1)%o.length];return Math.hypot(q[0]-r[0],q[1]-r[1])>1e-4});if(o.length<3||Math.abs(area(o))<.0025)return null;return area(o)<0?o.reverse():o}
export const cleanHoles=L=>Array.isArray(L)?L.slice(0,60).map(cleanHole).filter(Boolean):[];
const convex=P=>P.every((p,i)=>cross(p,P[(i+1)%P.length],P[(i+2)%P.length])>=-E);
const cells=P=>convex(P)?[P]:ears(P);
/* Parte un polígono 3D por el plano vertical que pasa por a→b. */
function split(P,a,b,inside){const o=[],s=q=>cross(a,b,q);P.forEach((p,i)=>{const q=P[(i+1)%P.length],d=s(p),e=s(q),A=inside?d>=-E:d<=E,B=inside?e>=-E:e<=E;if(A)o.push(p);if(A!==B&&Math.abs(d-e)>1e-12){const t=d/(d-e);o.push(p.map((v,k)=>v+(q[k]-v)*t))}});const r=o.filter((p,i)=>{const q=o[(i+1)%o.length];return Math.hypot(...p.map((v,k)=>v-q[k]))>1e-6});return r.length>2&&size(r)>1e-9?r:[]}
const normal=p=>{const n=[0,0,0];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];n[0]+=(a[1]-b[1])*(a[2]+b[2]);n[1]+=(a[2]-b[2])*(a[0]+b[0]);n[2]+=(a[0]-b[0])*(a[1]+b[1])}return n},size=p=>Math.hypot(...normal(p))/2;
/** Caras de un sólido de caras verticales y tapas, sin lo que ocupa el agujero, con sus cantos nuevos. */
export function punch(polys,H){let out=polys;const tops=[],lows=[];
 for(const C of cells(H)){const next=[];for(const P of out){const n=normal(P);let rest=P;const keep=[];for(let i=0;i<C.length&&rest.length;i++){const a=C[i],b=C[(i+1)%C.length],o=split(rest,a,b,false);if(o.length)keep.push(o);rest=split(rest,a,b,true)}
   const flat=Math.abs(n[2])<1e-6*Math.hypot(...n);if(!rest.length||flat&&onEdge(P,C)){next.push(P);continue}next.push(...keep.map(q=>Object.assign(q,{curve:P.curve})));if(!flat)(n[2]>0?tops:lows).push(rest)}out=next}
 /* Cantos: a lo largo de cada lado del contorno, entre la tapa de abajo y la de arriba. */
 const zs=(L,a,b)=>{const u=[b[0]-a[0],b[1]-a[1]],l=Math.hypot(...u),R=[];for(const P of L)P.forEach((p,i)=>{const q=P[(i+1)%P.length];if(Math.abs(cross(a,b,p))/l>1e-5||Math.abs(cross(a,b,q))/l>1e-5)return;const t=v=>((v[0]-a[0])*u[0]+(v[1]-a[1])*u[1])/l/l,s=t(p),e=t(q);if(Math.abs(s-e)>1e-7)R.push(s<e?[s,e,p[2],q[2]]:[e,s,q[2],p[2]])});return R};
 H.forEach((a,i)=>{const b=H[(i+1)%H.length],T=zs(tops,a,b),B=zs(lows,a,b),K=[...new Set([...T,...B].flatMap(r=>[r[0],r[1]]).map(t=>+Math.max(0,Math.min(1,t)).toFixed(7)))].sort((x,y)=>x-y),at=(L,t,m)=>{const r=L.find(r=>m>r[0]-1e-7&&m<r[1]+1e-7);return r?r[2]+(r[3]-r[2])*(t-r[0])/(r[1]-r[0]):null};
  for(let j=1;j<K.length;j++){const s=K[j-1],e=K[j];if(e-s<1e-6)continue;const m=(s+e)/2,xy=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],v=[at(B,s,m),at(B,e,m),at(T,e,m),at(T,s,m)];if(v.some(q=>q===null))continue;out.push([[...xy(e),v[1]],[...xy(s),v[0]],[...xy(s),v[3]],[...xy(e),v[2]]])}});
 return out}
const onEdge=(P,C)=>C.some((a,i)=>{const b=C[(i+1)%C.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return P.every(p=>Math.abs(cross(a,b,p))/l<1e-5)});
/** Aplica los agujeros a las partes recién armadas, en los ejes de la pieza. */
export function holed(parts,from,holes){const L=parts.splice(from),slabs=p=>p.k==='slab'||p.k==='roof';
 for(const p of L){if(!slabs(p)){if(!(p.t==='bar'||p.t==='ball'||p.t==='cyl')||!inside(p.a||[p.x,p.y],holes))parts.push(p);continue}
  if(p.t==='box'){const r=cutSlab(p,holes.flatMap(cells));parts.push(...r.parts.map(q=>r.area?{...q,autoStairCut:true,holed:1}:q));continue}
  let polys=p.t==='mesh'?p.polys:[];if(p.t!=='mesh')for(const s of solids([p]))faces(s,(q,_,c)=>polys.push(Object.assign(q.map(v=>v.slice()),{curve:c})));for(const H of holes)polys=punch(polys,H);const {pts,at,len,axis,x,y,z,w,d,h,r,...rest}=p;parts.push({...rest,t:'mesh',polys,holed:1})}
}
const inP=(P,x,y)=>{let k=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>y)!==(P[j][1]>y)&&x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0])k=!k;return k};
const inside=(q,H)=>H.some(P=>inP(P,q[0],q[1]));
/** Pasa un contorno del modelo a los ejes de la pieza, y al revés. */
export const toLocal=(e,P)=>{const a=(e.r||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),k=e.s||1,m=e.m?-1:1;return P.map(([x,y])=>{const X=x-e.x,Y=y-e.y;return [(X*c+Y*s)/k*m,(-X*s+Y*c)/k]})};
export const toWorld=(e,P)=>{const a=(e.r||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),k=e.s||1,m=e.m?-1:1;return P.map(([x,y])=>{const X=x*k*m,Y=y*k;return [e.x+X*c-Y*s,e.y+X*s+Y*c]})};
/** Sombra en planta de un sólido entre dos alturas: contorno convexo. */
export function shadow(parts,z0,z1){const V=[];let lo=1/0,hi=-1/0;for(const p of solids(parts))faces(p,f=>{for(const v of f){V.push(v.slice(0,2));lo=Math.min(lo,v[2]);hi=Math.max(hi,v[2])}});if(!V.length||lo>z1-.001||hi<z0+.001)return null;const S=V.sort((a,b)=>a[0]-b[0]||a[1]-b[1]),h=L=>{const o=[];for(const p of L){while(o.length>1&&cross(o.at(-2),o.at(-1),p)<=1e-9)o.pop();o.push(p)}return o.slice(0,-1)};return cleanHole([...h(S),...h(S.slice().reverse())])}
