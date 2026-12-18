/* Blackline CAD 2026-11-16: appearance + optional block catalog controls.
   Intentionally does not replace or reinterpret CAD drawing functions. */
(()=>{'use strict';
const d=document,app=d.querySelector('.app'),canvasWrap=d.getElementById('canvasWrap');
if(!app||!canvasWrap)return;
const $=id=>d.getElementById(id);
app.classList.add('blackline-modern');
// Ribbon dimensions are owned exclusively by initCadRibbonSize in index.html.
const brand=d.querySelector('.brand');
if(brand){const n=[...brand.childNodes].find(x=>x.nodeType===Node.TEXT_NODE);if(n)n.textContent='CAD2D3D BIM';const sm=brand.querySelector('small');if(sm)sm.remove();}
const mark=d.querySelector('.brandbar .mark');
if(mark){
 mark.innerHTML='<svg class="cad2d-logo-symbol" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M20 4 34 12 34 28 20 36 6 28 6 12Z"/><path d="M6 12 20 20 34 12M20 20V36M20 4V12"/><path d="M14 8 26 15 26 25 20 29 14 25V15" opacity=".55"/></svg>';
 mark.setAttribute('aria-label','CAD2D Menu');mark.setAttribute('aria-keyshortcuts','Enter Space');
}
d.title='CAD2D3D BIM — Architectural Drafting';
const left=d.querySelector('.workspace>.sidebar:not(.rightside)');
const right=d.querySelector('.workspace>.sidebar.rightside');
function setSection(key,checked){
 const control=d.querySelector('input[data-cad-section="'+key+'"]');
 if(control&&control.checked!==checked){control.checked=checked;control.dispatchEvent(new Event('change',{bubbles:true}));}
}
setSection('right',true);
setSection('left',false);
const workspace=d.querySelector('.workspace');
function initialGalleryWidth(viewportWidth,savedWidth){
 // Never overwrite a user's saved panel width, including the former 280px default.
 if(savedWidth!==null&&String(savedWidth).trim()!==''&&Number.isFinite(Number(savedWidth))&&Number(savedWidth)>0)return null;
 return viewportWidth>=1100?396:280;
}
try{if(workspace){const width=initialGalleryWidth(window.innerWidth,localStorage.getItem('cad2d-right-width'));if(width!==null)workspace.style.setProperty('--right-width',width+'px');}}catch(e){}

function movePanels(){
 if(!right)return;
 const selection=$('selectionSummary')?.closest('.panel');
 const props=$('cadPropertiesPanel');
 const layers=$('layers')?.closest('.panel');
 const gallery=$('blacklineBlockGallery');
 for(const panel of [selection,props,layers,gallery]){
  if(panel&&!panel.classList.contains('floating'))right.prepend(panel);
 }
 const title=gallery?.querySelector('.panel-title span');if(title)title.textContent='BLOQUES · BIBLIOTECA';
 const layerTitle=layers?.querySelector('.panel-title')?.firstChild;
 if(layerTitle?.nodeType===Node.TEXT_NODE)layerTitle.textContent='CAPAS ';
 const propsTitle=props?.querySelector('.panel-title')?.firstChild;
 if(propsTitle?.nodeType===Node.TEXT_NODE)propsTitle.textContent='PROPIEDADES ';
}
movePanels();
function revealBlocks(){
 setSection('right',true);
 const gallery=$('blacklineBlockGallery');
 if(!gallery)return;
 if(!gallery.classList.contains('floating')&&right)right.prepend(gallery);
 const body=$('blBody');if(body)body.hidden=false;
 gallery.classList.remove('collapsed');
 gallery.style.setProperty('min-height','230px','important');
 const dockToggle=gallery.querySelector('[data-palette-act="collapse"]');if(dockToggle){dockToggle.textContent='−';dockToggle.setAttribute('aria-expanded','true')}

 const toggle=$('blCollapse');if(toggle){toggle.textContent='−';toggle.setAttribute('aria-expanded','true');}
 if(right)right.scrollTop=0;
 gallery.scrollIntoView({block:'nearest',behavior:'smooth'});
}
// Stop the legacy gallery command from moving the library into a hidden left sidebar.
const ribbonDock=$('ribbon');
ribbonDock?.addEventListener('click',event=>{
 const control=event.target.closest('[data-tool="blockgallery"]');
 if(control){event.preventDefault();event.stopImmediatePropagation();revealBlocks();}
},true);
// Keep existing movable palette infrastructure and CAD button handlers.
const iconPaths={
 select:'<path d="M5 3 5 21 10 16 14 22 17 20 13 14 21 12Z"/>',
 line:'<path d="M5 19 19 5"/>',
 polyline:'<path d="M3 18 8 7 15 12 20 4"/><circle cx="3" cy="18" r="1.3"/><circle cx="8" cy="7" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="20" cy="4" r="1.3"/>',
 rect:'<rect x="4" y="5" width="16" height="14" rx="1.5"/>',
 circle:'<circle cx="12" cy="12" r="8"/>',
 arc:'<path d="M4 18 A10 10 0 0 1 20 18"/>',ellipse:'<ellipse cx="12" cy="12" rx="9" ry="5.5"/>',
 trim:'<path d="M4 6 18 20 M18 6 4 20"/><path d="M8 5h8 M8 19h8" stroke-dasharray="2 2"/><circle cx="5" cy="6" r="1.5"/><circle cx="19" cy="6" r="1.5"/>',
 move:'<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',
 copy:'<rect x="4" y="4" width="12" height="12" rx="1.5"/><rect x="8" y="8" width="12" height="12" rx="1.5"/>',
 rotate:'<path d="M19 8a8 8 0 1 0 1 7M19 3v5h-5"/>',
 dimension:'<path d="M4 5v14M20 5v14M5 12h14M8 9l-3 3 3 3m8-6 3 3-3 3"/>',
 blockgallery:'<path d="M12 2 21 7 21 17 12 22 3 17 3 7Z M3 7 12 12 21 7 M12 12V22"/>',
 layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5 M3 16l9 5 9-5"/>',
 scissors:'<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="m8 8 12 12 M8 16 20 4"/>',
 offset:'<path d="M4 19 16 7 M9 20 21 8 M4 7h10"/>',
 fillet:'<path d="M4 20V12A8 8 0 0 1 12 4h8"/>',
 erase:'<path d="m4 14 10-10 7 7-10 10H8z M8 21h13"/>',
 text:'<path d="M4 5h16 M12 5v15 M8 20h8"/>',
 layersstatus:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5 M3 16l9 5 9-5"/>'
};
const rails=[
 ['select','Seleccionar','home'],['line','Línea','home'],['polyline','Polilínea','home'],
 ['rect','Rectángulo','home'],['circle','Círculo','home'],['arc','Arco','home'],['ellipse','Elipse','draw'],
 ['trim','Recortar / TRIM','home'],['move','Mover','home'],['copy','Copiar','home'],
 ['rotate','Girar','modify'],['dimension','Acotar','home'],['blockgallery','Bloques','home']
];
const rail=d.createElement('nav');rail.className='bl-icon-rail';rail.setAttribute('aria-label','Barra de herramientas CAD');
for(const [key,title,tab] of rails){
 if(key==='trim'||key==='blockgallery'){const hr=d.createElement('div');hr.className='bl-icon-divider';rail.append(hr);}
 const btn=d.createElement('button');btn.type='button';btn.title=title;btn.setAttribute('aria-label',title);btn.dataset.blCommand=key;
 btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+iconPaths[key]+'</svg>';
 btn.addEventListener('click',()=>{
  if(key==='blockgallery'){revealBlocks();return;}
  let tool=d.querySelector('#ribbon [data-tool="'+key+'"]');
  if(tool){tool.click();return;}
  const nav=d.querySelector('#tabs .tab[data-tab="'+tab+'"]');
  if(!nav)return;
  nav.click();
  requestAnimationFrame(()=>{tool=d.querySelector('#ribbon [data-tool="'+key+'"]');if(tool)tool.click();});
 });
 rail.append(btn);
}
canvasWrap.append(rail);
const ribbon=$('ribbon');
function updateRail(){
 const selected=ribbon?.querySelector('.tool.active')?.dataset.tool||'select';
 rail.querySelectorAll('[data-bl-command]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.blCommand===selected)));
}
if(ribbon){new MutationObserver(updateRail).observe(ribbon,{childList:true,subtree:false});updateRail();}
const gallery=$('blacklineBlockGallery'),body=$('blBody'),categories=$('blCategories'),cards=$('blCards'),select=$('blockLibrary');
if(gallery&&body&&categories&&cards&&select){
 // Keep the native and dockable collapse controls in sync. Opening the
 // library must reveal its existing parametric cards, not fetch geometry.
 const nativeToggle=$('blCollapse'),dockToggle=gallery.querySelector('[data-palette-act="collapse"]');
 function syncLibraryVisibility(open){
  body.hidden=!open;gallery.classList.toggle('collapsed',!open);
  for(const toggle of [nativeToggle,dockToggle])if(toggle){toggle.textContent=open?'−':'+';toggle.setAttribute('aria-expanded',String(open))}
  gallery.style.setProperty('min-height',open?'230px':'0','important');
  if(open&&!gallery.classList.contains('floating'))gallery.style.height='';
 }
 syncLibraryVisibility(true);
 for(const toggle of [nativeToggle,dockToggle])if(toggle)toggle.addEventListener('click',event=>{
  event.preventDefault();event.stopImmediatePropagation();syncLibraryVisibility(body.hidden||gallery.classList.contains('collapsed'));window.dispatchEvent(new Event('resize'));
 },true);

 const search=d.createElement('input');
 search.type='search';search.className='bl-block-search';search.placeholder='Buscar en la categoría actual…';
 search.setAttribute('aria-label','Buscar bloques arquitectónicos');categories.before(search);
 function searchCards(){
  const q=search.value.toLocaleLowerCase('es').trim();
  for(const b of cards.querySelectorAll('button'))b.hidden=!!q&&!((b.title||'')+' '+(b.getAttribute('aria-label')||'')).toLocaleLowerCase('es').includes(q);
 }
 search.addEventListener('input',searchCards);
 categories.addEventListener('click',()=>{search.value='';requestAnimationFrame(searchCards);});

 // Four-card paging, independent of native block insertion and search handlers.
 const pager=d.createElement('div');pager.className='bl-gallery-pager';
 const prev=d.createElement('button'),next=d.createElement('button'),count=d.createElement('span');
 for(const [btn,label,aria] of [[prev,'‹','Previous four blocks'],[next,'›','Next four blocks']]){
  btn.type='button';btn.className='btn slim';btn.textContent=label;btn.setAttribute('aria-label',aria);
 }
 count.setAttribute('aria-live','polite');pager.append(prev,count,next);cards.after(pager);
 let page=0;
 function paginate(){
  const all=[...cards.children].filter(el=>el.matches('button'));
  const eligible=all.filter(el=>!el.hidden);
  page=Math.max(0,Math.min(page,Math.ceil(eligible.length/4)-1));
  const visible=new Set(eligible.slice(page*4,page*4+4));
  for(const el of all)el.classList.toggle('bl-page-hidden',!visible.has(el));
  count.textContent=eligible.length?(page*4+1)+'–'+Math.min(page*4+4,eligible.length)+' / '+eligible.length:'0 / 0';
  prev.disabled=page===0;next.disabled=(page+1)*4>=eligible.length;
 }
 prev.onclick=()=>{page--;paginate()};next.onclick=()=>{page++;paginate()};
 search.addEventListener('input',()=>{page=0;paginate()});
 body.addEventListener('change',()=>{page=0;requestAnimationFrame(paginate)});
 categories.addEventListener('click',()=>{page=0;requestAnimationFrame(paginate)});
 new MutationObserver(()=>{page=0;paginate()}).observe(cards,{childList:true});
 paginate();
 const title=d.createElement('div');title.className='bl-imported-title';title.textContent='BLOQUES DE ESTE PROYECTO';
 const userBlocks=d.createElement('div');userBlocks.className='bl-user-blocks';userBlocks.id='blImportedBlocks';
 const archiveNote=d.createElement('p');archiveNote.className='bl-archive-note';
 archiveNote.textContent='DWG originales: colección pendiente de incorporación. Los ejemplos geométricos disponibles no reemplazan esos archivos. El servicio de conversión DWG aún no funciona en GitHub Pages.';
 body.append(title,userBlocks,archiveNote);
 function syncUserBlocks(){
  userBlocks.replaceChildren();
  const names=[...select.options].map(o=>o.value).filter(Boolean);
  const unique=[...new Set(names)];
  for(const name of unique){
   const b=d.createElement('button');b.type='button';b.className='btn';b.textContent=name;b.title='Seleccionar '+name+' para insertar';
   b.addEventListener('click',()=>{
    select.value=name;select.dispatchEvent(new Event('change',{bubbles:true}));
    const insert=$('insertBlockBtn');if(insert)insert.click();
    archiveNote.textContent='Bloque seleccionado: '+name+' · elegí el punto de inserción en el dibujo.';
   });userBlocks.append(b);
  }
  if(!unique.length){const empty=d.createElement('p');empty.className='bl-archive-note';empty.textContent='Aún no hay definiciones importadas en este proyecto.';userBlocks.append(empty);}
 }
 new MutationObserver(syncUserBlocks).observe(select,{childList:true});
 syncUserBlocks();
 // Shortcuts remain attached to the original library, preserving existing export/import logic.
}
const cssDemoMedia=window.matchMedia('(max-width:850px)');
if(cssDemoMedia.matches)setSection('left',false);
const requestResize=()=>{window.dispatchEvent(new Event('resize'));$('cadCanvas')?.dispatchEvent(new Event('cad-workspace-resize'));};
requestAnimationFrame(requestResize);
})();

/* Instant accessible CAD hover labels instead of browser-delayed native title tooltips. */
(function instantCadTooltips(){
 const bubble=document.createElement('div');bubble.id='blInstantTooltip';
 bubble.setAttribute('role','tooltip');
 bubble.style.cssText='position:fixed;z-index:2147483000;pointer-events:none;display:none;max-width:290px;padding:6px 9px;border:1px solid #698297;border-radius:6px;background:#18212b;color:#f3f7fa;box-shadow:0 6px 20px #0009;font:12px/1.35 system-ui,sans-serif;white-space:normal';
 document.body.append(bubble);let active=null;
 function hide(){bubble.style.display='none';active=null}
 function show(el){
  if(!el)return hide();
  const label=el.dataset.blTooltip||el.getAttribute('title');if(!label)return hide();
  active=el;el.dataset.blTooltip=label;el.removeAttribute('title');
  bubble.textContent=label;bubble.style.display='block';
  const r=el.getBoundingClientRect(),w=bubble.offsetWidth,h=bubble.offsetHeight;
  bubble.style.left=Math.max(5,Math.min(innerWidth-w-6,r.left+(r.width-w)/2))+'px';
  bubble.style.top=(r.bottom+h+9<innerHeight?r.bottom+7:Math.max(5,r.top-h-7))+'px';
 }
 document.addEventListener('pointerover',e=>{
  const el=e.target.closest?.('button[title],button[data-bl-tooltip],.tool[title],.tool[data-bl-tooltip],[role="button"][title],[role="button"][data-bl-tooltip]');
  if(el&&el!==active)show(el);
 },true);
 document.addEventListener('pointerout',e=>{if(active&&!active.contains(e.relatedTarget))hide()},true);
 document.addEventListener('focusin',e=>{const el=e.target.closest?.('button[title],button[data-bl-tooltip],.tool[title],.tool[data-bl-tooltip],[role="button"][title],[role="button"][data-bl-tooltip]');if(el)show(el)},true);
 document.addEventListener('focusout',hide,true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()},true);
 document.addEventListener('scroll',hide,true);
})();


