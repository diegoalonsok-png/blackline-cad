/* Diego's project datum criterion, not a statutory minimum, not an accessibility
   design. Explicit metre elevations only: no terrain or ground-zero inference. */
export const ACCESS_MIN=.20;
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=500;
export const canGradeNative=s=>s?.type==='house'&&!s.p?.pilotis&&!s.planRaised&&!s.design&&(!s.extra?.length||s.accessGrade?.applyNative===true&&s.accessGrade.nativeOrigin==='generated');
// Presentation reference is independent of model elevations (always SI metres).
export const LEVEL_REGIONS=['AR','US','EU'];
export function cleanLevelPresentation(p){
 if(!p||typeof p!=='object')return null;const region=LEVEL_REGIONS.includes(p.region)?p.region:'AR',def=region==='AR'?'sidewalk':'house',reference=['sidewalk','house','custom'].includes(p.reference)?p.reference:def,custom=valid(p.custom)?p.custom:null;
 return {region,reference:reference==='custom'&&custom===null?def:reference,...(reference==='custom'&&custom!==null?{custom}:{})};
}
export const levelPresentation=s=>cleanLevelPresentation(s?.accessGrade?.presentation)||{region:'AR',reference:'sidewalk'};
export function cleanAccessGrade(s){
 const d=s?.accessGrade;if(!d||typeof d!=='object')return null;
 const mode=d.mode==='proposed'?'proposed':'measured',sidewalk=valid(d.sidewalk)?d.sidewalk:null,requestedFloor=valid(d.requestedFloor)?d.requestedFloor:valid(d.floor)?d.floor:null;
 const minimum=valid(d.minimum)&&d.minimum>=0&&d.minimum<=2?d.minimum:ACCESS_MIN,applyNative=mode==='proposed'&&d.applyNative===true&&canGradeNative(s)&&sidewalk!==null&&requestedFloor!==null&&valid(Math.max(requestedFloor,sidewalk+minimum));
 const floor=applyNative?Math.max(requestedFloor,sidewalk+minimum):requestedFloor;
 const presentation=cleanLevelPresentation(d.presentation);return {mode,sidewalk,floor,requestedFloor,minimum,applyNative,...(presentation?{presentation}:{}),...(applyNative?{nativeOrigin:'generated'}:{}),...(d.generatedPlan===true&&mode==='proposed'&&!applyNative?{generatedPlan:true}:{})};
}
export const nativeHouseFFL=s=>s?.accessGrade?.applyNative===true&&canGradeNative(s)&&valid(s.accessGrade.floor)?s.accessGrade.floor:null;
const fmt=n=>n.toFixed(2);
export function gradeAudit(s,model){
 const d=s?.accessGrade;if(!d)return [];
 const issue=(code,en,es,deltaM)=>({level:'warn',grade:true,code,en,es,...(Number.isFinite(deltaM)?{deltaM}:{})});
 if(!valid(d.sidewalk)||!valid(d.floor))return [issue('access-datum-missing','Explicit sidewalk and house finished-floor elevations are required. No ground datum or access geometry was assumed.','Faltan las cotas explícitas de vereda y nivel de piso terminado de la casa. No se supusieron niveles ni geometría de acceso.')];
 const deltaM=d.floor-d.sidewalk,out=[];
 if(deltaM<d.minimum-1e-7)out.push(issue('access-grade-minimum',`House FFL ${fmt(d.floor)} m − sidewalk ${fmt(d.sidewalk)} m = ${fmt(deltaM)} m; below the project criterion (${fmt(d.minimum)} m). Model geometry was not moved.`,`NPT casa ${fmt(d.floor)} m − vereda ${fmt(d.sidewalk)} m = ${fmt(deltaM)} m; menor al criterio del proyecto (${fmt(d.minimum)} m). No se desplazó la geometría.`,deltaM));
 if(model?.parts){const heights=model.parts.filter(p=>p.t==='wall'&&Number.isFinite(p.z)&&p.h>1.9).map(p=>p.z);if(heights.length&&Math.min(...heights.map(z=>Math.abs(z-d.floor)))>.06)out.push(issue('access-model-datum-review','Declared FFL differs from the any modeled wall base. Verify against source finish level; model unchanged.','El NPT declarado difiere del arranque de los muros modelados. Contrastalo con la cota de terminación original; modelo sin cambios.'))}
 if(d.mode==='proposed'&&!d.applyNative&&!d.generatedPlan)out.push(issue('access-proposal-unverified','Proposed finished-floor datum is recorded only; verify it against the actual model before construction.','NPT propuesto registrado solamente; contrastalo con la geometría real antes de construir.'));
 if(Math.abs(deltaM)>1e-7)out.push(issue('accessibility-review','Review accessible access, transitions and local grading requirements with a qualified professional; no ramp or step was generated.','Revisá con profesional la accesibilidad, los encuentros y las exigencias locales de niveles. No se generó rampa ni escalón.',deltaM));
 return out;
}

