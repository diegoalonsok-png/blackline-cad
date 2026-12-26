/* Blackline Axo · casa abierta (25 dic 2026): se apagan solas las paredes exteriores que tapan, las del lado de la cámara, y queda su huella
   en el piso; los muros que siguen en pie llevan el corte lleno. Al girar la vista cambian las que se apagan. */
import {BLACK} from './colors.mjs';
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
export const openKey=(model,az)=>rim(model.parts).map(o=>facing(o.n,az)?1:0).join('');
/** El modelo visto por dentro desde az. */
export function openHouse(model,az){const off=new Set(rim(model.parts).filter(o=>facing(o.n,az)).map(o=>o.p));if(!off.size)return model;
 const W=model.parts.filter(p=>p.t==='wall'),top=Math.max(...W.map(p=>p.z+p.h)),base=Math.min(...W.map(p=>p.z)),out=[],d=[Math.sin(az*R),-Math.cos(az*R)],E=.012,cap=(p,x,y,z,w,t,h)=>out.push({t:'box',x,y,z,w,d:t,h,c:BLACK,rot:(p.rot||0)+(p.along==='y'?90:0),f:p.f||0,k:'wall',cut:1});
 for(const p of model.parts){if(p.k==='roof'||p.lay==='roofs'||p.l==='roofs'||p.t!=='wall'&&p.k==='slab'&&(p.z??0)>=top-.25)continue;if(p.t!=='wall'){out.push(p);continue}
  const u=axis(p);if(off.has(p)){cap(p,p.x,p.y,p.z,p.len+p.th*0,p.th,.1);continue}
  out.push(p);cap(p,p.x,p.y,p.z+p.h,p.len,p.th,E);
  // La punta que quedó a la vista al apagar la pared vecina también va llena.
  for(const s of [-1,1]){if((u[0]*d[0]+u[1]*d[1])*s<.12)continue;const x=p.x+u[0]*s*p.len/2,y=p.y+u[1]*s*p.len/2;for(const q of off){if(Math.abs(q.z-p.z)>1)continue;const v=axis(q),dx=x-q.x,dy=y-q.y;if(Math.abs(dx*v[0]+dy*v[1])<q.len/2+p.th&&Math.abs(-dx*v[1]+dy*v[0])<q.th/2+.12){cap(p,x+u[0]*s*E/2,y+u[1]*s*E/2,p.z,E,p.th,p.h+E);break}}}}
 return {...model,parts:out,base}}