/* User-switchable light/dark CAD interface; geometry and plot color are untouched. */
(function initBlacklineTheme(){
 const host=document.getElementById('cadAppearanceControls')||document.querySelector('.brandbar .right')||document.querySelector('.brandbar');
 if(!host)return;
 const b=document.getElementById('blThemeToggle')||document.createElement('button');b.id='blThemeToggle';b.type='button';b.className='btn slim';b.style.whiteSpace='nowrap';
 const saved=(()=>{try{return localStorage.getItem('blackline-ui-theme')}catch(e){return null}})();
 function apply(theme,user){
  const light=theme==='light';document.querySelector('.app')?.classList.toggle('bl-light',light);
  b.textContent=light?'☾':'☀';b.title=light?'Cambiar a modo oscuro':'Cambiar a modo claro';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(light));
  try{localStorage.setItem('blackline-ui-theme',light?'light':'dark')}catch(e){}
  if(user)setTimeout(()=>window.cadApplyCanvasTheme?.(light?'light':'dark'),0);
 }
 b.onclick=()=>apply(document.querySelector('.app')?.classList.contains('bl-light')?'dark':'light',true);
 // Existing static button is the only theme control. Remove legacy duplicate buttons.
 for(const duplicate of document.querySelectorAll('[id="blThemeToggle"]')){
  if(duplicate!==b)duplicate.remove();
 }
 if(b.parentElement!==host)host.prepend(b);
 // Remove only the legacy Vitruvia launcher from the CAD header.
 const brandbar=host.closest('.brandbar');
 const isVitruvia=el=>/^(?:vitruvia|vitruvius)$/i.test(el.textContent.trim())||/vitruvia|vitruvius-digital-library/i.test(el.getAttribute('href')||'');
 if(brandbar)for(const el of brandbar.querySelectorAll('a,button'))if(isVitruvia(el))el.remove();
 // Keep batch conversion next to the theme switch; move the existing control only.
 const batch=brandbar&&[...brandbar.querySelectorAll('button,a')].find(el=>/dwg\s*(?:↔|⇄|⇆|<->|to|a)\s*dxf|(?:dwg|dxf).*\b(?:lotes|batch)\b/i.test(el.textContent.trim()));
 if(batch&&batch!==b&&!batch.contains(b)){
  b.before(batch);
  batch.style.flexShrink='0';
 }




 // Use the browser's genuine PWA installation prompt when available.
 let installPrompt=null,installing=false,installedThisPage=false;
 const isInstalled=()=>installedThisPage||window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 /* Install sheet: how to install, in Spanish, English and Portuguese (no browser alert). */
 const INSTALL_TEXT={
  es:{tab:'Castellano',title:'Cómo instalar CAD2D3D',lead:'Usá el mismo CAD en su propia ventana, con su ícono, en Mac, Windows o Linux. Instalarlo es gratis.',
   now:'Instalar ahora',installed:'CAD2D3D ya está abierto como aplicación instalada.',
   o1:'Opción 1 · Desde el navegador (recomendada)',o1n:'Sin avisos de seguridad y se actualiza sola.',
   o1s:['<b>Chrome (Windows o Mac):</b> ícono de instalar en la barra de direcciones, o menú ⋮ → Transmitir, guardar y compartir → <b>Instalar página como aplicación</b>.','<b>Edge (Windows):</b> menú ⋯ → Aplicaciones → <b>Instalar este sitio como aplicación</b>.','<b>Safari (macOS 14 o posterior):</b> menú Archivo → <b>Añadir al Dock</b>.'],
   o2:'Opción 2 · Instalador de escritorio',o2n:'Elegí el archivo según tu equipo:',
   rows:[['Mac con chip Apple (M1, M2, M3, M4…)','CAD2D3D-mac-arm64.dmg'],['Mac con procesador Intel (macOS 12 o posterior)','CAD2D3D-mac-intel.dmg'],['Mac 2012–2017 con macOS 10.15 u 11','CAD2D3D-mac-legacy.dmg'],['Windows 10 / 11 (64 bits)','CAD2D3D-windows-x64.exe'],['Linux (64 bits)','CAD2D3D-linux-x64.AppImage']],
   dl:'Descargar instaladores',warn:'<b>Es normal un aviso la primera vez</b> (el instalador aún no tiene firma comercial). <b>Windows:</b> «Más información» → «Ejecutar de todos modos». <b>Mac:</b> Ajustes del Sistema → Privacidad y seguridad → «Abrir igualmente». No hace falta desactivar protecciones.',
   acc:'Cuenta y prueba',accs:['Misma cuenta que en el sitio web, con tu correo y sin contraseñas.','En la app de escritorio te llega un correo con un <b>código de 8 cifras</b>: escribilo en la ventana de acceso.','<b>90 días con todo habilitado</b>; después seguís dibujando gratis o activás Pro desde el botón de planes.','Requiere conexión a internet. Tus dibujos siempre se pueden abrir y exportar.'],
   guide:'Guía completa',close:'Cerrar',col:['Equipo','Archivo']},
  en:{tab:'English',title:'How to install CAD2D3D',lead:'Use the same CAD in its own window, with its own icon, on Mac, Windows or Linux. Installing is free.',
   now:'Install now',installed:'CAD2D3D is already running as an installed app.',
   o1:'Option 1 · From your browser (recommended)',o1n:'No security warnings and it updates itself.',
   o1s:['<b>Chrome (Windows or Mac):</b> install icon in the address bar, or menu ⋮ → Cast, save and share → <b>Install page as app</b>.','<b>Edge (Windows):</b> menu ⋯ → Apps → <b>Install this site as an app</b>.','<b>Safari (macOS 14 or later):</b> File menu → <b>Add to Dock</b>.'],
   o2:'Option 2 · Desktop installer',o2n:'Choose the file for your computer:',
   rows:[['Mac with Apple chip (M1, M2, M3, M4…)','CAD2D3D-mac-arm64.dmg'],['Mac with Intel processor (macOS 12 or later)','CAD2D3D-mac-intel.dmg'],['Mac 2012–2017 on macOS 10.15 or 11','CAD2D3D-mac-legacy.dmg'],['Windows 10 / 11 (64-bit)','CAD2D3D-windows-x64.exe'],['Linux (64-bit)','CAD2D3D-linux-x64.AppImage']],
   dl:'Download installers',warn:'<b>A warning the first time is normal</b> (the installer is not commercially signed yet). <b>Windows:</b> “More info” → “Run anyway”. <b>Mac:</b> System Settings → Privacy & Security → “Open Anyway”. No need to turn off any protection.',
   acc:'Account and trial',accs:['Same account as on the website, with your email and no passwords.','In the desktop app you get an email with an <b>8-digit code</b>: type it in the sign-in window.','<b>90 days with everything enabled</b>; then keep drawing for free or activate Pro from the plans button.','Internet connection required. Your drawings can always be opened and exported.'],
   guide:'Full guide',close:'Close',col:['Computer','File']},
  pt:{tab:'Português',title:'Como instalar o CAD2D3D',lead:'Use o mesmo CAD em sua própria janela, com seu ícone, no Mac, Windows ou Linux. A instalação é gratuita.',
   now:'Instalar agora',installed:'O CAD2D3D já está aberto como aplicativo instalado.',
   o1:'Opção 1 · Pelo navegador (recomendada)',o1n:'Sem avisos de segurança e se atualiza sozinho.',
   o1s:['<b>Chrome (Windows ou Mac):</b> ícone de instalar na barra de endereços, ou menu ⋮ → Transmitir, salvar e compartilhar → <b>Instalar página como app</b>.','<b>Edge (Windows):</b> menu ⋯ → Aplicativos → <b>Instalar este site como um aplicativo</b>.','<b>Safari (macOS 14 ou posterior):</b> menu Arquivo → <b>Adicionar ao Dock</b>.'],
   o2:'Opção 2 · Instalador para desktop',o2n:'Escolha o arquivo de acordo com o seu computador:',
   rows:[['Mac com chip Apple (M1, M2, M3, M4…)','CAD2D3D-mac-arm64.dmg'],['Mac com processador Intel (macOS 12 ou posterior)','CAD2D3D-mac-intel.dmg'],['Mac 2012–2017 com macOS 10.15 ou 11','CAD2D3D-mac-legacy.dmg'],['Windows 10 / 11 (64 bits)','CAD2D3D-windows-x64.exe'],['Linux (64 bits)','CAD2D3D-linux-x64.AppImage']],
   dl:'Baixar instaladores',warn:'<b>Um aviso na primeira vez é normal</b> (o instalador ainda não tem assinatura comercial). <b>Windows:</b> “Mais informações” → “Executar assim mesmo”. <b>Mac:</b> Ajustes do Sistema → Privacidade e Segurança → “Abrir Mesmo Assim”. Não é preciso desativar proteções.',
   acc:'Conta e teste',accs:['Mesma conta do site, com seu e-mail e sem senhas.','No app para desktop você recebe um e-mail com um <b>código de 8 dígitos</b>: digite-o na janela de acesso.','<b>90 dias com tudo liberado</b>; depois continue desenhando grátis ou ative o Pro pelo botão de planos.','Requer conexão com a internet. Seus desenhos sempre podem ser abertos e exportados.'],
   guide:'Guia completo',close:'Fechar',col:['Computador','Arquivo']}
 };
 const installLang=()=>{
  try{if(localStorage.getItem('cad2d-ui-language')==='pt')return 'pt';const a=localStorage.getItem('cad2d-alias-language');if(a==='es'||a==='en')return a;}catch(e){}
  const l=(document.documentElement.lang||navigator.language||'en').toLowerCase();return l.startsWith('pt')?'pt':l.startsWith('es')?'es':'en';
 };
 const installHelp=(lang)=>{
  document.getElementById('cadInstallSheet')?.remove();
  const d=document.createElement('div');d.id='cadInstallSheet';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('data-no-cad-translate','');d.setAttribute('translate','no');d.className='notranslate';
  if(!document.getElementById('cadInstallSheetCSS')){const st=document.createElement('style');st.id='cadInstallSheetCSS';st.textContent=
   '#cadInstallSheet{position:fixed;inset:0;z-index:100000;background:#0009;display:grid;place-items:center;font:13px/1.5 system-ui,-apple-system,Segoe UI,Arial,sans-serif}'+
   '#cadInstallSheet .box{background:#141c24;color:#e5eef7;border:1px solid #4d6676;border-radius:14px;width:min(760px,94vw);max-height:92vh;overflow:auto;padding:18px 20px;box-shadow:0 24px 60px #000a}'+
   '#cadInstallSheet .top{display:flex;align-items:center;gap:8px;justify-content:space-between}#cadInstallSheet h2{margin:0;font-size:19px}#cadInstallSheet h3{margin:16px 0 4px;font-size:14px;color:#d3b47a}'+
   '#cadInstallSheet .tabs{display:flex;gap:4px}#cadInstallSheet .tabs button,#cadInstallSheet .act{background:#1d2833;color:#e5eef7;border:1px solid #4d6676;border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit}'+
   '#cadInstallSheet .tabs button[aria-selected=true]{background:#d3b47a;color:#14191d;border-color:#d3b47a;font-weight:600}#cadInstallSheet .act.main{background:#d3b47a;color:#14191d;border-color:#d3b47a;font-weight:700;text-decoration:none;display:inline-block}'+
   '#cadInstallSheet table{width:100%;border-collapse:collapse;margin:6px 0}#cadInstallSheet td,#cadInstallSheet th{text-align:left;padding:5px 6px;border-bottom:1px solid #2c3b47}#cadInstallSheet code{color:#bfe1f2}'+
   '#cadInstallSheet .note{background:#1a242e;border:1px solid #34434c;border-radius:8px;padding:8px 10px;margin-top:8px}#cadInstallSheet ul{margin:4px 0;padding-left:20px}#cadInstallSheet .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}';
   document.head.append(st);}
  const paint=(L)=>{
   const T=INSTALL_TEXT[L]||INSTALL_TEXT.en,li=a=>'<ul>'+a.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
   d.innerHTML='<div class="box"><div class="top"><h2>'+T.title+'</h2><div class="tabs" role="tablist">'+
    ['es','en','pt'].map(k=>'<button type="button" role="tab" data-l="'+k+'" aria-selected="'+(k===L)+'">'+INSTALL_TEXT[k].tab+'</button>').join('')+
    '<button type="button" class="x" data-close aria-label="'+T.close+'">×</button></div></div>'+
    '<p>'+(isInstalled()?'<b>'+T.installed+'</b>':T.lead)+'</p>'+
    (!isInstalled()&&installPrompt?'<div class="row"><button type="button" class="act main" data-now>'+T.now+'</button></div>':'')+
    '<h3>'+T.o1+'</h3><p style="margin:0">'+T.o1n+'</p>'+li(T.o1s)+
    '<h3>'+T.o2+'</h3><p style="margin:0">'+T.o2n+'</p><table><tr><th>'+T.col[0]+'</th><th>'+T.col[1]+'</th></tr>'+T.rows.map(r=>'<tr><td>'+r[0]+'</td><td><code>'+r[1]+'</code></td></tr>').join('')+'</table>'+
    '<div class="row"><a class="act main" target="_blank" rel="noopener" href="/descargas.html?lang='+L+'">'+T.dl+'</a></div>'+
    '<div class="note">'+T.warn+'</div>'+
    '<h3>'+T.acc+'</h3>'+li(T.accs)+
    '<div class="row"><a class="act" target="_blank" rel="noopener" href="/instalar-cad.html">'+T.guide+'</a><button type="button" class="act" data-close>'+T.close+'</button></div></div>';
  };
  paint(lang||installLang());
  d.addEventListener('click',e=>{
   if(e.target===d||e.target.closest('[data-close]')){d.remove();return;}
   const t=e.target.closest('[data-l]');if(t){paint(t.dataset.l);return;}
   if(e.target.closest('[data-now]')){d.remove();window.CAD2D_INSTALL_APP(true);}
  });
  d.addEventListener('keydown',e=>{if(e.key==='Escape')d.remove();});
  document.body.append(d);d.querySelector('.tabs button[aria-selected=true]')?.focus();
 };
 window.CAD2D_INSTALL_SHEET=installHelp;
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();installPrompt=event;
 });
 window.addEventListener('appinstalled',()=>{installPrompt=null;installedThisPage=true;});
 window.CAD2D_INSTALL_APP=async function(direct){
  if(installing)return;
  if(direct!==true||isInstalled()||!installPrompt){installHelp();return;}
  const prompt=installPrompt;installPrompt=null;installing=true;
  try{await prompt.prompt();const choice=await prompt.userChoice;if(choice?.outcome==='accepted')installedThisPage=true;}
  catch(error){console.warn('CAD installation prompt unavailable',error);installHelp();}
  finally{installing=false;}
 };
 // Install: locate the live header controls again after asynchronous header rendering.
 function ensureInstall(){
  const header=document.querySelector('.brandbar');if(!header)return;
  const controls=[...header.querySelectorAll('button,a')];
  for(const el of controls)if(isVitruvia(el))el.remove();
  const converter=controls.find(el=>/dwg.*dxf/i.test(el.textContent.trim()));
  let install=document.getElementById('cadDesktopInstall');
  if(!install){
   install=document.createElement('button');install.id='cadDesktopInstall';install.type='button';install.className='btn slim';
   install.textContent='Install';install.title='Instalar · Install · Instalar CAD2D3D';
   install.style.cssText='flex:0 0 auto;white-space:nowrap;display:inline-flex!important;visibility:visible!important;align-items:center';
   install.addEventListener('click',()=>window.CAD2D_INSTALL_APP());
  }
  if(converter){if(converter.nextElementSibling!==install)converter.after(install)}
  else if(!install.isConnected)b.before(install);
 }
 ensureInstall();
 const installHeader=document.querySelector('.brandbar');
 if(installHeader)new MutationObserver(ensureInstall).observe(installHeader,{childList:true,subtree:true});
 window.addEventListener('load',ensureInstall,{once:true});
 // Use the existing Blackline cube artwork on the 3D tab, preserving the tab and its handler.
 const decorate3D=()=>{
  const tab=[...document.querySelectorAll('#tabs .tab,.tabbar button')].find(el=>el.dataset.tab==='3d'||el.textContent.trim()==='3D'||el.dataset.blCube==='1');
  const cube=document.querySelector('.brandbar .mark svg');
  if(!tab||!cube||tab.dataset.blCube==='1')return;
  tab.dataset.blCube='1';tab.setAttribute('aria-label','3D');tab.title='3D';
  const icon=cube.cloneNode(true);icon.removeAttribute('class');icon.style.cssText='width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.6;flex-shrink:0;pointer-events:none';
  const label=document.createElement('span');label.textContent='3D';
  tab.style.display='inline-flex';tab.style.alignItems='center';tab.style.justifyContent='center';tab.style.gap='6px';
  // Match the original white wireframe Blackline brand cube.
  icon.style.color='inherit';
  tab.replaceChildren(label,icon);
 };
 decorate3D();
 // Always open in dark mode, while allowing a temporary light theme during the session.
 apply('dark',saved==='light');
})();


