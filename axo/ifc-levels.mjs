/* AXO → CAD3D/IFC handoff. Storey metadata uses the original project Z datum.
 * A slab is assigned by its floor face (top), a wall by its base, an instance
 * by its insertion elevation. Do not use the part's display floor index alone:
 * explicit multi-storey DXF and native extra pieces can have f=0 on every floor. */
const finite=Number.isFinite;
export function ifcStoreys(declared,measured=[]){
 const groups=[];
 const insert=(o,i,explicit)=>{if(!finite(o?.z)||groups.some(l=>Math.abs(l.elevation-o.z)<.015))return;
  groups.push({name:String(o.n||o.name||'Level '+i).slice(0,60),elevation:+o.z.toFixed(4),explicit})};
 for(const [i,o] of (declared||[]).entries())insert(o,i,true);
 // Legacy models without declared levels: only geometric wall-base observations,
 // never fabricate a floor for graphic references or empty drawings.
 if(!groups.length)for(const [i,o] of measured.entries())insert(o,i,false);
 return groups.sort((a,b)=>a.elevation-b.elevation).map(({name,elevation},i)=>({name,elevation,index:i}));
}
export function ifcStoreyAt(levels,z){
 if(!finite(z)||!levels?.length)return null;
 // A wall base or slab's finished-face model may differ by a few cm from its
 // declared level; don't move geometry. The containment relation is metadata.
 const near=levels.filter(l=>Math.abs(l.elevation-z)<=.075).sort((a,b)=>Math.abs(a.elevation-z)-Math.abs(b.elevation-z))[0];
 return near||levels.filter(l=>l.elevation<=z+.005).at(-1)||levels[0];
}
export function partStorey(levels,p,src){
 const slab=p.k==='slab'&&finite(p.z)&&finite(p.h);const z=slab?p.z+p.h:p.t==='wall'?p.z:finite(src?.z)?src.z:p.z;
 return ifcStoreyAt(levels,z);
}
export const ifcLevelMeta=l=>l?{bimLevel:{name:l.name,elevation:l.elevation}}:{};
