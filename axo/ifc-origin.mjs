/* IFC provenance only: imported geometry stays in AXO's existing local frame.
   Elevation is a source attribute, not necessarily the physical world Z. */
const value=v=>v?.value??v;
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const guid=v=>typeof v==='string'&&/^[0-3][0-9A-Za-z_$]{21}$/.test(v)?v:undefined;
const txt=v=>typeof v==='string'?v.slice(0,120):undefined;
const factor={EXA:1e18,PETA:1e15,TERA:1e12,GIGA:1e9,MEGA:1e6,KILO:1e3,HECTO:1e2,DECA:1e1,DECI:.1,CENTI:.01,MILLI:.001,MICRO:1e-6,NANO:1e-9,PICO:1e-12,FEMTO:1e-15,ATTO:1e-18};
export function cleanIfcIdentity(x){if(!x||typeof x!=='object')return;const g=guid(x.guid),cls=typeof x.cls==='string'&&/^IFC[A-Z0-9_]{1,64}$/.test(x.cls)?x.cls:undefined;if(!g||!cls)return;return {guid:g,cls,...(txt(x.name)?{name:txt(x.name)}:{}),...(guid(x.storey)?{storey:guid(x.storey)}:{})}}
export function cleanIfcOrigin(x){if(!x||!Array.isArray(x.offset)||x.offset.length!==3||!x.offset.every(finite))return;
 const levels=(Array.isArray(x.levels)?x.levels:[]).slice(0,60).filter(q=>q&&typeof q==='object').map(q=>({...(guid(q.guid)?{guid:q.guid}:{}),name:txt(q.name)||'',...(finite(q.elevation)?{elevation:q.elevation}:{}),...(finite(q.worldZ)?{worldZ:q.worldZ}:{}),...(finite(q.localZ)?{localZ:q.localZ}:{}),...(q.verified===true&&finite(q.localZ)?{verified:true}:{})}));
 return {offset:x.offset.slice(),...(finite(x.unitMetres)&&x.unitMetres>0?{unitMetres:x.unitMetres}:{}),levels,...(guid(x.project)?{project:x.project}:{}),...(txt(x.schema)?{schema:txt(x.schema)}:{})}}
/* Only use the project's explicitly assigned SI length unit. Conversion-based
   or duplicate/unknown units retain the raw attribute, not a guessed metre Z. */
export function ifcOriginReader(api,W,id){
 const get=h=>{const k=value(h);if(!Number.isInteger(k))return;try{return api.GetLine(id,k)}catch{}},ids=k=>{try{const a=api.GetLineIDsWithType(id,W[k]);return Array.from({length:a.size()},(_,i)=>a.get(i))}catch{return []}};
 const projects=ids('IFCPROJECT').map(get).filter(Boolean),p=projects.length===1?projects[0]:null,u=get(p?.UnitsInContext),lu=(u?.Units||[]).map(get).filter(q=>value(q?.UnitType)==='LENGTHUNIT');
 let scale;if(lu.length===1&&value(lu[0].Name)==='METRE'){const prefix=value(lu[0].Prefix);scale=prefix==null?1:factor[prefix]}
 /* For conventional upright local placements, vertical translations add.
    Unknown/georeferenced/tilted placements are not treated as a verified level. */
 const zAt=(h,seen=new Set())=>{const k=value(h);if(!Number.isInteger(k)||seen.has(k)||seen.size>50)return;seen.add(k);const q=get(h),a=get(q?.RelativePlacement),loc=get(a?.Location),xyz=loc?.Coordinates?.map(value);if(!xyz||xyz.length!==3||!xyz.every(finite))return;
  const direction=h=>get(h)?.DirectionRatios?.map(value),axis=direction(a.Axis),ref=direction(a.RefDirection);
  if((a.Axis&&!axis)||(axis&&(axis.length!==3||Math.abs(axis[0])>1e-8||Math.abs(axis[1])>1e-8||axis[2]<=0))||(a.RefDirection&&!ref)||(ref&&(ref.length!==3||Math.abs(ref[2])>1e-8)))return;
  if(!q.PlacementRelTo)return xyz[2];const parent=zAt(q.PlacementRelTo,seen);return finite(parent)?parent+xyz[2]:undefined};
 const rows=ids('IFCBUILDINGSTOREY').map(i=>{const q=get(i),e=value(q?.Elevation),z=zAt(q?.ObjectPlacement);return {id:i,guid:guid(value(q?.GlobalId)),name:txt(value(q?.Name))||'',...(finite(e)?{elevation:e}:{}),...(finite(scale)&&finite(z)?{worldZ:z*scale}:{})}});
 rows.sort((a,b)=>(a.worldZ??a.elevation??0)-(b.worldZ??b.elevation??0));
 const identity=(i,cls,storey)=>{const q=get(i);return cleanIfcIdentity({guid:value(q?.GlobalId),cls,name:value(q?.Name),storey:rows[storey]?.guid})};
 return {rows,identity,unitMetres:scale,project:guid(value(p?.GlobalId)),schema:api.GetModelSchema?.(id)};
}
/* Corroborate the placement against a directly contained wall before exposing
   a linked editable level. The source metadata itself remains available if not. */
export function resolveIfcOrigin(info,offset,list){
 const rows=info.rows.map((q,i)=>{const wallZ=list.filter(e=>e.cls==='wall'&&e.levelKnown&&e.level===i).map(e=>{let z=Infinity;for(const m of e.meshes)for(const t of m.tris)for(const p of t)z=Math.min(z,p[2]);return z});
 const candidates=[q.worldZ,finite(info.unitMetres)&&finite(q.elevation)?q.elevation*info.unitMetres:undefined].filter(finite);
 const z=candidates.find(z=>wallZ.some(v=>Math.abs(v+offset[2]-z)<.06));
 return {...q,...(finite(z)?{worldZ:z,localZ:+(z-offset[2]).toFixed(3),verified:true}:{})}});
 const origin=cleanIfcOrigin({...info,offset,levels:rows}),valid=rows.length>0&&rows.length<=60&&rows.every(q=>q.verified&&q.name&&q.localZ>=-50&&q.localZ<=500)&&rows.every((q,i)=>!i||q.localZ>rows[i-1].localZ+.05);
 return {ifcOrigin:origin,...(valid?{sourceLevels:rows.map(q=>({n:q.name,z:q.localZ}))}:{})};
}
