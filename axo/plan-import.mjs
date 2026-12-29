/* Bounded import provenance: AEC proxy graphics are reference geometry, not parametric AEC objects. */
import {readDwgWithAecPolicy} from '../cad-dwg-aec.mjs?v=1';
const aecType=t=>/^(?:AEC(?:_|[A-Z])|ACAD_PROXY_ENTITY)/i.test(t||'');
const int=v=>Number.isSafeInteger(v)&&v>=0?Math.min(v,1e7):0;
const types=v=>[...new Set((Array.isArray(v)?v:[]).filter(x=>typeof x==='string'&&/^[A-Z0-9_]+$/i.test(x)&&x.length<=80))].slice(0,80);
export function cleanPlanImport(v){
 if(!v||!['DWG','DXF'].includes(v.format))return null;
 const auxiliary=int(v.auxiliary),omitted=int(v.omitted),simplified=int(v.simplified);
 if(!auxiliary&&!omitted&&!simplified&&v.partial!==true)return null;
 return {format:v.format,partial:v.partial===true,requiresReview:v.requiresReview===true||omitted>0||simplified>0,auxiliary,omitted,simplified,classes:types(v.classes),unitCode:int(v.unitCode),unitCodePresent:v.unitCodePresent===true,...(Number.isFinite(v.scale)&&v.scale>0?{scale:v.scale}:{}),...(Array.isArray(v.sourceOrigin)&&v.sourceOrigin.length===2&&v.sourceOrigin.every(Number.isFinite)?{sourceOrigin:[...v.sourceOrigin]}:{})};
}
export function mergePlanImport(a,b){if(!a)return b||null;if(!b)return a;return cleanPlanImport({format:a.format==='DWG'||b.format==='DWG'?'DWG':'DXF',partial:a.partial||b.partial,requiresReview:a.requiresReview||b.requiresReview,auxiliary:a.auxiliary+b.auxiliary,omitted:a.omitted+b.omitted,simplified:a.simplified+b.simplified,classes:[...a.classes,...b.classes],unitCode:a.unitCode===b.unitCode?a.unitCode:0,unitCodePresent:a.unitCodePresent&&b.unitCodePresent&&a.unitCode===b.unitCode})}
export function planImportReview(parsed,format,omissions=null){
 const E=parsed?.diagnostics?.events||[],classes=[...(omissions?.classes||[])];let auxiliary=int(omissions?.auxiliary),omitted=int(omissions?.entities),simplified=0;
 for(const e of E){
  if(e.kind==='limitation'&&/^Registro AEC auxiliar no interpretado · /i.test(e.reason||'')){auxiliary+=int(e.count);classes.push(String(e.reason).split(' · ').at(-1));continue}
  if(!aecType(e.type))continue;
  if(e.kind==='omitted'||e.reason==='proxy-no-geometry'){omitted+=int(e.count);classes.push(e.type)}
  else if(e.kind==='simplified'||e.reason==='proxy-geometry-only'){simplified+=int(e.count);classes.push(e.type)}
 }
 return cleanPlanImport({format,partial:!!omissions,requiresReview:!!omissions&&!omissions.metadataOnly||omitted>0||simplified>0,auxiliary,omitted,simplified,classes,unitCode:parsed?.unitCode,unitCodePresent:parsed?.diagnostics?.unitCodePresent===true});
}
export async function dwgPlanRead(f,convert,permitPartial=false){
 let denied=null,attemptedPartial=false;
 try{const {output,omissions}=await readDwgWithAecPolicy(partial=>{attemptedPartial=partial;return convert(f,partial)},o=>{if(permitPartial)return true;denied=o;return false});return {text:output,omissions}}
 catch(error){if(denied){const e=Error('aec-review');e.omissions=denied;throw e}if(attemptedPartial){const e=Error('aec-partial-failed');e.partialFailure=true;throw e}throw error}
}
export function importWarning(t,r){
 if(!r)return '';
 if(r.requiresReview)return t('Partial AEC reference. Some original architectural objects or parametric properties could not be recovered. Only available geometry is shown; review it before estimating a 3D model.','Referencia AEC parcial. No se recuperaron algunos objetos arquitectónicos originales o propiedades paramétricas. Se muestra sólo la geometría disponible; revisala antes de estimar un modelo 3D.');
 return t('Geometry opened; auxiliary AEC styles/properties are not editable. Original AEC data stays in the source file.','Geometría abierta; los estilos y propiedades AEC auxiliares no son editables. Los datos originales AEC permanecen en el archivo fuente.');
}
