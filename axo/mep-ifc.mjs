/* Native MEP classification for the AXO→CAD3D bridge. Never infer a service
   from a drawn line, layer name, a generic pipe, or an undimensioned route.
   A bent/replicated segment is not a single IFC segment. */
export function nativeMep(e){
 if(!e||e.rep||e.s||e.rx||e.ry||e.m||!e.p)return null;
 const p=e.p,positive=v=>Number.isFinite(v)&&v>0,nonnegative=v=>Number.isFinite(v)&&v>=0;
 const dims={};let cls;
 if(e.o==='water'||e.o==='duct'){
  if(!positive(p.w)||!nonnegative(p.z)||!Array.isArray(e.pts)||e.pts.length!==2||!e.pts.every(q=>q?.length===2&&q.every(Number.isFinite)))return null;
  const L=Math.hypot(e.pts[1][0]-e.pts[0][0],e.pts[1][1]-e.pts[0][1]);if(!(L>.0001))return null;
  cls=e.o==='water'?'pipesegment':'ductsegment';dims[e.o==='water'?'ModeledDiameterM':'ModeledWidthM']=p.w;dims.ModeledLengthM=L;dims.ModeledHeightAboveFloorM=p.z;
 }else if(e.o==='downpipe'&&positive(p.w)&&positive(p.h)){cls='pipesegment';dims.ModeledDiameterM=p.w;dims.ModeledLengthM=p.h}
 else if(e.o==='light'&&positive(p.w)&&nonnegative(p.d)){cls='lightfixture';dims.ModeledDiameterM=p.w;dims.ModeledDropM=p.d}
 else if(e.o==='socket'&&nonnegative(p.z)){cls='outlet';dims.ModeledHeightAboveFloorM=p.z}
 else if(e.o==='board'&&positive(p.w)&&positive(p.h)&&nonnegative(p.z)){cls='electricdistributionboard';dims.ModeledWidthM=p.w;dims.ModeledHeightM=p.h;dims.ModeledHeightAboveFloorM=p.z}
 else return null;
 return {cls,props:Object.fromEntries(Object.entries(dims).map(([k,v])=>[k,String(+v.toFixed(6))]))};
}

/** Explicit AXO source-linework group generated from DXF, not a modeled pipe. */
export function mepReferenceOnly(e,part){return e?.o==='group'&&e.l==='MEP source'&&part?.k==='line'}
