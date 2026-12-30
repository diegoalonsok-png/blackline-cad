/*
 * Optional 2D-only construction-detail contract. This does not touch a CAD
 * document, create a viewport, or install itself into AXO. The caller must
 * partition once, BEFORE interpretation, scale/bounds, semantic recognition,
 * room detection or model building. Only then may it pass model to planOf().
 *
 * DETAIL-2D is an explicit case-insensitive reserved layer. Do not infer intent
 * from layer names, block names, geometry, proximity, or drawing appearance.
 */
export const DETAIL_LAYER='DETAIL-2D';
export const isDetailLayer=name=>typeof name==='string'&&name.toUpperCase()===DETAIL_LAYER;
const units=Object.freeze({1:.0254,2:.3048,4:.001,5:.01,6:1,14:.1});
const validIndex=(value,n)=>Number.isInteger(value)&&value>=0&&value<n;
const validScale=x=>Number.isFinite(x)&&x>0;
export function detailPartition(d,{confirmedMetresPerUnit=null}={}){
 if(!d||!Array.isArray(d.entities))throw new TypeError('parsed CAD entities required');
 const I=Array.isArray(d.inserts)?d.inserts:[],n=I.length,memo=new Map();
 // Parser src points to nested exploded INSERT, which may have a different
 // layer from its original parent. Follow the bounded ancestor graph.
 function excluded(i){
  const chain=[],seen=new Set();let flag=false;
  while(validIndex(i,n)&&!seen.has(i)){
   if(memo.has(i)){flag=memo.get(i);break}
   seen.add(i);chain.push(i);
   if(isDetailLayer(I[i]?.layer)){flag=true;break}
   i=I[i]?.parent;
  }
  for(const id of chain)memo.set(id,flag);
  return flag;
 }
 const E=new Set(I.map((_,i)=>i).filter(excluded));
 const detail=[],keep=[];
 for(const e of d.entities){
  (isDetailLayer(e.layer)||E.has(e.src)?detail:keep).push(e);
 }
 if(!detail.length&&!E.size)return {model:d,reference:null};
 const remap=new Map(),inserts=[];
 I.forEach((q,i)=>{if(!E.has(i)){remap.set(i,inserts.length);inserts.push(q)}});
 const newInserts=inserts.map(q=>({...q,parent:remap.has(q.parent)?remap.get(q.parent):-1}));
 const entities=keep.map(e=>remap.has(e.src)?{...e,src:remap.get(e.src)}:e);
 // Layer declarations and block definitions remain in original d untouched.
 // Retain source IDs in the reference; they are never used by BIM recognition.
 const model={...d,entities,layers:(d.layers||[]).filter(q=>!isDetailLayer(q.name)),...(Array.isArray(d.inserts)?{inserts:newInserts}:{})};
 let metresPerUnit=null,scaleSource='unconfirmed';
 if(validScale(confirmedMetresPerUnit)){metresPerUnit=confirmedMetresPerUnit;scaleSource='confirmed'}
 else if(d.diagnostics?.unitCodePresent===true&&validScale(units[d.unitCode])){metresPerUnit=units[d.unitCode];scaleSource='INSUNITS'}
 return {model,reference:{
  kind:'detail-reference-2d',version:1,readOnly:true,layer:DETAIL_LAYER,
  entities:structuredClone(detail),sourceInsertIndices:[...E],sourceUnitCode:Number.isInteger(d.unitCode)?d.unitCode:null,
  metresPerUnit,scaleSource
 }};
}
// A physical paper viewport cannot claim a scale when INSUNITS is absent or
// unsupported. It must obtain explicit measurement/calibration first.
export function detailPaperMillimetresPerUnit(reference,denominator){
 if(!validScale(reference?.metresPerUnit)||!validScale(denominator))return null;
 return reference.metresPerUnit*1000/denominator;
}