/* Only new construction paths call these helpers. Saved 3D projects are never
   migrated. DXF parsing is planar, so explicit/uncertain vertical evidence must
   not silently acquire a new project datum. */
export const newHouseGrade=()=>({mode:'proposed',sidewalk:0,floor:ACCESS_MIN,requestedFloor:ACCESS_MIN,minimum:ACCESS_MIN,applyNative:true,nativeOrigin:'generated'});
export const raisedGrade=()=>({...newHouseGrade(),applyNative:false,generatedPlan:true});
export function newNativeHouse(spec){return canGradeNative(spec)&&!spec.accessGrade&&!spec.levels?.length?{...spec,accessGrade:newHouseGrade()}:spec}
export function sourcePlanDatum(text,scale,labels=[]){
 if(typeof text!=='string'||!Number.isFinite(scale)||scale<=0)return {kind:'ambiguous'};
 if(labels.some(q=>/(?:\bNPT\b|\bFFL\b|nivel de piso|finished.floor|cota de nivel|datum|\bvereda\b|\bsidewalk\b)/i.test(String(q.s||''))))return {kind:'ambiguous'};
 // A nonzero OCS elevation, 3D primitive or varied geometry Z is a hold; only
 // a consistent world-space LINE elevation can be retained as measured Z.
 let section='',type='',world=[],other=false,otherGeometry=false,record=[],pending=false;
 const close=()=>{if(section!=='ENTITIES'&&section!=='BLOCKS')return;const z=record.filter(([c])=>c===30||c===31||c===38).map(q=>+q[1]);if(z.some(v=>!Number.isFinite(v)))other=true;
  if(type==='LINE'&&section==='ENTITIES'){const a=record.find(q=>q[0]===30),b=record.find(q=>q[0]===31);world.push((a?+a[1]:0)*scale,(b?+b[1]:0)*scale)}
  else if(z.some(v=>Math.abs(v*scale)>.001)||/^(?:3DSOLID|3DFACE|BODY|SURFACE|MESH|REGION)$/.test(type))other=true;
  if(section==='ENTITIES'&&/^(?:LWPOLYLINE|POLYLINE|VERTEX|ARC|CIRCLE|ELLIPSE|SPLINE|INSERT)$/.test(type))otherGeometry=true;
  if(record.some(([c,v])=>c===210&&Math.abs(+v)>.001||c===220&&Math.abs(+v)>.001||c===230&&Math.abs(+v-1)>.001))other=true;
 };
 const lines=text.split(/\r?\n/);for(let i=0;i+1<lines.length;i+=2){const c=+lines[i].trim(),v=lines[i+1].trim();if(c===0){close();record=[];type=v;pending=v==='SECTION';if(v==='ENDSEC')section=''}else if(pending&&c===2){section=v;pending=false}else record.push([c,v])}close();
 if(other)return {kind:'ambiguous'};
 if(!world.length||world.every(v=>Math.abs(v)<=.001))return {kind:'flat'};
 if(!otherGeometry&&world.every(v=>Number.isFinite(v)&&Math.abs(v-world[0])<=.001)&&Math.abs(world[0])<=500&&Math.abs(world[0])>.001)return {kind:'source-z',z:+world[0].toFixed(3)};
 return {kind:'ambiguous'}
}
export function cleanPlanDatum(q){if(!q||!['flat','source-z','ambiguous'].includes(q.kind))return null;return q.kind==='source-z'&&valid(q.z)?{kind:q.kind,z:q.z}:q.kind==='source-z'?{kind:'ambiguous'}:{kind:q.kind}}
export const shiftRaised=(pieces,z)=>z?pieces.map(p=>({...p,z:+((Number.isFinite(p.z)?p.z:0)+z).toFixed(4)})):pieces;
