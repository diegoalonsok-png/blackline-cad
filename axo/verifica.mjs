/* Blackline Axo · la planta y su 3D, pieza por pieza (26 dic 2026).
   compare: cada línea de muro tiene que tener su muro; cada arco de puerta, su puerta; cada ventana dibujada, su ventana;
   cada dibujo en una capa de artefactos o de muebles, su pieza, y del tipo que dice su capa.
   fix: corrige lo que la comparación encuentra y vuelve a comparar, hasta tres pasadas, y se queda con la mejor. */
import {famOf,guessOf} from './plan.mjs';
const D=Math.PI/180,WALL=/muro|wall|pared|mamp|tabique/i,DOOR=/puert|door|abert|carpint/i,WIN=/ventan|window|vidri|glaz/i;
const len=s=>Math.hypot(s[2]-s[0],s[3]-s[1]);
const local=(w,x,y)=>{const a=w.r*D,dx=x-w.x,dy=y-w.y;return [dx*Math.cos(a)+dy*Math.sin(a),-dx*Math.sin(a)+dy*Math.cos(a)]};
const inWall=(w,x,y,m=.04)=>{const [u,v]=local(w,x,y);return Math.abs(u)<=w.w/2+m&&Math.abs(v)<=w.t/2+m};
/** Qué familia de piezas admite cada capa. */
const OK={san:/^(?:wc|bidet|basin|tub|shower|kitchen|washer)$/,fix:/^(?:wc|bidet|basin|tub|shower|kitchen|washer|fridge)$/,app:/^(?:kitchen|fridge|washer)$/,top:/^(?:kitchen|basin|fridge|wardrobe|island)$/,closet:/^(?:wardrobe|shelf|tv)$/,furn:/^(?!(?:wc|bidet|basin|tub|shower|kitchen|fridge|washer)$)/};
const KEY=s=>s.slice(0,4).map(v=>(+v).toFixed(3)).join();
/** Las diferencias entre lo dibujado y lo levantado, cada una con su lugar. */
export function compare(p,R){const out=[],W=R.walls||[],O=R.openings||[],T=R.things||[],eaten=R.eaten||new Set();if(!W.length)return [{k:'nowalls',x:0,y:0}];
 const box=o=>{const w=W.find(w=>inWall(w,o.x,o.y,.12)&&Math.abs(Math.sin((w.r-o.r)*D))<.1);return w};
 const inOpening=(x,y)=>O.some(o=>{const w=box(o);if(!w)return Math.hypot(o.x-x,o.y-y)<o.w/2+.1;const [u,v]=local(w,x,y),[a]=local(w,o.x,o.y);return Math.abs(u-a)<=o.w/2+.08&&Math.abs(v)<=w.t/2+.12});
 // Muros: cada tramo dibujado en la capa de muros tiene que caer sobre un muro levantado o en uno de sus vanos.
 for(const s of p.segs){if(!WALL.test(s[4]||'')||/relleno|hatch|fill|sombr/i.test(s[4])||len(s)<.25)continue;const pts=[.15,.5,.85].map(t=>[s[0]+(s[2]-s[0])*t,s[1]+(s[3]-s[1])*t]),bad=pts.filter(([x,y])=>!W.some(w=>inWall(w,x,y))&&!inOpening(x,y)&&!(R.glass||[]).some(g=>inWall(g,x,y,.06)));if(bad.length>=2)out.push({k:'wall',x:(s[0]+s[2])/2,y:(s[1]+s[3])/2,s})}
 // Puertas: un arco de giro junto a un muro sin vano al lado.
 for(const [x,y,r] of p.arcs||[]){if(r<.55||r>1.25)continue;const w=W.find(w=>inWall(w,x,y,.12));if(!w)continue;if(O.some(o=>o.o!=='window'&&Math.hypot(o.x-x,o.y-y)<r+.35+(o.w>1.3?o.w/2:0)))continue;out.push({k:'door',x,y,r})}
 // Ventanas: líneas de la capa de ventanas metidas en un muro sin ventana.
 for(const s of p.segs){if(!WIN.test(s[4]||'')||DOOR.test(s[4])||len(s)<.3)continue;const x=(s[0]+s[2])/2,y=(s[1]+s[3])/2,w=W.find(w=>inWall(w,x,y,.08));if(!w||inOpening(x,y))continue;if(!out.some(q=>q.k==='window'&&Math.hypot(q.x-x,q.y-y)<.6))out.push({k:'window',x,y,s})}
 // Piezas: lo dibujado en una capa de artefactos o de muebles que quedó sin pieza, y la pieza que no es de su capa.
 const own=new Map();for(const t of T)for(const i of t.ids||[])own.set(i,t);
 const free=p.segs.filter(s=>{const f=famOf(s[4]||'');return f&&!own.has(s[5])&&!eaten.has(KEY(s))&&!(s[5]>=0&&T.some(t=>(t.ids||[]).includes(s[5])))});
 const ends=W.flatMap(w=>{const a=w.r*D;return [[w.x-Math.cos(a)*w.w/2,w.y-Math.sin(a)*w.w/2],[w.x+Math.cos(a)*w.w/2,w.y+Math.sin(a)*w.w/2]]}),X0=Math.min(...ends.map(q=>q[0]))-.3,X1=Math.max(...ends.map(q=>q[0]))+.3,Y0=Math.min(...ends.map(q=>q[1]))-.3,Y1=Math.max(...ends.map(q=>q[1]))+.3;
 /* Lo que está fuera de la casa (las vistas y los cortes de la misma lámina), las líneas sueltas y las repisas no son piezas del 3D. */
 for(const g of groups(free)){const b=bounds(g),f=famOf(g[0][4]);if(g.length<3||Math.max(b[2]-b[0],b[3]-b[1])<.3||Math.min(b[2]-b[0],b[3]-b[1])<(/^(?:top|closet)$/.test(f)?.2:.12))continue;if(b[0]<X0||b[2]>X1||b[1]<Y0||b[3]>Y1)continue;const x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;if(T.some(t=>Math.hypot(t.x-x,t.y-y)<.3))continue;out.push({k:'piece',x,y,g,fam:famOf(g[0][4]),b})}
 for(const t of T){if(!t.ids?.length)continue;const S=p.segs.filter(s=>t.ids.includes(s[5]));if(!S.length)continue;const ink=new Map();for(const s of S){const f=famOf(s[4]||'');if(f)ink.set(f,(ink.get(f)||0)+len(s))}const top=[...ink].sort((a,b)=>b[1]-a[1])[0];if(top&&!OK[top[0]].test(t.o))out.push({k:'kind',x:t.x,y:t.y,t,fam:top[0]})}
 return out}
