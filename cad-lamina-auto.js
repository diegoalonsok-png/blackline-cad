/* CAD2D3D · lámina técnica automática (25 dic 2026). Se pide con palabras al capataz o a ArqAssist, o con LAMINAAUTO: la planta abierta pasa a sus capas, se levanta en 3D,
   se corrige, se cubre, se corta y sale en una lámina con rótulo. Todo se calcula en esta computadora, con las reglas de /axo; no interviene ningún modelo de lenguaje. */
(function(global){
'use strict';
const es=()=>{try{return global.BlacklineUILanguage?.getLanguage?.()==='es'}catch(e){return false}},t=(a,b)=>es()?b:a,wait=ms=>new Promise(r=>setTimeout(r,ms));
let box=null,busy=false;
function stage(){if(box?.isConnected)return box;box=document.createElement('dialog');box.id='cadAutoSheet';box.dataset.noCadTranslate='';box.setAttribute('translate','no');box.setAttribute('aria-label',t('Automatic technical sheet','Lámina técnica automática'));
 box.style.cssText='width:97vw;height:95vh;max-width:none;max-height:none;padding:0;border:1px solid #8b949b;border-radius:12px;background:#f4f5f5;color:#15181b;overflow:hidden;font:15px/1.4 system-ui,sans-serif';
 box.innerHTML='<div style="display:flex;flex-direction:column;height:100%"><div style="display:flex;align-items:center;gap:12px;padding:8px 14px;border-bottom:1px solid #cfd5d9"><strong>'+t('Technical sheet','Lámina técnica')+'</strong><span data-say role="status" style="flex:1;min-width:0"></span><button type="button" data-x aria-label="'+t('Close','Cerrar')+'" style="font-size:20px;border:0;background:none;color:inherit;cursor:pointer;padding:4px 10px">×</button></div><iframe title="Blackline Axo" style="flex:1;min-height:0;width:100%;border:0;background:#dfe3e1"></iframe></div>';
 for(const e of ['keydown','keyup','wheel','pointerdown'])box.addEventListener(e,v=>v.stopPropagation());box.querySelector('[data-x]').onclick=()=>box.close();box.addEventListener('close',()=>{box.remove();box=null});document.body.append(box);return box}
/** want: lo que devuelve sheetAsked de /axo/pedido.mjs. Devuelve {ok, say}. */
async function run(want){if(busy)return {say:t('A sheet is already being drawn.','Ya se está dibujando una lámina.')};const text=global.BlacklineTransfer?.drawing();if(!text)return {say:t('There is no plan in the drawing. Open or paste one and ask again.','No hay una planta en el dibujo. Abrí o pegá una y pedímela de nuevo.')};
 busy=true;try{const d=stage(),say=s=>{const e=d.querySelector('[data-say]');if(e)e.textContent=s},f=d.querySelector('iframe');if(!d.open)d.showModal();say(t('Raising the plan in 3D, checking it and cutting it…','Levantando la planta en 3D, revisándola y cortándola…'));if(!f.src)f.src='/axo/?lang='+(es()?'es':'en');let A=null;for(let i=0;i<200&&d.isConnected;i++){A=f.contentWindow?.AXO;if(A?.ready)break;await wait(150)}if(!A?.ready)return {say:t('The 3D module did not open. Try again.','El módulo 3D no abrió. Probá de nuevo.')};
  const up=await A.bring(new File([text],'plan.dxf'));if(!up){say('');d.close();return {say:t('I did not find walls in this drawing. They must be two parallel lines, or on a layer with the word wall.','No encontré muros en este dibujo. Tienen que ser dos líneas paralelas, o estar en una capa con la palabra muro.')}}
  const r=await A.sheet(want||{});if(!r){d.close();return {say:t('The sheet could not be drawn.','No se pudo dibujar la lámina.')}}say(r.text);return {ok:true,say:r.text,sheet:r}
 }catch(e){console.warn('LAMINA',e);box?.close();return {say:t('The sheet could not be drawn.','No se pudo dibujar la lámina.')}}finally{busy=false}}
const ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4.500h18v15H3zM14 19.500V15h7M5.500 13.500v-6h6v6zM14 12V8.500h5V12M13 12h7"/></svg>';
/** Botón «Lámina con cortes» para una barra. */
function button(){const b=document.createElement('button');b.type='button';b.dataset.arqSheet='';b.title=t('Sheet with sections: plan, sections, elevations and schedules, in one click','Lámina con cortes: planta, cortes, vistas y planillas, en un clic');b.setAttribute('aria-label',b.title);b.innerHTML=ICON;b.onclick=()=>go();return b}
/** Ordena las capas y arma la lámina; el resultado se cuenta en un aviso. */
async function go(){const r=global.BlacklineOrders?await global.BlacklineOrders.ask(t('technical sheet with sections','lámina técnica con cortes')):[await run({})];const bad=r.filter(q=>!q.ok);if(bad.length&&!r.some(q=>q.sheet))global.CAD2D_CORE?.toast?.(bad.map(q=>q.say).join(' '));return r}
global.BlacklineAutoSheet=Object.freeze({run,button,go,asked:async q=>(await import('/axo/pedido.mjs?v=1')).sheetAsked(q)});
const X=global.CAD2D_EXTENSIONS=global.CAD2D_EXTENSIONS||{commands:{},context:[],overlays:[],ribbon:{}};X.commands=X.commands||{};for(const k of ['LAMINAAUTO','AUTOSHEET','LAMINATECNICA'])X.commands[k]=()=>{go()};
})(window);
