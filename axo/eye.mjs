/* Blackline · el ojo del capataz (24 dic 2026). Mira cada mueble y artefacto como números: a qué distancia tiene los muros, las puertas, las ventanas y lo demás.
   Con eso una red chica, entrenada en PyTorch y ejecutada en C++ (foreman-net.wasm), dice qué tan habitual es ese lugar. Aprende en esta computadora de lo que la persona acepta o descarta. */
const R=Math.PI/180;
export const KINDS=[['wc',/inodoro|\bwc\b|\btoilet\b|water ?closet/i],['bidet',/\bbid[eé]t?\b/i],['basin',/lavab|lavator|lavamanos|vanitory|\bbasin\b|washbasin|\bvanity\b/i],['shower',/ducha|shower|ba[ñn]era|bathtub|\btub\b/i],['bed',/\bcamas?\b|\bbeds?\b/i],['sofa',/sof[aá]|couch|armchair|sill[oó]n/i],['table',/dining|comedor|\bmesa\b(?!.*luz)|\btable\b(?!.*(?:bed|night|coffee))/i],['kitchen',/cocina|kitchen|mesada|heladera|fridge|anafe|\bstove\b|bacha/i],['wardrobe',/placard|wardrobe|armario|closet|ropero/i],['desk',/escritorio|\bdesk\b/i],['tv',/\btv\b|television|televisor/i],['shelf',/bookcase|bibliotec|estanter|\bshel[fv]/i]];
export const kindOf=n=>KINDS.findIndex(k=>k[1].test(n||''));
export const SIZE=42;
const clip=(v,m)=>Math.max(-1,Math.min(1,v/m));
/* Distancia desde un punto, en una dirección, hasta un rectángulo girado. */
function ray(p,v,q){const c=Math.cos(q.r*R),s=Math.sin(q.r*R),dx=p[0]-q.x,dy=p[1]-q.y,o=[dx*c+dy*s,-dx*s+dy*c],d=[v[0]*c+v[1]*s,-v[0]*s+v[1]*c],h=[q.w/2,q.d/2];let a=-1e9,b=1e9;for(let i=0;i<2;i++){if(Math.abs(d[i])<1e-9){if(Math.abs(o[i])>h[i])return 1e9;continue}let t0=(-h[i]-o[i])/d[i],t1=(h[i]-o[i])/d[i];if(t0>t1)[t0,t1]=[t1,t0];a=Math.max(a,t0);b=Math.min(b,t1)}return b<a||b<0?1e9:a}
const box=q=>{const c=Math.abs(Math.cos(q.r*R)),s=Math.abs(Math.sin(q.r*R)),X=(q.w*c+q.d*s)/2,Y=(q.w*s+q.d*c)/2;return [q.x-X,q.y-Y,q.x+X,q.y+Y]},over=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
/** Lo fijo de un nivel, para no calcularlo por cada mueble. L: lo mismo que recibe review(). */
export function scene(L){const walls=L.walls.map(w=>({x:w.x,y:w.y,r:w.r,w:w.w,d:w.t})),at=(k)=>L.walls.flatMap(w=>(w.op||[]).filter(o=>k(o)).map(o=>({x:w.x+Math.cos(w.r*R)*o.offset,y:w.y+Math.sin(w.r*R)*o.offset,n:[-Math.sin(w.r*R),Math.cos(w.r*R)],w:o.w,t:w.t})));
 const items=L.items.map(q=>({...q,k:kindOf(q.name)})).filter(q=>q.w>.05&&q.d>.05&&!/alfombra|\brug\b|carpet|l[aá]mpara|\blamp|cuadro|espejo|mirror|cortina|curtain|plant|persona|person/i.test(q.name||''));return {walls,wb:walls.map(box),doors:at(o=>o.kind!=='window'),windows:at(o=>o.kind==='window'),items,rooms:L.rooms}}
