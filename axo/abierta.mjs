/* Blackline Axo · casa abierta (25 dic 2026): se apagan solas las paredes exteriores que tapan, las del lado de la cámara, y queda su huella
   en el piso; los muros que siguen en pie llevan el corte lleno. Al girar la vista cambian las que se apagan. */
import {BLACK} from './colors.mjs';
import {trimFloorFinishes} from './stair-openings.mjs?v=1';
const R=Math.PI/180,axis=p=>{const a=((p.rot||0)+(p.along==='y'?90:0))*R;return [Math.cos(a),Math.sin(a)]};
/** Muros exteriores con su normal hacia afuera, por piso. */
export function outer(parts){const W=parts.filter(p=>p.t==='wall'&&p.len>.05),S=W.map(p=>{const u=axis(p);return {p,u,n:[-u[1],u[0]],a:[p.x-u[0]*p.len/2,p.y-u[1]*p.len/2],b:[p.x+u[0]*p.len/2,p.y+u[1]*p.len/2]}});
 const hit=(q,o,d)=>S.some(s=>{if(s===o||Math.abs(s.p.z-o.p.z)>1)return false;const e=[s.b[0]-s.a[0],s.b[1]-s.a[1]],k=d[0]*e[1]-d[1]*e[0];if(Math.abs(k)<1e-9)return false;const w=[s.a[0]-q[0],s.a[1]-q[1]],t=(w[0]*e[1]-w[1]*e[0])/k,v=(w[0]*d[1]-w[1]*d[0])/k,m=.12/Math.hypot(...e);return t>0&&v>-m&&v<1+m});
 // Un punto está adentro si para los dos costados y hacia el fondo encuentra muro.
 const inside=(s,k)=>{let n=0;const T=[-.38,-.13,.13,.38];for(const t of T){const q=[s.p.x+s.u[0]*s.p.len*t+s.n[0]*k*(s.p.th/2+.3),s.p.y+s.u[1]*s.p.len*t+s.n[1]*k*(s.p.th/2+.3)],o=[s.n[0]*k,s.n[1]*k];if(hit(q,s,s.u)&&hit(q,s,[-s.u[0],-s.u[1]])&&hit(q,s,o))n++}return n>1};
 return S.flatMap(s=>{const a=inside(s,1),b=inside(s,-1);return a===b?[]:[{p:s.p,n:a?[-s.n[0],-s.n[1]]:s.n}]})}
const facing=(n,az)=>n[0]*Math.sin(az*R)-n[1]*Math.cos(az*R)>.12;
const memo=new WeakMap(),rim=parts=>{if(!memo.has(parts))memo.set(parts,outer(parts));return memo.get(parts)};
/** Cuáles se apagan desde ese giro: sirve para saber si hay que volver a armar. */
/* Mirando casi desde arriba ninguna pared tapa: quedan todas, con su corte lleno. */
export const ABOVE=70;
export const openKey=(model,az,el=30)=>el>ABOVE?'top':rim(model.parts).map(o=>facing(o.n,az)?1:0).join('');
/** El modelo visto por dentro desde az. */
export function openHouse(model,az,rooms=null,el=30){const off=new Set(el>ABOVE?[]:rim(model.parts).filter(o=>facing(o.n,az)).map(o=>o.p));if(!off.size&&!(el>ABOVE&&model.parts.some(p=>p.t==='wall')))return model;
 const W=model.parts.filter(p=>p.t==='wall'),top=Math.max(...W.map(p=>p.z+p.h)),base=Math.min(...W.map(p=>p.z)),out=[],d=[Math.sin(az*R),-Math.cos(az*R)],E=.012,cap=(p,x,y,z,w,t,h)=>out.push({t:'box',x,y,z,w,d:t,h,c:BLACK,rot:(p.rot||0)+(p.along==='y'?90:0),f:p.f||0,k:'wall',cut:1});
 const offWalls=model.spec?.roomFinishes?.length?new Set([...off].map(p=>p.g)):null;for(const p of model.parts){if(p.roomFinish&&p.hostWall&&offWalls?.has(p.hostWall))continue;if(p.k==='roof'||p.lay==='roofs'||p.l==='roofs'||p.t!=='wall'&&p.k==='slab'&&(p.z??0)>=top-.25)continue;if(p.t!=='wall'){out.push(p);continue}
  const u=axis(p);if(off.has(p)){cap(p,p.x,p.y,p.z,p.len+p.th*0,p.th,.1);continue}
  out.push(p);cap(p,p.x,p.y,p.z+p.h,p.len,p.th,E);
  // La punta que quedó a la vista al apagar la pared vecina también va llena.
  for(const s of [-1,1]){if((u[0]*d[0]+u[1]*d[1])*s<.12)continue;const x=p.x+u[0]*s*p.len/2,y=p.y+u[1]*s*p.len/2;for(const q of off){if(Math.abs(q.z-p.z)>1)continue;const v=axis(q),dx=x-q.x,dy=y-q.y;if(Math.abs(dx*v[0]+dy*v[1])<q.len/2+p.th&&Math.abs(-dx*v[1]+dy*v[0])<q.th/2+.12){cap(p,x+u[0]*s*E/2,y+u[1]*s*E/2,p.z,E,p.th,p.h+E);break}}}}
  out.push(...trimFloorFinishes(floors(model.parts,rooms),model.stairOpenings,model.parts,model.bounds?.min?.[2]));return {...model,parts:out,base}}
