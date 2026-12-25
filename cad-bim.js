/* CAD2D3D · BIM foundation. Native entity metadata, metric inventory and CSV.
 * Not an IFC writer or a synchronized 2D/3D model. No automatic edits or network. */
(function(root){
'use strict';
const classes={Wall:'Muro / Wall',Door:'Puerta / Door',Window:'Ventana / Window',Slab:'Losa / Slab',Column:'Columna / Column',Beam:'Viga / Beam',Space:'Espacio / Space',Stair:'Escalera / Stair',Railing:'Baranda / Railing',Furniture:'Mobiliario / Furniture',Roof:'Cubierta / Roof',Other:'Otro / Other'};
const str=(v,n=100)=>String(v??'').trim().slice(0,n);
const pos=v=>Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
const pt=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
function wallKey(e){const w=e.wall2d;if(e.type!=='line'||!w||!pt(w.guideA)||!pt(w.guideB)||!pos(w.thickness))return null;const a=[w.guideA.x,w.guideA.y].join(','),b=[w.guideB.x,w.guideB.y].join(',');return JSON.stringify([w.group??'',...([a,b].sort()),w.thickness]);}
function autoClass(e,blocks){if(e.xref||e.type==='blockRef'&&blocks?.[e.blockName]?.xref)return '';if(wallKey(e))return 'Wall';if(e.type!=='blockRef')return '';const def=blocks?.[e.blockName];if(!def)return '';const k=def.parametric?.kind;if(['swing-door','double-door','sliding-door','pocket-door','door'].includes(k))return 'Door';if(['framed-window','window'].includes(k))return 'Window';const n=String(e.blockName||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();if(/(?:^|[^A-Z])(?:PUERTA|DOOR|PORTON)(?:[^A-Z]|$)/.test(n))return 'Door';if(/(?:^|[^A-Z])(?:VENTANA|WINDOW)(?:[^A-Z]|$)/.test(n))return 'Window';return '';}
function openingDimensions(e,blocks,k){const def=blocks?.[e.blockName];if(!def||e.xref||def.xref)return {widthM:null,openingHeightM:null};const p=def.parametric?.defaults||{};const scale=pos(Math.abs(e.scale??1)),sx=pos(Math.abs(e.scaleX??1));const width=pos(e.params?.width??p.width??e.dynamic?.width);const h=pos(e.bim?.heightM);const w=width&&scale&&sx?pos(width*scale*sx*k):null;return {widthM:w,openingHeightM:h};}
function liveTotals(rows){
 const out={rooms:0,roomAreaM2:0,roomsMeasured:0,walls:0,wallLengthM:0,wallsMeasured:0,doors:0,windows:0,openingsMeasured:0};
 function sum(key,value){if(out[key]===null)return;const next=out[key]+value;if(Number.isFinite(next))out[key]=next;else{out[key]=null;(out.overflow??={})[key]=true;}}
 for(const r of rows){
  if(r.class==='Space'){out.rooms++;const a=r.netFootprintM2??r.footprintM2;if(typeof a==='number'&&Number.isFinite(a)&&a>=0){sum('roomAreaM2',a);out.roomsMeasured++;}}
  if(r.class==='Wall'){out.walls++;if(r.quality==='gross-guide'&&Number.isFinite(r.lengthM)&&r.lengthM>=0){sum('wallLengthM',r.lengthM);out.wallsMeasured++;}}
  if(r.class==='Door'||r.class==='Window'){out[r.class==='Door'?'doors':'windows']++;if(Number.isFinite(r.widthM)&&r.widthM>0)out.openingsMeasured++;}
 }return out;
}
function groups(state){const out=new Map();for(const e of state.entities||[]){if(e.cadHidden)continue;const w=wallKey(e),k=w?'wall:'+w:'entity:'+e.id;if(!out.has(k))out.set(k,{key:k,items:[],auto:autoClass(e,state.blocks)});out.get(k).items.push(e);}return [...out.values()];}
// Simple polygons only: reject self-crossings, duplicate non-adjacent vertices
// and zero-length edges before declaring a measured footprint.
function validPolygon(points){
 let p=points.slice();
 const same=(a,b)=>a.x===b.x&&a.y===b.y;
 if(p.length>1&&same(p[0],p[p.length-1]))p.pop();
 if(p.length<3||p.length>2000||!p.every(pt))return null;
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const on=(a,b,c)=>cross(a,b,c)===0&&c.x>=Math.min(a.x,b.x)&&c.x<=Math.max(a.x,b.x)&&c.y>=Math.min(a.y,b.y)&&c.y<=Math.max(a.y,b.y);
 const intersect=(a,b,c,d)=>{const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),z=cross(c,d,b);return ((u>0&&v<0||u<0&&v>0)&&(w>0&&z<0||w<0&&z>0))||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);};
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length];if(same(a,b)||cross(a,b,c)===0&&((a.x-b.x)*(c.x-b.x)+(a.y-b.y)*(c.y-b.y)>0))return null;for(let j=i+1;j<p.length;j++){if(j===i+1||i===0&&j===p.length-1)continue;if(intersect(a,b,p[j],p[(j+1)%p.length]))return null;}}
 return p;
}
function area(e){
 // Curved native profiles, explicit holes or nonplanar geometry must not be
 // silently measured as straight solid polygons.
 if(e.holes!=null&&(!Array.isArray(e.holes)||e.holes.length)||e.bulge!=null&&e.bulge!==0||e.bulges!=null&&(!Array.isArray(e.bulges)||e.bulges.some(v=>v!==0))||e.splineFit||Array.isArray(e.pts)&&e.pts.some(p=>p&&(p.z!=null&&p.z!==0||p.bulge!=null&&p.bulge!==0)))return null;
 if(e.type==='circle'&&pt(e.c)&&Number.isFinite(e.r)&&e.r>0){const a=Math.PI*e.r*e.r;return Number.isFinite(a)&&a>0?a:null;}
 if(e.type==='ellipse'&&pt(e.c)&&Number.isFinite(e.rx)&&Number.isFinite(e.ry)&&e.rx>0&&e.ry>0){const a=Math.PI*e.rx*e.ry;return Number.isFinite(a)&&a>0?a:null;}
 if(e.type==='rect'&&pt(e.a)&&pt(e.b)){const a=Math.abs((e.b.x-e.a.x)*(e.b.y-e.a.y));return Number.isFinite(a)&&a>0?a:null;}if(e.type==='polyline'&&e.closed&&Array.isArray(e.pts)&&e.pts.length>=3&&e.pts.every(pt)){const pts=validPolygon(e.pts);if(!pts)return null;let a=0;const o=pts[0];for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length];a+=(p.x-o.x)*(q.y-o.y)-(q.x-o.x)*(p.y-o.y);}const value=Math.abs(a)/2;return Number.isFinite(value)&&value>0?value:null;}return null;}