/** Los 42 números de un mueble en un lugar. */
export function look(S,q){const f=new Float32Array(SIZE),a=q.r*R,bk=[-Math.sin(a),Math.cos(a)],sd=[Math.cos(a),Math.sin(a)],p=[q.x,q.y],B=box(q),area=Math.max(.01,(B[2]-B[0])*(B[3]-B[1]));let i=0;for(let k=0;k<12;k++)f[i++]=q.k===k?1:0;f[i++]=clip(q.w,3);f[i++]=clip(q.d,3);
 const dirs=[[bk,q.d/2],[[-bk[0],-bk[1]],q.d/2],[sd,q.w/2],[[-sd[0],-sd[1]],q.w/2]],rest=S.items.filter(o=>o.id!==q.id&&Math.hypot(o.x-q.x,o.y-q.y)<6);
 for(const [v,h] of dirs){let m=3;for(const w of S.walls)m=Math.min(m,ray(p,v,w)-h);f[i++]=clip(m,3)}
 for(const [v,h] of dirs){let m=3;for(const o of rest)m=Math.min(m,ray(p,v,o)-h);f[i++]=clip(m,3)}
 let turn=1,best=1e9;for(const w of S.walls){const c=Math.cos(w.r*R),s=Math.sin(w.r*R),dx=q.x-w.x,dy=q.y-w.y,e=Math.hypot(Math.max(0,Math.abs(dx*c+dy*s)-w.w/2),Math.max(0,Math.abs(-dx*s+dy*c)-w.d/2));if(e<best){best=e;turn=Math.abs(Math.sin(2*(q.r-w.r)*R))}}f[i++]=turn;
 let D=null,dd=1e9,block=0,line=0;for(const o of S.doors){const e=Math.hypot(o.x-q.x,o.y-q.y);if(e<dd){dd=e;D=o}const t=[-o.n[1],o.n[0]],m=o.w/2,k=o.t/2+.75,P=[[-m,-k],[m,-k],[m,k],[-m,k]].map(([u,v])=>[o.x+t[0]*u+o.n[0]*v,o.y+t[1]*u+o.n[1]*v]);block=Math.max(block,over(B,[Math.min(...P.map(v=>v[0])),Math.min(...P.map(v=>v[1])),Math.max(...P.map(v=>v[0])),Math.max(...P.map(v=>v[1]))])/area);const dx=q.x-o.x,dy=q.y-o.y;if(Math.abs(dx*t[0]+dy*t[1])<m&&Math.abs(dx*o.n[0]+dy*o.n[1])<3)line=1}
 f[i++]=D?clip((D.x-q.x)*sd[0]+(D.y-q.y)*sd[1],4):0;f[i++]=D?clip((D.x-q.x)*bk[0]+(D.y-q.y)*bk[1],4):0;f[i++]=clip(Math.min(dd,4),4);f[i++]=Math.min(1,block);f[i++]=line;
 let wd=4,behind=0;for(const o of S.windows){const e=Math.hypot(o.x-q.x,o.y-q.y);wd=Math.min(wd,e);const u=(o.x-q.x)*sd[0]+(o.y-q.y)*sd[1],v=(o.x-q.x)*bk[0]+(o.y-q.y)*bk[1];if(Math.abs(u)<(o.w+q.w)/2&&v>0&&v<q.d/2+.5)behind=1}f[i++]=clip(wd,4);f[i++]=behind;
 const r=S.rooms.at?.(q.x,q.y),s=r?.spans?.[0];f[i++]=r?1:0;f[i++]=r?Math.min(1,r.area/40):0;f[i++]=s?clip(Math.min(s.x1-s.x0,s.y1-s.y0),6):0;
 // Qué más hay en el mismo ambiente: artefactos de baño, camas, estar, cocina y mesas.
 const n=[0,0,0,0,0];if(r)for(const o of S.items)if(o.id!==q.id&&S.rooms.at(o.x,o.y)===r){const g=o.k<0?-1:o.k<4?0:o.k===4||o.k===8?1:o.k===5||o.k===10?2:o.k===7?3:o.k===6?4:-1;if(g>=0)n[g]++}for(const v of n)f[i++]=Math.min(1,v/3);
 let ow=0,oi=0;for(const b of S.wb)ow+=over(B,b);for(const o of rest)oi+=over(B,box(o));f[i++]=Math.min(1,ow/area);f[i++]=Math.min(1,oi/area);
 f[i++]=s?clip(Math.min(q.x-s.x0,s.x1-q.x),4):0;f[i++]=s?clip(Math.min(q.y-s.y0,s.y1-q.y),4):0;return f}

