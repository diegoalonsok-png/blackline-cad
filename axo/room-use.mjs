/* Blackline · room-use metadata and guarded classification. Labels are measurements
 * of the imported annotation, not a reason to fabricate fixtures or partitions. */
const finite=Number.isFinite;
const cleanText=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,72);
const normal=v=>cleanText(v).replace(/Ã±/g,'ñ').replace(/Ã³/g,'ó').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const STORAGE=/\b(?:closets?|wardrobes?|shel(?:f|ves)|storage|placard|ropero|estanteria|guardado|deposito|alacena)\b/i;
const WET=/\b(?:basins?|washbasin|lavatorio|lavabo|vanitory|bacha|wc|toilet|inodoro|bidet|bide|shower|ducha|tub|banera|washing machine|washer|lavarropas|laundry)\b/i;
const LAUNDRY=/^(?:lavadero|lavanderia|laundry(?: room)?|utility room)(?:\s*\d+)?$/i;
const SOURCE_STORAGE=/^(?:deposito|guardado|placard|closet|storage(?: room)?|store(?: room)?|vestidor|despensa)(?:\s*\d+)?$/i;
const SOURCE_HALL=/^(?:hall|paso|pasillo|circulacion|corridor|hallway)(?:\s*\d+)?$/i;
const named=(en,es)=>({en,es});
export const evidenceOf=names=>({storage:names.some(n=>STORAGE.test(normal(n))),wet:names.some(n=>WET.test(normal(n)))});
export function sourceUse(text){
 const s=normal(text);
 if(LAUNDRY.test(s))return {key:'laundry',name:named('Laundry','Lavadero')};
 if(SOURCE_STORAGE.test(s))return {key:'storage',name:named('Storage','Guardado')};
 if(SOURCE_HALL.test(s))return {key:'hall',name:named('Hall','Paso')};
 return null;
}
/** Preserve trustworthy use labels from every physically aligned source level.
 * Unknown text (dimensions, level markers, notes) is intentionally ignored. */
export function labelsFromPlan(plan){
 const levels=Array.isArray(plan?.levels)&&plan.levels.length?plan.levels:[{z:0,plan}];
 return cleanRoomLabels(levels.flatMap(l=>(l.plan?.labels||[]).map(q=>({...q,z:l.z}))));
}
export function cleanRoomLabels(value){
 return (Array.isArray(value)?value:[]).slice(0,400).filter(q=>q&&[q.x,q.y,q.z].every(finite)&&sourceUse(q.s)).map(q=>({x:q.x,y:q.y,z:q.z,s:cleanText(q.s)}));
}
export function cleanRoomOverrides(value){
 return (Array.isArray(value)?value:[]).slice(0,300).filter(q=>q&&[q.x,q.y,q.z,q.area].every(finite)&&q.area>0&&typeof q.en==='string'&&typeof q.es==='string'&&cleanText(q.en)&&cleanText(q.es)).map(q=>({x:q.x,y:q.y,z:q.z,area:q.area,en:cleanText(q.en),es:cleanText(q.es)}));
}
const onLevel=(x,z)=>Math.abs(x.z-z)<.12;
const generic=r=>/^(Hall|Room)(?: \d+)?$/.test(r.name.en);
/** Called only after the measured openings are counted. The flood-fill's
 * geometric topology and actual object evidence both participate. */
export function refineRoomUses(rooms,z,labels=[],overrides=[]){
 const byRoom=new Map();for(const label of labels){if(!onLevel(label,z))continue;const r=rooms.at?.(label.x,label.y);if(!r)continue;const use=sourceUse(label.s);if(!use)continue;const list=byRoom.get(r)||[];list.push({...use,label:label.s});byRoom.set(r,list)}
 for(const r of rooms){
  const wet=!!r.evidence?.wet,storage=!!r.evidence?.storage,deadend=r.doors===1&&r.area<=9,other=r.kinds?.length>0;
  const source=byRoom.get(r)||[],keys=[...new Set(source.map(v=>v.key))];
  if(source.length)r.sourceLabels=source.map(q=>q.label);
  /* Una mesada con pileta en un ambiente rotulado «Lavadero» no lo vuelve cocina. */const sinkRoom=keys[0]==='laundry'&&/^Kitchen(?: \d+)?$/.test(r.name.en)&&r.area<14;
  if(keys.length===1&&(generic(r)||sinkRoom)){
   const use=source[0];
   // Explicit laundry annotation takes precedence over a generic hall. A basin
   // agrees with laundry and does not by itself establish a bathroom.
   if(use.key==='laundry'||use.key==='storage'&&!wet&&!other||use.key==='hall'&&!storage&&!wet){
    r.name=use.name;r.nameSource='source';r.use=use.key;
   }else r.useReview='conflicting-source';
  }else if(keys.length>1||keys.length===1&&!generic(r)&&!r.use&&!r.nameSource)r.useReview='conflicting-source';
  if(!r.nameSource&&generic(r)&&deadend&&!source.length){
   if(storage&&!wet&&!other){r.name=named('Storage','Guardado');r.use='storage';r.nameSource='evidence'}
   else if(wet||r.area<4)r.useReview=wet?'wet-fixtures':'unconfirmed-hall';
  }
  if(generic(r)&&wet&&!r.nameSource)r.useReview||='wet-fixtures';
  const matches=overrides.filter(q=>onLevel(q,z)&&rooms.at?.(q.x,q.y)===r&&Math.abs(q.area-r.area)<=Math.max(.15,r.area*.08));
  if(matches.length===1){const q=matches[0];r.name=named(q.en,q.es);r.nameSource='manual';r.use=sourceUse(q.en)?.key||sourceUse(q.es)?.key||'';delete r.useReview}
 }
 return rooms;
}
/** Capture a local override by a strict inside point, floor and measured area.
 * Moving/merging another room will not inherit this name silently. */
export function setRoomOverride(old,r,z,name){
 const mark={x:r.x,y:r.y,z,area:r.area,en:cleanText(name?.en),es:cleanText(name?.es)};
 const next=cleanRoomOverrides(old).filter(q=>!onLevel(q,z)||Math.hypot(q.x-r.x,q.y-r.y)>.06||Math.abs(q.area-r.area)>.12);
 if(mark.en&&mark.es)next.push(mark);
 return next;
}
