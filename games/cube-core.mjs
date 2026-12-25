/* El cubo sin dibujo: 26 piezas, giros de a noventa grados y cuándo está armado. */
export const AX={x:0,y:1,z:2};
const spin=(v,a,q)=>{let [x,y,z]=v;for(let i=0;i<(q%4+4)%4;i++)[x,y,z]=a===0?[x,-z,y]:a===1?[z,y,-x]:[-y,x,z];return [x,y,z]};
/** Giro: eje 0-2, capa -1/0/1, cuartos (sentido antihorario mirando desde el extremo positivo). */
export const TURNS={R:[0,1,-1],L:[0,-1,1],M:[0,0,1],U:[1,1,-1],D:[1,-1,1],E:[1,0,1],F:[2,1,-1],B:[2,-1,1],S:[2,0,-1]};
export const parse=s=>s.trim().split(/\s+/).filter(Boolean).map(k=>{const t=TURNS[k[0]];if(!t)throw Error(k);return [t[0],t[1],t[2]*(k[1]==="'"?-1:k[1]==='2'?2:1)]});
export const say=([a,l,q])=>{const [k,t]=Object.entries(TURNS).find(([,t])=>t[0]===a&&t[1]===l),n=(q%4+4)%4,d=(t[2]%4+4)%4;return k+(n===2?'2':n===d?'':"'")};
export class Cube{constructor(){this.p=[];for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++)if(x||y||z)this.p.push({h:[x,y,z],at:[x,y,z],i:[1,0,0],j:[0,1,0]})}
 turn([a,l,q]){for(const c of this.p)if(c.at[a]===l){c.at=spin(c.at,a,q);c.i=spin(c.i,a,q);c.j=spin(c.j,a,q)}return this}
 /** Hacia dónde mira ahora una dirección propia de la pieza. */
 static seen(c,v){const {i,j}=c,k=[i[1]*j[2]-i[2]*j[1],i[2]*j[0]-i[0]*j[2],i[0]*j[1]-i[1]*j[0]];return [0,1,2].map(n=>i[n]*v[0]+j[n]*v[1]+k[n]*v[2])}
 /** Armado: todas las piezas giraron juntas (o no giraron). Los centros pueden quedar rotados sobre sí mismos. */
 done(){const r=this.p.find(c=>c.h.every(Boolean));return this.p.every(c=>{const m=c.h.filter(Boolean).length===1;return Cube.seen(r,c.h).join()===c.at.join()&&(m||c.i.join()===r.i.join()&&c.j.join()===r.j.join())})}
 upright(){const r=this.p[0];return this.p.every(c=>c.i.join()===r.i.join()&&c.j.join()===r.j.join())}}
export function mix(n=24,rand=Math.random){const L=[];let last=-1,prev=-1;while(L.length<n){const a=rand()*3|0,l=rand()<.5?-1:1;if(a===last&&(l===prev||L.length>1&&L.at(-2)[0]===a))continue;L.push([a,l,[1,-1,2][rand()*3|0]]);last=a;prev=l}return L}
/** Quita los giros que se anulan: sirve para desandar el camino más corto de lo hecho. */
export function trim(L){const o=[];for(const m of L){let i=o.length-1;while(i>=0&&o[i][0]===m[0]&&o[i][1]!==m[1])i--;if(i>=0&&o[i][0]===m[0]&&o[i][1]===m[1]){const q=((o[i][2]+m[2])%4+4)%4;if(q)o[i]=[m[0],m[1],q===3?-1:q];else o.splice(i,1)}else o.push([...m])}return o}
export const back=L=>trim(L).reverse().map(([a,l,q])=>[a,l,q===2?2:-q]);
