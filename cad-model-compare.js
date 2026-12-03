/* Read-only comparison of CAD model records. Exact values, no rounding or coordinate alignment. */
(function(root){
'use strict';
function canonical(value,omitId=false){
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(v=>canonical(v)).join(',')+']';
 return '{'+Object.keys(value).filter(k=>!(omitId&&k==='id')&&value[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
}
function compare(current,previous){
 if(current.unit!==previous.unit)throw Error('Las unidades deben coincidir para comparar sin alterar la escala.');
 if(!Array.isArray(current.entities)||!Array.isArray(previous.entities))throw Error('Modelo inválido');
 if(current.entities.length+previous.entities.length>700000)throw Error('Comparación superior a 700.000 entidades; dividí el proyecto.');
 const rows=new Map(),removed=[],added=[],old=new Map(),changedBlocks=[],changedLayers=[];
 function row(e,kind){const layer=String(e.layer||'0'),type=String(e.type||'?'),key=JSON.stringify([layer,type]);if(!rows.has(key))rows.set(key,{layer,type,added:0,removed:0});rows.get(key)[kind]++;}
 // Prefer equal geometry AND equal IDs before matching geometry alone.
 // Otherwise identical overlapping objects can highlight the wrong removed ID.
 for(const e of previous.entities){
  const key=canonical(e,true);let item=old.get(key);
  if(!item){item={list:[],cursor:0};old.set(key,item);}
  item.list.push(e);
 }
 // Allocate identity indexes only for duplicate signatures, not every entity.
 for(const item of old.values())if(item.list.length>1){
  item.ids=new Map();item.used=new Set();
  item.list.forEach((e,index)=>{if(e.id==null)return;let same=item.ids.get(e.id);if(!same){same={list:[],cursor:0};item.ids.set(e.id,same);}same.list.push(index);});
 }
 const pending=[];let unchanged=0;
 for(const e of current.entities){
  const item=old.get(canonical(e,true));
  if(item&&item.list.length===1&&item.cursor===0&&e.id!=null&&item.list[0].id===e.id){item.cursor=1;unchanged++;continue;}
  const same=e.id!=null&&item?.ids?.get(e.id);
  if(same&&same.cursor<same.list.length){item.used.add(same.list[same.cursor++]);unchanged++;}
  else pending.push({e,item});
 }
 for(const {e,item} of pending){
  if(item?.used){while(item.cursor<item.list.length&&item.used.has(item.cursor))item.cursor++;}
  if(item&&item.cursor<item.list.length){item.used?.add(item.cursor);item.cursor++;unchanged++;}
  else{added.push(e.id);row(e,'added');}
 }
 for(const item of old.values())for(let i=0;i<item.list.length;i++)if(item.used?!item.used.has(i):i>=item.cursor){const e=item.list[i];removed.push(e.id);row(e,'removed');}
 const diff=(a,b,out)=>{const names=new Set([...Object.keys(a||{}),...Object.keys(b||{})]);for(const name of names){const x=Object.prototype.hasOwnProperty.call(a||{},name),y=Object.prototype.hasOwnProperty.call(b||{},name);if(!x||!y||canonical(a[name])!==canonical(b[name]))out.push({name,kind:!x?'removed':!y?'added':'changed'});}};
 const defs=doc=>Object.fromEntries(Object.entries(doc.blocks||{}).map(([name,d])=>[name,{entities:d.entities||[],parametric:d.parametric||null,dynamic2d:d.dynamic2d||null,base:d.base||null,libraryLayer0:!!d.libraryLayer0,preserveLayers:!!d.preserveLayers,dyn:d.dyn||null,arq:d.arq||null}]));
 const layers=doc=>Object.fromEntries((doc.layers||[]).map(l=>[l.id||l.name,l]));
 diff(defs(current),defs(previous),changedBlocks);diff(layers(current),layers(previous),changedLayers);
 const blockNames=new Set(changedBlocks.map(x=>x.name)),layerNames=new Set(changedLayers.map(x=>x.name));
 // Propagate definition and layer changes through nested block references.
 // Reverse dependencies keep the traversal linear and terminate on cycles.
 const parents=new Map(),queue=[...blockNames];
 const mark=name=>{if(!blockNames.has(name)){blockNames.add(name);queue.push(name);}};
 for(const [name,def] of Object.entries(current.blocks||{})){
  for(const e of def.entities||[]){
   if(layerNames.has(e.layer))mark(name);
   if(e.type==='blockRef'&&typeof e.blockName==='string'){
    if(!parents.has(e.blockName))parents.set(e.blockName,new Set());
    parents.get(e.blockName).add(name);
   }
  }
 }
 for(let i=0;i<queue.length;i++)for(const name of parents.get(queue[i])||[])mark(name);
 const affected=current.entities.filter(e=>(e.type==='blockRef'&&blockNames.has(e.blockName))||layerNames.has(e.layer)).map(e=>e.id);
 return {unchanged,added,removed,affected,rows:[...rows.values()].sort((a,b)=>a.layer.localeCompare(b.layer)||a.type.localeCompare(b.type)),changedBlocks,changedLayers};
}
root.CAD2DCompare={compare};
})(globalThis);
