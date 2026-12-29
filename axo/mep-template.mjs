/* Batch only real plan/cut views and source-backed installation geometry.
 * No automatic route, floor, section plane, riser or height is invented. */
const plan=v=>/^plan\d+$/.test(v?.id||'')&&v.el===90&&Number.isFinite(v.cut);
const section=v=>['long','cross'].includes(v?.id)&&Array.isArray(v.side)&&v.side.length===4&&v.side.every(Number.isFinite)&&Math.hypot(...v.side.slice(0,3))>1e-8;
const present=(q,keys)=>Array.isArray(q)&&q.some(x=>keys.has(x.system))||Array.isArray(q?.tags)&&q.tags.some(x=>keys.has(x.system))||Array.isArray(q?.symbols)&&q.symbols.some(x=>keys.has(x.system));
const source=(v,keys,geometryFor)=>present(geometryFor(v),keys);
export function chooseMEPTemplate(views,systems,geometryFor,{includeNoZ=false}={}){
 const keys=new Set(systems||[]),seen=new Set(),V=(views||[]).filter(v=>v&&!seen.has(v.id)&&(seen.add(v.id),true)),P=V.filter(plan),C=['long','cross'].map(id=>V.find(v=>v.id===id&&section(v))).filter(Boolean);
 const plans=P.filter(v=>source(v,keys,geometryFor)),sections=C.filter(v=>source(v,keys,geometryFor)),withoutSource=P.filter(v=>!plans.includes(v)).map(v=>v.id),noZ=C.filter(v=>!sections.includes(v)),unavailable=['long','cross'].filter(id=>!C.some(v=>v.id===id));
 const includedNoZ=includeNoZ&&(plans.length||sections.length)?noZ:[],all=[...plans,...sections,...includedNoZ].sort((a,b)=>plan(a)!==plan(b)?plan(a)?-1:1:plan(a)?P.indexOf(a)-P.indexOf(b):C.indexOf(a)-C.indexOf(b));
 return {views:all,planIds:plans.map(v=>v.id),sectionIds:sections.map(v=>v.id),missingFloors:withoutSource,missingSections:noZ.map(v=>v.id),unavailableSections:unavailable,includedNoZ:includedNoZ.map(v=>v.id)};
}
