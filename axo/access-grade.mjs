/* Diego's project datum criterion, not a statutory minimum, not an accessibility
   design. Explicit metre elevations only: no terrain or ground-zero inference. */
export const ACCESS_MIN=.20;
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=500;
export const canGradeNative=s=>s?.type==='house'&&!s.p?.pilotis&&!s.planRaised&&!s.design&&(!s.extra?.length||s.accessGrade?.applyNative===true&&s.accessGrade.nativeOrigin==='generated');
export function cleanAccessGrade(s){
 const d=s?.accessGrade;if(!d||typeof d!=='object')return null;
 const mode=d.mode==='proposed'?'proposed':'measured',sidewalk=valid(d.sidewalk)?d.sidewalk:null,requestedFloor=valid(d.requestedFloor)?d.requestedFloor:valid(d.floor)?d.floor:null;
 const minimum=valid(d.minimum)&&d.minimum>=0&&d.minimum<=2?d.minimum:ACCESS_MIN,applyNative=mode==='proposed'&&d.applyNative===true&&canGradeNative(s)&&sidewalk!==null&&requestedFloor!==null&&valid(Math.max(requestedFloor,sidewalk+minimum));
 const floor=applyNative?Math.max(requestedFloor,sidewalk+minimum):requestedFloor;
 return {mode,sidewalk,floor,requestedFloor,minimum,applyNative,...(applyNative?{nativeOrigin:'generated'}:{})};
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
 if(d.mode==='proposed'&&!d.applyNative)out.push(issue('access-proposal-unverified','Proposed finished-floor datum is recorded only; verify it against the actual model before construction.','NPT propuesto registrado solamente; contrastalo con la geometría real antes de construir.'));
 if(Math.abs(deltaM)>1e-7)out.push(issue('accessibility-review','Review accessible access, transitions and local grading requirements with a qualified professional; no ramp or step was generated.','Revisá con profesional la accesibilidad, los encuentros y las exigencias locales de niveles. No se generó rampa ni escalón.',deltaM));
 return out;
}
