/* Descargas para Mac: hay tres instaladores con su propio botón (chip Apple, Intel con macOS 12 o posterior,
 * Intel 2012-2017 con macOS 10.15 u 11). Este script solo marca y pone primero el que corresponde a esta Mac. */
(()=>{'use strict';
const TXT={es:['Detectamos: ','Mac con chip Apple','Mac Intel con macOS 12 o posterior','Mac Intel con macOS 10.15 u 11','La primera vez: tecla Control + clic en CAD2D3D → Abrir → Abrir. En macOS 15 o posterior: Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente.','Tu Mac tiene un sistema anterior a macOS 10.15: usalo desde el navegador.'],
en:['Detected: ','Mac with Apple chip','Intel Mac on macOS 12 or later','Intel Mac on macOS 10.15 or 11','First time: Control-click CAD2D3D → Open → Open. On macOS 15 or later: System Settings → Privacy & Security → Open Anyway.','Your Mac runs a system older than macOS 10.15: use it in the browser.'],
pt:['Detectamos: ','Mac com chip Apple','Mac Intel com macOS 12 ou posterior','Mac Intel com macOS 10.15 ou 11','Na primeira vez: Control + clique em CAD2D3D → Abrir → Abrir. No macOS 15 ou posterior: Ajustes do Sistema → Privacidade e segurança → Abrir Mesmo Assim.','Seu Mac tem um sistema anterior ao macOS 10.15: use pelo navegador.']};
const ua=navigator.userAgent;if(!/Macintosh/.test(ua)||navigator.maxTouchPoints>1)return;
async function machine(){
 try{const v=await navigator.userAgentData?.getHighEntropyValues?.(['architecture','platformVersion']);if(v?.architecture)return {arch:v.architecture==='arm'?'arm':'intel',ver:parseFloat(v.platformVersion)||0}}catch(e){}
 try{const gl=document.createElement('canvas').getContext('webgl'),i=gl.getExtension('WEBGL_debug_renderer_info'),n=String(gl.getParameter(i?i.UNMASKED_RENDERER_WEBGL:gl.RENDERER));return {arch:/Apple M\d/.test(n)||(!/Intel|AMD|Radeon|NVIDIA|GeForce/i.test(n)&&gl.getSupportedExtensions().some(x=>/astc/.test(x)))?'arm':'intel',ver:0}}catch(e){return null}}
async function ready(){
 const m=await machine();if(!m)return;await new Promise(r=>setTimeout(r,400));
 const key=m.arch==='arm'?'mac-arm':m.ver&&m.ver<12?'mac-legacy':'mac-intel',idx={'mac-arm':1,'mac-intel':2,'mac-legacy':3}[key];
 document.getElementById('dlMac')?.setAttribute('hidden','');
 for(const card of document.querySelectorAll('article[data-os="'+key+'"]')){
  const lang=(card.closest('[data-lang]')?.dataset.lang||document.documentElement.lang||'en').slice(0,2),t=TXT[lang]||TXT.en;
  card.parentNode.querySelectorAll('article.mine').forEach(a=>{if(a!==card){a.classList.remove('mine');a.querySelector('.badge,.dl-badge')?.setAttribute('hidden','')}});
  card.classList.add('mine');card.querySelector('.badge,.dl-badge')?.removeAttribute('hidden');card.parentNode.prepend(card);
  const p=document.createElement('p');p.style.cssText='font-size:15px;line-height:1.45;margin:10px 0 0';
  p.textContent=m.ver&&m.ver<10.15?t[5]:t[0]+t[idx]+'. '+t[4];
  card.querySelector('a[href$=".dmg"]')?.after(p);
  const hero=document.getElementById('heroDownload'),dmg=card.querySelector('a[href$=".dmg"]');if(hero&&dmg)hero.href=dmg.href;
 }
}
if(document.readyState==='loading')addEventListener('DOMContentLoaded',ready);else ready();
})();