// Net quantities for explicit, straight-edged, nonoverlapping interior voids.
// Reject touching, nested or exterior holes rather than double-deducting them.
function netPerforatedArea(e){
 if(e.type!=='polyline'||!e.closed||!Array.isArray(e.pts)||!Array.isArray(e.holes)||!e.holes.length||e.holes.length>32)return null;
 const loops=[e.pts,...e.holes];
 if(loops.some(p=>!Array.isArray(p))||loops.reduce((n,p)=>n+p.length,0)>512)return null;
 if(loops.some(p=>p.some(q=>!pt(q)||Math.abs(q.x)>1e9||Math.abs(q.y)>1e9||(q.z!=null&&q.z!==0)||(q.bulge!=null&&q.bulge!==0))))return null;
 const plain={...e,holes:[]},outerArea=area(plain);if(outerArea===null)return null;
 const polys=loops.map(validPolygon);if(polys.some(p=>!p))return null;
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const on=(a,b,p)=>cross(a,b,p)===0&&p.x>=Math.min(a.x,b.x)&&p.x<=Math.max(a.x,b.x)&&p.y>=Math.min(a.y,b.y)&&p.y<=Math.max(a.y,b.y);
 const hit=(a,b,c,d)=>{const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),z=cross(c,d,b);return ((u>0&&v<0||u<0&&v>0)&&(w>0&&z<0||w<0&&z>0))||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);};
 const inside=(poly,p)=>{let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i];if(on(a,b,p))return false;if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)yes=!yes;}return yes;};
 const intersects=(p,q)=>p.some((a,i)=>q.some((b,j)=>hit(a,p[(i+1)%p.length],b,q[(j+1)%q.length])));
 let net=outerArea;
 for(let i=1;i<polys.length;i++){const h=polys[i];if(!h.every(p=>inside(polys[0],p))||intersects(polys[0],h))return null;
  for(let j=1;j<i;j++)if(intersects(h,polys[j])||inside(h,polys[j][0])||inside(polys[j],h[0]))return null;
  const a=area({type:'polyline',closed:true,pts:h});if(a===null)return null;net-=a;
 }
 return Number.isFinite(net)&&net>0?net:null;
}
function perimeter(e){
 if(area(e)===null&&netPerforatedArea(e)===null)return null;
 if(e.type==='rect')return 2*(Math.abs(e.b.x-e.a.x)+Math.abs(e.b.y-e.a.y));
 if(e.type==='circle')return 2*Math.PI*e.r;
 if(e.type==='polyline'){let n=0;for(const loop of [e.pts,...(e.holes||[])]){const p=validPolygon(loop);if(!p)return null;for(let i=0;i<p.length;i++)n+=Math.hypot(p[i].x-p[(i+1)%p.length].x,p[i].y-p[(i+1)%p.length].y);}return n;}
 return null;
}
// Explicit wall layer metadata in metres. Never infer material thickness.
function parseWallLayers(raw){
 if(raw==null||raw==='')return [];
 const layers=typeof raw==='string'?raw.split(';').filter(x=>x.trim()).map(x=>{const i=x.lastIndexOf(':');if(i<1)throw Error('Use material:thickness in m');return {material:x.slice(0,i),thicknessM:Number(x.slice(i+1).trim().replace(',','.'))};}):raw;
 if(!Array.isArray(layers)||layers.length>20)throw Error('Invalid wall layers');
 return layers.map(l=>{const material=str(l?.material),thicknessM=Number(l?.thicknessM);if(!material||!Number.isFinite(thicknessM)||thicknessM<=0||thicknessM>5)throw Error('Invalid wall layer');return {material,thicknessM};});
}
function wallLayersText(raw){try{return parseWallLayers(raw).map(l=>l.material+':'+l.thicknessM).join('; ');}catch(e){return '';}}
function wallLayerData(raw,thicknessM){
 try{const layers=parseWallLayers(raw);if(!layers.length)return {layers:[],status:'none'};
 const total=layers.reduce((a,l)=>a+l.thicknessM,0);
 return {layers,status:pos(thicknessM)&&Math.abs(total-thicknessM)<=0.0005?'matched':'thickness-mismatch'};
 }catch(e){return {layers:[],status:'invalid'};}
}
function inventory(state,unitMm){const k=Number(unitMm)/1000;if(!Number.isFinite(k)||!(k>0))throw Error('Unidades no válidas / Invalid units');const rows=[];for(const g of groups(state)){const e=g.items[0],tag=g.items.find(x=>x.bim)?.bim||{},cls=classes[tag.class]?tag.class:g.auto;if(!cls)continue;let length=null,thickness=null,footprint=null,height=pos(tag.heightM),grossArea=null,grossVolume=null,netFootprint=null,netVolume=null,perimeterM=null;let quality='metadata',layerData={layers:[],status:'none'};
 if(g.auto==='Wall'&&cls==='Wall'){const w=e.wall2d;length=Math.hypot(w.guideB.x-w.guideA.x,w.guideB.y-w.guideA.y)*k;thickness=w.thickness*k;quality=g.items.some(x=>x.wall2d.face===0)&&g.items.some(x=>x.wall2d.face===1)?'gross-guide':'incomplete-wall';if(!Number.isFinite(length)||length<=0||!Number.isFinite(thickness)||thickness<=0){length=null;thickness=null;quality='invalid-wall-guide';}else if(g.items.filter(x=>x.bim).some(x=>['class','level','material','code','name'].some(key=>str(x.bim[key])!==str(tag[key]))||pos(x.bim.heightM)!==height)){quality='conflicting-wall-metadata';}if(quality==='gross-guide'&&height){grossArea=length*height;grossVolume=grossArea*thickness;}layerData=wallLayerData(tag.wallLayers,thickness);if(g.items.filter(x=>x.bim).some(x=>JSON.stringify(wallLayerData(x.bim.wallLayers,thickness))!==JSON.stringify(layerData)))layerData={layers:[],status:'conflicting'};}
 else if(['Space','Slab','Roof','Column','Beam'].includes(cls)){const a=area(e);if(a!==null){footprint=a*k*k;quality='planar-area';if(['Slab','Column','Beam'].includes(cls)&&height)grossVolume=footprint*height;}else{const net=netPerforatedArea(e);if(net!==null){netFootprint=net*k*k;quality='net-perforated-footprint';if(['Slab','Column','Beam'].includes(cls)&&height)netVolume=netFootprint*height;}else quality='unmeasured-footprint';}}
 if(['Space','Slab','Roof','Column','Beam'].includes(cls)){const p=perimeter(e);if(p!==null)perimeterM=pos(p*k);}
 // Never publish overflowed or underflowed computed quantities as valid measurements.
 if([footprint,grossArea,grossVolume,netFootprint,netVolume].some(v=>v!==null&&(!Number.isFinite(v)||v<=0))){footprint=pos(footprint);grossArea=pos(grossArea);grossVolume=pos(grossVolume);netFootprint=pos(netFootprint);netVolume=pos(netVolume);quality='invalid-computed-quantity';}
 rows.push({...(cls==='Door'||cls==='Window'?openingDimensions(e,state.blocks,k):{}),id:g.key,entityIds:g.items.map(x=>x.id),class:cls,name:str(tag.name||e.blockName||classes[cls]),level:str(tag.level),material:str(tag.material),code:str(tag.code),heightM:height,perimeterM,lengthM:length,thicknessM:thickness,footprintM2:footprint,grossAreaM2:grossArea,grossVolumeM3:grossVolume,netFootprintM2:netFootprint,netVolumeM3:netVolume,wallLayers:layerData.layers,wallLayerStatus:layerData.status,quality});}return rows;}
