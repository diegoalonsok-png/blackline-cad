/* CAD2D3D · el módulo 3D en su propia ventana, como Axo (24 dic 2026).
   El botón 3D abre una ventana sin pestañas ni marcadores, con el CAD3D de borde a borde y todas sus barras.
   La ventana sigue conectada al dibujo 2D que la abrió: planta, cortes y planillas van y vienen de ahí. */
(function(global){
'use strict';
let win=null;
global.BlacklineCAD3DWindow=function(){
 try{
  if(win&&!win.closed){win.focus();if(global.BLACKLINE_RAISE)try{win.BlacklinePlan3D?.take()}catch(e){}return true}
  const lab=document.getElementById('cad3dLab');
  if(!navigator.userActivation?.isActive||global.BlacklineCAD3DHost||innerWidth<900||matchMedia('(pointer:coarse)').matches||(lab&&(!lab.hidden||global.BlacklineCAD3DCore?.records?.length)))return false;
  const s=global.screen;win=global.open('./?mode=3d&window=1','blackline-cad3d','popup=yes,left='+(s.availLeft||0)+',top='+(s.availTop||0)+',width='+s.availWidth+',height='+s.availHeight);
  return !!win;
 }catch(e){return false}
};
const q=new URLSearchParams(location.search);if(q.get('mode')!=='3d')return;
document.title='Blackline CAD3D';
try{const o=global.opener,own=global.BlacklineCAD3DBridge;if(q.get('window')&&o&&!o.closed&&o.location.origin===location.origin&&o.BlacklineCAD3DBridge){
 global.BlacklineCAD3DHost=o;const b={...own},here=x=>x===undefined?x:JSON.parse(JSON.stringify(x));
 for(const k of ['snapshot','addSection','listSections','hasLiveSchedule','addSchedule','addGridSchedule','sheet','sheetRoom','sheets'])b[k]=a=>global.opener&&!global.opener.closed?here(o.BlacklineCAD3DBridge[k](a)):own[k](a);
 global.BlacklineCAD3DBridge=Object.freeze(b);
}}catch(e){}
const st=document.createElement('style');st.textContent='#cad3dLab.cad3dScreen{inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;border-radius:0!important}';document.head.append(st);
let n=0;(function go(){const r=document.getElementById('cad3dLab'),max=r?.querySelector('[data-max]');if(!max){if(n++<900)setTimeout(go,100);return}
 r.classList.add('cad3dScreen');const fit=()=>global.dispatchEvent(new Event('resize'));requestAnimationFrame(fit);setTimeout(fit,400);
 max.addEventListener('click',()=>{r.classList.toggle('cad3dScreen');fit()});
 if(global.BlacklineCAD3DHost)r.querySelector('[data-close]')?.addEventListener('click',()=>global.close());
})();
})(window);
