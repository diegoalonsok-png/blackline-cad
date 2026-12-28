/* Blackline Axo · la planta y su 3D, pieza por pieza (26 dic 2026).
   compare: cada línea de muro tiene que tener su muro; cada arco de puerta, su puerta; cada ventana dibujada, su ventana;
   cada dibujo en una capa de artefactos o de muebles, su pieza, y del tipo que dice su capa.
   fix: corrige lo que la comparación encuentra y vuelve a comparar, hasta cuatro pasadas, y se queda con la mejor. */
import {windowIssues} from './ventanas.mjs';
import {famOf,guessOf,raiseOf,stacked} from './plan.mjs';import {review} from './check.mjs';import {complete} from './muebles.mjs';
const D=Math.PI/180,WALL=/muro|wall|pared|mamp|tabique/i,DOOR=/puert|door|abert|carpint/i,WIN=/ventan|window|vidri|glaz/i;
const len=s=>Math.hypot(s[2]-s[0],s[3]-s[1]);
const local=(w,x,y)=>{const a=w.r*D,dx=x-w.x,dy=y-w.y;return [dx*Math.cos(a)+dy*Math.sin(a),-dx*Math.sin(a)+dy*Math.cos(a)]};
const inWall=(w,x,y,m=.04)=>{const [u,v]=local(w,x,y);return Math.abs(u)<=w.w/2+m&&Math.abs(v)<=w.t/2+m};
/** Qué familia de piezas admite cada capa. */
const OK={san:/^(?:wc|bidet|basin|tub|shower|kitchen|washer)$/,fix:/^(?:wc|bidet|basin|tub|shower|kitchen|washer|fridge)$/,app:/^(?:kitchen|fridge|washer|waterHeater|laundrySink)$/,top:/^(?:kitchen|basin|fridge|wardrobe|island|box)$/,closet:/^(?:wardrobe|dresser|shelf|tv)$/,furn:/^(?!(?:wc|bidet|basin|tub|shower|kitchen|fridge|washer)$)/};
const KEY=s=>s.slice(0,4).map(v=>(+v).toFixed(3)).join();
/** Las diferencias entre lo dibujado y lo levantado, cada una con su lugar. */
export function compare(p,R){/* Varios pisos: cada uno se compara con lo que se levantó de él. */if(p.levels&&R?.per?.length===p.levels.length)return p.levels.flatMap((v,i)=>compare(v.plan,R.per[i]).map(d=>({...d,level:i})));const out=[],W=R.walls||[],O=R.openings||[],T=R.things||[],eaten=R.eaten||new Set();if(!W.length)return [{k:'nowalls',x:0,y:0}];
 const box=o=>{const w=W.find(w=>inWall(w,o.x,o.y,.12)&&Math.abs(Math.sin((w.r-o.r)*D))<.1);return w};
 const inOpening=(x,y)=>O.some(o=>{const w=box(o);if(!w)return Math.hypot(o.x-x,o.y-y)<o.w/2+.1;const [u,v]=local(w,x,y),[a]=local(w,o.x,o.y);return Math.abs(u-a)<=o.w/2+.08&&Math.abs(v)<=w.t/2+.12});
 // Muros: cada tramo dibujado en la capa de muros tiene que caer sobre un muro levantado o en uno de sus vanos.
 for(const s of p.segs){if(!WALL.test(s[4]||'')||/relleno|hatch|fill|sombr/i.test(s[4])||len(s)<.25)continue;const pts=[.15,.5,.85].map(t=>[s[0]+(s[2]-s[0])*t,s[1]+(s[3]-s[1])*t]),bad=pts.filter(([x,y])=>!W.some(w=>inWall(w,x,y))&&!inOpening(x,y)&&!(R.glass||[]).some(g=>inWall(g,x,y,.06)));if(bad.length>=2)out.push({k:'wall',x:(s[0]+s[2])/2,y:(s[1]+s[3])/2,s,m:len(s)})}
 // Muros de más: el muro levantado tiene que tener una cara dibujada a cada lado, salvo en sus vanos y donde lo cruza otro muro.
 const F=p.segs.filter(s=>WALL.test(s[4]||'')&&!/relleno|hatch|fill|sombr/i.test(s[4])),ray=(x,y,dx,dy,m)=>{let b=1/0;for(const s of F){const ex=s[2]-s[0],ey=s[3]-s[1],den=dx*ey-dy*ex;if(Math.abs(den)<1e-9)continue;const t=((s[0]-x)*ey-(s[1]-y)*ex)/den,u=((s[0]-x)*dy-(s[1]-y)*dx)/den;if(t>=-1e-6&&t<=m&&u>=-.001&&u<=1.001&&t<b)b=t}return b};
 if(F.length)for(const w of W){if(w.added)continue;const a=w.r*D,ux=Math.cos(a),uy=Math.sin(a),n=Math.max(2,Math.floor(w.w/.25));let bad=0,all=0,bx=0,by=0;for(let i=1;i<n;i++){const t=-w.w/2+w.w*i/n,x=w.x+ux*t,y=w.y+uy*t;if(inOpening(x,y)||W.some(q=>q!==w&&Math.abs(Math.sin((q.r-w.r)*D))>.2&&inWall(q,x,y,.06)))continue;all++;const l=ray(x,y,-uy,ux,w.t/2+.06),r=ray(x,y,uy,-ux,w.t/2+.06);if(l===1/0||r===1/0){bad++;bx+=x;by+=y}}if(all&&bad>=Math.max(2,all*.34))out.push({k:'extra',x:bx/bad,y:by/bad,w,m:bad*w.w/n})}
 // Puertas: un arco de giro junto a un muro sin vano al lado.
 for(const [x,y,r] of p.arcs||[]){if(r<.55||r>1.25)continue;const w=W.find(w=>inWall(w,x,y,.12));if(!w)continue;if(O.some(o=>o.o!=='window'&&Math.hypot(o.x-x,o.y-y)<r+.35+(o.w>1.3?o.w/2:0)))continue;out.push({k:'door',x,y,r})}
 // Un marco entre jambas se contrasta aunque falte el muro entero.
 for(const issue of windowIssues(R.frames||[],O))out.push({...issue,k:'frame',issue});
 // Ventanas: líneas de la capa de ventanas metidas en un muro sin ventana.
 for(const s of p.segs){if(!WIN.test(s[4]||'')||DOOR.test(s[4])||len(s)<.3)continue;const x=(s[0]+s[2])/2,y=(s[1]+s[3])/2,w=W.find(w=>inWall(w,x,y,.08));if(!w||inOpening(x,y))continue;if(!out.some(q=>q.k==='window'&&Math.hypot(q.x-x,q.y-y)<.6))out.push({k:'window',x,y,s})}
 // Piezas: lo dibujado en una capa de artefactos o de muebles que quedó sin pieza, y la pieza que no es de su capa.
 const own=new Map();for(const t of T)for(const i of t.ids||[])own.set(i,t);
 const free=p.segs.filter(s=>{const f=famOf(s[4]||'');return f&&!own.has(s[5])&&!eaten.has(KEY(s))&&!(s[5]>=0&&T.some(t=>(t.ids||[]).includes(s[5])))});
 const ends=W.flatMap(w=>{const a=w.r*D;return [[w.x-Math.cos(a)*w.w/2,w.y-Math.sin(a)*w.w/2],[w.x+Math.cos(a)*w.w/2,w.y+Math.sin(a)*w.w/2]]}),X0=Math.min(...ends.map(q=>q[0]))-.3,X1=Math.max(...ends.map(q=>q[0]))+.3,Y0=Math.min(...ends.map(q=>q[1]))-.3,Y1=Math.max(...ends.map(q=>q[1]))+.3;
 /* Lo que está fuera de la casa (las vistas y los cortes de la misma lámina), las líneas sueltas y las repisas no son piezas del 3D. */
 for(const g of groups(free)){const b=bounds(g),f=famOf(g[0][4]);if(g.length<3||Math.max(b[2]-b[0],b[3]-b[1])<.3||Math.min(b[2]-b[0],b[3]-b[1])<(/^(?:top|closet)$/.test(f)?.2:.12))continue;if(b[0]<X0||b[2]>X1||b[1]<Y0||b[3]>Y1)continue;const x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;if(T.some(t=>Math.hypot(t.x-x,t.y-y)<.3))continue;/* un mueble en L llega como dos piezas: el grupo está leído si casi todo su trazo cae dentro de alguna */const inT=(px,py)=>T.some(t=>{const w=t.p?.w??t.w??t.draw?.w,d=t.p?.d??t.d??t.draw?.d??.6;if(!(w>0&&d>0))return false;const a=(t.r||0)*D,u=(px-t.x)*Math.cos(a)+(py-t.y)*Math.sin(a),v=-(px-t.x)*Math.sin(a)+(py-t.y)*Math.cos(a);return Math.abs(u)<=w/2+.05&&Math.abs(v)<=d/2+.05});let tot=0,cov=0;for(const s of g){const n=len(s);tot+=n;if(inT((s[0]+s[2])/2,(s[1]+s[3])/2))cov+=n}if(tot&&cov>=tot*.85)continue;out.push({k:'piece',x,y,g,fam:famOf(g[0][4]),b})}
 for(const t of T){if(!t.ids?.length)continue;const S=p.segs.filter(s=>t.ids.includes(s[5]));if(!S.length)continue;const ink=new Map();for(const s of S){const f=famOf(s[4]||'');if(f)ink.set(f,(ink.get(f)||0)+len(s))}const top=[...ink].sort((a,b)=>b[1]-a[1])[0];if(top&&!(top[0]==='furn'&&t.o==='kitchen'&&t.p?.upper===false)&&!OK[top[0]].test(t.o))out.push({k:'kind',x:t.x,y:t.y,t,fam:top[0]})}
 return out}
