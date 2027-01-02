/* CAD2D3D · recibe una planta que manda otro programa de la suite (2 ene 2027).
   «/?mode=workspace#plan=<id>»: Axo, Plans, Styles, Convert o Image to CAD dejan el DXF o el DWG en la caché
   «blackline-paso» (assets/suite-paso.js) y acá se abre como dibujo, con su nombre, sus capas y sus bloques.
   Sólo se lee y se borra esa clave. Si la planta no llega, se dice; no se abre otra cosa en su lugar. */
(function(g){
'use strict';
const m=/^#plan=(\w{6,24})$/.exec(location.hash);if(!m)return;
const id=m[1],KEY='/axo/paso/'+id;
try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
const es=()=>(g.BlacklineUILanguage?.getLanguage?.()||document.documentElement.lang||'').startsWith('es');
const say=(en,sp)=>{try{g.CAD2D_CORE?.toast?.(es()?sp:en)}catch(e){}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function ready(){for(let i=0;i<150;i++){if(typeof g.CAD2D_CORE?.openDrawing==='function'&&g.CAD2D_CORE?.state&&document.getElementById('canvasWrap'))return true;await wait(100)}return false}
async function take(){
 if(!('caches' in g))return say('This browser cannot receive the plan. Save it and open it here.','Este navegador no puede recibir la planta. Guardala y abrila acá.');
 let c;try{c=await caches.open('blackline-paso')}catch(e){return say('The plan did not arrive. Send it again.','La planta no llegó. Mandala de nuevo.')}
 /* El que manda puede abrir esta pestaña antes de terminar de guardar: se espera un momento, sólo por esta clave. */
 let r=null;for(let i=0;i<60&&!r;i++){try{r=await c.match(KEY)}catch(e){break}if(!r)await wait(200)}
 if(!r)return say('The plan did not arrive. Go back and send it again.','La planta no llegó. Volvé y mandala de nuevo.');
 let name='plano.dxf';try{name=decodeURIComponent(r.headers.get('x-name')||'')||name}catch(e){}
 name=name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').slice(0,120);
 const b=await r.blob(),head=new TextDecoder('latin1').decode(new Uint8Array(await b.slice(0,6).arrayBuffer())),dwg=/^AC10\d\d$/.test(head);
 name=name.replace(/\.(dxf|dwg)$/i,'')+(dwg?'.dwg':'.dxf');
 if(!await ready())return say('CAD2D3D did not finish loading. Reload and send the plan again.','CAD2D3D no terminó de cargar. Recargá y mandá la planta de nuevo.');
 try{
  say('Opening '+name+'…','Abriendo '+name+'…');
  await g.CAD2D_CORE.openDrawing(new File([b],name,{type:dwg?'application/acad':'application/dxf'}));
  await c.delete(KEY).catch(()=>{});
 }catch(e){console.warn('PASO',e);say('The plan could not be opened. Save it as DXF and open it here.','No se pudo abrir la planta. Guardala en DXF y abrila acá.')}
}
if(document.readyState==='complete')take();else addEventListener('load',()=>take(),{once:true});
})(window);
