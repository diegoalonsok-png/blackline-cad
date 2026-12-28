/* Usar el muro analítico todavía cuando la malla sea muy grande o el
   rayo choque primero contra el dintel. Umbral del puntero en píxeles CSS. */
import {hostOf} from './pieces.mjs';
import {layerOf,openingLayer} from './colors.mjs';
const rad=Math.PI/180;
const rot=w=>(w.rot||0)+(w.along==='y'?90:0);
const where=(w,u,v=0)=>{const a=rot(w)*rad;return [w.x+u*Math.cos(a)-v*Math.sin(a),w.y+u*Math.sin(a)+v*Math.cos(a),w.z]};
const off=(spec,q)=>spec.lock?.includes(q)||spec.hide?.includes(q);
const visible=(spec,w)=>w.t==='wall'&&!spec.hide?.includes(layerOf(w));
export function vertex(parts,spec,screen,x,y,lift=0,z,limit=11){
 let best;
 for(const w of parts){
  if(!visible(spec,w)||z!==undefined&&Math.abs(z-w.z)>.05)continue;
  for(const u of [-w.len/2,w.len/2,0])for(const v of [0,-w.th/2,w.th/2]){
   const p=where(w,u,v);
   for(const h of [0,w.h]){
    const s=screen(p[0],p[1],p[2]+h+(w.f||0)*lift);
    if(!s)continue;
    const dist=Math.hypot(s[0]-x,s[1]-y),score=dist+(u===0?2:0)+(v?.45:0);
    if(dist<=limit&&(!best||score<best.score||score===best.score&&p[2]>best.p[2]))best={p,s,score,snap:u===0?'mid':'end'};
   }
  }
 }
 return best;
}
export function fits(parts,spec,w,u,e){
 const {p,o}=e,door=o==='door';
 if(!visible(spec,w)||off(spec,layerOf(w))||off(spec,'openings')||off(spec,openingLayer({door,st:p.st})))return;
 if(p.h+(p.sill||0)>w.h+.001)return;
 const at=Math.max(-w.len/2,Math.min(w.len/2,u)),pt=where(w,at*.999999);
 const h=hostOf([w],...pt,p.w,p.h,.02);
 if(!h)return;
 // Verificar la misma resolución que usará el modelo final, también en esquinas.
 if(hostOf(parts,h.x,h.y,w.z,p.w,p.h)?.wall!==w)return;
 return {x:h.x,y:h.y,z:w.z,r:h.rot,f:w.f||0};
}
export function snapOpening(parts,spec,e,{x,y,screen,lift=0,hit,limit=12}){
 let best;
 for(const w of parts){
  if(!visible(spec,w))continue;
  const a=rot(w)*rad,c=Math.cos(a),s=Math.sin(a),up=(w.f||0)*lift;
  const take=(score,u,h)=>{
   if(best&&score>=best.score) return;
   const b=fits(parts,spec,w,u,e);if(!b)return;
   best={score,p:[b.x,b.y,b.z],s:screen(b.x,b.y,b.z+up+h),r:b.r,snap:'mid'};
  };
  if(hit?.p){
   const [X,Y,Z]=hit.p,dx=X-w.x,dy=Y-w.y,u=dx*c+dy*s,v=Math.abs(dy*c-dx*s);
   if(v<=w.th/2+.025&&Math.abs(u)<=w.len/2+.025&&Z>=w.z-.01&&Z<=w.z+w.h+.01)take(v-1,u,Z-w.z);
  }
  for(const h of [w.h,0]){
   const xy=u=>{const p=where(w,u);return screen(p[0],p[1],p[2]+up+h)};
   const A=xy(-w.len/2),B=xy(w.len/2);if(!A||!B)continue;
   const dx=B[0]-A[0],dy=B[1]-A[1],v=dx*dx+dy*dy;if(v<1)continue;
   const t=Math.max(0,Math.min(1,((x-A[0])*dx+(y-A[1])*dy)/v)),d=Math.hypot(x-A[0]-dx*t,y-A[1]-dy*t);
   if(d<=limit)take(d,(t-.5)*w.len,h);
  }
 }
 return best;
}
