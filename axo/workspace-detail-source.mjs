import {detailPartition,isDetailLayer} from './detail-reference-2d.mjs';
const MAX=20,BUDGET=600000,validId=id=>typeof id==='string'&&/^workspace-detail-[a-z0-9-]{1,48}$/.test(id),hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(36)};
export const isWorkspaceDetailId=validId;
function cleanOne(r){
 if(!r||r.kind!=='detail-reference-2d'||r.version!==1||!validId(r.id)||!Array.isArray(r.entities)||!r.entities.length||r.entities.length>8000)return null;
 let text;try{text=JSON.stringify({entities:r.entities,layers:Array.isArray(r.layers)?r.layers:[]})}catch{return null}if(text.length>BUDGET)return null;
 let payload;try{payload=JSON.parse(text)}catch{return null}
 if(payload.entities.some(e=>!e||typeof e.type!=='string'||typeof e.layer!=='string'))return null;
 return {kind:'detail-reference-2d',version:1,id:r.id,readOnly:true,title:String(r.title||'2D detail').slice(0,80),layer:'DETAIL-2D',sourceUnitCode:Number.isInteger(r.sourceUnitCode)?r.sourceUnitCode:null,metresPerUnit:Number.isFinite(r.metresPerUnit)&&r.metresPerUnit>0?r.metresPerUnit:null,scaleSource:['INSUNITS','confirmed'].includes(r.scaleSource)?r.scaleSource:'unconfirmed',entities:payload.entities,layers:payload.layers};
}
export function cleanWorkspaceDetails(value){
 if(!Array.isArray(value))return [];const out=[],seen=new Set();let size=0;
 for(const r of value.slice(0,MAX)){const q=cleanOne(r);if(!q||seen.has(q.id))continue;const n=JSON.stringify(q).length;if(size+n>BUDGET)break;size+=n;seen.add(q.id);out.push(q)}
 return out;
}
// Explicit reserved layer controls routing. Entire native DXF remains unchanged.
// One independently selectable reference per topmost tagged INSERT; loose
// tagged entities form a separate reference, never interpreted by 3D.
export function workspaceDetailImport(parsed,{previous=[]}={}){
 const {model,reference}=detailPartition(parsed);if(!reference)return {model,details:cleanWorkspaceDetails(previous),added:0};
 const insertTree=parsed.inserts||[],group=new Map();
 const topTag=e=>{let k=e.src,top=-1,seen=new Set();while(Number.isInteger(k)&&k>=0&&k<insertTree.length&&!seen.has(k)){seen.add(k);if(isDetailLayer(insertTree[k]?.layer))top=k;k=insertTree[k]?.parent}return top};
 for(const e of reference.entities){const k=topTag(e);if(!group.has(k))group.set(k,[]);group.get(k).push(e)}
 const base=cleanWorkspaceDetails(previous),newRefs=[];
 for(const [k,entities] of group){const layers=(parsed.layers||[]).filter(l=>entities.some(e=>e.layer===(l.name||l.id))),title=k>=0?String(insertTree[k]?.name||'2D detail'):'DETAIL-2D',id='workspace-detail-'+hash(JSON.stringify({entities,unit:reference.sourceUnitCode,title}))+'-'+(k+1).toString(36);
  newRefs.push({...reference,id,title,entities,layers});
 }
 const candidate=[...base,...newRefs.filter(r=>!base.some(q=>q.id===r.id))],details=cleanWorkspaceDetails(candidate);
 if(details.length!==candidate.length)throw Error('detail-reference-budget');
 return {model,details,added:details.length-base.length};
}