/* ---------- La red, en C++ ---------- */
const KEY='blackline-foreman-learned';let ready=null;
/** Carga la red y lo aprendido en esta computadora. Sin red, el capataz sigue con sus reglas. */
export const eye=(bytes)=>ready||=(async()=>{const b=bytes||await fetch(new URL('foreman-net.wasm?v=1',import.meta.url)).then(r=>{if(!r.ok)throw Error('net '+r.status);return r.arrayBuffer()}),{instance:{exports:w}}=await WebAssembly.instantiate(b,{}),x=new Float32Array(w.memory.buffer,w.input(),SIZE),own=new Float32Array(w.memory.buffer,w.learned(),25);let mem={};try{mem=JSON.parse(localStorage.getItem(KEY)||'{}')}catch{}if(mem.w?.length===25&&mem.w.every(Number.isFinite))own.set(mem.w);const fine=new Set(mem.fine||[]);
 return {cut:w.cut(),score:f=>{x.set(f);return w.score()},fine,
  /** y: 1 está bien ahí, 0 no. Queda guardado sólo en esta computadora. */
  learn(f,y){x.set(f);const p=w.learn(y,.5);if(y)fine.add(mark(f));try{localStorage.setItem(KEY,JSON.stringify({w:[...own],fine:[...fine].slice(-400)}))}catch{}return p},
  forget(){own.fill(0);fine.clear();try{localStorage.removeItem(KEY)}catch{}}}})().catch(e=>{ready=null;throw e});
const NAMES=[['toilet','el inodoro'],['bidet','el bidé'],['washbasin','el lavamanos'],['shower or tub','la ducha o bañera'],['bed','la cama'],['sofa','el sillón'],['table','la mesa'],['kitchen unit','el mueble de cocina'],['wardrobe','el placard'],['desk','el escritorio'],['TV','el televisor'],['shelf unit','la biblioteca']];
const mark=f=>[...f].map(v=>Math.round(v*20)).join();
/* Un lugar mejor en el mismo ambiente, con la espalda en un muro y sin pisar nada. */
function better(S,q,N){const r=S.rooms.at?.(q.x,q.y);if(!r?.spans)return null;let best=null;for(const s of r.spans)for(const [a,vx,vy] of [[90,1,0],[270,-1,0],[180,0,1],[0,0,-1]]){const u0=(vx?s.y0:s.x0)+q.w/2+.05,u1=(vx?s.y1:s.x1)-q.w/2-.05,e=(vx?(vx>0?s.x0:s.x1):(vy>0?s.y0:s.y1))+(vx+vy)*(q.d/2+.02);for(let u=u0;u<=u1;u+=Math.max(.1,(u1-u0)/24)){const p={...q,x:vx?e:u,y:vx?u:e,r:a};if(S.rooms.at(p.x,p.y)!==r)continue;const f=look(S,p);if(f[26]>.02||f[38]>.02||f[39]>.02)continue;const v=N.score(f)-Math.hypot(p.x-q.x,p.y-q.y)*.01;if(!best||v>best.v)best={v,p,f}}}
 return best&&best.v>.75?best:null}
/** Hasta tres avisos sobre muebles en un lugar poco habitual. done: lo que ya trataron las reglas. */
export async function hints(L,done=[]){let N;try{N=await eye()}catch(e){console.warn('FOREMAN NET',e);return []}const S=scene(L),skip=new Set(done.flatMap(e=>(e.moves||[]).map(m=>m.id))),out=[];
 for(const q of S.items){if(q.k<0||skip.has(q.id)||!S.rooms.at?.(q.x,q.y))continue;const f=look(S,q),p=N.score(f);if(p>=N.cut||N.fine.has(mark(f)))continue;out.push({q,f,p})}
 return out.sort((a,b)=>a.p-b.p).slice(0,3).map(({q,f,p})=>{const b=better(S,q,N),r=S.rooms.at(q.x,q.y).name;return {level:'hint',eye:1,p,en:`${r.en}: the ${NAMES[q.k][0]} is in an unusual place`,es:`${r.es}: ${NAMES[q.k][1]} está en un lugar poco habitual`,moves:b?[{id:q.id,from:[q.x,q.y,q.r],to:[+b.p.x.toFixed(4),+b.p.y.toFixed(4),b.p.r]}]:undefined,learn:y=>{N.learn(f,y);if(!y&&b)N.learn(b.f,1)}}})}