function selection(state,locked){const selected=new Set(state.selected||[]);return groups(state).filter(g=>g.items.some(e=>selected.has(e.id))&&g.items.every(e=>!locked(e)));}
function prepare(state,input,locked){const chosen=selection(state,locked);if(!chosen.length)throw Error('Seleccioná elementos editables / Select editable objects');const cls=str(input.class),height=str(input.heightM);if(cls&&!classes[cls])throw Error('Clase inválida');if(height&&(!pos(height)||Number(height)>1000))throw Error('Altura inválida (m)');if(cls&&cls!=='Wall'&&chosen.some(g=>g.auto==='Wall'))throw Error('Los muros nativos conservan su clase Wall');return chosen.map(g=>({items:g.items,value:{class:cls||g.auto||'Other',name:str(input.name),level:str(input.level),material:str(input.material),code:str(input.code),heightM:height?Number(height):null}}));}
function preparePatch(state,input,locked){
 const allowed=new Set(['class','name','level','material','code','heightM','wallLayers']);
 for(const k of Object.keys(input))if(!allowed.has(k))throw Error('Unknown BIM field: '+k);
 if(!Object.keys(input).length)throw Error('No BIM fields selected');
 const chosen=selection(state,locked);if(!chosen.length)throw Error('Select editable objects');
 return chosen.map(g=>({items:g.items,values:g.items.map(e=>{const value={...(e.bim||g.items.find(x=>x.bim)?.bim||{}),...input};value.class=str(value.class)||g.auto||'Other';
 if(!classes[value.class]||g.auto==='Wall'&&value.class!=='Wall')throw Error('Invalid BIM class');
 for(const key of ['name','level','material','code'])if(Object.hasOwn(input,key))value[key]=str(input[key]);
 if(Object.hasOwn(input,'heightM')){const h=str(input.heightM);if(h&&(!pos(h)||Number(h)>1000))throw Error('Invalid height (m)');value.heightM=h?Number(h):null;}
 if(Object.hasOwn(input,'wallLayers')){if(value.class!=='Wall')throw Error('Layer composition applies only to walls');value.wallLayers=parseWallLayers(input.wallLayers);}return value;})}));
}
// Plan type codes without changing geometry or overwriting manually assigned codes.
// Unknown widths/heights never establish equivalence between different openings.
function openingCodePlan(state,unitMm,locked=()=>false){
 const rows=inventory(state,unitMm),byId=new Map((state.entities||[]).map(e=>[e.id,e])),selected=new Set(state.selected||[]);
 const openings=rows.filter(r=>['Door','Window'].includes(r.class)&&r.entityIds.length===1).map(r=>({r,e:byId.get(r.entityIds[0])})).filter(({e})=>e&&e.type==='blockRef'&&!e.xref&&!state.blocks?.[e.blockName]?.xref);
 const typeKey=({r,e})=>JSON.stringify([r.class,e.blockName,r.material,r.widthM,r.openingHeightM,...(r.widthM==null||r.openingHeightM==null?[e.id]:[])]);
 const reserved=new Set(rows.map(r=>str(r.code).toUpperCase()).filter(Boolean)),codeTypes=new Map(),typeCodes=new Map();
 for(const o of openings){const c=str(o.r.code).toUpperCase();if(!c)continue;const k=typeKey(o);if(!codeTypes.has(c))codeTypes.set(c,new Set());codeTypes.get(c).add(k);if(!typeCodes.has(k))typeCodes.set(k,new Set());typeCodes.get(k).add(c);}
 const changes=[],skipped=[],generated=new Map(),counters={Door:1,Window:1};
 const ordered=openings.slice().sort((a,b)=>typeKey(a).localeCompare(typeKey(b))||String(a.e.id).localeCompare(String(b.e.id)));
 for(const o of ordered){
  const {r,e}=o;if(r.code||selected.size&&!selected.has(e.id))continue;
  if(locked(e)){skipped.push({id:e.id,reason:'locked-or-hidden'});continue}
  const k=typeKey(o),existing=typeCodes.get(k);let code=generated.get(k);
  if(!code&&existing?.size===1){const c=[...existing][0];if(codeTypes.get(c)?.size===1)code=c;}
  if(!code&&existing?.size){skipped.push({id:e.id,reason:'ambiguous-existing-code'});continue}
  if(!code){const prefix=r.class==='Door'?'P':'V';do{code=prefix+String(counters[r.class]++).padStart(2,'0')}while(reserved.has(code));reserved.add(code);generated.set(k,code);}
  changes.push({id:e.id,value:{...(e.bim||{}),class:r.class,code}});
 }
 return {changes,skipped,conflicts:[...codeTypes].filter(([,types])=>types.size>1).map(([code])=>code)};
}
function scheduleOpenings(rows){
 const out=new Map();for(const r of rows){if(!['Door','Window'].includes(r.class))continue;
 const width=pos(r.widthM),height=pos(r.openingHeightM),key=JSON.stringify([r.level,r.class,r.code,r.name,r.material,width,height]);
 if(!out.has(key))out.set(key,{level:r.level,class:r.class,code:r.code,name:r.name,material:r.material,widthM:width,heightM:height,count:0,openingAreaM2:null,entityIds:[]});
 const g=out.get(key);g.count++;g.entityIds.push(...r.entityIds);if(width&&height)g.openingAreaM2=pos(width*height*g.count);
 }return [...out.values()].sort((a,b)=>a.level.localeCompare(b.level)||a.class.localeCompare(b.class)||a.code.localeCompare(b.code));
}
function scheduleMaterials(rows){
 const out=new Map();
 function add(r,material,basis,unit,qty,part){
 const level=String(r.level??'');
 const key=JSON.stringify([level,r.class,material,basis,unit,part]);
 if(!out.has(key))out.set(key,{level,class:r.class,material,basis,unit,part,count:0,measured:0,unmeasured:0,quantity:null});
 const g=out.get(key);g.count++;if(typeof qty==='number'&&Number.isFinite(qty)&&qty>0){g.measured++;if(!g.quantityOverflow){const next=(g.quantity??0)+qty;if(Number.isFinite(next))g.quantity=next;else{g.quantity=null;g.quantityOverflow=true;}}}else g.unmeasured++;
 }
 for(const r of rows){
 if(r.class==='Space')continue;
 const mat=r.material||'';
 if(r.class==='Wall'){
  if(r.wallLayerStatus==='matched'&&r.wallLayers.length){for(const l of r.wallLayers)add(r,l.material,'gross-layer-volume','m3',r.quality==='gross-guide'&&pos(r.grossAreaM2)?pos(r.grossAreaM2*l.thicknessM):null,'layer');}
  else add(r,mat,'gross-wall-volume','m3',r.wallLayerStatus==='none'&&r.quality==='gross-guide'?r.grossVolumeM3:null,'whole');
 }else if(['Slab','Column','Beam'].includes(r.class)){
  const net=r.quality==='net-perforated-footprint';add(r,mat,net?'net-prismatic-volume':'gross-prismatic-volume','m3',net?r.netVolumeM3:r.quality==='planar-area'?r.grossVolumeM3:null,'whole');
 }else if(r.class==='Roof'){add(r,mat,'horizontal-footprint','m2',r.netFootprintM2??r.footprintM2,'whole');}
 else if(['Door','Window','Furniture','Stair','Railing','Other'].includes(r.class)){add(r,mat,'element-count','ea',1,'whole');}
 }
 return [...out.values()].sort((a,b)=>a.level.localeCompare(b.level)||a.class.localeCompare(b.class)||a.material.localeCompare(b.material)||a.basis.localeCompare(b.basis));
}
function scheduleSpaces(rows){return rows.filter(r=>r.class==='Space').map(r=>{const areaM2=r.netFootprintM2??r.footprintM2,heightM=r.heightM;const volumeM3=pos(areaM2)&&pos(heightM)?pos(areaM2*heightM):null;return {id:r.id,entityIds:r.entityIds,level:r.level,code:r.code,name:r.name,areaM2,perimeterM:r.perimeterM??null,heightM,volumeM3,volumeBasis:volumeM3===null?'unmeasured':'constant-height-prism',quality:r.quality};});}

