/* CAD2D3D · entrada desde Blackline Axo (23 dic 2026). «#axo={modelo}» trae sólo el tipo y las medidas: el modelo se vuelve
   a generar acá con el mismo motor y se abre en CAD3D como proyecto nuevo, con muros y losas nativos. El 2D no se toca. */
(function(){
'use strict';
const m=/^#axo=(.+)$/.exec(location.hash);if(!m||m[1].length>4000)return;
// Un modelo con muchas piezas no entra en la dirección: Axo lo deja en este navegador y acá se lee.
let spec;try{spec=JSON.parse(m[1]==='saved'?localStorage.getItem('axo-last'):decodeURIComponent(m[1]));if(!spec)return}catch(e){return}
history.replaceState(null,'',location.pathname+location.search);
const say=t=>window.CAD2D_CORE?.toast?.(t);
(async()=>{
 try{
  const A=await import('/axo/model.mjs');await (await import('/axo/kit.mjs')).need(spec.extra);const data=A.toCAD(A.build(spec));
  window.CAD2D_PENDING_3D={name:'Axo '+data.name,data};
  for(let i=0;i<80;i++){const b=document.getElementById('cad3dOpen');if(b&&window.CAD2D_CORE&&document.getElementById('canvasWrap')?.offsetWidth){b.click();
   // Encuadra cuando el modelo terminó de cargarse: una torre no entra en la vista inicial.
   for(let n=0;n<120;n++){await new Promise(r=>setTimeout(r,250));if(!window.CAD2D_PENDING_3D&&document.querySelector('#cad3dLab canvas')&&/cargado desde el proyecto/i.test(document.getElementById('cad3dLab').textContent)){[...document.querySelectorAll('#cad3dLab button')].find(b=>/^(?:fit|encuadrar)$/i.test(b.textContent.trim()))?.click();return}}return}await new Promise(r=>setTimeout(r,250))}
 }catch(e){console.warn('AXO',e);say('Axo · the model could not be opened / no se pudo abrir el modelo')}
})();
})();