function bounds(g){const b=[1/0,1/0,-1/0,-1/0];for(const s of g){b[0]=Math.min(b[0],s[0],s[2]);b[1]=Math.min(b[1],s[1],s[3]);b[2]=Math.max(b[2],s[0],s[2]);b[3]=Math.max(b[3],s[1],s[3])}return b}
/** Lo que se toca, en la misma capa, es un mismo dibujo. */
function groups(S){const up=S.map((_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},e=.02,near=(x,y,s)=>{const a=s[2]-s[0],b=s[3]-s[1],t=Math.max(0,Math.min(1,((x-s[0])*a+(y-s[1])*b)/(a*a+b*b||1)));return Math.hypot(x-s[0]-a*t,y-s[1]-b*t)<e};
 const G=new Map(),c=.5;S.forEach((s,i)=>{for(let x=Math.floor((Math.min(s[0],s[2])-e)/c);x<=Math.floor((Math.max(s[0],s[2])+e)/c);x++)for(let y=Math.floor((Math.min(s[1],s[3])-e)/c);y<=Math.floor((Math.max(s[1],s[3])+e)/c);y++){const k=s[4]+'/'+x+'/'+y;if(!G.has(k))G.set(k,[]);for(const j of G.get(k))if(find(i)!==find(j)&&(near(s[0],s[1],S[j])||near(s[2],s[3],S[j])||near(S[j][0],S[j][1],s)||near(S[j][2],S[j][3],s)))up[find(i)]=find(j);G.get(k).push(i)}});
 const B=new Map();S.forEach((s,i)=>{const k=find(i);if(!B.has(k))B.set(k,[]);B.get(k).push(s)});return [...B.values()]}
/** Peso de las diferencias: un muro o una puerta que falta pesa más que una pieza. */
export const weight=L=>L.reduce((n,d)=>n+({wall:3,door:3,window:2,frame:2,extra:3,nowalls:50}[d.k]||1)*(d.m?Math.max(.5,d.m):1),0);
/** Una corrección por cada diferencia que se puede resolver con lo dibujado. */
function amend(p,R,L){const W=[...R.walls],O=[...(R.openings||[])],T=[...(R.things||[])];let n=0;
 // Un muro dibujado con sus dos caras: dos tramos paralelos a la distancia de un muro, que se pisan.
 const loose=L.filter(d=>d.k==='wall').map(d=>d.s),used=new Set(),faces=p.segs.filter(s=>WALL.test(s[4]||'')&&!/relleno|hatch|fill|sombr/i.test(s[4])&&len(s)>=.25);
 /* El muro levantado más fino o corrido que sus dos caras dibujadas: se lleva a ellas. */for(const a of loose){const ra=Math.atan2(a[3]-a[1],a[2]-a[0]),u=[Math.cos(ra),Math.sin(ra)],nv=[-u[1],u[0]];for(const b of faces){if(b===a||Math.abs(Math.sin(ra-Math.atan2(b[3]-b[1],b[2]-b[0])))>.03)continue;const t=(b[0]-a[0])*nv[0]+(b[1]-a[1])*nv[1];if(Math.abs(t)<.05||Math.abs(t)>.9)continue;const pb=[(b[0]-a[0])*u[0]+(b[1]-a[1])*u[1],(b[2]-a[0])*u[0]+(b[3]-a[1])*u[1]].sort((x,y)=>x-y),lo=Math.max(0,pb[0]),hi=Math.min(len(a),pb[1]);if(hi-lo<.25)continue;const mx=a[0]+u[0]*(lo+hi)/2+nv[0]*t/2,my=a[1]+u[1]*(lo+hi)/2+nv[1]*t/2,i=W.findIndex(w=>Math.abs(Math.sin((w.r*D)-ra))<.03&&(([uu,vv])=>Math.abs(uu)<w.w/2&&Math.abs(vv)<Math.abs(t)/2+.06)(local(w,mx,my)));if(i<0||hi-lo<W[i].w*.6)continue;const w=W[i],[,v]=local(w,mx,my);W[i]={...w,x:w.x-Math.sin(w.r*D)*v,y:w.y+Math.cos(w.r*D)*v,t:Math.round(Math.abs(t)*1000)/1000,fixed:true};used.add(a);n++;break}}
 /* La baranda o el antepecho: dos caras del muro a menos de 5 cm, sin muro levantado. No es un muro de piso a techo: se levanta a la altura de una baranda. */for(const a of loose){if(used.has(a))continue;const ra=Math.atan2(a[3]-a[1],a[2]-a[0]),u=[Math.cos(ra),Math.sin(ra)],nv=[-u[1],u[0]];for(const b of faces){if(b===a||Math.abs(Math.sin(ra-Math.atan2(b[3]-b[1],b[2]-b[0])))>.03)continue;const t=(b[0]-a[0])*nv[0]+(b[1]-a[1])*nv[1];if(Math.abs(t)<.008||Math.abs(t)>=.05)continue;const pb=[(b[0]-a[0])*u[0]+(b[1]-a[1])*u[1],(b[2]-a[0])*u[0]+(b[3]-a[1])*u[1]].sort((x,y)=>x-y),lo=Math.max(0,pb[0]),hi=Math.min(len(a),pb[1]);if(hi-lo<.6)continue;const m=(lo+hi)/2,x=a[0]+u[0]*m+nv[0]*t/2,y=a[1]+u[1]*m+nv[1]*t/2;if(W.some(w=>inWall(w,x,y,.02)))continue;W.push({x,y,w:hi-lo,t:Math.max(.04,Math.round(Math.abs(t)*1000)/1000),r:Math.round((((ra/D)%180)+180)%180*100)/100,h:1,rail:true,added:true});used.add(a);used.add(b);n++;break}}
 /* El muro de espesor variable (caras que no son paralelas): se levanta en tramos de medio metro, cada uno con su espesor. */for(const a of loose){if(used.has(a))continue;const ra=Math.atan2(a[3]-a[1],a[2]-a[0]),u=[Math.cos(ra),Math.sin(ra)],nv=[-u[1],u[0]],La=len(a);for(const b of faces){if(b===a)continue;const sb=Math.sin(ra-Math.atan2(b[3]-b[1],b[2]-b[0]));if(Math.abs(sb)<=.03||Math.abs(sb)>.2)continue;const ta=[(b[0]-a[0])*u[0]+(b[1]-a[1])*u[1],(b[2]-a[0])*u[0]+(b[3]-a[1])*u[1]],ca=[(b[0]-a[0])*nv[0]+(b[1]-a[1])*nv[1],(b[2]-a[0])*nv[0]+(b[3]-a[1])*nv[1]],lo=Math.min(...ta)<=.25?0:Math.max(0,Math.min(...ta)),hi=Math.max(...ta)>=La-.25?La:Math.min(La,Math.max(...ta));if(hi-lo<.5)continue;const at=t=>ca[0]+(ca[1]-ca[0])*(t-ta[0])/(ta[1]-ta[0]),d0=at(lo),d1=at(hi);if(Math.sign(d0)!==Math.sign(d1)||Math.min(Math.abs(d0),Math.abs(d1))<.04||Math.max(Math.abs(d0),Math.abs(d1))>.9)continue;const k=Math.ceil((hi-lo)/.5),step=(hi-lo)/k;for(let i=0;i<k;i++){const m=lo+step*(i+.5),dm=at(m),x=a[0]+u[0]*m+nv[0]*dm/2,y=a[1]+u[1]*m+nv[1]*dm/2;W.push({x,y,w:step+.01,t:Math.round(Math.abs(dm)*1000)/1000,r:Math.round((((ra/D)%180)+180)%180*100)/100,added:true,taper:true})}used.add(a);used.add(b);n++;break}}
 /* Lo que sobresale de un muro (pilastra, columna adosada, mocheta): la cara de afuera y sus dos costados hasta el muro forman una caja. */for(const a of loose){if(used.has(a)||len(a)>1.6)continue;const ra=Math.atan2(a[3]-a[1],a[2]-a[0]),u=[Math.cos(ra),Math.sin(ra)];const side=[[a[0],a[1]],[a[2],a[3]]].map(([x,y])=>{for(const b of faces){if(b===a||Math.abs(Math.cos(ra-Math.atan2(b[3]-b[1],b[2]-b[0])))>.05)continue;for(const [p0,p1] of [[[b[0],b[1]],[b[2],b[3]]],[[b[2],b[3]],[b[0],b[1]]]])if(Math.hypot(p0[0]-x,p0[1]-y)<.02){const v=[p1[0]-p0[0],p1[1]-p0[1]],l=Math.hypot(...v);if(l>.04&&l<1)return {v:[v[0]/l,v[1]/l],l}}}return null});if(!side[0]||!side[1]||side[0].v[0]*side[1].v[0]+side[0].v[1]*side[1].v[1]<.99)continue;const dep=Math.min(side[0].l,side[1].l),x=(a[0]+a[2])/2+side[0].v[0]*dep/2,y=(a[1]+a[3])/2+side[0].v[1]*dep/2;W.push({x,y,w:len(a),t:Math.round(dep*1000)/1000,r:Math.round((((ra/D)%180)+180)%180*100)/100,added:true,box:true});used.add(a);n++}
 for(const a of loose){if(used.has(a))continue;const ra=Math.atan2(a[3]-a[1],a[2]-a[0]),u=[Math.cos(ra),Math.sin(ra)];let best=null;for(const b of loose){if(b===a||used.has(b))continue;const rb=Math.atan2(b[3]-b[1],b[2]-b[0]);if(Math.abs(Math.sin(ra-rb))>.03)continue;const t=Math.abs((b[0]-a[0])*-u[1]+(b[1]-a[1])*u[0]);if(t<.05||t>.9)continue;const pa=[0,len(a)],pb=[(b[0]-a[0])*u[0]+(b[1]-a[1])*u[1],(b[2]-a[0])*u[0]+(b[3]-a[1])*u[1]].sort((x,y)=>x-y),lo=Math.max(pa[0],pb[0]),hi=Math.min(pa[1],pb[1]);if(hi-lo<.25)continue;if(!best||t<best.t)best={b,t,lo,hi}}
  if(!best)continue;used.add(a);used.add(best.b);const m=(best.lo+best.hi)/2,side=Math.sign((best.b[0]-a[0])*-u[1]+(best.b[1]-a[1])*u[0]),x=a[0]+u[0]*m-u[1]*side*best.t/2,y=a[1]+u[1]*m+u[0]*side*best.t/2;W.push({x,y,w:best.hi-best.lo,t:Math.round(best.t*100)/100,r:Math.round((((ra/D)%180)+180)%180*100)/100,added:true});n++}
 /* Un trozo de muro de forma rara (dentado, en escalera, macizo): lo que queda adentro de las caras dibujadas y sin muro se rellena con cajas, en el giro del dibujo. */
 {const rest=loose.filter(a=>!used.has(a));if(rest.length){const A=new Map();for(const s of rest){const a=Math.round(((Math.atan2(s[3]-s[1],s[2]-s[0])/D)%90+90)%90)%90;A.set(a,(A.get(a)||0)+len(s))}const r=[...A].sort((a,b)=>b[1]-a[1])[0][0]*D,c=Math.cos(r),e=Math.sin(r),to=(x,y)=>[x*c+y*e,-x*e+y*c],fr=(u,v)=>[u*c-v*e,u*e+v*c];
  const inside=(x,y)=>{let k=0;for(const s of faces){const [x0,y0]=[s[0],s[1]],[x1,y1]=[s[2],s[3]];if((y0>y)!==(y1>y)&&x<x0+(x1-x0)*(y-y0)/(y1-y0))k++}return k%2===1},P=rest.flatMap(s=>[to(s[0],s[1]),to(s[2],s[3])]),U0=Math.min(...P.map(q=>q[0]))-.5,U1=Math.max(...P.map(q=>q[0]))+.5,V0=Math.min(...P.map(q=>q[1]))-.5,V1=Math.max(...P.map(q=>q[1]))+.5,g=.05,nu=Math.ceil((U1-U0)/g),nv=Math.ceil((V1-V0)/g);
  // El relleno por paridad sólo es válido sobre contornos cerrados.
  // Con una sola línea abierta el barrido puede cubrir un ambiente entero.
  const odd=new Set();
  for(const s of faces)for(const i of [0,2]){
   const id=Math.round(s[i]*100)+','+Math.round(s[i+1]*100);
   if(odd.has(id))odd.delete(id);else odd.add(id);
  }
  if(nu*nv<4e5&&(!odd.size||Math.max(U1-U0,V1-V0)<4)){const on=[];for(let j=0;j<nv;j++){const row=[];for(let i=0;i<nu;i++){const [x,y]=fr(U0+(i+.5)*g,V0+(j+.5)*g);row.push(inside(x,y)&&!W.some(w=>inWall(w,x,y,0))&&!O.some(o=>Math.hypot(o.x-x,o.y-y)<o.w/2+.05))}on.push(row)}
   const runs=on.map(row=>{const o=[];let a=-1;row.forEach((v,i)=>{if(v&&a<0)a=i;if((!v||i===row.length-1)&&a>=0){o.push([a,v?i+1:i]);a=-1}});return o}),open=[];const boxes=[];
   for(let j=0;j<=nv;j++){const R=runs[j]||[];for(const b of [...open]){if(!R.some(q=>q[0]===b.a&&q[1]===b.b)){boxes.push({...b,j1:j});open.splice(open.indexOf(b),1)}}for(const q of R)if(!open.some(b=>b.a===q[0]&&b.b===q[1]))open.push({a:q[0],b:q[1],j0:j})}
   for(const b of boxes){const w=(b.b-b.a)*g,h=(b.j1-b.j0)*g;if(Math.min(w,h)<.08||w*h<.02||odd.size&&Math.max(w,h)>.9)continue;const [x,y]=fr(U0+(b.a+b.b)/2*g,V0+(b.j0+b.j1)/2*g),long=w>=h;W.push({x,y,w:long?w:h,t:long?h:w,r:Math.round(((r/D+(long?0:90))%180)*100)/100,added:true,box:true});n++}}}}
 // El muro que no tiene caras dibujadas se saca: esa parte de la planta no es muro.
 for(const d of L.filter(d=>d.k==='extra')){const i=W.indexOf(d.w);if(i>=0&&!d.w.added){const w=d.w;
   // Conservar sólo el soporte de las aberturas documentadas si faltan
   // caras en el resto del tramo. Nunca borrar también las ventanas.
   const supported=(R.frames||[]).filter(f=>Math.abs(Math.sin((f.r-w.r)*D))<.02&&inWall(w,f.x,f.y,.03)&&O.some(o=>o.o==='window'&&Math.hypot(o.x-f.x,o.y-f.y)<.08));
   for(const q of O)if(q.o==='door'&&q.hinge&&Math.abs(Math.sin((q.r-w.r)*D))<.02&&inWall(w,q.x,q.y,.03)&&!W.some(b=>b!==w&&Math.abs(Math.sin((q.r-b.r)*D))<.02&&inWall(b,q.x,q.y,.03)&&b.w>=q.w+.06))supported.push(q);
   W.splice(i,1,...supported.map(f=>({x:f.x,y:f.y,r:f.r,t:w.t,w:f.w+.08,added:true})));n++}}
 // La puerta del arco: la hoja cerrada va por el muro desde la bisagra. Dos hojas que se tocan son una puerta doble, y la ventana que se pisa con la puerta se achica hasta ella.
 const leaves=[];for(const d of L.filter(d=>d.k==='door')){const arc0=(p.arcs||[]).find(a=>a[0]===d.x&&a[1]===d.y),fits=w=>{const ux=Math.cos(w.r*D),uy=Math.sin(w.r*D),m=arc0?arc0[3]:0,dir=Math.cos(m)*ux+Math.sin(m)*uy>=0?1:-1,[u]=local(w,d.x,d.y);return Math.max(Math.abs(u),Math.abs(u+dir*d.r))<=w.w/2+.05};let w=W.find(w=>inWall(w,d.x,d.y,.12)&&fits(w));if(!w){/* La puerta en el hueco entre dos tramos del mismo muro: el hueco se cierra con un dintel, un tramo del mismo muro, y la puerta va en él. */const arc=(p.arcs||[]).find(a=>a[0]===d.x&&a[1]===d.y);let best=null;for(const a of W){const [u,v]=local(a,d.x,d.y);if(Math.abs(v)>a.t/2+.12||Math.abs(u)<a.w/2-.02||Math.abs(u)>a.w/2+.12)continue;const s0=Math.sign(u),e0=s0*a.w/2;for(const b of W){if(b===a||Math.abs(Math.sin((b.r-a.r)*D))>.02||Math.abs(b.t-a.t)>.06)continue;const [ub,vb]=local(a,b.x,b.y);if(Math.abs(vb)>.05)continue;const g0=ub-s0*b.w/2,gap=(g0-e0)*s0;if(gap<d.r*.8||gap>d.r+.25)continue;if(!best||gap<best.gap)best={a,e0,g0,gap}}}if(!best)continue;const {a:A,e0,g0}=best,m=(e0+g0)/2,ux=Math.cos(A.r*D),uy=Math.sin(A.r*D);w={x:A.x+ux*m,y:A.y+uy*m,w:Math.abs(g0-e0),t:A.t,r:A.r,added:true};W.push(w);n++;void arc}const arc=(p.arcs||[]).find(a=>a[0]===d.x&&a[1]===d.y),m=arc?arc[3]:0,ux=Math.cos(w.r*D),uy=Math.sin(w.r*D),dir=Math.cos(m)*ux+Math.sin(m)*uy>=0?1:-1,[u]=local(w,d.x,d.y),a=Math.min(u,u+dir*d.r),b=Math.max(u,u+dir*d.r);if(Math.max(Math.abs(a),Math.abs(b))>w.w/2+.05)continue;const q=leaves.find(q=>q.w===w&&a<=q.b+.06&&b>=q.a-.06);if(q){q.a=Math.min(q.a,a);q.b=Math.max(q.b,b);q.n++}else leaves.push({w,a,b,dir,n:1})}
 for(const q of leaves){const w=q.w,ux=Math.cos(w.r*D),uy=Math.sin(w.r*D),at=(q.a+q.b)/2;for(let i=O.length-1;i>=0;i--){const o=O[i];if(o.o!=='window'||!inWall(w,o.x,o.y,.12))continue;const [c]=local(w,o.x,o.y),lo=c-o.w/2,hi=c+o.w/2;if(hi<=q.a+.02||lo>=q.b-.02)continue;const L1=q.a-lo,L2=hi-q.b;if(Math.max(L1,L2)<.3){O.splice(i,1);continue}const [x0,x1]=L1>=L2?[lo,q.a-.032]:[q.b+.032,hi],m=(x0+x1)/2;O[i]={...o,w:Math.round((x1-x0)*100)/100,x:w.x+ux*m,y:w.y+uy*m,fixed:true}}
  if(w.added&&w.w<q.b-q.a+.065&&w.w>=q.b-q.a-.05){
   const i=W.indexOf(w);
   if(i>=0)W[i]={...w,w:q.b-q.a+.07,x:w.x+ux*at,y:w.y+uy*at};
  }
  // Una hoja indicada sólo por el radio puede incluir el marco. Cuando el
  // tramo es corto mantener las caras del muro y reservar las jambas.
  const fit=!w.added&&w.w<q.b-q.a+.03&&w.w>=q.b-q.a-.05&&Math.abs(at)<.05&&w.w>=.66;
  const width=fit?w.w-.06:Math.round((q.b-q.a)*100)/100,center=fit?0:at;
  O.push({o:'door',w:width,x:w.x+ux*center,y:w.y+uy*center,r:w.r,hinge:q.dir>0?'left':'right',swing:'in',...(q.n>1?{double:true}:{}),added:true});n++}
 // La ventana dibujada: el tramo de muro que ocupan sus líneas.
 for(const d of L.filter(d=>d.k==='window')){
  // Sólo el paño señalado por esta línea. Una búsqueda por radio mezcla
  // ventanas distintas y puede borrar el machón que hay entre ellas.
  const [x,y,X,Y]=d.s;
  const w=W.find(w=>inWall(w,x,y,.08)&&inWall(w,X,Y,.08)&&
   Math.abs((X-x)*Math.sin(w.r*D)-(Y-y)*Math.cos(w.r*D))<.025);
  if(!w)continue;
  const [u]=local(w,x,y),[v]=local(w,X,Y),at=(u+v)/2;
  let lo=Math.max(-w.w/2+.03,Math.min(u,v)),hi=Math.min(w.w/2-.03,Math.max(u,v));
  for(const o of O){
   if(!inWall(w,o.x,o.y,.05)||Math.abs(Math.sin((o.r-w.r)*D))>.025)continue;
   const [c]=local(w,o.x,o.y);
   if(c<at)lo=Math.max(lo,c+o.w/2+.025);
   else hi=Math.min(hi,c-o.w/2-.025);
  }
  if(hi-lo<.3||hi-lo<Math.abs(u-v)-.12||lo>at||hi<at)continue;
  const mid=(lo+hi)/2;
  O.push({o:'window',w:hi-lo,x:w.x+Math.cos(w.r*D)*mid,y:w.y+Math.sin(w.r*D)*mid,r:w.r,added:true});n++;
 }
 // La pieza sin leer se lee con su capa; la pieza que no es de su capa, se lee de nuevo con ella.
 /* Un placar o una mesada en L, dibujados con líneas: cada tramo recto entre dos líneas paralelas, a la profundidad de un mueble, es una pieza. */
 const strips=g=>{const E=g.filter(s=>len(s)>.5),out=[];for(const a of E){const ra=Math.atan2(a[3]-a[1],a[2]-a[0]),u=[Math.cos(ra),Math.sin(ra)],nv=[-u[1],u[0]];let best=null;for(const b of E){if(b===a||Math.abs(Math.sin(ra-Math.atan2(b[3]-b[1],b[2]-b[0])))>.03)continue;const t=(b[0]-a[0])*nv[0]+(b[1]-a[1])*nv[1];if(Math.abs(t)<.35||Math.abs(t)>.8)continue;const pb=[(b[0]-a[0])*u[0]+(b[1]-a[1])*u[1],(b[2]-a[0])*u[0]+(b[3]-a[1])*u[1]].sort((x,y)=>x-y),lo=Math.max(0,pb[0]),hi=Math.min(len(a),pb[1]);if(hi-lo<.4)continue;if(!best||Math.abs(t)<Math.abs(best.t))best={t,lo,hi}}
  if(!best)continue;const m=(best.lo+best.hi)/2,x=a[0]+u[0]*m+nv[0]*best.t/2,y=a[1]+u[1]*m+nv[1]*best.t/2;if(out.some(o=>Math.hypot(o.x-x,o.y-y)<.2))continue;out.push({x,y,w:best.hi-best.lo,d:Math.abs(best.t),r:Math.round((((ra/D)%180)+180)%180*100)/100})}return out};
 for(const d of L.filter(d=>d.k==='piece'&&/^(?:closet|top)$/.test(d.fam))){const S=strips(d.g);if(!S.length)continue;for(const q of S)T.push({o:d.fam==='closet'?'wardrobe':'kitchen',x:q.x,y:q.y,r:q.r,p:d.fam==='closet'?{w:Math.round(q.w*100)/100}:{w:Math.max(.6,Math.round(q.w*100)/100),sink:'none',hob:'none'},ids:[],draw:q,added:true});for(const s of d.g)(R.eaten||(R.eaten=new Set())).add(KEY(s));d.done=true;n++}
 for(const d of L.filter(d=>d.k==='piece'&&!d.done)){const L_=Math.max(d.b[2]-d.b[0],d.b[3]-d.b[1]),S_=Math.min(d.b[2]-d.b[0],d.b[3]-d.b[1]),k=guessOf(L_,S_,d.g[0][4],d.g);if(!k)continue;const w=d.b[2]-d.b[0],h=d.b[3]-d.b[1];T.push({o:k,x:d.x,y:d.y,r:w>=h?0:90,p:k==='kitchen'?{w:Math.max(.6,L_)}:/^(?:wardrobe|basin|desk|tv|shelf)$/.test(k)?{w:L_}:k==='table'?{w:L_,d:S_}:{},ids:[],draw:{x:d.x,y:d.y,w,d:h,r:0},added:true});for(const s of d.g)(R.eaten||(R.eaten=new Set())).add(KEY(s));n++}
 for(const d of L.filter(d=>d.k==='kind')){const S=p.segs.filter(s=>d.t.ids.includes(s[5])&&famOf(s[4]||'')===d.fam),b=bounds(S),L_=Math.max(b[2]-b[0],b[3]-b[1]),S_=Math.min(b[2]-b[0],b[3]-b[1]),k=guessOf(L_,S_,S[0][4],S);const i=T.indexOf(d.t);if(i<0)continue;if(k&&OK[d.fam].test(k)){T[i]={...d.t,o:k,p:k==='kitchen'?{w:Math.max(.6,L_)}:/^(?:wardrobe|basin|desk|tv|shelf)$/.test(k)?{w:L_}:{},fixed:true};n++}}
 return n?{...R,walls:W,openings:O,things:T}:null}
/** Compara, corrige y vuelve a comparar, en bucle hasta que no quede diferencia o ya nada mejore (tope de 8 pasadas).
    Cuando faltan muros, también vuelve a leer la planta de otra manera: con muros más gruesos (hasta 90 cm), con los tramos cortos unidos o con todas las líneas, y sigue con la lectura que deja menos diferencias. */
export function fix(p,R,rounds=4,accept=()=>true){if(!R||R.levels)return {R,left:[],passes:0};let L=compare(p,R),passes=0;const tried=new Set();
 for(let i=0;i<rounds&&L.length;i++){let N=null;if(L.some(d=>d.k==='wall'||d.k==='nowalls'))for(const o of [{hi:.9},{coarse:true,hi:.9},{all:true,hi:.9}]){const k=JSON.stringify(o);if(tried.has(k)||o.all&&p.segs.filter(s=>WALL.test(s[4])).length>7)continue;tried.add(k);let B;try{B=complete(p,review(p,raiseOf(p,o)))}catch{continue}if(!B.walls.length)continue;const M=compare(p,B);if(weight(M)<weight(L)&&accept(R,B)){N=B;break}}
  if(!N)N=amend(p,{...R,eaten:new Set(R.eaten||[])},L.map(q=>({...q})));if(!N||!accept(R,N))break;const M=compare(p,N);passes++;if(weight(M)>=weight(L))break;R=N;L=M}
 if(R.review)R.review={...R.review,issues:[...R.review.issues.filter(i=>i.k!=='window'&&i.k!=='windowConflict'),...L.filter(d=>d.k==='frame').map(d=>d.issue)]};
 R.verify={left:L.length,passes,by:L.reduce((m,d)=>(m[d.k]=(m[d.k]||0)+1,m),{})};return {R,left:L,passes}}
