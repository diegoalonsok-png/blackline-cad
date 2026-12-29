/* Film presentation uses the same AXO WebGL uniforms as Styles (axoView).
 * Separate, per-film settings; never mutate the source Stage or sun tab. */
const clamp=(v,d=0)=>Number.isFinite(+v)?Math.max(0,Math.min(100,+v)):d;
export function filmEffects(stage,sun={}){
 const u=stage.u;
 return {shadows:sun.on!==false,shadowStrength:clamp(sun.force??60),sunlight:false,sunStrength:65,sunColor:'#fff1ca',roomLights:(u.lampN?.value||0)>0,objectLights:false,glass:(u.clear_?.value??1)<.99,enhanced:(u.stylesDetail?.value||0)>.5};
}
export function filmLight(stage,settings,sun){
 const u=stage.u;
 u.sunOn.value=settings.shadows&&sun.up?1:0;
 u.sun.value.set(...sun.dir);
 u.stylesSunPower.value=settings.sunlight&&sun.up?clamp(settings.sunStrength)/100:0;
 const color=/^#[0-9a-f]{6}$/i.test(settings.sunColor)?settings.sunColor:'#fff1ca';
 u.stylesSunTint.value.set(...[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255));
}
