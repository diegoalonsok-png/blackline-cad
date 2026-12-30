/* Dedicated handoff schedules: one editable elevation/plan card per source
   opening type, with fixed 1:50 geometry; no artificial sizes. */
import {joinery} from './joinery.mjs?v=regional1';
export function handoffJoinery(rows,summary,es,num,ratio=globalThis.BlacklineUnits?.us?48:50){
 const S=[];if(!summary||!rows.length)return S;
 const limit=16,body=summary.rows.slice(1);for(let i=0;i<body.length;i+=limit){const r=[summary.rows[0],...body.slice(i,i+limit)],part=Math.floor(i/limit)+1,total=Math.ceil(body.length/limit);S.push({...summary,rows:r,H:(r.length+1)*5,joineryList:true,title:summary.title+(total>1?' · '+part+'/'+total:'')})}
 for(const r of rows){const q=joinery([r],es,num,560,ratio);if(!q)continue;S.push({...q,joineryCard:r.id,joineryCount:r.n,joineryKind:r.kind,title:r.id+' · '+(es?'Cant. ':'Qty ')+r.n+' · '+(ratio===48?`1/4\" = 1'-0\"`:'1:'+ratio),note:es?'Planta y vista':'Plan and elevation'})}
 return S;
}
/* Keep data first and card rows aligned to the top. No nested arbitrary
   packing on the carpentry sheet; if it does not fit, open a continuation. */
export function packJoinery(items,S,gap=9){
 const R=S.room,B=S.kind==='strip'?null:S.block,data=items.filter(q=>!q.T?.joineryCard),cards=items.filter(q=>q.T?.joineryCard);
 // Prefer the original document order. If a single greedy row arrangement
 // cannot fit, try alternate shelf orders without changing any dimensions.
 const pack=(groups)=>{const out=[];let y=R.y;for(const group of groups){let i=0;while(i<group.length){let row=[],x=R.x,h=0,j=i;
  for(;j<group.length;j++){const q=group[j],H=Math.max(h,q.h),right=B&&y+H>B.y-3?B.x-3:R.x+R.w;if(x+q.w>right+.01||row.some(o=>o.x+o.w>right+.01))break;row.push({...q,x,y});x+=q.w+gap;h=H}
  if(!row.length||y+h>R.y+R.h+.01)return null;out.push(...row);y+=h+gap;i=j
 }}return out.length===items.length?out:null};
 const original=pack([data,cards]);if(original)return original;
 const tall=l=>[...l].sort((a,b)=>b.h-a.h||b.w-a.w),wide=l=>[...l].sort((a,b)=>b.w-a.w||b.h-a.h);
 for(const d of [data,tall(data),wide(data)])for(const c of [cards,tall(cards),wide(cards)]){if(d===data&&c===cards)continue;const out=pack([d,c]);if(out)return out}
 // Bounded free-rectangle search after shelves fail. Tables still enter first,
 // with cards filling remaining space rather than wasting all rows below
 // a single tall schedule. Keep every physical rectangle and title-block gap.
 if(items.length>100)return null;
 const free=groups=>{const out=[];for(const q of groups.flat()){if(!Number.isFinite(q.w)||!Number.isFinite(q.h)||q.w<=0||q.h<=0)return null;
  const xs=[...new Set([R.x,...out.map(o=>o.x+o.w+gap)])].sort((a,b)=>a-b),ys=[...new Set([R.y,...out.map(o=>o.y+o.h+gap)])].sort((a,b)=>a-b);
  let found=null;for(const y of ys){if(y+q.h>R.y+R.h+.01)continue;for(const x of xs){if(x+q.w>R.x+R.w+.01||B&&x+q.w>B.x-3&&y+q.h>B.y-3)continue;if(out.some(o=>x<o.x+o.w+gap-.01&&x+q.w>o.x-gap+.01&&y<o.y+o.h+gap-.01&&y+q.h>o.y-gap+.01))continue;found={...q,x,y};break}if(found)break}
  if(!found)return null;out.push(found);
 }return out.length===items.length?out:null};
 const area=l=>[...l].sort((a,b)=>b.w*b.h-a.w*a.h);
 for(const d of [data,tall(data),wide(data),area(data)])for(const c of [cards,tall(cards),wide(cards),area(cards)]){const out=free([d,c]);if(out)return out}
 return null;
}

/** Discard only transient auto-layout records; manual source-linked details remain. */
export function discardAutoDetails(records,autoIds){for(let i=records.length-1;i>=0;i--)if(autoIds.has(records[i].id))records.splice(i,1);autoIds.clear()}
