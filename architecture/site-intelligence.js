/* Site Intelligence foundation. Coordinates in metres, simple straight-edged parcels.
 * Conservative rectangular and polygonal footprint search. No inferred zoning, setbacks or room layout. */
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
   if(steps%2===0){
    const x=x0+(x1-x0-w)/2,y=y0+(y1-y0-h)/2;
    if(fits(site.vertices,x,y,w,h))found.push({x,y,width:w,depth:h,rotation,area:w*h});
   }
   for(let i=0;i<steps;i++)for(let j=0;j<steps;j++){
    const x=x0+(x1-x0-w)*(i+.5)/steps,y=y0+(y1-y0-h)*(j+.5)/steps;
    if(fits(site.vertices,x,y,w,h))found.push({x,y,width:w,depth:h,rotation,area:w*h});
   }
  }
  // Prefer centred placement solely as a neutral deterministic initial heuristic.
  found.sort((a,b)=>Math.hypot(a.x+a.width/2-(x0+x1)/2,a.y+a.depth/2-(y0+y1)/2)-Math.hypot(b.x+b.width/2-(x0+x1)/2,b.y+b.depth/2-(y0+y1)/2));
  return {site,candidates:found.slice(0,limit),status:found.length?'candidate-found':'no-candidate-found',limitations:['Rectangular footprints only; 0/90 degrees; sampled search, not proof of infeasibility.','No building setbacks, access, room layout, or regulatory compliance inferred. Supply a verified buildable envelope.']};
 }
 // General simple polygon containment, including concave parcel notches.
 function fitsOutline(site,outline){
  if(!outline.every(p=>contains(site,p)))return false;
  for(let i=0;i<site.length;i++)for(let j=0;j<outline.length;j++)
   if(intersects(site[i],site[(i+1)%site.length],outline[j],outline[(j+1)%outline.length]))return false;
  return true;
 }
 const SHAPES={
  rectangle:[[0,0],[1,0],[1,1],[0,1]],
  trapezoid:[[0,0],[1,0],[.8,1],[.15,1]],
  L:[[0,0],[1,0],[1,.42],[.42,.42],[.42,1],[0,1]],
  T:[[0,0],[1,0],[1,.4],[.7,.4],[.7,1],[.3,1],[.3,.4],[0,.4]],
  U:[[0,0],[1,0],[1,1],[.7,1],[.7,.4],[.3,.4],[.3,1],[0,1]]
 };
 // Place an existing arbitrary straight-edged footprint without scaling or deformation.
 function findOutlinePlacements(vertices,outline,options={}){
  const site=parcel(vertices),shape=parcel(outline),steps=options.steps??12,limit=options.limit??3;
  if(!Number.isInteger(steps)||steps<2||steps>24||!Number.isInteger(limit)||limit<1||limit>10)throw Error('Parámetros de búsqueda inválidos.');
  // Bound total edge-pair work before searching.
  if(site.vertices.length*shape.vertices.length*steps*steps*4>12000000)throw Error('Contornos demasiado complejos para esta búsqueda; reducir muestreo.');
  const [x0,y0,x1,y1]=site.bounds,found=[];
  const [sx,sy]=shape.bounds;
  for(let turn=0;turn<4;turn++){
   const rotated=shape.vertices.map(([x,y])=>{x-=sx;y-=sy;return [[x,y],[-y,x],[-x,-y],[y,-x]][turn]});
   const xs=rotated.map(p=>p[0]),ys=rotated.map(p=>p[1]),mx=Math.min(...xs),my=Math.min(...ys),w=Math.max(...xs)-mx,h=Math.max(...ys)-my;
   if(w>=x1-x0||h>=y1-y0)continue;
   if(steps%2===0){
    const x=x0+(x1-x0-w)/2,y=y0+(y1-y0-h)/2;
    const points=rotated.map(p=>[p[0]-mx+x,p[1]-my+y]);
    if(fitsOutline(site.vertices,points))found.push({x,y,width:w,depth:h,rotation:turn*90,area:shape.area,outline:points});
   }
   for(let i=0;i<steps;i++)for(let j=0;j<steps;j++){
    const x=x0+(x1-x0-w)*(i+.5)/steps,y=y0+(y1-y0-h)*(j+.5)/steps;
    const points=rotated.map(p=>[p[0]-mx+x,p[1]-my+y]);
    if(fitsOutline(site.vertices,points))found.push({x,y,width:w,depth:h,rotation:turn*90,area:shape.area,outline:points});
   }
  }
  found.sort((a,b)=>Math.hypot(a.x+a.width/2-(x0+x1)/2,a.y+a.depth/2-(y0+y1)/2)-Math.hypot(b.x+b.width/2-(x0+x1)/2,b.y+b.depth/2-(y0+y1)/2));
  const candidates=[];const seen=new Set();
  for(const c of found){
   const key=c.outline.map(p=>p.map(v=>v.toFixed(7)).join(',')).sort().join(';');
   if(seen.has(key))continue;seen.add(key);candidates.push(c);if(candidates.length===limit)break;
  }
  return {site,candidates,status:candidates.length?'candidate-found':'no-candidate-found',limitations:['Straight edges, no interior holes; quarter-turn orientations and sampled search only.','Supply a verified buildable envelope; no room layout, access or legal compliance inferred.']};
 }
 function findShapeFootprints(vertices,targetArea,options={}){
  if(!Number.isFinite(targetArea)||targetArea<1||targetArea>1e6)throw Error('Superficie objetivo inválida (m²).');
  const families=options.families??Object.keys(SHAPES),aspect=options.aspect??1.3;
  if(!Array.isArray(families)||!families.length||families.length>5||new Set(families).size!==families.length||!families.every(k=>Object.prototype.hasOwnProperty.call(SHAPES,k))||!Number.isFinite(aspect)||aspect<.25||aspect>4)throw Error('Tipologías o proporción inválidas.');
  return families.map(family=>{
   const pts=SHAPES[family].map(([x,y])=>[x*aspect,y]),k=Math.sqrt(targetArea/parcel(pts).area);
   const result=findOutlinePlacements(vertices,pts.map(([x,y])=>[x*k,y*k]),options);
   return {family,...result};
  });
 }
 // Convert an explicitly selected CAD polyline from drawing units to metres.
 function parcelFromCad(entity,mmPerUnit){
  if(!entity||entity.type!=='polyline'||entity.closed!==true||!Array.isArray(entity.pts))throw Error('Seleccioná una polilínea cerrada.');
  if(!Number.isFinite(mmPerUnit)||mmPerUnit<=0)throw Error('Unidades de dibujo inválidas.');
  if(entity.splineFit||entity.bulge||entity.bulges&&(!Array.isArray(entity.bulges)||entity.bulges.some(v=>v!==0))||entity.pts.some(p=>p?.bulge||p?.z))throw Error('Solo se admiten contornos rectos y planos.');
  if(entity.pts.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||(p.z!==undefined&&!Number.isFinite(p.z))||(p.bulge!==undefined&&!Number.isFinite(p.bulge))))throw Error('Coordenadas CAD inválidas.');
  const k=mmPerUnit/1000;
  return parcel(entity.pts.map(p=>[p?.x*k,p?.y*k]));
 }
 return Object.freeze({parcel,parcelFromCad,findFootprints,findOutlinePlacements,findShapeFootprints});
});
