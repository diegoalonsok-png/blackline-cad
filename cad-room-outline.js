/* CAD2D3D · contorno interior de un ambiente con puertas (24 dic 2026).
   HATCH y BOUNDARY piden un contorno cerrado y un local con puerta no lo es. houseAnalysis ya cierra los vanos:
   acá se sigue el borde del ambiente y se lo lleva a las caras reales de los muros. Todo en metros. */
(function(root){
'use strict';
function trace(at,label,box,cell){
 // borde exterior de la mancha, con el ambiente siempre a la izquierda
 const nx=Math.round((box.x1-box.x0)/cell),ny=Math.round((box.y1-box.y0)/cell),on=(i,j)=>i>=0&&j>=0&&i<nx&&j<ny&&at(box.x0+(i+.5)*cell,box.y0+(j+.5)*cell)===label;
 let si=-1;for(let i=0;i<nx;i++)if(on(i,0)){si=i;break}
 if(si<0)return null;
 const D=[[1,0],[0,1],[-1,0],[0,-1]],left=[[0,0],[-1,0],[-1,-1],[0,-1]],right=[[0,-1],[0,0],[-1,0],[-1,-1]];
 let x=si,y=0,d=0;const out=[[si,0]],max=8*(nx+ny)*40;
 for(let n=0;n<max;n++){
  const L=on(x+left[d][0],y+left[d][1]),R=on(x+right[d][0],y+right[d][1]);
  if(R)d=(d+3)%4,out.push([x,y]);else if(!L)d=(d+1)%4,out.push([x,y]);
  x+=D[d][0];y+=D[d][1];
  if(x===si&&y===0&&n>2)break;
 }
 return out.map(q=>[box.x0+q[0]*cell,box.y0+q[1]*cell]);
}
function simplify(p,tol){
 // Douglas-Peucker sobre el lazo, partido por sus dos puntos más alejados
 const far=(a,L)=>L.reduce((m,q,i)=>{const e=Math.hypot(q[0]-a[0],q[1]-a[1]);return e>m[0]?[e,i]:m},[-1,0])[1],a=far(p[0],p),r=p.slice(a).concat(p.slice(0,a)),b=far(r[0],r);
 const dp=L=>{if(L.length<3)return L;const [s,e]=[L[0],L.at(-1)],l=Math.hypot(e[0]-s[0],e[1]-s[1])||1e-9;let m=0,k=0;for(let i=1;i<L.length-1;i++){const h=Math.abs((L[i][0]-s[0])*(e[1]-s[1])-(L[i][1]-s[1])*(e[0]-s[0]))/l;if(h>m){m=h;k=i}}return m<=tol?[s,e]:dp(L.slice(0,k+1)).slice(0,-1).concat(dp(L.slice(k)))};
 return dp(r.slice(0,b+1)).slice(0,-1).concat(dp(r.slice(b).concat([r[0]])).slice(0,-1));
}
function snap(p,walls,tol){
 const n=p.length,E=p.map((a,i)=>{const b=p[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uy=(b[1]-a[1])/l,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;let best=null;
  if(l>tol*2)for(const [x0,y0,x1,y1] of walls){const w=Math.hypot(x1-x0,y1-y0);if(w<tol*2)continue;const vx=(x1-x0)/w,vy=(y1-y0)/w;if(Math.abs(ux*vy-uy*vx)>Math.max(.02,Math.min(.12,tol/l)))continue;const h=Math.abs((mx-x0)*vy-(my-y0)*vx);if(h>tol)continue;const s=(a[0]-x0)*vx+(a[1]-y0)*vy,t=(b[0]-x0)*vx+(b[1]-y0)*vy,o=Math.min(w,Math.max(s,t))-Math.max(0,Math.min(s,t));if(o<=tol)continue;const v=h-Math.min(o/l,1)*tol*.3;if(!best||v<best.v)best={v,x:x0,y:y0,ux:vx,uy:vy}}
  return best||{x:mx,y:my,ux,uy,free:l}});
 // tramos seguidos sobre la misma recta son uno solo
 const same=(a,b)=>Math.abs(a.ux*b.uy-a.uy*b.ux)<1e-3&&Math.abs((b.x-a.x)*a.uy-(b.y-a.y)*a.ux)<1e-3,K=[];
 E.forEach((e,i)=>{const last=K.at(-1);if(last&&same(last.e,e))last.b=i;else K.push({e,a:i,b:i})});
 while(K.length>1&&same(K[0].e,K.at(-1).e)){K[0].a=K.at(-1).a;K.pop()}
 // un chaflán de una o dos celdas es la grilla, no la esquina
 for(let i=0;i<K.length&&K.length>3;i++){const k=K[i],h=K[(i-1+K.length)%K.length].e,e=K[(i+1)%K.length].e;if(k.e.free<tol*2&&!h.free&&!e.free&&Math.abs(h.ux*e.uy-h.uy*e.ux)>.05){K.splice(i,1);i=-1}}
 return K.map((k,i)=>{const h=K[(i-1+K.length)%K.length].e,e=k.e,den=h.ux*e.uy-h.uy*e.ux,c=p[k.a];if(Math.abs(den)<.05)return c;const t=((e.x-h.x)*e.uy-(e.y-h.y)*e.ux)/den,q=[h.x+h.ux*t,h.y+h.uy*t];return Math.hypot(q[0]-c[0],q[1]-c[1])<tol*3?q:c});
}
/** a = houseAnalysis; x, y en metros. Devuelve {pts:[[x,y]…], doors} o null. */
function outline(a,x,y){
 const room=a?.byLabel?.[a.at(x,y)];if(!room)return null;
 const raw=trace(a.at,room.label,room.box,a.cell);if(!raw||raw.length<4)return null;
 const pts=snap(simplify(raw,a.cell*1.3),a.segs,a.cell*2.6);
 return pts.length>2?{pts,doors:room.openings.some(t=>t[0]==='P')}:null;
}
root.BlacklineRoomOutline={outline};if(typeof module==='object'&&module.exports)module.exports=root.BlacklineRoomOutline;
})(typeof window==='object'?window:globalThis);
