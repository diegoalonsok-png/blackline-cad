/* Instalación de CAD2D3D en Windows con un clic y sin avisos: usa la instalación del navegador (Edge o Chrome).
 * El EXE queda como alternativa secundaria porque, sin firma comercial, Windows muestra un aviso. */
(()=>{'use strict';
const TXT={es:['Instalar en Windows','Un clic · sin avisos de seguridad','Instalador EXE (Windows puede mostrar un aviso)','Instalado. Buscalo como CAD2D3D en el menú Inicio.','En Edge: menú ⋯ → Aplicaciones → Instalar este sitio. En Chrome: menú ⋮ → Transmitir, guardar y compartir → Instalar.','Abrir CAD2D3D'],
en:['Install on Windows','One click · no security warnings','EXE installer (Windows may show a warning)','Installed. Find CAD2D3D in the Start menu.','In Edge: menu ⋯ → Apps → Install this site. In Chrome: menu ⋮ → Cast, save and share → Install.','Open CAD2D3D'],
pt:['Instalar no Windows','Um clique · sem avisos de segurança','Instalador EXE (o Windows pode mostrar um aviso)','Instalado. Procure CAD2D3D no menu Iniciar.','No Edge: menu ⋯ → Aplicativos → Instalar este site. No Chrome: menu ⋮ → Transmitir, salvar e compartilhar → Instalar.','Abrir CAD2D3D']};
let prompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
const lang=el=>{const l=(el.closest('[data-lang]')?.dataset.lang||document.documentElement.lang||'en').slice(0,2);return TXT[l]||TXT.en};
async function install(note,t){
 if(prompt){const p=prompt;prompt=null;await p.prompt();const r=await p.userChoice;if(r.outcome==='accepted'){note.textContent=t[3];return}}
 note.replaceChildren(t[4]+' ');const a=document.createElement('a');a.href='/';a.textContent=t[5];note.append(a)}
function ready(){for(const exe of document.querySelectorAll('a[href$="CAD2D3D-windows-x64.exe"]')){if(!/Windows/.test(navigator.userAgent)&&!exe.closest('[data-os="windows"]'))continue;
 const t=lang(exe),b=document.createElement('button'),note=document.createElement('p'),small=document.createElement('p');
 b.type='button';b.className=exe.className;b.textContent=t[0];b.style.cssText='font:inherit;font-weight:700;cursor:pointer;border:0';
 note.setAttribute('role','status');note.style.cssText='font-size:16px;margin:10px 0';note.textContent=t[1];
 b.onclick=()=>install(note,t).catch(()=>{note.textContent=t[4]});
 exe.parentElement.querySelector('.file')?.remove();
 exe.before(b,note);small.style.cssText='font-size:13px;margin:8px 0 0;opacity:.85';exe.removeAttribute('class');exe.textContent=t[2];exe.after(small);small.append(exe);
 if(small.nextElementSibling?.tagName==='SMALL')small.nextElementSibling.remove()}}
if(document.readyState==='loading')addEventListener('DOMContentLoaded',ready);else ready();
})();
