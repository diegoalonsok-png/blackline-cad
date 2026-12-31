/* Axo · numeración de escalones en planta: un círculo por escalón, desde 1 en el arranque. El descanso cuenta como un escalón más. */
import {solids,faces} from './model.mjs';
const N=v=>+v.toFixed(2);
/** [{base,top,riser,steps:[{n,x,y,z,dx,dy,w}]}] en metros; dx,dy: a lo ancho del escalón. */
export function stairSteps(parts){
 const by=new Map();for(const p of parts)if(p.k==='stair'&&p.t!=='bar'&&!p.body&&!p.fin&&!p.post){const k=p.own||0;if(!by.has(k))by.set(k,[]);by.get(k).push(p)}
 const out=[];for(const L of by.values()){
  const T=[];
  for(const p of L)for(const s of solids([p])){let best=null;faces(s,f=>{const z=f[0][2];if(f.length<3||!f.every(v=>Math.abs(v[2]-z)<1e-4))return;let A=0,cx=0,cy=0;f.forEach((a,i)=>{const b=f[(i+1)%f.length],c=a[0]*b[1]-b[0]*a[1];A+=c;cx+=(a[0]+b[0])*c;cy+=(a[1]+b[1])*c});if(Math.abs(A)<1e-5)return;const q={z,a:Math.abs(A)/2,x:cx/3/A,y:cy/3/A,f};if(!best||z>best.z+1e-4||Math.abs(z-best.z)<1e-4&&q.a>best.a)best=q});if(best)T.push(best)}
  if(T.length<3)continue;T.sort((a,b)=>a.z-b.z||b.a-a.a);const Z=T.map(q=>q.z).filter((z,i,L)=>!i||z-L[i-1]>.002),D=Z.slice(1).map((z,i)=>z-Z[i]).filter(d=>d>.1&&d<.24).sort((a,b)=>a-b);if(D.length<2)continue;
  const r=D[D.length>>1],/* El primer escalón marca el arranque, también sin contrahuella. */base=T[0].z-r,steps=new Map();
  for(const q of T){const h=(q.z-base)/r,n=Math.round(h);if(n<1||Math.abs(h-n)>.045||steps.get(n)?.a>=q.a)continue;/* El ancho del escalón es la arista más larga. */let dx=0,dy=0,w=0;q.f.forEach((a,i)=>{const b=q.f[(i+1)%q.f.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>w){w=l;dx=(b[0]-a[0])/l;dy=(b[1]-a[1])/l}});steps.set(n,{n,x:q.x,y:q.y,z:q.z,a:q.a,dx,dy,w,run:q.a/w})}
  const S=[...steps.values()].sort((a,b)=>a.n-b.n);if(S.length<3)continue;out.push({base,riser:r,top:S.at(-1).z+r,steps:S})}
 return out;
}
/** Dibujo para la planta del nivel z. xy: metros → mm. */
export function stepArt(parts,{z,xy,u,T0=1,ink='#30363b'}){let o='';
 for(const S of stairSteps(parts)){if(Math.abs(S.base-z)>.35&&Math.abs(S.top-z)>.35)continue;
  for(const q of S.steps){const r=Math.min(1.75*T0,q.run*u*.36);if(r<1)continue;/* A un costado de la línea de marcha, para no taparla. */const s=Math.abs(q.dx)>Math.abs(q.dy)?Math.sign(q.dx):Math.sign(q.dy),k=Math.min(q.w*.26,Math.max(0,q.w/2-r/u-.12))*s,[x,y]=xy([q.x+q.dx*k,q.y+q.dy*k]);
   o+=`<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" fill="#fff" stroke="${ink}" stroke-width="${N(.1*T0)}"/><text x="${N(x)}" y="${N(y+r*.36)}" font-size="${N(r*(q.n>9?1.02:1.16))}" text-anchor="middle" fill="${ink}">${q.n}</text>`}}
 return o?`<g data-layer="ESCALONES" data-stair-steps>${o}</g>`:'';
}
