/* Dedicated handoff schedules: one editable elevation/plan card per source
   opening type, with fixed 1:50 geometry; no artificial sizes. */
import {joinery} from './joinery.mjs';
export function handoffJoinery(rows,summary,es,num){
 const S=[];if(!summary||!rows.length)return S;
 const limit=16,body=summary.rows.slice(1);for(let i=0;i<body.length;i+=limit){const r=[summary.rows[0],...body.slice(i,i+limit)],part=Math.floor(i/limit)+1,total=Math.ceil(body.length/limit);S.push({...summary,rows:r,H:(r.length+1)*5,joineryList:true,title:summary.title+(total>1?' · '+part+'/'+total:'')})}
 for(const r of rows){const q=joinery([r],es,num,560);if(!q)continue;S.push({...q,joineryCard:r.id,joineryCount:r.n,joineryKind:r.kind,title:r.id+' · '+(es?'Cant. ':'Qty ')+r.n+' · '+(globalThis.BlacklineUnits?.us?globalThis.BlacklineUnits.scale(48):'1:50'),note:es?'Planta y vista':'Plan and elevation'})}
 return S;
}
/* Keep data first and card rows aligned to the top. No nested arbitrary
   packing on the carpentry sheet; if it does not fit, open a continuation. */
export function packJoinery(items,S,gap=9){
 const R=S.room,B=S.kind==='strip'?null:S.block,out=[];let y=R.y;
 for(const group of [items.filter(q=>!q.T?.joineryCard),items.filter(q=>q.T?.joineryCard)]){
  let i=0;while(i<group.length){let row=[],x=R.x,h=0,j=i;
   for(;j<group.length;j++){const q=group[j],H=Math.max(h,q.h),right=B&&y+H>B.y-3?B.x-3:R.x+R.w;if(x+q.w>right+.01||row.some(o=>o.x+o.w>right+.01))break;row.push({...q,x,y});x+=q.w+gap;h=H}
   if(!row.length||y+h>R.y+R.h+.01)return null;
   out.push(...row);y+=h+gap;i=j;
  }
 }
 return out.length===items.length?out:null;
}

/** Discard only transient auto-layout records; manual source-linked details remain. */
export function discardAutoDetails(records,autoIds){for(let i=records.length-1;i>=0;i--)if(autoIds.has(records[i].id))records.splice(i,1);autoIds.clear()}
