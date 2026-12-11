/* Instalación fácil del ecosistema Blackline.
 * · En celulares y tablets: barra discreta "Instalar app" (Android abre la instalación del navegador;
 *   iPhone/iPad muestra los dos pasos de Safari). Se puede cerrar y no vuelve por 30 días.
 * · En el Portal, en computadoras: QR para abrir la instalación en el celular y comando winget del Store.
 * Sin costos, sin rastreo y sin cambiar el comportamiento de la página. */
(()=>{'use strict';
const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),android=/Android/.test(ua),touch=ios||android;
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const lang=(()=>{const q=new URLSearchParams(location.search).get('lang');const l=(q||document.documentElement.lang||navigator.language||'es').slice(0,2).toLowerCase();return l==='en'||l==='pt'?l:'es'})();
const T={es:{install:'Instalar app',title:'Instalá %s en tu celular',sub:'Se abre como una app, con su ícono y sin la barra del navegador.',ios:'En Safari tocá <b>Compartir</b> <span aria-hidden="true">⬆︎</span> y después <b>Agregar a inicio</b>.',iosOther:'Abrí esta página en <b>Safari</b>, tocá <b>Compartir</b> ⬆︎ y después <b>Agregar a inicio</b>.',androidMenu:'Tocá el menú <b>⋮</b> del navegador y elegí <b>Instalar app</b> o <b>Agregar a pantalla de inicio</b>.',close:'Cerrar',done:'Listo: buscá el ícono en tu pantalla de inicio.',qr:'En el celular',qrText:'Apuntá la cámara del celular al código para abrir el Portal e instalar la app.',winget:'Windows por comando',wingetText:'En PowerShell o Terminal, instala la versión oficial de Microsoft Store:'},
 en:{install:'Install app',title:'Install %s on your phone',sub:'It opens like an app, with its own icon and no browser bar.',ios:'In Safari tap <b>Share</b> <span aria-hidden="true">⬆︎</span> and then <b>Add to Home Screen</b>.',iosOther:'Open this page in <b>Safari</b>, tap <b>Share</b> ⬆︎ and then <b>Add to Home Screen</b>.',androidMenu:'Tap the browser menu <b>⋮</b> and choose <b>Install app</b> or <b>Add to Home screen</b>.',close:'Close',done:'Done: find the icon on your home screen.',qr:'On your phone',qrText:'Point your phone camera at the code to open the Portal and install the app.',winget:'Windows from the command line',wingetText:'In PowerShell or Terminal, install the official Microsoft Store version:'},
 pt:{install:'Instalar app',title:'Instale %s no celular',sub:'Abre como um app, com ícone próprio e sem a barra do navegador.',ios:'No Safari toque em <b>Compartilhar</b> <span aria-hidden="true">⬆︎</span> e depois em <b>Adicionar à Tela de Início</b>.',iosOther:'Abra esta página no <b>Safari</b>, toque em <b>Compartilhar</b> ⬆︎ e depois em <b>Adicionar à Tela de Início</b>.',androidMenu:'Toque no menu <b>⋮</b> do navegador e escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.',close:'Fechar',done:'Pronto: procure o ícone na tela inicial.',qr:'No celular',qrText:'Aponte a câmera do celular para o código para abrir o Portal e instalar o app.',winget:'Windows por comando',wingetText:'No PowerShell ou Terminal, instale a versão oficial da Microsoft Store:'}}[lang];
const appName=document.currentScript?.dataset.app||'Blackline';
const KEY='blackline-install-dismissed';
let prompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;bar?.querySelector('[data-go]')?.removeAttribute('hidden')});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
let bar=null;
function dismissed(){try{return Date.now()-Number(localStorage.getItem(KEY)||0)<30*864e5}catch{return false}}
function css(){if(document.getElementById('bl-install-css'))return;const s=document.createElement('style');s.id='bl-install-css';s.textContent=
'.bl-install{position:fixed;left:10px;right:10px;bottom:10px;z-index:2147483000;background:#14181d;color:#f4f5f6;border:1px solid #39414b;border-radius:14px;padding:12px 14px;font:14px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 10px 30px #0006;display:flex;gap:12px;align-items:flex-start}'+
'.bl-install img{width:40px;height:40px;border-radius:9px;flex:none}.bl-install b{color:#fff}.bl-install p{margin:2px 0 0;color:#c9ced6}.bl-install strong{display:block;font-size:15px}'+
'.bl-install .bl-row{display:flex;gap:8px;margin-top:9px;flex-wrap:wrap}.bl-install button{font:inherit;border-radius:9px;padding:8px 14px;border:1px solid #4a5361;background:transparent;color:inherit;cursor:pointer}'+
'.bl-install button[data-go]{background:#4385e9;border-color:#4385e9;color:#fff;font-weight:650}.bl-install .bl-x{position:absolute;top:4px;right:6px;border:0;padding:6px 9px;font-size:18px;line-height:1}'+
'.bl-extra{display:flex;gap:28px;flex-wrap:wrap;align-items:center;margin:26px 0 0;padding:18px;border:1px solid currentColor;border-color:color-mix(in srgb,currentColor 22%,transparent);border-radius:14px}'+
'.bl-extra img{width:118px;height:118px;background:#fff;padding:6px;border-radius:8px}.bl-extra h3{margin:0 0 4px;font-size:16px}.bl-extra p{margin:0 0 8px;font-size:14px;opacity:.85;max-width:420px}.bl-extra code{display:inline-block;padding:6px 10px;border-radius:8px;background:#0003;font-size:14px;user-select:all}';
document.head.append(s)}
function showBar(){
 if(!touch||standalone||dismissed()||bar)return;
 css();bar=document.createElement('div');bar.className='bl-install';bar.setAttribute('role','dialog');bar.setAttribute('aria-label',T.install);
 const how=ios?(/CriOS|FxiOS|EdgiOS/.test(ua)?T.iosOther:T.ios):T.androidMenu;
 bar.innerHTML='<img src="/assets/icons/icon-192.png" alt=""><div><strong></strong><p></p><p data-how></p><div class="bl-row">'+(ios?'':'<button type="button" data-go hidden></button>')+'<button type="button" data-close></button></div></div><button type="button" class="bl-x" data-close aria-label=""></button>';
 bar.querySelector('strong').textContent=T.title.replace('%s',appName);bar.querySelector('p').textContent=T.sub;bar.querySelector('[data-how]').innerHTML=how;
 const go=bar.querySelector('[data-go]');if(go){go.textContent=T.install;if(prompt)go.hidden=false}
 bar.querySelector('.bl-row [data-close]').textContent=T.close;bar.querySelector('.bl-x').textContent='×';bar.querySelector('.bl-x').setAttribute('aria-label',T.close);
 bar.addEventListener('click',async e=>{
  if(e.target.closest('[data-close]')){try{localStorage.setItem(KEY,String(Date.now()))}catch{}bar.remove();bar=null;return}
  if(e.target.closest('[data-go]')&&prompt){const p=prompt;prompt=null;await p.prompt();const r=await p.userChoice.catch(()=>({}));if(r.outcome==='accepted'){bar.querySelector('[data-how]').textContent=T.done;go.hidden=true}}
 });
 document.body.append(bar);
}
function portalExtras(){
 const dl=document.getElementById('download');if(!dl||touch||dl.querySelector('.bl-extra'))return;
 css();const box=document.createElement('div');box.className='bl-extra';
 box.innerHTML='<img src="/assets/qr-portal-install.svg" alt="QR"><div><h3 data-a></h3><p data-b></p><h3 data-c></h3><p data-d></p><code>winget install 9MW7S24LDSGW --source msstore</code></div>';
 box.querySelector('[data-a]').textContent=T.qr;box.querySelector('[data-b]').textContent=T.qrText;box.querySelector('[data-c]').textContent=T.winget;box.querySelector('[data-d]').textContent=T.wingetText;
 (dl.querySelector('.dl-grid')||dl.lastElementChild).after(box);
}
function ready(){portalExtras();const force=new URLSearchParams(location.search).has('install');if(force)try{localStorage.removeItem(KEY)}catch{}setTimeout(showBar,force?300:2500)}
addEventListener('appinstalled',()=>{bar?.remove();bar=null});
if(document.readyState==='loading')addEventListener('DOMContentLoaded',ready);else ready();
})();