/* Original Blackline file application menu, attached to the existing brand mark. */
(function initBlacklineFileMenu(){
 const mark=document.querySelector('.brandbar .mark');
 if(!mark||document.getElementById('blFileMenu'))return;
 mark.setAttribute('role','button');mark.setAttribute('tabindex','0');
 mark.setAttribute('aria-label','Menú CAD2D: archivos e impresión');
 mark.setAttribute('aria-haspopup','menu');mark.setAttribute('aria-expanded','false');
 mark.title='Menú CAD2D · Archivo';
 mark.style.cursor='pointer';
 const menu=document.createElement('div');menu.id='blFileMenu';
 menu.setAttribute('role','menu');menu.setAttribute('aria-label','Archivo CAD2D');
 menu.hidden=true;
 const actions=[
  ['file-new','New drawing','file-plus','Ctrl+N'],
  ['file-open','Open…','folder-open','Ctrl+O'],
  ['file-manual','Manual · comandos y mapa del sitio…','book',''],
  ['file-import','Importar al dibujo (DWG, DXF, PDF, imagen, Excel)…','folder-open',''],
  ['file-save','Save','save','Ctrl+S'],
  ['file-saveas','Save As…','save',"Ctrl+Shift+S"],
  ['file-cloudsave','Guardar en la nube','cloud',''],
  ['file-cloud','Mis proyectos en la nube…','cloud',''],
  ['file-dxf','Export DXF','download',''],
  ['file-export3d','Exportar 3D para render (GLB · FBX · DAE)…','cube',''],
  ['file-bak','Copias de seguridad (.bak)…','save',''],
  ['file-print','Plot / Export PDF…','printer','Ctrl+P'],
  ['file-install','Install CAD2D3D…','download','']
 ];
 const icons={
  'file-plus':'<path d="M4 3h11l5 5v13H4zM15 3v5h5M12 12v7m-3.5-3.5h7"/>',
  'folder-open':'<path d="M3 7V4h7l3 3h8v4M3 11h18l-3 10H5z"/>',
  save:'<path d="M4 3h14l3 3v15H3zM8 3v7h9V3M8 21v-8h9v8"/>',
  download:'<path d="M5 3h14v18H5zM12 7v10m-4-4 4 4 4-4"/>',
  printer:'<path d="M6 9V3h12v6M6 18H4V9h16v9h-2M6 14h12v7H6z"/>',
  cloud:'<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18z"/>',
  cube:'<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  book:'<path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-5a3 3 0 0 0-3 3"/><path d="M20 4v14h-6"/>'
 };
 const title=document.createElement('div');title.className='bl-file-menu-title';title.textContent='BLACKLINE CAD · FILE';menu.append(title);
 for(const [id,label,icon,keys] of actions){
  const button=document.createElement('button');button.type='button';button.dataset.blFileAction=id;button.setAttribute('role','menuitem');
  button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[icon]+'</svg><span></span><kbd style="margin-left:auto;padding-left:18px;opacity:.55;font:11px ui-monospace,monospace;background:none;border:0">'+keys+'</kbd>';
  button.querySelector('span').textContent=label;
  menu.append(button);
 }
 // Guardado automático: cada cuántos minutos (como SAVETIME).
 const auto=document.createElement('label');auto.className='bl-file-autosave';auto.style.cssText='display:flex;align-items:center;gap:8px;padding:9px 14px;border-top:1px solid #2c3a44;margin-top:4px;font-size:13px;color:#cfdbe2';
 const cur=(()=>{try{const v=localStorage.getItem('cad2d-savetime');return v===null?5:Number(v)}catch(e){return 5}})();
 auto.innerHTML='<span style="flex:1">Autosave every</span><select aria-label="Autosave interval" style="background:#0f151b;color:#e6eef3;border:1px solid #3b4f5d;border-radius:6px;padding:3px 6px">'+[[0,'Off'],[1,'1 min'],[2,'2 min'],[5,'5 min'],[10,'10 min'],[15,'15 min'],[20,'20 min'],[30,'30 min'],[60,'60 min']].map(([v,l])=>'<option value="'+v+'"'+(v===cur?' selected':'')+'>'+l+'</option>').join('')+'</select>';
 auto.querySelector('select').addEventListener('change',e=>{const input=document.getElementById('command'),run=document.getElementById('runCommand');if(input&&run){input.value='SAVETIME';run.click();input.value=e.target.value;run.click()}});
 auto.addEventListener('click',e=>e.stopPropagation());
 menu.append(auto);
 document.body.append(menu);
 function close(){menu.hidden=true;mark.setAttribute('aria-expanded','false')}
 function open(){const r=mark.getBoundingClientRect();menu.hidden=false;mark.setAttribute('aria-expanded','true');menu.style.left=Math.max(8,Math.min(window.innerWidth-menu.offsetWidth-8,r.left))+'px';menu.style.top=Math.max(8,Math.min(window.innerHeight-menu.offsetHeight-8,r.bottom+8))+'px'}
 function toggle(){if(menu.hidden)open();else close()}
 const runCommand=command=>{const input=document.getElementById('command'),run=document.getElementById('runCommand');if(input&&run){input.value=command;run.click()}};
 mark.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggle()});
 mark.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}if(e.key==='Escape')close()});
 menu.addEventListener('click',e=>{
  const b=e.target.closest('[data-bl-file-action]');if(!b)return;
  const key=b.dataset.blFileAction;close();
  if(key==='file-new')runCommand('NEW');
  if(key==='file-open')document.getElementById('openBtn')?.click();
  if(key==='file-import')runCommand('IMPORT');
  if(key==='file-save')runCommand('SAVE');
  if(key==='file-saveas')runCommand('SAVEAS');
  if(key==='file-dxf')document.getElementById('dxfBtn')?.click();
  if(key==='file-print')document.getElementById('pdfBtn')?.click();
  if(key==='file-cloudsave')runCommand('GUARDARNUBE');
  if(key==='file-cloud')runCommand('MISPROYECTOS');
  if(key==='file-bak')runCommand('COPIAS');
  if(key==='file-export3d')window.CAD2D_EXPORT3D_DIALOG?.();
  if(key==='file-manual')window.CAD2D_MANUALS?.();
  if(key==='file-install'){if(window.CAD2D_INSTALL_APP)window.CAD2D_INSTALL_APP();else window.open('https://blackline-cad.org/instalar','_blank','noopener');}
 });
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!mark.contains(e.target))close()},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){e.preventDefault();close();mark.focus()}});
 window.addEventListener('resize',close);
 document.addEventListener('scroll',()=>{if(!menu.hidden)close()},true);
})();


