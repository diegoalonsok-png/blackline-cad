import {referencePrimitives} from './reference-detail-sources.mjs?v=1';
import {cleanWorkspaceDetails} from './workspace-detail-source.mjs';
const scaleXY=(p,k)=>({...p,x:p.x*k,y:p.y*k});
function scaled(e,k){
 const o={...e};for(const key of ['a','b','c','p','at'])if(e[key]&&Number.isFinite(e[key].x)&&Number.isFinite(e[key].y))o[key]=scaleXY(e[key],k);
 if(Array.isArray(e.pts))o.pts=e.pts.map(p=>scaleXY(p,k));if(Array.isArray(e.holes))o.holes=e.holes.map(P=>P.map(p=>scaleXY(p,k)));
 for(const key of ['r','rx','ry','h'])if(Number.isFinite(e[key]))o[key]=e[key]*k;
 if(e.dxfPattern?.lines)o.dxfPattern={...e.dxfPattern,lines:e.dxfPattern.lines.map(row=>({...row,bx:row.bx*k,by:row.by*k,ox:row.ox*k,oy:row.oy*k,d:(row.d||[]).map(v=>v*k)}))};
 return o;
}
export function workspaceDetailItems(details){
 return cleanWorkspaceDetails(details).map(r=>{
  const title=r.title,base={id:r.id,en:title,es:title,sourceWorkspace:true,group:'workspace',sourceEntityCount:r.entities.length,scale:'1:20'};
  if(!r.metresPerUnit||!['INSUNITS','confirmed'].includes(r.scaleSource))return {...base,unavailable:'units'};
  try{return {...base,...referencePrimitives({unitCode:6,warnings:[],layers:r.layers,entities:r.entities.map(e=>scaled(e,r.metresPerUnit))})}}
  catch(e){return {...base,unavailable:'entities',reason:String(e.message||e).slice(0,140)}}
 });
}
