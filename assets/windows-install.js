/* Instalación de CAD2D3D en Windows con un clic y sin avisos: usa la instalación del navegador (Edge o Chrome).
 * El EXE queda como alternativa secundaria porque, sin firma comercial, Windows muestra un aviso. */
(()=>{'use strict';
const STORE='https://apps.microsoft.com/detail/9MW7S24LDSGW';
const TXT={es:['Instalar desde Microsoft Store','Oficial · sin avisos de seguridad','Instalador EXE con los doce programas (Windows puede mostrar un aviso)','Instalado. Buscalo como CAD2D3D en el menú Inicio.','En Edge: menú ⋯ → Aplicaciones → Instalar este sitio. En Chrome: menú ⋮ → Transmitir, guardar y compartir → Instalar.','Abrir CAD2D3D'],
en:['Get it from Microsoft Store','Official · no security warnings','EXE installer with the twelve programs (Windows may show a warning)','Installed. Find CAD2D3D in the Start menu.','In Edge: menu ⋯ → Apps → Install this site. In Chrome: menu ⋮ → Cast, save and share → Install.','Open CAD2D3D'],
pt:['Instalar pela Microsoft Store','Oficial · sem avisos de segurança','Instalador EXE com os doze programas (o Windows pode mostrar um aviso)','Instalado. Procure CAD2D3D no menu Iniciar.','No Edge: menu ⋯ → Aplicativos → Instalar este site. No Chrome: menu ⋮ → Transmitir, salvar e compartilhar → Instalar.','Abrir CAD2D3D']};
let prompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
const lang=el=>{const l=(el.closest('[data-lang]')?.dataset.lang||document.documentElement.lang||'en').slice(0,2);return TXT[l]||TXT.en};
async function install(note,t){
 if(prompt){const p=prompt;prompt=null;await p.prompt();const r=await p.userChoice;if(r.outcome==='accepted'){note.textContent=t[3];return}}
 note.replaceChildren(t[4]+' ');const a=document.createElement('a');a.href='/';a.textContent=t[5];note.append(a)}
function ready(){for(const exe of document.querySelectorAll('a[href$="CAD2D3D-windows-x64.exe"]')){if(!/Windows/.test(navigator.userAgent)&&!exe.closest('[data-os="windows"]'))continue;
 const t=lang(exe),b=document.createElement('a'),note=document.createElement('p'),small=document.createElement('p');
 b.href=STORE;b.target='_blank';b.rel='noopener';b.className=exe.className;b.textContent=t[0];b.style.cssText='font-weight:700;text-align:center';
 note.style.cssText='font-size:16px;margin:10px 0';note.textContent=t[1];
 exe.parentElement.querySelector('.file')?.remove();
 exe.before(b,note);small.style.cssText='font-size:13px;margin:8px 0 0';exe.removeAttribute('class');exe.style.cssText='text-decoration:underline;text-underline-offset:3px;font-size:15px';exe.textContent=t[2];exe.after(small);small.append(exe);
 if(small.nextElementSibling?.tagName==='SMALL')small.nextElementSibling.remove()}}
if(document.readyState==='loading')addEventListener('DOMContentLoaded',ready);else ready();
})();