/* Keep the ribbon-height drag handle below controls, never across clickable icons. */
(function keepRibbonSizerBelowButtons(){
 const app=document.querySelector('.app'),shell=document.getElementById('ribbonShell'),handle=document.getElementById('ribbonSizer');
 if(!app||!shell||!handle)return;
 function align(){
  const a=app.getBoundingClientRect(),r=shell.getBoundingClientRect();
  if(shell.classList.contains('floating')||app.classList.contains('ribbon-undocked'))return;
  // The sizer is absolutely positioned against .app; derive its actual row, not a fragile CSS sum.
  handle.style.setProperty('top',Math.round(r.bottom-a.top-3)+'px','important');
  handle.style.setProperty('height','6px','important');
 }
 const observer=new ResizeObserver(align);observer.observe(shell);observer.observe(app);
 window.addEventListener('resize',align);
 requestAnimationFrame(align);
})();



/* Theme-aware monochrome ink for native architectural symbol thumbnails only. */
(function cadGalleryContrast(){
 const style=document.createElement('style');style.id='cadGalleryContrast';
 style.textContent=`
 .app.bl-light #blCards button svg {color:#243746!important;filter:none!important}
 .app.bl-light #blCards button svg [stroke]:not([stroke="none"]) {stroke:#243746!important}
 .app.bl-light #blCards button svg [fill]:not([fill="none"]):not([fill="transparent"]) {fill:#243746!important}
 .app.bl-light #blCards button > span {color:#35495a!important}
 .app.bl-light #blCards button img {filter:brightness(0) opacity(.85)!important}
 `;
 document.head.appendChild(style);
})();


