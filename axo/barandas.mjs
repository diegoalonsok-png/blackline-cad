/* Axo · perímetro transitable de balcones y terrazas. Coordenadas en metros. */
import '../cad-overhead.js';
const N=x=>+x.toFixed(3);
const inside=(r,{x,y})=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3];
const label=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const meets=(r,s)=>[0,1].every(i=>Math.min(r[i+2],s[i+2])-Math.max(r[i],s[i])>-.005)
 &&[0,1].some(i=>Math.min(r[i+2],s[i+2])-Math.max(r[i],s[i])>.2);
const access=(r,d)=>{
 if(d.o!=='door')return false;
 const i=Math.abs(Math.sin((d.r||0)*Math.PI/180))>.7?1:0,j=1-i,p=[d.x,d.y];
 return p[i]>r[i]+.05&&p[i]<r[i+2]-.05&&Math.min(Math.abs(p[j]-r[j]),Math.abs(p[j]-r[j+2]))<.26;
};
const overlap=(a,b,c,d)=>Math.min(b,Math.max(c,d))-Math.max(a,Math.min(c,d));
export function inaccessible(r,plan){
 return (plan.labels||[]).some(q=>inside(r,q)&&/no transitable|inaccesible|non[- ]walkable|inaccessible|cubierta verde|green roof/.test(label(q.s)));
}
/** Los paños de un mismo balcón comparten el acceso. Se descuentan los muros antes
 * de desplazar el pasamanos hacia adentro, incluidas las jambas de la salida. */
export function guards(decks,z,walls,doors=[],plan={},existing=[]){
 const O=globalThis.BlacklineOverhead,active=new Set(),pool=[];
 /* La losa de la casa sobresale unos centímetros y corre el balcón: ese borde sigue siendo el del muro, no lleva baranda. */
 const flush=r=>{const q=[...r];for(const w of walls){const m=Math.abs(((w.r||0)%180+180)%180-90),h=m>89.5?1:m<.5?0:-1;if(h<0)continue;
  const i=h?1:0,j=1-i,c=[w.x,w.y],lo=c[j]-w.w/2,hi=c[j]+w.w/2;if(Math.min(hi,q[j+2])-Math.max(lo,q[j])<.3)continue;
  const a=c[i]+w.t/2,b=c[i]-w.t/2;if(q[i]-a>.001&&q[i]-a<.12)q[i]=a;if(b-q[i+2]>.001&&b-q[i+2]<.12)q[i+2]=b}return q};
 for(const r0 of decks){const r=flush(r0);
  if(Math.min(r[2]-r[0],r[3]-r[1])<=.45)continue;
  const names=(plan.labels||[]).filter(q=>inside(r,q)).map(q=>label(q.s));
  if(inaccessible(r,plan))continue;
  pool.push(r);
  if(names.some(s=>/\b(balcon(?:es|y|ies)?|terraza|terrace|azotea transitable|roof deck)\b/.test(s))||doors.some(d=>access(r,d)))active.add(r);
 }
 for(const r of active)for(const s of pool)if(!active.has(s)&&meets(r,s))active.add(s);
 if(!active.size)return [];
 const faces=walls.map(w=>O.rect(w.x,w.y,w.w,w.t,w.r)),drawn=(plan.segs||[]).filter(s=>/baranda|guardrail|railing|balaustr/i.test(s[4]));
 const edges=O.outline([...active].map(([a,b,c,d])=>[[a,b],[c,b],[c,d],[a,d]]),faces);
 const lines=[];
 for(const [p,q] of edges){
  const i=Math.abs(q[0]-p[0])>.01?0:1,j=1-i,sign=Math.sign(q[i]-p[i])*(i?-1:1);
  const a=Math.min(p[i],q[i]),b=Math.max(p[i],q[i]),y=p[j];
  if(b-a<.2)continue;
  // Eje entre los dos trazos de BARANDAS del DXF, si existen.
  const offsets=drawn.filter(s=>Math.abs(s[j]-s[j+2])<.01&&overlap(a,b,s[i],s[i+2])>Math.min(.4,(b-a)*.6))
   .map(s=>(s[j]-y)*sign).filter(v=>v>=-.01&&v<.42).sort((x,y)=>x-y);
  const gap=offsets.find(v=>v-offsets[0]>.025&&v-offsets[0]<.16);
  const axis=y+sign*Math.max(.04,gap?(offsets[0]+gap)/2:offsets[0]||.05);
  let free=[[a,b]];
  for(const [u,v] of existing){
   if(Math.abs(u[j]-v[j])>.02||Math.abs(u[j]-axis)>.35)continue;
   const l=Math.min(u[i],v[i]),h=Math.max(u[i],v[i]);
   if(overlap(a,b,l,h)<.05)continue;
   free=free.flatMap(([x,y])=>{
    if(l>=y||h<=x)return [[x,y]];
    return [[x,l],[h,y]].filter(([a,b])=>b-a>.35);
   });
  }
  for(const [x,y] of free)lines.push({i,axis,p:p[i]<q[i]?p:q,q:p[i]<q[i]?q:p,a:x,b:y});
 }
 const out=[];
 for(const s of lines){
  // Compartir el poste de la esquina. Contra muros se conserva el extremo recortado.
  for(const t of lines)if(s.i!==t.i)for(const k of ['p','q']){
   const v=s[k],e=k==='p'?'a':'b';
   if(Math.abs(s[e]-v[s.i])<.01&&[t.p,t.q].some(u=>Math.hypot(u[0]-v[0],u[1]-v[1])<.01))s[e]=t.axis;
  }
  const w=s.b-s.a,m=(s.a+s.b)/2;
  if(w>=.2)out.push({o:'railing',x:N(s.i?s.axis:m),y:N(s.i?m:s.axis),z:N(z),r:90*s.i,p:{w:N(w),h:1,rail:'wires'}});
 }
 return out;
}