// Read-only schematic MEP takeoff from explicitly named discipline layers.
// Mixed symbol layers have no reliable route lengths. No network sizing or
// 3D length is inferred. Layer quantities include hidden layers, as BIM inventory does.
const mepLayers=Object.freeze({
 'P-COLD':['Agua fría / Cold water',true],'P-HOT':['Agua caliente / Hot water',true],
 'P-SAN':['Cloacal / Sanitary',true],'P-VENT':['Ventilación sanitaria / Vent',true],
 'P-RAIN':['Pluvial / Stormwater',true],'P-GAS':['Gas',true],
 'E-POWER':['Fuerza / Power',true],'E-LIGHT':['Iluminación / Lighting',false],
 'E-BOARD':['Tableros / Boards',false],'M-HVAC':['Climatización / HVAC',false],
 'F-FIRE':['Incendio / Fire',false]
});
function mepSchedule(state,unitMm){
 const k=Number(unitMm)/1000;if(!Number.isFinite(k)||k<=0)throw Error('Invalid MEP units');
 const out=new Map(),names=new Map((state.layers||[]).map(l=>[l.id,String(l.name??l.id).trim().toUpperCase()]));
 for(const e of state.entities||[]){
  if(e.cadHidden||e.xref||(e.type==='blockRef'&&state.blocks?.[e.blockName]?.xref))continue;
  const layer=names.get(e.layer)??String(e.layer??'').trim().toUpperCase();
  if(!Object.hasOwn(mepLayers,layer))continue;
  const [system,linear]=mepLayers[layer],level=str(e.bim?.level),key=JSON.stringify([level,layer]);
  if(!out.has(key))out.set(key,{level,layer,system,entityCount:0,segmentsMeasured:0,unmeasured:0,planLengthM:null,quality:linear?'schematic-2d-lines':'mixed-symbols-no-length'});
  const row=out.get(key);row.entityCount++;
  if(!linear||e.type!=='line'||!pt(e.a)||!pt(e.b)||[e.a,e.b].some(p=>p.z!=null&&p.z!==0)){row.unmeasured++;continue;}
  const n=Math.hypot(e.b.x-e.a.x,e.b.y-e.a.y)*k;
  if(!Number.isFinite(n)||n<=0){row.unmeasured++;continue;}
  row.segmentsMeasured++;
  if(row.quality!=='overflow'){const next=(row.planLengthM??0)+n;if(Number.isFinite(next))row.planLengthM=next;else{row.planLengthM=null;row.quality='overflow';}}
 }
 return [...out.values()].sort((a,b)=>a.level.localeCompare(b.level)||a.layer.localeCompare(b.layer));
}
const mepFields=[['level','Nivel / Level'],['layer','Capa / Layer'],['system','Sistema / System'],['entityCount','Entidades / Entities'],['segmentsMeasured','Líneas medidas / Measured'],['unmeasured','Sin medir / Unmeasured'],['planLengthM','Longitud gráfica 2D m'],['quality','Base / Basis']];

// Detailed live schedule projections, derived from the same verified BIM inventory.
function liveSchedule(rows,kind,level=''){
 const source=level?rows.filter(r=>r.level===level):rows;
 const defs={
  mep:{fields:mepFields,build:r=>r},
  spaces:{fields:[['level','Nivel / Level'],['code','Código / Code'],['name','Local / Space'],['areaM2','Área m²'],['perimeterM','Perím. m'],['heightM','Altura m'],['volumeM3','Vol. m³'],['quality','Quality']],build:scheduleSpaces},
  openings:{fields:[['level','Nivel / Level'],['class','Clase / Class'],['code','Código / Code'],['name','Nombre / Name'],['widthM','Ancho m'],['heightM','Altura m'],['count','Cant. / Qty'],['openingAreaM2','Área m²']],build:scheduleOpenings},
  materials:{fields:[['level','Nivel / Level'],['class','Clase / Class'],['material','Material'],['basis','Base / Basis'],['unit','Unidad / Unit'],['quantity','Cant. / Qty'],['measured','Medidos / Measured'],['unmeasured','Sin medir / Unmeasured']],build:scheduleMaterials},
  walls:{fields:[['level','Nivel / Level'],['name','Nombre / Name'],['material','Material'],['lengthM','Longitud m'],['thicknessM','Espesor m'],['heightM','Altura m'],['grossAreaM2','Área bruta m²'],['grossVolumeM3','Vol. bruto m³'],['quality','Quality']],build:r=>r.filter(x=>x.class==='Wall').map(x=>({...x,...(x.quality==='gross-guide'?{}:{lengthM:null,grossAreaM2:null,grossVolumeM3:null})}))}
 };
 const def=defs[kind];if(!Object.hasOwn(defs,kind))throw Error('Invalid schedule type');
 return {fields:def.fields,data:def.build(source)};
}

function bimCSVCell(v){
 let s=v==null?'':typeof v==='number'?(Number.isFinite(v)?String(+v.toFixed(6)):''):String(v);
 if(typeof v==='string'&&(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\s\uFEFF]*[\t\r\n]/.test(s)))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