/* Engineering Studio: native toolbar access beside 3D, without resizing existing controls. */
(function engineeringLauncher(){
 const anchor=document.getElementById('cad3dOpen');
 if(!anchor||document.getElementById('cadEngineeringOpen'))return;
 const b=document.createElement('button');b.type='button';b.id='cadEngineeringOpen';b.className='tab';
 const title='Engineering & Financial Studio';b.title=title;b.setAttribute('aria-label',title);b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-pressed','false');
 b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="2" width="15" height="20" rx="2"/><path d="M5 10h14M7.5 7.5l3-2 2.5 1.5 3.5-3m-3 0h3v3M8 13h1m2.5 0h1m-4.5 3h1m2.5 0h1m-4.5 3h1m2.5 0h1m2-1 3-4"/><circle cx="15.5" cy="14.2" r=".55"/><circle cx="17.5" cy="18.2" r=".55"/></svg>';
 const style=document.createElement('style');style.textContent='.app #tabs #cadEngineeringOpen{display:inline-flex!important;align-items:center!important;justify-content:center!important;align-self:center!important;flex:0 0 auto!important;min-width:0!important;cursor:pointer!important}.app #tabs #cadEngineeringOpen:hover{filter:brightness(1.14)}.app #tabs #cadEngineeringOpen[aria-pressed=true]{outline:2px solid var(--bl-accent,#8bc7de)!important;outline-offset:-2px}';document.head.append(style);
 anchor.after(b);
 function sync(){
  if(b.previousElementSibling!==anchor)anchor.after(b);
  const s=getComputedStyle(anchor);
  for(const p of ['height','min-height','max-height','border-radius','padding-top','padding-bottom','margin-top','margin-bottom'])b.style.setProperty(p,s.getPropertyValue(p),'important');
  const h=anchor.getBoundingClientRect().height;if(h>0){b.style.setProperty('width',Math.max(30,h*1.15)+'px','important');b.style.setProperty('padding-left','0','important');b.style.setProperty('padding-right','0','important');const icon=b.firstElementChild;icon.style.width=icon.style.height=Math.max(16,Math.min(28,h*.6))+'px';}
 }
 sync();window.addEventListener('load',sync,{once:true});window.addEventListener('resize',sync);
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(sync).observe(anchor);
 const app=anchor.closest('.app');if(app&&typeof MutationObserver!=='undefined')new MutationObserver(sync).observe(app,{attributes:true,attributeFilter:['class','style','data-lexicon-background']});
 let loading;
 b.addEventListener('click',async e=>{
  e.preventDefault();e.stopPropagation();
  if(b.getAttribute('aria-pressed')==='true'){window.BlacklineEngineering?.close();return;}
  try{
   if(!window.BlacklineEngineering){
    if(!loading)loading=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=new URL('cad-engineering-studio.js?v=20261130-scientific-v2',document.baseURI).href;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('Engineering Studio could not load'));};document.head.append(s);}).catch(err=>{loading=null;throw err;});
    b.setAttribute('aria-busy','true');await loading;
   }
   if(!window.BlacklineEngineering)throw Error('Engineering Studio unavailable');
   window.BlacklineEngineering.open(b);
  }catch(err){window.CAD2D_CORE?.toast?.('Engineering Studio: '+err.message);if(!window.CAD2D_CORE?.toast)alert(err.message);}
  finally{b.removeAttribute('aria-busy');}
 });
})();


