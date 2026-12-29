/* Editing native hosted openings must preserve their host and measured anchor.
 * Type edits and dimensional edits may resize a hole, never silently rehost,
 * clip, move it away from its insertion point or remove it from a wall. */
import {build} from './model.mjs';
const near=(a,b,t=.015)=>Math.abs(a-b)<=t;
export const isOpening=e=>['door','window','glassdoor'].includes(e?.o);
function rows(model,id){
 return model.parts.flatMap(w=>w.t==='wall'?(w.openings||[]).filter(o=>o.own===id&&!o.void).map(o=>({wall:w.own||w.g,at:o.at,w:o.w,h:o.h,sill:o.sill})):[]);
}
export function preservesOpeningHosts(spec,model,extra,ids,nextTypes=spec.familyTypes){
 const checks=[...new Set(ids)].filter(id=>isOpening(spec.extra?.[id-1])&&isOpening(extra[id-1])).map(id=>({id,old:rows(model,id)})).filter(q=>q.old.length);
 if(!checks.length)return true;
 const candidate=build({...spec,familyTypes:nextTypes,extra});
 for(const {id,old} of checks){
  const next=rows(candidate,id),p=extra[id-1].p,s0=spec.extra[id-1].p;
  if(next.length!==old.length)return false;
  const outstanding=next.slice();
  for(const o of old){
   const j=outstanding.findIndex(q=>q.wall===o.wall&&near(q.at,o.at));
   if(j<0)return false;
   const q=outstanding.splice(j,1)[0],sill=o.sill+(p.sill||0)-(s0.sill||0);
   const wantedW=p.w===s0.w?o.w:p.w,wantedH=p.h===s0.h?o.h:p.h;
   if(!near(q.w,wantedW,.002)||!near(q.h,wantedH,.002)||!near(q.sill,sill,.002))return false;
  }
 }
 return true;
}