function scheduleCSV(rows,keys){return [keys.join(','),...rows.map(r=>keys.map(k=>bimCSVCell(r[k])).join(','))].join('\r\n');}
function filterRows(rows,criteria={}){const q=str(criteria.query,200).toLowerCase();return rows.filter(r=>(!criteria.class||r.class===criteria.class)&&(!criteria.level||r.level===criteria.level)&&(!q||[r.name,r.code,r.material,r.level,r.class].some(v=>String(v||'').toLowerCase().includes(q))));}
function csv(rows){const keys=['id','class','name','level','material','code','heightM','perimeterM','lengthM','thicknessM','footprintM2','grossAreaM2','grossVolumeM3','netFootprintM2','netVolumeM3','widthM','openingHeightM','quality'];return scheduleCSV(rows,keys);}
function summarize(rows){
 const out=new Map(),metrics=['lengthM','perimeterM','footprintM2','grossAreaM2','grossVolumeM3','netFootprintM2','netVolumeM3'];
 for(const r of rows){const key=JSON.stringify([r.level,r.class,r.material]);if(!out.has(key))out.set(key,{level:r.level,class:r.class,material:r.material,count:0,measured:{},totals:{},unmeasured:{}});const g=out.get(key);g.count++;for(const m of metrics){if(typeof r[m]==='number'&&Number.isFinite(r[m])){g.measured[m]=(g.measured[m]||0)+1;if(!g.overflow?.[m]){const next=(g.totals[m]??0)+r[m];if(Number.isFinite(next))g.totals[m]=next;else{g.totals[m]=null;(g.overflow??={})[m]=true;}}}else g.unmeasured[m]=(g.unmeasured[m]||0)+1;}}
 return [...out.values()].sort((a,b)=>a.level.localeCompare(b.level)||a.class.localeCompare(b.class)||a.material.localeCompare(b.material));
}
// Project-wide coordination checks. Opening codes identify types; space codes
// identify individual rooms within a named level. Unknown dimensions are not conflicts.
function bimCodeIssues(rows){
 const openings=new Map(),spaces=new Map(),out=new Map();
 const norm=v=>String(v??'').trim().normalize('NFC').toUpperCase();
 const mark=(items,issue)=>{for(const r of items){if(!out.has(r))out.set(r,[]);out.get(r).push(issue);}};
 for(const r of rows){
  const code=norm(r.code),level=norm(r.level);if(!code)continue;
  if(['Door','Window'].includes(r.class)){
   if(!openings.has(code))openings.set(code,[]);openings.get(code).push(r);
  }else if(r.class==='Space'&&level){
   const key=JSON.stringify([level,code]);if(!spaces.has(key))spaces.set(key,[]);spaces.get(key).push(r);
  }
 }
 for(const items of openings.values()){
  const classes=new Set(),materials=new Set();let minW=Infinity,maxW=-Infinity,minH=Infinity,maxH=-Infinity;
  for(const r of items){
   classes.add(r.class);const mat=norm(r.material);if(mat)materials.add(mat);
   const w=pos(r.widthM),h=pos(r.openingHeightM);
   if(w!==null){minW=Math.min(minW,w);maxW=Math.max(maxW,w);}
   if(h!==null){minH=Math.min(minH,h);maxH=Math.max(maxH,h);}
  }
  if(classes.size>1||materials.size>1||maxW-minW>0.001000000001||maxH-minH>0.001000000001)mark(items,'conflicting-opening-type-code');
 }
 for(const items of spaces.values())if(items.length>1)mark(items,'duplicate-space-code-on-level');
 return out;
}
function audit(rows){
 const codeIssues=bimCodeIssues(rows);
 return rows.map(r=>{const issues=[...(codeIssues.get(r)||[])];if(!r.level)issues.push('missing-level');if(!r.material&&r.class!=='Space'&&r.wallLayerStatus!=='matched')issues.push('missing-material');if(r.class==='Wall'&&(!r.heightM||r.quality!=='gross-guide'))issues.push('unmeasured-wall');if(r.quality==='invalid-computed-quantity'||r.quality==='conflicting-wall-metadata'||r.quality==='invalid-wall-guide')issues.push(r.quality);if(['Slab','Roof','Space'].includes(r.class)&&r.footprintM2==null&&r.netFootprintM2==null)issues.push('invalid-or-unsupported-footprint');if(r.class==='Wall'&&r.wallLayerStatus&& !['none','matched'].includes(r.wallLayerStatus))issues.push('wall-layers-'+r.wallLayerStatus);if(['Door','Window'].includes(r.class)){
 const width=pos(r.widthM),height=pos(r.openingHeightM);
 if(width===null)issues.push('missing-opening-width');
 if(height===null)issues.push('missing-opening-height');
 if(width!==null&&height!==null&&pos(width*height)===null)issues.push('invalid-opening-area');
 }if(['Column','Beam'].includes(r.class)&&r.footprintM2==null&&r.netFootprintM2==null)issues.push('invalid-or-unsupported-footprint');if(r.class==='Column'&&!r.heightM)issues.push('missing-column-height');if(r.class==='Beam'&&!r.heightM)issues.push('missing-beam-height');if(r.class==='Slab'&&!r.heightM)issues.push('missing-slab-thickness');return {id:r.id,entityIds:r.entityIds,issues};}).filter(r=>r.issues.length);
}
// Read-only audit report: no inferred repairs or IFC certification.
function validationReport(rows){
 const findings=audit(rows),byId=new Map(rows.map(r=>[r.id,r])),counts=Object.create(null);
 const items=findings.flatMap(f=>f.issues.map(issue=>{counts[issue]=(counts[issue]||0)+1;const r=byId.get(f.id);return {id:f.id,entityIds:f.entityIds,class:r.class,level:r.level,name:r.name,issue};}));
 return {schema:'blackline-bim-validation-v1',elements:rows.length,affected:findings.length,observations:items.length,counts,items};
}
// SpreadsheetML 2003: a genuine multi-sheet Excel-readable XML file, not renamed CSV.
function quantityWorkbook(rows,mepRows=[]){
 const xml=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const cell=v=>v==null||typeof v==='number'&&!Number.isFinite(v)?'<Cell/>':typeof v==='number'?'<Cell><Data ss:Type="Number">'+v+'</Data></Cell>':'<Cell><Data ss:Type="String">'+xml(v)+'</Data></Cell>';
 const sheet=(name,keys,data)=>'<Worksheet ss:Name="'+xml(name)+'"><Table><Row>'+keys.map(cell).join('')+'</Row>'+data.map(r=>'<Row>'+keys.map(k=>cell(r[k])).join('')+'</Row>').join('')+'</Table></Worksheet>';
 const notes=[{item:'Units',detail:'m, m², m³; quantities from BIM 2D inventory'},{item:'Unknown quantities',detail:'Blank cells mean unmeasured; not zero'},{item:'Walls',detail:'Gross quantities; openings and junctions not deducted'},{item:'Net quantities',detail:'Only verified explicit planar holes are deducted'},{item:'MEP',detail:'Schematic 2D line lengths only; no pipe/cable quantities, sizing, fittings or elevations inferred'}];
 return '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'+
 sheet('Notes',['item','detail'],notes)+
 sheet('Spaces',['id','level','code','name','areaM2','perimeterM','heightM','volumeM3','quality'],scheduleSpaces(rows))+
 sheet('Walls',['id','level','code','name','material','lengthM','heightM','grossAreaM2','grossVolumeM3','quality'],rows.filter(r=>r.class==='Wall'))+
 sheet('Openings',['level','class','code','name','material','widthM','heightM','count','openingAreaM2'],scheduleOpenings(rows))+
 sheet('Materials',['level','class','material','basis','unit','part','count','measured','unmeasured','quantity'],scheduleMaterials(rows))+
 (mepRows.length?sheet('MEP schematic',mepFields.map(f=>f[0]),mepRows):'')+
 '</Workbook>';
}
function summaryCSV(rows){
 const metrics=['lengthM','perimeterM','footprintM2','grossAreaM2','grossVolumeM3','netFootprintM2','netVolumeM3'];
 const fields=['level','class','material','count',...metrics.flatMap(m=>[m,m+'Measured',m+'Unmeasured']),...metrics.map(m=>m+'Overflow')];
 const records=summarize(rows).map(g=>Object.fromEntries([['level',g.level],['class',g.class],['material',g.material],['count',g.count],...metrics.flatMap(m=>[[m,g.totals[m]??null],[m+'Measured',g.measured[m]||0],[m+'Unmeasured',g.unmeasured[m]||0],[m+'Overflow',g.overflow?.[m]===true?1:0]])]));
 return scheduleCSV(records,fields);
}
const api={mepSchedule,openingCodePlan,quantityWorkbook,validationReport,liveSchedule,classes,groups,inventory,prepare,preparePatch,csv,summarize,summaryCSV,audit,liveTotals,openingDimensions,scheduleOpenings,scheduleSpaces,scheduleCSV,filterRows,scheduleMaterials,parseWallLayers,wallLayerData};if(typeof module!=='undefined'&&module.exports)module.exports=api;
const core=root?.CAD2D_CORE,ext=root?.CAD2D_EXTENSIONS;if(!core||!ext)return;
const rows=()=>inventory(core.state,core.U[core.state.unit]);
function download(data,ext,mime){const blob=new Blob([data],{type:mime});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=String(core.state.file||'project').replace(/[\\/:*?"<>|]/g,'_')+'-BIM.'+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
let costModulePromise=null;
function openCost(){if(core.blockEdit?.())return core.toast('Close block editor before BIM 5D');if(root.BlacklineBIM5D)return root.BlacklineBIM5D.open(scheduleMaterials(rows()),core.state.file,scheduleCSV);
 if(costModulePromise)return;
 const script=document.createElement('script');script.src='cad-bim-5d.js?v=20261206-v5';
 costModulePromise=new Promise((resolve,reject)=>{script.onload=()=>root.BlacklineBIM5D?resolve():reject(Error('BIM 5D initialization failed'));script.onerror=()=>reject(Error('BIM 5D unavailable'));document.head.append(script);});
 costModulePromise.then(()=>root.BlacklineBIM5D.open(scheduleMaterials(rows()),core.state.file,scheduleCSV)).catch(e=>{script.remove();core.toast(e.message);}).finally(()=>{costModulePromise=null;});
}
function assignOpeningCodes(){
 const p=openingCodePlan(core.state,core.U[core.state.unit],e=>core.layerFor(e).locked||!core.layerFor(e).visible);
 if(!p.changes.length){core.toast('BIM · sin códigos nuevos; '+p.skipped.length+' omitidos, '+p.conflicts.length+' conflictos');return}
 if(!window.confirm('Asignar '+p.changes.length+' códigos de carpinterías sin reemplazar los existentes? '+p.skipped.length+' omitidos; '+p.conflicts.length+' conflictos existentes.'))return;
 const byId=new Map(core.state.entities.map(e=>[e.id,e]));core.saveHistory();
 for(const c of p.changes)byId.get(c.id).bim=c.value;
 core.updateAll();core.toast('BIM · '+p.changes.length+' códigos asignados; '+p.skipped.length+' omitidos');
}
function exportWorkbook(){download(quantityWorkbook(rows(),mepSchedule(core.state,core.U[core.state.unit])),'quantities.xml','application/xml;charset=utf-8');}
function exportMaterials(){download('\ufeff'+scheduleCSV(scheduleMaterials(rows()),['level','class','material','basis','unit','part','count','measured','unmeasured','quantity']),'materials.csv','text/csv;charset=utf-8');}
function exportOpenings(){download('\ufeff'+scheduleCSV(scheduleOpenings(rows()),['level','class','code','name','material','widthM','heightM','count','openingAreaM2']),'openings.csv','text/csv;charset=utf-8');}
function exportSpaces(){download('\ufeff'+scheduleCSV(scheduleSpaces(rows()),['id','level','code','name','areaM2','perimeterM','heightM','volumeM3','volumeBasis','quality']),'spaces.csv','text/csv;charset=utf-8');}
function exportCSV(){const r=rows();download('\ufeff'+csv(r),'csv','text/csv;charset=utf-8');core.toast('BIM · '+r.length+' elementos exportados');}
function exportJSON(){const elements=rows();download(JSON.stringify({schema:'blackline-bim-inventory-v1',unit:'m',source:'2D',project:core.state.file,quantities:'gross quantities exclude no wall openings or junctions; separate net fields apply only to verified explicit planar polygon holes; unsupported footprints are unmeasured',elements,summary:summarize(elements),openingSchedule:scheduleOpenings(elements),spaceSchedule:scheduleSpaces(elements),materialSchedule:scheduleMaterials(elements),audit:audit(elements)},null,2),'json','application/json');}
function exportSummary(){download('\ufeff'+summaryCSV(rows()),'summary.csv','text/csv;charset=utf-8');}
function open(){if(core.blockEdit?.())return core.toast('Cerrá el editor de bloques antes de usar BIM');if(document.getElementById('blacklineBimDialog'))return;
 const dialog=document.createElement('dialog');dialog.id='blacklineBimDialog';dialog.style.cssText='width:min(1050px,94vw);max-height:85vh;overflow:auto;background:#f8f2e4;color:#26343d;border:1px solid #ad9e83;border-radius:8px;padding:18px;font:14px system-ui';
 dialog.innerHTML='<form method="dialog" style="display:flex;justify-content:space-between;align-items:center"><strong>BIM · Información y cómputo / Information &amp; quantities</strong><button aria-label="Close">×</button></form><p>Datos BIM del dibujo 2D. Cómputos brutos: sin descontar vanos ni encuentros. / Gross quantities only.</p><div data-form style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px"></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button type="button" data-act="assign">Aplicar a selección / Assign</button><button type="button" data-act="csv">CSV</button><button type="button" data-act="openings">Aberturas / Openings CSV</button><button type="button" data-act="spaces">Locales / Spaces CSV</button><button type="button" data-act="materials">Materiales / Materials CSV</button><button type="button" data-act="cost">BIM 5D / Cost</button><button type="button" data-act="json">BIM JSON</button><button type="button" data-act="summary">Resumen por nivel / Summary CSV</button><button type="button" data-act="refresh">Actualizar / Refresh</button></div><div style="display:flex;flex-wrap:wrap;gap:8px"><label>Clase / Class <select data-filter-class></select></label><label>Nivel / Level <select data-filter-level></select></label><input type="search" data-filter-query placeholder="Nombre, código, material / Search"><button type="button" data-act="select-filter">Seleccionar resultados / Select results</button></div><p data-status role="status"></p><div style="overflow:auto;max-height:42vh"><table style="width:100%;border-collapse:collapse;text-align:left"><thead><tr><th>Clase</th><th>Nombre</th><th>Nivel</th><th>Material</th><th>L (m)</th><th>Perim. (m)</th><th>Área (m²)</th><th>Vol. (m³)</th><th>Ancho / W (m)</th><th>Alt. / H (m)</th><th>Quality</th></tr></thead><tbody></tbody></table></div><small>Inventario nativo, no IFC. No certifica cantidades de obra. / Native inventory, not IFC.</small>';
 const form=dialog.querySelector('[data-form]'),fields={};const fieldsDef=[['class','Clase / Class'],['name','Nombre / Name'],['level','Nivel / Level'],['material','Material'],['code','Código / Code'],['heightM','Altura o espesor losa (m)'],['wallLayers','Capas de muro / Wall layers (material:m; ...)']];
 const chosen=selection(core.state,e=>core.layerFor(e).locked||!core.layerFor(e).visible);
 const dirty=new Set();const sample=chosen.length===1?chosen[0].items.find(e=>e.bim)?.bim||{}:{};
 for(const [key,label] of fieldsDef){const l=document.createElement('label');l.style.cssText='display:flex;flex-direction:column;gap:3px';l.append(document.createTextNode(label));let input;if(key==='class'){input=document.createElement('select');for(const [v,n] of [['','Automático / Auto'],...Object.entries(classes)]){let o=document.createElement('option');o.value=v;o.textContent=n;input.append(o);}}else{input=document.createElement('input');input.maxLength=key==='wallLayers'?1000:100;if(key==='wallLayers')input.placeholder='Brick:0.15; Plaster:0.025; Plaster:0.025';if(key==='heightM'){input.type='number';input.min='0.001';input.max='1000';input.step='any';}}input.value=key==='wallLayers'?wallLayersText(sample[key]):sample[key]??'';input.style.cssText='width:100%;min-width:0;padding:5px;box-sizing:border-box';fields[key]=input;input.addEventListener('input',()=>dirty.add(key));input.addEventListener('change',()=>dirty.add(key));l.append(input);form.append(l);}
 const status=dialog.querySelector('[data-status]'),body=dialog.querySelector('tbody'),fc=dialog.querySelector('[data-filter-class]'),fl=dialog.querySelector('[data-filter-level]'),fq=dialog.querySelector('[data-filter-query]');const filtered=data=>filterRows(data,{class:fc.value,level:fl.value,query:fq.value});function refresh(){const all=rows();for(const [sel,values] of [[fc,Object.keys(classes)],[fl,[...new Set(all.map(r=>r.level).filter(Boolean))].sort()]]){const value=sel.value;sel.replaceChildren(new Option('All / Todos',''),...values.map(v=>new Option(v,v)));sel.value=values.includes(value)?value:'';}const data=filtered(all);body.replaceChildren();for(const r of data.slice(0,250)){const tr=document.createElement('tr');for(const v of [r.class,r.name,r.level,r.material,r.lengthM,r.perimeterM,r.netFootprintM2??r.footprintM2??r.grossAreaM2,r.netVolumeM3??r.grossVolumeM3,r.widthM,r.openingHeightM??r.heightM,r.quality+(r.wallLayerStatus&&r.wallLayerStatus!=='none'?' · layers: '+r.wallLayerStatus:'')]){const td=document.createElement('td');td.style.cssText='padding:5px;border-top:1px solid #d4cbbb';td.textContent=v==null?'—':typeof v==='number'?v.toFixed(3):v;tr.append(td);}body.append(tr);}status.textContent=data.length+' / '+all.length+' elementos · '+audit(data).length+' con observaciones · '+selection(core.state,e=>core.layerFor(e).locked||!core.layerFor(e).visible).length+' seleccionados · '+Math.min(250,data.length)+' visibles (CSV completo)';}
 for(const el of [fc,fl,fq])el.addEventListener(el===fq?'input':'change',refresh);
 dialog.addEventListener('click',ev=>{const act=ev.target.closest('[data-act]')?.dataset.act;if(!act)return;try{if(act==='assign'){const input=Object.fromEntries(Object.entries(fields).filter(([k])=>dirty.has(k)).map(([k,v])=>[k,v.value]));const changes=preparePatch(core.state,input,e=>core.layerFor(e).locked||!core.layerFor(e).visible);core.saveHistory();for(const g of changes)g.items.forEach((e,i)=>{e.bim=g.values[i]});dirty.clear();core.updateAll();refresh();core.toast('BIM · '+changes.length+' elementos actualizados');}else if(act==='select-filter'){const ids=new Set(filtered(rows()).flatMap(r=>r.entityIds));core.state.selected=groups(core.state).filter(g=>g.items.some(e=>ids.has(e.id))&&g.items.every(e=>!core.layerFor(e).locked&&core.layerFor(e).visible)).flatMap(g=>g.items.map(e=>e.id));core.updateProps();core.schedule();refresh();}else if(act==='cost')openCost();else if(act==='materials')exportMaterials();else if(act==='openings')exportOpenings();else if(act==='spaces')exportSpaces();else if(act==='csv')exportCSV();else if(act==='json')exportJSON();else if(act==='summary')exportSummary();else if(act==='refresh')refresh();}catch(e){status.textContent=String(e.message||e);}});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();refresh();}
 function selectMissing(){const issues=new Set(audit(rows()).map(r=>r.id));const missing=groups(core.state).filter(g=>issues.has(g.key)&&g.items.every(e=>!core.layerFor(e).locked&&core.layerFor(e).visible));core.state.selected=missing.flatMap(g=>g.items.map(e=>e.id));core.updateProps();core.schedule();core.toast('BIM · '+missing.length+' elementos editables con observaciones');}
 function openLive(){
 const existing=document.getElementById('blacklineBimLive');if(existing){existing.remove();return;}
 const p=document.createElement('section');p.id='blacklineBimLive';p.setAttribute('role','region');p.setAttribute('aria-label','Live BIM quantities');p.style.cssText='position:fixed;right:16px;top:145px;width:min(330px,90vw);max-height:60vh;overflow:auto;z-index:10000;background:#20272e;color:#eef2f5;border:1px solid #77848d;border-radius:8px;padding:12px;font:13px system-ui;box-shadow:0 8px 24px #0006';
 p.innerHTML='<div style="display:flex;justify-content:space-between;gap:10px"><strong>BIM · Cómputo en vivo / Live quantities</strong><button type="button" data-close aria-label="Close">×</button></div><div data-live aria-live="polite"></div><small>Muros medidos por eje nativo; locales etiquetados BIM; aberturas reconocidas. Los DXF sin datos no se consideran medidos. / Native wall guides and tagged spaces only.</small>';
 const out=p.querySelector('[data-live]');let last=null;
 function tick(){if(!p.isConnected){clearInterval(timer);return;}if(core.blockEdit?.())return;try{const data=liveTotals(rows()),sig=JSON.stringify(data);if(sig===last)return;last=sig;out.replaceChildren();for(const [label,value] of [['Locales / Spaces',data.rooms+' ('+data.roomsMeasured+' medidos)'],['Superficie / Area',data.roomAreaM2===null?'Fuera de rango / Out of range':data.roomAreaM2.toFixed(2)+' m²'],['Muros / Walls',data.walls+' ('+data.wallsMeasured+' medidos)'],['Longitud / Length',data.wallLengthM===null?'Fuera de rango / Out of range':data.wallLengthM.toFixed(2)+' m'],['Puertas / Doors',data.doors],['Ventanas / Windows',data.windows],['Aberturas con ancho / Measured widths',data.openingsMeasured]]){const row=document.createElement('div');row.style.cssText='display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #52616c';const a=document.createElement('span'),b=document.createElement('b');a.textContent=label;b.textContent=value;row.append(a,b);out.append(row);}}catch(e){out.textContent=String(e.message||e);}}
 p.querySelector('[data-close]').onclick=()=>{clearInterval(timer);p.remove()};document.body.append(p);const timer=setInterval(tick,1000);tick();
 }

 function openLiveSchedule(){
  const id='blacklineBimLiveSchedule',old=document.getElementById(id);if(old){old.remove();return;}
  if(core.blockEdit?.())return core.toast('Close block editor before BIM schedules');
  const p=document.createElement('section');p.id=id;p.setAttribute('role','region');p.setAttribute('aria-label','Live BIM schedules');
  p.style.cssText='position:fixed;right:16px;top:145px;width:min(780px,calc(100vw - 32px));max-height:65vh;overflow:auto;z-index:10000;background:#20272e;color:#eef2f5;border:1px solid #77848d;border-radius:8px;padding:12px;font:13px system-ui;box-sizing:border-box;box-shadow:0 8px 24px #0006';
  p.innerHTML='<div style="display:flex;justify-content:space-between;gap:8px"><strong>BIM · Planillas en vivo / Live schedules</strong><button type="button" data-close aria-label="Close">×</button></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><select aria-label="Schedule type" data-kind><option value="spaces">Locales / Spaces</option><option value="openings">Aberturas / Openings</option><option value="materials">Materiales / Materials</option><option value="walls">Muros / Walls</option><option value="mep">Instalaciones MEP / Schematic MEP</option></select><select aria-label="Level" data-level></select><button type="button" data-csv>CSV</button><button type="button" data-more>Más / More</button></div><p data-status role="status"></p><div style="overflow:auto"><table style="width:100%;border-collapse:collapse;text-align:left"><thead></thead><tbody></tbody></table></div><small>Se actualiza mientras dibujás. — = sin medir. Muros: cantidades brutas, sin descuentos de vanos o encuentros. / Live model data; no guessed values.</small>';
  const kind=p.querySelector('[data-kind]'),level=p.querySelector('[data-level]'),status=p.querySelector('[data-status]'),thead=p.querySelector('thead'),tbody=p.querySelector('tbody'),more=p.querySelector('[data-more]'),csvBtn=p.querySelector('[data-csv]');
  let last='',levelSig='',limit=100,timer;
  const text=v=>v==null?'—':typeof v==='number'?(Number.isFinite(v)?String(Number(v.toFixed(3))):'—'):String(v);
  function scheduleData(){return kind.value==='mep'?mepSchedule(core.state,core.U[core.state.unit]):rows();}
  function current(){return liveSchedule(scheduleData(),kind.value,level.value);}
  function tick(){
   if(!p.isConnected){clearInterval(timer);return;}
   if(core.blockEdit?.()){status.textContent='Paused in block editor / Pausado en editor de bloques';last='';csvBtn.disabled=true;return;}
   try{
    const data=scheduleData(),levels=[...new Set(data.map(r=>r.level).filter(Boolean))].sort(),ls=JSON.stringify(levels);
    if(ls!==levelSig||!level.options.length){const prev=level.value;level.replaceChildren(new Option('Todos / All',''),...levels.map(v=>new Option(v,v)));level.value=levels.includes(prev)?prev:'';levelSig=ls;}
    const model=liveSchedule(data,kind.value,level.value),shown=model.data.slice(0,limit),sig=JSON.stringify([kind.value,level.value,limit,model.data.length,shown]);
    csvBtn.disabled=false;if(sig===last)return;last=sig;
    const header=document.createElement('tr');for(const [,label] of model.fields){const th=document.createElement('th');th.textContent=label;th.style.padding='5px';header.append(th);}thead.replaceChildren(header);tbody.replaceChildren();
    for(const r of shown){const tr=document.createElement('tr');for(const [k] of model.fields){const td=document.createElement('td');td.textContent=text(r[k]);td.style.cssText='padding:5px;border-top:1px solid #52616c';tr.append(td);}tbody.append(tr);}
    status.textContent=shown.length+' / '+model.data.length+' · CSV completo / Full CSV'+(kind.value==='mep'?' · Longitud gráfica de líneas, no cómputo ejecutivo / Schematic line lengths only':'');more.disabled=shown.length>=model.data.length;
   }catch(e){last='';thead.replaceChildren();tbody.replaceChildren();csvBtn.disabled=true;more.disabled=true;status.textContent=e.message;}
  }
  for(const el of [kind,level])el.addEventListener('change',()=>{limit=100;last='';tick()});
  more.onclick=()=>{limit+=100;tick()};
  csvBtn.onclick=()=>{try{if(core.blockEdit?.())throw Error('Close block editor');const m=current();download('\ufeff'+scheduleCSV(m.data,m.fields.map(f=>f[0])),kind.value+'.csv','text/csv;charset=utf-8')}catch(e){status.textContent=e.message}};
  p.querySelector('[data-close]').onclick=()=>{clearInterval(timer);p.remove()};document.body.append(p);timer=setInterval(tick,1500);tick();
 }

 function openValidation(){
 if(core.blockEdit?.())return core.toast('Close block editor before BIM validation');
 const d=document.createElement('dialog');d.style.cssText='width:min(850px,94vw);max-height:85vh;overflow:auto;padding:16px;background:#20272e;color:#eef2f5;border:1px solid #77848d;border-radius:8px';
 d.innerHTML='<form method="dialog"><strong>BIM · Validación / Validation</strong> <button aria-label="Close">×</button></form><p data-summary role="status"></p><button type="button" data-refresh>Actualizar / Refresh</button> <button type="button" data-json>JSON</button> <button type="button" data-select>Seleccionar observaciones / Select findings</button><p>Inventario BIM 2D: no certifica IFC ni detecta colisiones 3D.</p><table style="width:100%;text-align:left"><thead><tr><th>Class</th><th>Level</th><th>Name</th><th>Issue</th></tr></thead><tbody></tbody></table>';
 const refresh=()=>{const report=validationReport(rows()),body=d.querySelector('tbody');body.replaceChildren();d.querySelector('[data-summary]').textContent=report.affected+' / '+report.elements+' elementos · '+report.observations+' observaciones · '+Math.min(250,report.items.length)+' visibles (JSON completo)';for(const item of report.items.slice(0,250)){const tr=document.createElement('tr');for(const k of ['class','level','name','issue']){const td=document.createElement('td');td.textContent=String(item[k]??'—');tr.append(td);}body.append(tr);}return report;};
 d.querySelector('[data-refresh]').onclick=refresh;d.querySelector('[data-json]').onclick=()=>download(JSON.stringify(refresh(),null,2),'validation.json','application/json');d.querySelector('[data-select]').onclick=()=>{selectMissing();d.close();};d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();refresh();
 }
 // BIM module is part of the Pro plan (2D, 3D, XREF and blocks stay free). Opening own files is never blocked.
 const bimGate=fn=>function(...args){const P=root.CAD2D_PLAN;if(P&&P.can&&!P.can('bim')){let es=false;try{es=/^es/i.test(localStorage.getItem('cad2d-alias-language')||'')}catch(e){}P.upsell?.(es?'El módulo BIM':'The BIM module');return}return fn.apply(this,args)};
 const cmds={ARQOPENINGCODE:assignOpeningCodes,BIMCODIGOS:assignOpeningCodes,ARQVALIDATE:openValidation,BIMVALIDATE:openValidation,BIMLIVETABLE:openLiveSchedule,BIMTABLAVIVA:openLiveSchedule,BIMLIVE:openLive,COMPUTOLIVE:openLive,BIM:open,BIMPROPERTIES:open,BIMPROPIEDADES:open,BIMSCHEDULE:open,BIMEXCEL:exportWorkbook,BIMCOMPUTO:exportWorkbook,BIMCSV:exportCSV,BIMJSON:exportJSON,BIMSUMMARY:exportSummary,BIMOPENINGS:exportOpenings,BIMSPACES:exportSpaces,BIMMATERIALS:exportMaterials,BIM5D:openCost,BIMCOST:openCost,BIMRESUMEN:exportSummary,BIMAUDIT:selectMissing,BIMAUDITAR:selectMissing};for(const [k,v] of Object.entries(cmds))if(!ext.commands[k])ext.commands[k]=bimGate(v);
 core.ribbon.add('annotate','BIM',[{id:'blBimProps',label:'BIM',run:bimGate(open)},{id:'blBimLive',label:'BIM Live',run:bimGate(openLive)},{id:'blBimAudit',label:'BIM Audit',run:bimGate(selectMissing)},{id:'blBimValidate',label:'BIM Validate',run:bimGate(openValidation)},{id:'blBimCSV',label:'BIM CSV',run:bimGate(exportCSV)},{id:'blBimExcel',label:'BIM Excel',run:bimGate(exportWorkbook)},{id:'blBimCodes',label:'BIM Codes',run:bimGate(assignOpeningCodes)},{id:'blBim5D',label:'BIM 5D',run:bimGate(openCost)}]);core.ribbon.rebuild();root.BlacklineBIM=Object.freeze({...api,open,openLive,openLiveSchedule,exportWorkbook,exportCSV,exportJSON,exportSummary,exportOpenings,exportSpaces,exportMaterials});
})(typeof window!=='undefined'?window:globalThis);