/* Optional matte chalk themes, inside the existing Background menu only.
   No geometry, toolbar dimensions, layout tracks, or CAD commands are changed. */
(function initChalkPalettes(){
 const app=document.querySelector('.app'),panel=document.getElementById('cadLexiconBackgroundPalette'),
 swatches=document.getElementById('cadLexiconSwatches'),reset=document.getElementById('cadLexiconResetBackground'),
 custom=document.getElementById('cadLexiconCustomBackground'),toggle=document.getElementById('blThemeToggle');
 if(!app||!panel||!swatches||!reset||!custom||panel.querySelector('#blChalkPresets'))return;
 // [id, English, Spanish, base, toolbar, button, input, edge, ink, muted, accent, selected, canvas, grid, axes]
 const themes=[
 ['chalk-pastel','Pastel chalk','Tiza pastel','#f2ede3','#eae5da','#faf6ed','#fffaf2','#c7c2b6','#253331','#4a605b','#4c7770','#c7e0df','#f5f2ea','#dfded4','#99a9a7'],
 ['chalk-sage','Ivory & sage','Marfil y salvia','#f4f0e5','#eae7d9','#fcf8ee','#fffaf2','#c6c9b8','#243e37','#4a6155','#387467','#c3d9cb','#f8f5ed','#e1e0d3','#9cab9b'],
 ['chalk-clay','Clay & plaster','Arcilla y yeso','#f2e3d1','#e9d6c0','#fcf0df','#fff7ed','#c9af97','#3c3027','#705b48','#975c3b','#e7bda5','#f8eee1','#e4d4c3','#b4a18d'],
 ['chalk-pearl','Pearl & mist','Perla y celeste','#eef4f5','#e1ebed','#fbfdfd','#ffffff','#b6c9cf','#233744','#526b78','#246995','#c9e5f3','#f7fafb','#e1e8eb','#a4b8c2'],
 ['chalk-teal','Stone & eucalyptus','Piedra y eucalipto','#f3eddf','#e8e3d7','#fcf7eb','#fffbf1','#b9c4b7','#203b3c','#49655e','#276c6c','#badcda','#f8f4e9','#e0e0d2','#99afac']
 ];
 const fields=['modelBgColor','modelGridColor','modelAxesColor','cursorColor','selectionColor'];
 let prior=null;
 function paintCanvas(values){
  for(let i=0;i<fields.length;i++){
   const el=document.getElementById(fields[i]);if(el&&values[i]){el.value=values[i];el.dispatchEvent(new Event('input',{bubbles:true}));}
  }
 }
 function sessionCanvas(values){
  // The existing display-color API persists input events; keep this theme preview session-only.
  let saved=null,read=false;try{saved=localStorage.getItem('cad2d-display-colors');read=true}catch(e){}
  paintCanvas(values);
  if(read)try{if(saved===null)localStorage.removeItem('cad2d-display-colors');else localStorage.setItem('cad2d-display-colors',saved)}catch(e){}
 }
 const group=document.createElement('div');group.id='blChalkPresets';group.setAttribute('role','group');group.setAttribute('aria-label','Matte chalk themes');
 const heading=document.createElement('strong');heading.textContent='Chalk · Tiza';group.append(heading);
 const tiles=document.createElement('div');tiles.className='bl-chalk-tiles';group.append(tiles);
 function clear(){
  if(!app.dataset.blChalk)return;
  delete app.dataset.blChalk;panel.removeAttribute('data-bl-chalk');
  for(const key of ['base','toolbar','button','input','edge','ink','muted','accent','selected','canvas']){app.style.removeProperty('--chalk-'+key);panel.style.removeProperty('--chalk-'+key)}
  window.cadResetPaletteBackground?.();
  if(prior){sessionCanvas(prior);prior=null}
  tiles.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'));
 }
 function apply(t){
  const [id,en,es,base,toolbar,button,input,edge,ink,muted,accent,selected,canvas,grid,axes]=t;
  if(!window.cadSetPaletteBackground?.(base))return;
  if(!prior)prior=fields.map(k=>document.getElementById(k)?.value);
  app.dataset.blChalk=id;panel.dataset.blChalk=id;
  const palette={base,toolbar,button,input,edge,ink,muted,accent,selected,canvas};
  for(const [k,v] of Object.entries(palette)){app.style.setProperty('--chalk-'+k,v);panel.style.setProperty('--chalk-'+k,v)}
  for(const [k,v] of Object.entries({base,toolbar,raised:button,input,edge,text:ink,muted})){app.style.setProperty('--cad-ui-'+k,v)}
  for(const [k,v] of Object.entries({background:base,toolbar,raised:button,input,edge,text:ink})){app.style.setProperty('--lexicon-'+k,v)}
  sessionCanvas([canvas,grid,axes,accent,accent]);
  custom.value=base;swatches.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'));
  tiles.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.chalkPreset===id)));
 }
 for(const t of themes){
  const [id,en,es,base,toolbar,button,input,edge,ink,muted,accent,selected]=t;
  const b=document.createElement('button');b.type='button';b.dataset.chalkPreset=id;b.title=en+' / '+es;b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed','false');
  const sample=document.createElement('span');sample.className='bl-chalk-sample';sample.style.background='linear-gradient(90deg,'+base+' 0 55%,'+selected+' 55% 80%,'+accent+' 80%)';sample.style.borderColor=edge;
  const label=document.createElement('span');label.textContent=en;
  b.append(sample,label);b.addEventListener('click',()=>apply(t));tiles.append(b);
 }
 swatches.after(group);
 // Native color, Custom, Reset and day/night controls remain functional.
 swatches.addEventListener('click',e=>{if(e.target.closest('button'))clear()},true);
 custom.addEventListener('input',clear,true);reset.addEventListener('click',clear,true);
 toggle?.addEventListener('click',clear,true);
})();