/** Qué es cada ambiente, para su piso y su luz. levels: los niveles de la ficha de la casa. */
const KIND=[['garage',/garage|cochera/i],['bed',/bedroom|dormitorio/i],['bath',/bath|ba[nñ]o|toilet/i],['living',/living|estar|dining|comedor/i],['kitchen',/kitchen|cocina/i],['study',/study|estudio/i],['hall',/hall|paso|stairs|escalera/i]];
export const kindOf=r=>KIND.find(k=>k[1].test(r.name?.en+' '+r.name?.es))?.[0]||'';
export const roomsOf=levels=>(levels||[]).flatMap(l=>(l.rooms||[]).filter(r=>r.spans?.length).map(r=>({z:l.z,h:l.h||2.6,k:kindOf(r),area:r.area,spans:r.spans})));
/** Pisos: una lámina fina adentro del contorno de cada nivel y, encima, la de cada ambiente con su terminación. */
const plates=new WeakMap();
function floors(parts,rooms){if(!plates.has(parts)){const out=[],W=parts.filter(p=>p.t==='wall'&&p.len>.3&&p.h>1),Z=[];for(const p of W)if(!Z.some(z=>Math.abs(z-p.z)<1))Z.push(p.z);
  for(const z of Z){const L=W.filter(p=>Math.abs(p.z-z)<1).map(p=>{const u=axis(p),h=p.len/2+p.th/2;return {a:[p.x-u[0]*h,p.y-u[1]*h],b:[p.x+u[0]*h,p.y+u[1]*h]}}),cut=i=>{const v=[...new Set(L.flatMap(l=>[l.a[i],l.b[i]]).map(n=>Math.round(n*50)/50))].sort((a,b)=>a-b);return v.filter((n,i)=>!i||n-v[i-1]>.03)},X=cut(0),Y=cut(1);if(X.length*Y.length>14000)continue;
   const hit=(q,d)=>L.some(s=>{const e=[s.b[0]-s.a[0],s.b[1]-s.a[1]],k=d[0]*e[1]-d[1]*e[0];if(Math.abs(k)<1e-9)return false;const w=[s.a[0]-q[0],s.a[1]-q[1]],t=(w[0]*e[1]-w[1]*e[0])/k,v=(w[0]*d[1]-w[1]*d[0])/k;return t>=0&&v>=0&&v<=1});
   for(let j=1;j<Y.length;j++){let x0=null;for(let i=1;i<=X.length;i++){const on=i<X.length&&[[1,0],[-1,0],[0,1],[0,-1]].every(d=>hit([(X[i-1]+X[i])/2,(Y[j-1]+Y[j])/2],d));if(on&&x0===null)x0=X[i-1];else if(!on&&x0!==null){const x1=X[i-1];out.push({t:'box',x:(x0+x1)/2,y:(Y[j-1]+Y[j])/2,z:z+.002,w:x1-x0,d:Y[j]-Y[j-1],h:.003,c:0,k:'slab',f:0});x0=null}}}}plates.set(parts,out)}
 return [...plates.get(parts),...(rooms||[]).flatMap(r=>r.spans.map(s=>({t:'box',x:(s.x0+s.x1)/2,y:(s.y0+s.y1)/2,z:r.z+.004,w:s.x1-s.x0,d:s.y1-s.y0,h:.004,c:0,k:'slab',f:0,room:r.k})))]}
/** La casa entera y tapada: lo que frena al sol. Donde no hay techo se cierra con una tapa a la altura de los muros. */
export function closedHouse(model,{objects=false}={}){const W=model.parts.filter(p=>p.t==='wall'),top=Math.max(...W.map(p=>p.z+p.h)),low=new Map();for(const p of floors(model.parts,null)){const h=Math.max(0,...W.filter(w=>Math.abs(w.z-(p.z-.002))<1).map(w=>w.z+w.h));low.set(p,h||top)}
 return {...model,parts:[...model.parts.filter(p=>objects||p.stylesCurtain||!['furniture','plant','tree','person'].includes(p.k)),...trimFloorFinishes([...low].map(([p,z])=>({...p,z:z-.02,h:.06,w:p.w+.02,d:p.d+.02})),model.stairOpenings)]}}
/** Desde dónde conviene que entre el sol: la pared de afuera con más vidrio, un poco de costado. Grados de giro, como la cámara. */
export function sunSide(model){let best=null;for(const o of rim(model.parts)){const a=(o.p.openings||[]).filter(q=>!q.door&&!q.void).reduce((n,q)=>n+q.w*q.h,0);if(a>(best?.a||0))best={a,n:o.n}}if(!best)return 40;return Math.round((Math.atan2(best.n[0],-best.n[1])/R+28+360)%360)}
/** El rayo de ese giro, a 32° de altura: entra hondo y se ve en el piso. */
export const sunRay=(az,alt=32)=>[Math.sin(az*R)*Math.cos(alt*R),-Math.cos(az*R)*Math.cos(alt*R),Math.sin(alt*R)];
/** Una luz por ambiente, colgada en el medio; las piezas de luz que ya tenga el modelo también alumbran su lugar. */
export function lampsOf(rooms){return (rooms||[]).filter(r=>r.area>.6).sort((a,b)=>b.area-a.area).flatMap(r=>{const x0=Math.min(...r.spans.map(s=>s.x0)),x1=Math.max(...r.spans.map(s=>s.x1)),y0=Math.min(...r.spans.map(s=>s.y0)),y1=Math.max(...r.spans.map(s=>s.y1)),w=x1-x0,d=y1-y0,b=[x0-.05,y0-.05,x1+.05,y1+.05],n=Math.max(w,d)>5.5?2:1,z=r.z+Math.min(r.h-.35,2.3);return Array.from({length:n},(_,i)=>{const t=(i+.5)/n;return {x:x0+w*(w>=d?t:.5),y:y0+d*(w>=d?.5:t),z,p:r.area<7?1.05:1.25,b}})}).slice(0,16)}
