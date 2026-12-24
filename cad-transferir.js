/* CAD2D3D · pasar la planta abierta al 3D con un clic, sin archivos ni copiar y pegar (24 dic 2026).
   Con objetos seleccionados viaja la selección; sin selección, todo lo visible. El dibujo 2D no se modifica. */
(function(global){
'use strict';
const es=()=>/^es/i.test(document.documentElement.lang||''),say=(a,b)=>global.CAD2D_CORE?.toast?.(es()?b:a);
function drawing(ids){const C=global.CAD2D_CORE,s=C?.state;if(!s?.entities?.length)return null;const seen=s.entities.filter(e=>C.layerFor?.(e)?.visible!==false&&!e.cadUserHidden),some=ids?.length?seen.filter(e=>ids.includes(e.id)):[],list=some.length?some:seen;return list.length?C.dxf.build(list,'plano',s.layers):null}
const BOX='blackline-paso';
/** Abre Axo con la planta puesta y los muros levantados. La pestaña se abre primero: después de una espera el navegador la bloquearía. */
function axo(ids){
 const text=drawing(ids);if(!text)return false;const id=Date.now().toString(36)+Math.random().toString(36).slice(2,7),w=global.open('/axo/#plan='+id,'_blank');if(!w){say('The browser blocked the new tab. Allow it and try again.','El navegador bloqueó la pestaña nueva. Permitila y probá de nuevo.');return true}
 (async()=>{try{await caches.delete(BOX);const c=await caches.open(BOX);await c.put('/axo/paso/'+id,new Response(text,{headers:{'Content-Type':'application/dxf'}}))}catch(e){console.warn('PASO',e);say('The drawing could not be sent. Save it as DXF and open it in Axo.','No se pudo enviar el dibujo. Guardalo en DXF y abrilo en Axo.')}})();return true;
}
/** Abre el CAD 3D y levanta muros, puertas, ventanas y muebles de la planta. */
function cad3d(ids){
 const text=drawing(ids);if(!text)return false;global.BLACKLINE_RAISE=text;
 if(global.BlacklineCAD3DWindow?.())return true;
 document.getElementById('cad3dOpen')?.click();let n=0;(function go(){if(!global.BLACKLINE_RAISE)return;if(global.BlacklinePlan3D?.take?.())return;if(n++<300)setTimeout(go,200)})();return true;
}
global.BlacklineTransfer=Object.freeze({axo,cad3d,ready:()=>!!global.CAD2D_CORE?.state?.entities?.length});
document.querySelectorAll('#tabs a[href="/axo/"]').forEach(a=>a.addEventListener('click',e=>{if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;if(global.BlacklineTransfer.ready()&&axo(global.CAD2D_CORE.state.selected))e.preventDefault()}));
})(window);
