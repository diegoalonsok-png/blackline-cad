/* Intense sun is an explicit presentation preset. No scene or source geometry is changed.
   A separate previous state keeps choosing another style from silently inheriting its defaults. */
export const INTENSE_SUN='intense-sun';
export const sunPresetDefaults=Object.freeze({sunlight:true,shadows:true,clearGlass:true,curtains:false,objectLights:false,sunStrength:100,sunColor:'#fffdf3',sunAltitude:28,sunAzimuth:null});
export const sunShadowDefaults=Object.freeze({on:true,c:'#20272e',k:100});
export function solarPresetControl(presentation,shadow,lighting){
 let before=null;
 const snapshot=(o,k)=>Object.fromEntries(Object.keys(k).map(key=>[key,o[key]]));
 return k=>{
   if(k===INTENSE_SUN){
    if(before)return;
    before={presentation:snapshot(presentation,sunPresetDefaults),shadow:snapshot(shadow,sunShadowDefaults),on:lighting.on};
    Object.assign(presentation,sunPresetDefaults);Object.assign(shadow,sunShadowDefaults);lighting.on=false;
   }else if(before){
    Object.assign(presentation,before.presentation);Object.assign(shadow,before.shadow);lighting.on=before.on;before=null;
   }
 };
}
