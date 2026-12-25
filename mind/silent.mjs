/* Blackline Mind · pensar sin palabras (24 dic 2026).
   Cada ambiente de un plano es un vector de 24 números. Un motor en C++ mira su forma; otro en Rust hace que los ambientes se consulten por puertas y muros, vuelta tras vuelta,
   hasta que ninguno cambia de opinión. Entre los motores no pasa ninguna palabra: recién al final el resultado se traduce al nombre de un ambiente.
   Los dos se entrenaron juntos en PyTorch (ml/silent). No usa los rótulos ni los muebles, y todo corre en este navegador. */
const R=Math.PI/180;
export const FEAT=20,DIM=24,MAX=64,ROUNDS=6;
export const USES=[['bath','Bathroom','Baño'],['bed','Bedroom','Dormitorio'],['kitchen','Kitchen','Cocina'],['living','Living or dining','Estar o comedor'],['study','Study','Estudio'],['hall','Hall','Circulación']];
/** Uso verdadero, según los muebles que tiene adentro; -1 si no se sabe. Sirve para entrenar y para comprobar. */
export const useOf=r=>{const n=r.name.en.replace(/ \d+$/,'');return /^Bathroom/.test(n)?0:/^Bedroom/.test(n)?1:/^Living|^Dining/.test(n)?3:/^Kitchen/.test(n)?2:/^Study/.test(n)?4:/^Hall/.test(n)?5:-1};
const c1=v=>Math.max(-1,Math.min(1,v));
/** Lo que se ve de un nivel sin leer nada: {f: números por ambiente, door, wall: conexiones}. */
export function sense(L){const rs=L.rooms.slice(0,MAX),n=rs.length,ix=new Map(rs.map((r,i)=>[r,i])),at=(x,y)=>{const r=L.rooms.at?.(x,y);return r&&ix.has(r)?ix.get(r):-1},door=new Float32Array(n*n),wall=new Float32Array(n*n),D=new Float32Array(n),O=new Float32Array(n),G=new Float32Array(n),W=new Float32Array(n),E=new Float32Array(n),P=new Float32Array(n),S=new Float32Array(n).fill(9),small=new Float32Array(n);
 for(const w of L.walls){const a=w.r*R,c=Math.cos(a),s=Math.sin(a),side=(u,g)=>at(w.x+c*u-s*g,w.y+s*u+c*g),k=w.t/2+.22;
  for(const o of w.op||[]){const A=side(o.offset,k),B=side(o.offset,-k),dr=o.kind!=='window';for(const [i,j] of [[A,B],[B,A]]){if(i<0)continue;if(dr){D[i]++;S[i]=Math.min(S[i],o.w);if(j<0)O[i]=1;else door[i*n+j]=1}else{G[i]+=o.w*(o.h||1.2);W[i]++;small[i]=Math.max(small[i],o.w)}}}
  const m=Math.max(1,Math.round(w.w/.25)),st=w.w/m;for(let q=0;q<m;q++){const u=-w.w/2+(q+.5)*st,A=side(u,k),B=side(u,-k);for(const [i,j] of [[A,B],[B,A]]){if(i<0||i===j)continue;P[i]+=st;if(j<0)E[i]+=st;else wall[i*n+j]+=st}}}
 for(const [a,b] of L.rooms.links||[]){const i=rs.findIndex(r=>r.id===a),j=rs.findIndex(r=>r.id===b);if(i>=0&&j>=0)door[i*n+j]=door[j*n+i]=1}
 for(let i=0;i<n;i++){let t=0;for(let j=0;j<n;j++)t+=wall[i*n+j];if(t)for(let j=0;j<n;j++)wall[i*n+j]/=t;let d=0;for(let j=0;j<n;j++)d+=door[i*n+j];if(d)for(let j=0;j<n;j++)door[i*n+j]/=d}
 const tot=rs.reduce((s,r)=>s+r.area,0)||1,big=Math.max(...rs.map(r=>r.area),1),order=[...rs].sort((a,b)=>b.area-a.area),f=new Float32Array(n*FEAT);
 rs.forEach((r,i)=>{const s=r.spans?.[0],a=s?s.x1-s.x0:r.w,b=s?s.y1-s.y0:r.d,lo=Math.min(a,b),hi=Math.max(a,b);let k=i*FEAT;for(const v of [Math.sqrt(r.area)/6,r.area/40,r.area<5?1-r.area/5:0,lo/5,hi/8,lo<1.6?1-lo/1.6:0,(hi/Math.max(.3,lo)-1)/4,a*b?r.area/(r.w*r.d):1,r.area/tot,r.area/big,order.indexOf(r)/Math.max(1,n-1),n/12,tot/150,D[i]/4,O[i],S[i]<9?(S[i]-.8)*3:0,G[i]/Math.max(1,r.area)*3,W[i]/3,small[i]/2,P[i]?E[i]/P[i]:0])f[k++]=c1(v)});
 return {n,f,door,wall}}
let ready=null;
const load=async(n,b)=>{b||=await fetch(new URL(n+'.wasm?v=2',import.meta.url)).then(r=>{if(!r.ok)throw Error('silent '+r.status);return r.arrayBuffer()});return (await WebAssembly.instantiate(b,{})).instance.exports};
/** Junta los dos motores. bytes: [forma, relaciones], sólo para las pruebas. */
export const silent=bytes=>ready||=(async()=>{const [C,Q]=await Promise.all([load('form',bytes?.[0]),load('bonds',bytes?.[1])]),K=USES.length,view=(x,p,n)=>new Float32Array(x.memory.buffer,p,n);
 return {/** Devuelve, para cada vuelta, la opinión de cada ambiente, y cuánto se movió el pensamiento. */
  think(s){const {n}=s,rounds=[],moved=[];if(!n)return {rounds,moved};const inn=view(C,C.input(),FEAT),v=view(C,C.output(),DIM),h=view(Q,Q.state(),MAX*DIM);Q.reset(n);for(let i=0;i<n;i++){inn.set(s.f.subarray(i*FEAT,(i+1)*FEAT));C.look();h.set(v,i*DIM);view(Q,Q.door(),MAX*MAX).set(s.door.subarray(i*n,(i+1)*n),i*MAX);view(Q,Q.wall(),MAX*MAX).set(s.wall.subarray(i*n,(i+1)*n),i*MAX)}Q.begin();
   const read=()=>{const z=view(Q,Q.opinion(),MAX*K);return Array.from({length:n},(_,i)=>{const l=[...z.subarray(i*K,(i+1)*K)],m=Math.max(...l),e=l.map(x=>Math.exp(x-m)),t=e.reduce((a,b)=>a+b,0);return e.map(x=>x/t)})};
   rounds.push(read());for(let r=0;r<ROUNDS;r++){moved.push(Q.round());rounds.push(read())}return {rounds,moved}}}})().catch(e=>{ready=null;throw e});
/** Lee un nivel: por ambiente, qué parece ser, con cuánta seguridad y qué pensaba en cada vuelta. */
export async function ponder(L){const N=await silent(),s=sense(L),t0=performance.now(),{rounds,moved}=N.think(s),ms=performance.now()-t0,top=p=>p.indexOf(Math.max(...p));return {ms,moved,rooms:L.rooms.slice(0,MAX).map((r,i)=>{const p=rounds.at(-1)[i],k=top(p);return {room:r,use:k,p:p[k],path:rounds.map(x=>[top(x[i]),x[i][top(x[i])]]),known:useOf(r)}})}}
