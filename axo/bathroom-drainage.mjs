/* Source-backed sanitary drawing convention. Roles come only from explicit
 * source layer names or symbol metadata. No hydraulic inference or routing. */
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const DRAIN_COLOURS=Object.freeze({branch:'#805027',main:'#c32222',unknown:'#64676b'});
export const DRAIN_LABELS=Object.freeze({branch:['Wastewater branch','Ramal de aguas residuales'],main:['Cloacal / stated collector','Cloacal / colector indicado'],unknown:['Unspecified sewer role','Desagüe sin rol especificado']});
export function drainRole(q){
 const role=q?.symbol?.role||q?.role;if(role==='main'||role==='branch')return role;
 const n=norm(q?.layer),branch=/\b(?:ramal|ramales|branch|wastewater|waste water|greywater|graywater|aguas? residuales|aguas? grises|desague(?:s)? secundario(?:s)?)\b/.test(n),main=/\b(?:troncal|trunk|main|colector|collector|principal)\b/.test(n);
 if(branch&&main)return 'unknown';
 if(branch)return 'branch';if(main||/\b(?:cloacal(?:es)?|cloaca(?:s)?)\b/.test(n))return 'main';return 'unknown';
}
export const drainColour=q=>DRAIN_COLOURS[drainRole(q)];
export function drainageRows(g){
 const all=[...(g||[]),...(g?.symbols||[])].filter(q=>q.system==='sewer');
 return ['branch','main','unknown'].map(role=>({role,colour:DRAIN_COLOURS[role],label:DRAIN_LABELS[role],present:all.some(q=>drainRole(q)===role)}));
}
/** Crop only to measured source room spans and known route positions. Include
 * kitchen/laundry/toilet/bath as a wet-zone cluster, never guessed boundaries. */
export function wetRoomBounds(rooms,geometry,{margin=.45}={}){
 const wet=(rooms||[]).filter(r=>/\b(?:bano(?:s)?|bath(?:room)?s?|toilet(?:te)?s?|wc|lavadero|laundry|cocina|kitchen|aseo)\b/.test(norm((r.name?.es||'')+' '+(r.name?.en||''))));
 const pts=wet.flatMap(r=>(r.spans||[]).filter(s=>[s.x0,s.y0,s.x1,s.y1].every(Number.isFinite)&&s.x1>s.x0&&s.y1>s.y0).flatMap(s=>[[s.x0,s.y0],[s.x1,s.y1]]));
 if(!pts.length)return null;
 // Existing documented sewer traces are included so crop never silently drops a trunk.
 for(const q of geometry||[])if(q.system==='sewer')for(const p of [q.a,q.b])if(Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite))pts.push(p);
 for(const q of geometry?.symbols||[])if(q.system==='sewer'&&q.anchor?.length===2&&q.anchor.every(Number.isFinite)){pts.push(q.anchor);const R=Math.max(q.symbol?.lengthM>0?q.symbol.lengthM/2:0,q.symbol?.armM>0?q.symbol.armM:0)+(q.symbol?.diameterM||0)/2;if(R>0)pts.push([q.anchor[0]-R,q.anchor[1]-R],[q.anchor[0]+R,q.anchor[1]+R])}
 return [Math.min(...pts.map(p=>p[0]))-margin,Math.min(...pts.map(p=>p[1]))-margin,Math.max(...pts.map(p=>p[0]))+margin,Math.max(...pts.map(p=>p[1]))+margin];
}
