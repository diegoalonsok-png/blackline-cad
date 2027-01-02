/* Shortcuts for the renderer AXO already implements. Camera, geometry and sheet appearance are not changed here.
 * Mode 2 is visible-edge linework, not all hidden-edge wireframe. FlatStage has no style uniform. */
import {LOOK_NAMES} from './looks.js?v=9';
const MODES=[['1','Shaded white model','Maqueta blanca sombreada'],['2','Linework · visible edges','Líneas · aristas visibles'],['3','X-ray','Rayos X']];
export const styleValue=(hasMode,mode,ink)=>hasMode&&Number.isInteger(+mode)&&+mode>0&&+mode<=3?'mode:'+Number(mode):'ink:'+(Object.hasOwn(LOOK_NAMES,ink)?ink:'plugin');
export function viewStyleOptions(hasMode,t){
 const label=(en,es)=>t(en,es);
 return [{value:'ink:plugin',text:label('Colour · model inks','Color · tintas del modelo')},...MODES.map(([n,en,es])=>({value:'mode:'+n,text:label(en,es)+(hasMode?'':label(' · WebGL required',' · requiere WebGL')),disabled:!hasMode})),...Object.entries(LOOK_NAMES).filter(([k])=>k!=='plugin').map(([k,n])=>({value:'ink:'+k,text:t(...n)}))];
}
export function mountViewStyle({stage,ed,t,ink,embed=false}){
 if(embed)return null;const views=document.getElementById('views'),orient=views?.querySelector(':scope > select');if(!orient||document.getElementById('axo-view-style'))return null;
 const wrap=document.createElement('div'),s=document.createElement('select');wrap.className='axo-view-pickers';s.id='axo-view-style';orient.before(wrap);wrap.append(orient,s);
 const hasMode=()=>!!stage.u?.style;
 const sync=()=>{s.value=styleValue(hasMode(),stage.u?.style?.value,ink.get())};
 const words=()=>{s.setAttribute('aria-label',t('Visual style','Estilo visual'));s.title=hasMode()?t('Visual style (model, not the camera)','Estilo visual (modelo, no cámara)'):t('Ink palettes are available. White, lines and X-ray render modes require WebGL.','Las paletas de tinta están disponibles. Los modos blanco, líneas y rayos X requieren WebGL.');s.replaceChildren(...viewStyleOptions(hasMode(),t).map(q=>{const o=new Option(q.text,q.value);o.disabled=!!q.disabled;return o}));sync()};
 s.addEventListener('change',()=>{const [kind,key]=s.value.split(':');if(kind==='mode'&&hasMode()&&/^[1-3]$/.test(key))ed.setStyle(+key);else if(kind==='ink'&&Object.hasOwn(LOOK_NAMES,key)){ed.setStyle(0);if(ink.get()!==key)ink.set(key)}sync()});
 document.addEventListener('axo-style',sync);document.addEventListener('axo-ink',sync);
 new MutationObserver(words).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});words();return {sync,words};
}