function bounds(g){const b=[1/0,1/0,-1/0,-1/0];for(const s of g){b[0]=Math.min(b[0],s[0],s[2]);b[1]=Math.min(b[1],s[1],s[3]);b[2]=Math.max(b[2],s[0],s[2]);b[3]=Math.max(b[3],s[1],s[3])}return b}
/** Lo que se toca, en la misma capa, es un mismo dibujo. */
function groups(S){const up=S.map((_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},e=.02,near=(x,y,s)=>{const a=s[2]-s[0],b=s[3]-s[1],t=Math.max(0,Math.min(1,((x-s[0])*a+(y-s[1])*b)/(a*a+b*b||1)));return Math.hypot(x-s[0]-a*t,y-s[1]-b*t)<e};
 const G=new Map(),c=.5;S.forEach((s,i)=>{for(let x=Math.floor((Math.min(s[0],s[2])-e)/c);x<=Math.floor((Math.max(s[0],s[2])+e)/c);x++)for(let y=Math.floor((Math.min(s[1],s[3])-e)/c);y<=Math.floor((Math.max(s[1],s[3])+e)/c);y++){const k=s[4]+'/'+x+'/'+y;if(!G.has(k))G.set(k,[]);for(const j of G.get(k))if(find(i)!==find(j)&&(near(s[0],s[1],S[j])||near(s[2],s[3],S[j])||near(S[j][0],S[j][1],s)||near(S[j][2],S[j][3],s)))up[find(i)]=find(j);G.get(k).push(i)}});
 const B=new Map();S.forEach((s,i)=>{const k=find(i);if(!B.has(k))B.set(k,[]);B.get(k).push(s)});return [...B.values()]}
/** Peso de las diferencias: un muro o una puerta que falta pesa más que una pieza. */
export const weight=L=>L.reduce((n,d)=>n+({wall:3,door:3,window:2,nowalls:50}[d.k]||1),0);
/** Una corrección por cada diferencia que se puede resolver con lo dibujado. */
function amend(p,R,L){const W=[...R.walls],O=[...(R.openings||[])],T=[...(R.things||[])];let n=0;
 // Un muro dibujado con sus dos caras: dos tramos paralelos a la distancia de un muro, que se pisan.
 const loose=L.filter(d=>d.k==='wall').map(d=>d.s),used=new Set(),faces=p.segs.filter(s=>WALL.test(s[4]||'')&&!/relleno|hatch|fill|sombr/i.test(s[4])&&len(s)>=.25);
 /* El muro levantado más fino o corrido que sus dos caras dibujadas: se lleva a ellas. */for(const a of loose){const ra=Math.atan2(a[3]-a[1],a[2]-a[0]),u=[Math.cos(ra),Math.sin(ra)],nv=[-u[1],u[0]];for(const b of faces){if(b===a||Math.abs(Math.sin(ra-Math.atan2(b[3]-b[1],b[2]-b[0])))>.03)continue;const t=(b[0]-a[0])*nv[0]+(b[1]-a[1])*nv[1];if(Math.abs(t)<.05||Math.abs(t)>.5)continue;const pb=[(b[0]-a[0])*u[0]+(b[1]-a[1])*u[1],(b[2]-a[0])*u[0]+(b[3]-a[1])*u[1]].sort((x,y)=>x-y),lo=Math.max(0,pb[0]),hi=Math.min(len(a),pb[1]);if(hi-lo<.25)continue;const mx=a[0]+u[0]*(lo+hi)/2+nv[0]*t/2,my=a[1]+u[1]*(lo+hi)/2+nv[1]*t/2,i=W.findIndex(w=>Math.abs(Math.sin((w.r*D)-ra))<.03&&(([uu,vv])=>Math.abs(uu)<w.w/2&&Math.abs(vv)<Math.abs(t)/2+.06)(local(w,mx,my)));if(i<0)continue;const w=W[i],[,v]=local(w,mx,my);W[i]={...w,x:w.x-Math.sin(w.r*D)*v,y:w.y+Math.cos(w.r*D)*v,t:Math.round(Math.abs(t)*1000)/1000,fixed:true};used.add(a);n++;break}}
 for(const a of loose){if(used.has(a))continue;const ra=Math.atan2(a[3]-a[1],a[2]-a[0]),u=[Math.cos(ra),Math.sin(ra)];let best=null;for(const b of loose){if(b===a||used.has(b))continue;const rb=Math.atan2(b[3]-b[1],b[2]-b[0]);if(Math.abs(Math.sin(ra-rb))>.03)continue;const t=Math.abs((b[0]-a[0])*-u[1]+(b[1]-a[1])*u[0]);if(t<.05||t>.5)continue;const pa=[0,len(a)],pb=[(b[0]-a[0])*u[0]+(b[1]-a[1])*u[1],(b[2]-a[0])*u[0]+(b[3]-a[1])*u[1]].sort((x,y)=>x-y),lo=Math.max(pa[0],pb[0]),hi=Math.min(pa[1],pb[1]);if(hi-lo<.25)continue;if(!best||t<best.t)best={b,t,lo,hi}}
  if(!best)continue;used.add(a);used.add(best.b);const m=(best.lo+best.hi)/2,side=Math.sign((best.b[0]-a[0])*-u[1]+(best.b[1]-a[1])*u[0]),x=a[0]+u[0]*m-u[1]*side*best.t/2,y=a[1]+u[1]*m+u[0]*side*best.t/2;W.push({x,y,w:best.hi-best.lo,t:Math.round(best.t*100)/100,r:Math.round((((ra/D)%180)+180)%180*100)/100,added:true});n++}
 // La puerta del arco: la hoja cerrada va por el muro desde la bisagra. Dos hojas que se tocan son una puerta doble, y la ventana que se pisa con la puerta se achica hasta ella.
 const leaves=[];for(const d of L.filter(d=>d.k==='door')){const w=W.find(w=>inWall(w,d.x,d.y,.12));if(!w)continue;const arc=(p.arcs||[]).find(a=>a[0]===d.x&&a[1]===d.y),m=arc?arc[3]:0,ux=Math.cos(w.r*D),uy=Math.sin(w.r*D),dir=Math.cos(m)*ux+Math.sin(m)*uy>=0?1:-1,[u]=local(w,d.x,d.y),a=Math.min(u,u+dir*d.r),b=Math.max(u,u+dir*d.r);if(Math.max(Math.abs(a),Math.abs(b))>w.w/2+.05)continue;const q=leaves.find(q=>q.w===w&&a<=q.b+.06&&b>=q.a-.06);if(q){q.a=Math.min(q.a,a);q.b=Math.max(q.b,b);q.n++}else leaves.push({w,a,b,dir,n:1})}
 for(const q of leaves){const w=q.w,ux=Math.cos(w.r*D),uy=Math.sin(w.r*D),at=(q.a+q.b)/2;for(let i=O.length-1;i>=0;i--){const o=O[i];if(o.o!=='window'||!inWall(w,o.x,o.y,.12))continue;const [c]=local(w,o.x,o.y),lo=c-o.w/2,hi=c+o.w/2;if(hi<=q.a+.02||lo>=q.b-.02)continue;const L1=q.a-lo,L2=hi-q.b;if(Math.max(L1,L2)<.3){O.splice(i,1);continue}const [x0,x1]=L1>=L2?[lo,q.a]:[q.b,hi],m=(x0+x1)/2;O[i]={...o,w:Math.round((x1-x0)*100)/100,x:w.x+ux*m,y:w.y+uy*m,fixed:true}}
  O.push({o:'door',w:Math.round((q.b-q.a)*100)/100,x:w.x+ux*at,y:w.y+uy*at,r:w.r,hinge:q.dir>0?'left':'right',swing:'in',...(q.n>1?{double:true}:{}),added:true});n++}
 // La ventana dibujada: el tramo de muro que ocupan sus líneas.
 for(const d of L.filter(d=>d.k==='window')){const w=W.find(w=>inWall(w,d.x,d.y,.08));if(!w)continue;const S=p.segs.filter(s=>WIN.test(s[4]||'')&&[[s[0],s[1]],[s[2],s[3]]].every(([x,y])=>inWall(w,x,y,.08))),A=S.flatMap(s=>[local(w,s[0],s[1])[0],local(w,s[2],s[3])[0]]),[c]=local(w,d.x,d.y),near=A.filter(v=>Math.abs(v-c)<2.5);if(!near.length)continue;const lo=Math.min(...near),hi=Math.max(...near);if(hi-lo<.3||O.some(o=>o.o==='window'&&Math.hypot(o.x-d.x,o.y-d.y)<(hi-lo)/2))continue;const at=(lo+hi)/2;O.push({o:'window',w:Math.round((hi-lo)*100)/100,x:w.x+Math.cos(w.r*D)*at,y:w.y+Math.sin(w.r*D)*at,r:w.r,added:true});n++}
 // La pieza sin leer se lee con su capa; la pieza que no es de su capa, se lee de nuevo con ella.
 for(const d of L.filter(d=>d.k==='piece')){const L_=Math.max(d.b[2]-d.b[0],d.b[3]-d.b[1]),S_=Math.min(d.b[2]-d.b[0],d.b[3]-d.b[1]),k=guessOf(L_,S_,d.g[0][4],d.g);if(!k)continue;const w=d.b[2]-d.b[0],h=d.b[3]-d.b[1];T.push({o:k,x:d.x,y:d.y,r:w>=h?0:90,p:k==='kitchen'?{w:Math.max(.6,L_)}:/^(?:wardrobe|basin|desk|tv|shelf)$/.test(k)?{w:L_}:k==='table'?{w:L_,d:S_}:{},ids:[],draw:{x:d.x,y:d.y,w,d:h,r:0},added:true});for(const s of d.g)(R.eaten||(R.eaten=new Set())).add(KEY(s));n++}
 for(const d of L.filter(d=>d.k==='kind')){const S=p.segs.filter(s=>d.t.ids.includes(s[5])&&famOf(s[4]||'')===d.fam),b=bounds(S),L_=Math.max(b[2]-b[0],b[3]-b[1]),S_=Math.min(b[2]-b[0],b[3]-b[1]),k=guessOf(L_,S_,S[0][4],S);const i=T.indexOf(d.t);if(i<0)continue;if(k&&OK[d.fam].test(k)){T[i]={...d.t,o:k,p:k==='kitchen'?{w:Math.max(.6,L_)}:/^(?:wardrobe|basin|desk|tv|shelf)$/.test(k)?{w:L_}:{},fixed:true};n++}}
 return n?{...R,walls:W,openings:O,things:T}:null}
/** Compara, corrige y vuelve a comparar, hasta tres pasadas. Devuelve lo levantado corregido y lo que todavía no coincide. */
export function fix(p,R,rounds=3){if(!R?.walls?.length||R.levels)return {R,left:R?.walls?.length?[]:compare(p,R||{}),passes:0};let L=compare(p,R),passes=0;
 for(let i=0;i<rounds&&L.length;i++){const N=amend(p,R,L);if(!N)break;const M=compare(p,N);passes++;if(weight(M)>=weight(L))break;R=N;L=M}
 R.verify={left:L.length,passes,by:L.reduce((m,d)=>(m[d.k]=(m[d.k]||0)+1,m),{})};return {R,left:L,passes}}
