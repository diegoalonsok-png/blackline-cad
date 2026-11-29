/* CAD2D3D · BIM foundation. Native entity metadata, metric inventory and CSV.
 * Not an IFC writer or a synchronized 2D/3D model. No automatic edits or network. */
(function(root){
'use strict';
const classes={Wall:'Muro / Wall',Door:'Puerta / Door',Window:'Ventana / Window',Slab:'Losa / Slab',Column:'Columna / Column',Beam:'Viga / Beam',Space:'Espacio / Space',Stair:'Escalera / Stair',Railing:'Baranda / Railing',Furniture:'Mobiliario / Furniture',Roof:'Cubierta / Roof',Other:'Otro / Other'};
const str=(v,n=100)=>String(v??'').trim().slice(0,n);
const pos=v=>Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
const pt=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
function wallKey(e){const w=e.wall2d;if(e.type!=='line'||!w||!pt(w.guideA)||!pt(w.guideB)||!pos(w.thickness))return null;const a=[w.guideA.x,w.guideA.y].join(','),b=[w.guideB.x,w.guideB.y].join(',');return JSON.stringify([w.group??'',...([a,b].sort()),w.thickness]);}
function autoClass(e,blocks){if(wallKey(e))return 'Wall';if(e.type!=='blockRef')return '';const k=blocks?.[e.blockName]?.parametric?.kind;if(['swing-door','double-door','sliding-door','door'].includes(k))return 'Door';if(['framed-window','window'].includes(k))return 'Window';return '';}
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
function inventory(state,unitMm){const k=Number(unitMm)/1000;if(!Number.isFinite(k)||!(k>0))throw Error('Unidades no válidas / Invalid units');const rows=[];for(const g of groups(state)){const e=g.items[0],tag=g.items.find(x=>x.bim)?.bim||{},cls=classes[tag.class]?tag.class:g.auto;if(!cls)continue;let length=null,thickness=null,footprint=null,height=pos(tag.heightM),grossArea=null,grossVolume=null,netFootprint=null,netVolume=null;let quality='metadata';
 if(g.auto==='Wall'&&cls==='Wall'){const w=e.wall2d;length=Math.hypot(w.guideB.x-w.guideA.x,w.guideB.y-w.guideA.y)*k;thickness=w.thickness*k;quality=g.items.some(x=>x.wall2d.face===0)&&g.items.some(x=>x.wall2d.face===1)?'gross-guide':'incomplete-wall';if(!Number.isFinite(length)||length<=0||!Number.isFinite(thickness)||thickness<=0){length=null;thickness=null;quality='invalid-wall-guide';}else if(g.items.filter(x=>x.bim).some(x=>['class','level','material','code','name'].some(key=>str(x.bim[key])!==str(tag[key]))||pos(x.bim.heightM)!==height)){quality='conflicting-wall-metadata';}if(quality==='gross-guide'&&height){grossArea=length*height;grossVolume=grossArea*thickness;}}
 else if(['Space','Slab','Roof'].includes(cls)){const a=area(e);if(a!==null){footprint=a*k*k;quality='planar-area';if(cls==='Slab'&&height)grossVolume=footprint*height;}else{const net=netPerforatedArea(e);if(net!==null){netFootprint=net*k*k;quality='net-perforated-footprint';if(cls==='Slab'&&height)netVolume=netFootprint*height;}else quality='unmeasured-footprint';}}
 // Never publish overflowed or underflowed computed quantities as valid measurements.
 if([footprint,grossArea,grossVolume,netFootprint,netVolume].some(v=>v!==null&&(!Number.isFinite(v)||v<=0))){footprint=pos(footprint);grossArea=pos(grossArea);grossVolume=pos(grossVolume);netFootprint=pos(netFootprint);netVolume=pos(netVolume);quality='invalid-computed-quantity';}
 rows.push({id:g.key,entityIds:g.items.map(x=>x.id),class:cls,name:str(tag.name||e.blockName||classes[cls]),level:str(tag.level),material:str(tag.material),code:str(tag.code),heightM:height,lengthM:length,thicknessM:thickness,footprintM2:footprint,grossAreaM2:grossArea,grossVolumeM3:grossVolume,netFootprintM2:netFootprint,netVolumeM3:netVolume,quality});}return rows;}
function selection(state,locked){const selected=new Set(state.selected||[]);return groups(state).filter(g=>g.items.some(e=>selected.has(e.id))&&g.items.every(e=>!locked(e)));}
function prepare(state,input,locked){const chosen=selection(state,locked);if(!chosen.length)throw Error('Seleccioná elementos editables / Select editable objects');const cls=str(input.class),height=str(input.heightM);if(cls&&!classes[cls])throw Error('Clase inválida');if(height&&(!pos(height)||Number(height)>1000))throw Error('Altura inválida (m)');if(cls&&cls!=='Wall'&&chosen.some(g=>g.auto==='Wall'))throw Error('Los muros nativos conservan su clase Wall');return chosen.map(g=>({items:g.items,value:{class:cls||g.auto||'Other',name:str(input.name),level:str(input.level),material:str(input.material),code:str(input.code),heightM:height?Number(height):null}}));}
function csv(rows){const keys=['id','class','name','level','material','code','heightM','lengthM','thicknessM','footprintM2','grossAreaM2','grossVolumeM3','netFootprintM2','netVolumeM3','quality'];const esc=v=>{let s=v==null?'':typeof v==='number'?String(+v.toFixed(6)):String(v);if(typeof v==='string'&&/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};return [keys.join(','),...rows.map(r=>keys.map(k=>esc(r[k])).join(','))].join('\r\n');}
function summarize(rows){
 const out=new Map(),metrics=['lengthM','footprintM2','grossAreaM2','grossVolumeM3','netFootprintM2','netVolumeM3'];
 for(const r of rows){const key=JSON.stringify([r.level,r.class,r.material]);if(!out.has(key))out.set(key,{level:r.level,class:r.class,material:r.material,count:0,measured:{},totals:{},unmeasured:{}});const g=out.get(key);g.count++;for(const m of metrics){if(typeof r[m]==='number'&&Number.isFinite(r[m])){g.measured[m]=(g.measured[m]||0)+1;g.totals[m]=(g.totals[m]||0)+r[m];}else g.unmeasured[m]=(g.unmeasured[m]||0)+1;}}
 return [...out.values()].sort((a,b)=>a.level.localeCompare(b.level)||a.class.localeCompare(b.class)||a.material.localeCompare(b.material));
}
function audit(rows){
 return rows.map(r=>{const issues=[];if(!r.level)issues.push('missing-level');if(!r.material&&r.class!=='Space')issues.push('missing-material');if(r.class==='Wall'&&(!r.heightM||r.quality!=='gross-guide'))issues.push('unmeasured-wall');if(r.quality==='invalid-computed-quantity'||r.quality==='conflicting-wall-metadata'||r.quality==='invalid-wall-guide')issues.push(r.quality);if(['Slab','Roof','Space'].includes(r.class)&&r.footprintM2==null&&r.netFootprintM2==null)issues.push('invalid-or-unsupported-footprint');if(r.class==='Slab'&&!r.heightM)issues.push('missing-slab-thickness');return {id:r.id,entityIds:r.entityIds,issues};}).filter(r=>r.issues.length);
}
const api={classes,groups,inventory,prepare,csv,summarize,audit};if(typeof module!=='undefined'&&module.exports)module.exports=api;
const core=root?.CAD2D_CORE,ext=root?.CAD2D_EXTENSIONS;if(!core||!ext)return;
const rows=()=>inventory(core.state,core.U[core.state.unit]);
function download(data,ext,mime){const blob=new Blob([data],{type:mime});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=String(core.state.file||'project').replace(/[\\/:*?"<>|]/g,'_')+'-BIM.'+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportCSV(){const r=rows();download('\ufeff'+csv(r),'csv','text/csv;charset=utf-8');core.toast('BIM · '+r.length+' elementos exportados');}
function exportJSON(){const elements=rows();download(JSON.stringify({schema:'blackline-bim-inventory-v1',unit:'m',source:'2D',project:core.state.file,quantities:'gross quantities exclude no wall openings or junctions; separate net fields apply only to verified explicit planar polygon holes; unsupported footprints are unmeasured',elements,summary:summarize(elements),audit:audit(elements)},null,2),'json','application/json');}
function exportSummary(){const metrics=['lengthM','footprintM2','grossAreaM2','grossVolumeM3','netFootprintM2','netVolumeM3'];const fields=['level','class','material','count',...metrics.flatMap(m=>[m,m+'Measured',m+'Unmeasured'])];const esc=v=>{let s=v==null?'':String(v);if(typeof v==='string'&&/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};const lines=summarize(rows()).map(g=>[g.level,g.class,g.material,g.count,...metrics.flatMap(m=>[g.totals[m]??null,g.measured[m]||0,g.unmeasured[m]||0])].map(esc).join(','));download('\ufeff'+[fields.join(','),...lines].join('\r\n'),'summary.csv','text/csv;charset=utf-8');}
function open(){if(core.blockEdit?.())return core.toast('Cerrá el editor de bloques antes de usar BIM');if(document.getElementById('blacklineBimDialog'))return;
 const dialog=document.createElement('dialog');dialog.id='blacklineBimDialog';dialog.style.cssText='width:min(760px,94vw);max-height:85vh;overflow:auto;background:#f8f2e4;color:#26343d;border:1px solid #ad9e83;border-radius:8px;padding:18px;font:14px system-ui';
 dialog.innerHTML='<form method="dialog" style="display:flex;justify-content:space-between;align-items:center"><strong>BIM · Información y cómputo / Information &amp; quantities</strong><button aria-label="Close">×</button></form><p>Datos BIM del dibujo 2D. Cómputos brutos: sin descontar vanos ni encuentros. / Gross quantities only.</p><div data-form style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px"></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button type="button" data-act="assign">Aplicar a selección / Assign</button><button type="button" data-act="csv">CSV</button><button type="button" data-act="json">BIM JSON</button><button type="button" data-act="summary">Resumen por nivel / Summary CSV</button><button type="button" data-act="refresh">Actualizar / Refresh</button></div><p data-status role="status"></p><div style="overflow:auto;max-height:42vh"><table style="width:100%;border-collapse:collapse;text-align:left"><thead><tr><th>Clase</th><th>Nombre</th><th>Nivel</th><th>Material</th><th>L (m)</th><th>Área (m²)</th><th>Vol. (m³)</th></tr></thead><tbody></tbody></table></div><small>Inventario nativo, no IFC. No certifica cantidades de obra. / Native inventory, not IFC.</small>';
 const form=dialog.querySelector('[data-form]'),fields={};const fieldsDef=[['class','Clase / Class'],['name','Nombre / Name'],['level','Nivel / Level'],['material','Material'],['code','Código / Code'],['heightM','Altura o espesor losa (m)']];
 const chosen=selection(core.state,e=>core.layerFor(e).locked||!core.layerFor(e).visible);
 const sample=chosen.length===1?chosen[0].items.find(e=>e.bim)?.bim||{}:{};
 for(const [key,label] of fieldsDef){const l=document.createElement('label');l.style.cssText='display:flex;flex-direction:column;gap:3px';l.append(document.createTextNode(label));let input;if(key==='class'){input=document.createElement('select');for(const [v,n] of [['','Automático / Auto'],...Object.entries(classes)]){let o=document.createElement('option');o.value=v;o.textContent=n;input.append(o);}}else{input=document.createElement('input');input.maxLength=100;if(key==='heightM'){input.type='number';input.min='0.001';input.max='1000';input.step='any';}}input.value=sample[key]??'';input.style.cssText='width:100%;min-width:0;padding:5px;box-sizing:border-box';fields[key]=input;l.append(input);form.append(l);}
 const status=dialog.querySelector('[data-status]'),body=dialog.querySelector('tbody');function refresh(){const data=rows();body.replaceChildren();for(const r of data.slice(0,250)){const tr=document.createElement('tr');for(const v of [r.class,r.name,r.level,r.material,r.lengthM,r.footprintM2??r.grossAreaM2,r.grossVolumeM3]){const td=document.createElement('td');td.style.cssText='padding:5px;border-top:1px solid #d4cbbb';td.textContent=v==null?'—':typeof v==='number'?v.toFixed(3):v;tr.append(td);}body.append(tr);}status.textContent=data.length+' elementos · '+audit(data).length+' con observaciones · '+chosen.length+' seleccionados · '+Math.min(250,data.length)+' visibles (CSV completo)';}
 dialog.addEventListener('click',ev=>{const act=ev.target.closest('[data-act]')?.dataset.act;if(!act)return;try{if(act==='assign'){const input=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));const changes=prepare(core.state,input,e=>core.layerFor(e).locked||!core.layerFor(e).visible);core.saveHistory();for(const g of changes)for(const e of g.items)e.bim={...g.value};core.updateAll();refresh();core.toast('BIM · '+changes.length+' elementos actualizados');}else if(act==='csv')exportCSV();else if(act==='json')exportJSON();else if(act==='summary')exportSummary();else if(act==='refresh')refresh();}catch(e){status.textContent=String(e.message||e);}});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();refresh();}
 function selectMissing(){const issues=new Set(audit(rows()).map(r=>r.id));const missing=groups(core.state).filter(g=>issues.has(g.key)&&g.items.every(e=>!core.layerFor(e).locked&&core.layerFor(e).visible));core.state.selected=missing.flatMap(g=>g.items.map(e=>e.id));core.updateProps();core.schedule();core.toast('BIM · '+missing.length+' elementos editables con observaciones');}
 const cmds={BIM:open,BIMPROPERTIES:open,BIMPROPIEDADES:open,BIMSCHEDULE:open,BIMCSV:exportCSV,BIMJSON:exportJSON,BIMSUMMARY:exportSummary,BIMRESUMEN:exportSummary,BIMAUDIT:selectMissing,BIMAUDITAR:selectMissing};for(const [k,v] of Object.entries(cmds))if(!ext.commands[k])ext.commands[k]=v;
 core.ribbon.add('annotate','BIM',[{id:'blBimProps',label:'BIM',run:open},{id:'blBimAudit',label:'BIM Audit',run:selectMissing},{id:'blBimCSV',label:'BIM CSV',run:exportCSV}]);core.ribbon.rebuild();root.BlacklineBIM=Object.freeze({...api,open,exportCSV,exportJSON,exportSummary});
})(typeof window!=='undefined'?window:globalThis);