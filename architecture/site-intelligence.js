/* Site Intelligence foundation. Coordinates in metres, simple straight-edged parcels.
 * Conservative rectangular footprint search. No inferred zoning, setbacks or room layout. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BlacklineSiteIntelligence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const EPS=1e-8;
 const same=(a,b)=>Math.abs(a[0]-b[0])<=EPS&&Math.abs(a[1]-b[1])<=EPS;
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const on=(a,b,p)=>Math.abs(cross(a,b,p))<=EPS&&p[0]>=Math.min(a[0],b[0])-EPS&&p[0]<=Math.max(a[0],b[0])+EPS&&p[1]>=Math.min(a[1],b[1])-EPS&&p[1]<=Math.max(a[1],b[1])+EPS;
 function intersects(a,b,c,d){
  const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),z=cross(c,d,b);
  return ((u>EPS&&v<-EPS||u<-EPS&&v>EPS)&&(w>EPS&&z<-EPS||w<-EPS&&z>EPS))||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
 }
 function parcel(vertices){
  if(!Array.isArray(vertices)||vertices.length<3||vertices.length>257)throw Error('Parcela: se requieren entre 3 y 256 vértices.');
  const pts=vertices.map(p=>{if(!Array.isArray(p)||p.length!==2||!p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6))throw Error('Coordenadas inválidas o fuera del rango admitido (m).');return [...p]});
  if(same(pts[0],pts.at(-1)))pts.pop();
  if(pts.length<3||pts.length>256)throw Error('Parcela inválida.');
  const n=pts.length;
  for(let i=0;i<n;i++){
   const a=pts[i],b=pts[(i+1)%n],c=pts[(i+2)%n];
   if(same(a,b)||on(a,b,c)||on(b,c,a))throw Error('Arista degenerada o superpuesta.');
   for(let j=i+1;j<n;j++)if(j!==i+1&&!(i===0&&j===n-1)&&intersects(a,b,pts[j],pts[(j+1)%n]))throw Error('El perímetro se autointerseca.');
  }
  let area=0;for(let i=0;i<n;i++)area+=cross(pts[0],pts[i],pts[(i+1)%n]);area=Math.abs(area)/2;
  if(!(area>EPS))throw Error('Parcela sin superficie.');
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  return {vertices:pts,area,bounds:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]};
 }
 function contains(pts,p){
  let inside=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
   const a=pts[j],b=pts[i];if(on(a,b,p))return true;
   if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }return inside;
 }
 // A rectangle is strictly inside if all corners are inside and no parcel edge touches it.
 // Rejecting boundary contact intentionally avoids ambiguous tolerance and concave notches.
 function fits(pts,x,y,w,h){
  const q=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  if(!q.every(p=>contains(pts,p)))return false;
  for(let i=0;i<pts.length;i++){
   const a=pts[i],b=pts[(i+1)%pts.length];
   if(a[0]>x&&a[0]<x+w&&a[1]>y&&a[1]<y+h)return false;
   for(let j=0;j<4;j++)if(intersects(a,b,q[j],q[(j+1)%4]))return false;
  }return true;
 }
 function findFootprints(vertices,width,depth,options={}){
  const site=parcel(vertices);
  if(![width,depth].every(v=>Number.isFinite(v)&&v>EPS&&v<=2e6))throw Error('Dimensiones de implantación inválidas.');
  const steps=options.steps??24,limit=options.limit??3;
  if(!Number.isInteger(steps)||steps<2||steps>48||!Number.isInteger(limit)||limit<1||limit>10)throw Error('Parámetros de búsqueda inválidos.');
  const [x0,y0,x1,y1]=site.bounds,found=[];
  for(const [w,h,rotation] of [[width,depth,0],...(Math.abs(width-depth)>EPS?[[depth,width,90]]:[])]){
   if(w>=x1-x0||h>=y1-y0)continue;
   for(let i=0;i<steps;i++)for(let j=0;j<steps;j++){
    const x=x0+(x1-x0-w)*(i+.5)/steps,y=y0+(y1-y0-h)*(j+.5)/steps;
    if(fits(site.vertices,x,y,w,h))found.push({x,y,width:w,depth:h,rotation,area:w*h});
   }
  }
  // Prefer centred placement solely as a neutral deterministic initial heuristic.
  found.sort((a,b)=>Math.hypot(a.x+a.width/2-(x0+x1)/2,a.y+a.depth/2-(y0+y1)/2)-Math.hypot(b.x+b.width/2-(x0+x1)/2,b.y+b.depth/2-(y0+y1)/2));
  return {site,candidates:found.slice(0,limit),status:found.length?'candidate-found':'no-candidate-found',limitations:['Rectangular footprints only; 0/90 degrees; sampled search, not proof of infeasibility.','No building setbacks, access, room layout, or regulatory compliance inferred. Supply a verified buildable envelope.']};
 }
 return Object.freeze({parcel,findFootprints});
});
