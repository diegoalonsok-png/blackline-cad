/* CAD2D workspace upgrades. Works without servers; account enforcement remains off until secure auth is deployed. */
(() => {
'use strict';
const doc=document, app=doc.querySelector('.app'), workspace=doc.querySelector('.workspace');
if(!app||!workspace) return;
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const read=(k,fallback)=>{try{const v=localStorage.getItem(k);return v===null?fallback:JSON.parse(v)}catch(e){return fallback}};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const storageKey='cad2d-workspace-v3';
const original={left:true,right:false,ribbon:true,quick:false};
const prefs=Object.assign({},original,read(storageKey,{}));
/* CANDADO DE DISEÑO (pedido del dueño, 11 dic 2026): una sola columna de paletas, a la DERECHA.
   No desactivar ni cambiar sin pedido explícito del dueño del sitio. Ver AGENTS.md y tests/layout-lock.test.cjs. */
const LAYOUT_LOCK=true;
let simpleDrawing=false; // Temporary view only; never overwrite the professional workspace preferences.
const $=id=>doc.getElementById(id);
const side={left:doc.querySelector('.workspace>.sidebar:not(.rightside)'),right:doc.querySelector('.workspace>.sidebar.rightside')};
const palettes=Array.from(doc.querySelectorAll('.workspace .cad-palette'));
const resizeCAD=()=>{window.dispatchEvent(new Event('resize'));const c=$('cadCanvas');if(c)c.dispatchEvent(new Event('cad-workspace-resize'))};
function persist(){store(storageKey,prefs)}
function applyPrefs(){
 if(LAYOUT_LOCK){prefs.left=false;prefs.right=true}
 app.classList.toggle('cad-hide-left',!prefs.left);
 app.classList.toggle('cad-hide-right',!prefs.right);
 app.classList.toggle('cad-hide-ribbon',!prefs.ribbon);
 app.classList.toggle('cad-hide-quick',!prefs.quick);
 app.classList.toggle('cad-focus',!!prefs.focus||simpleDrawing);
 app.classList.toggle('cad-simple-drawing',simpleDrawing);
 $('cadSimpleDrawingButton')?.setAttribute('aria-pressed',String(simpleDrawing));
 if($('cadSimpleDrawingButton'))$('cadSimpleDrawingButton').textContent=simpleDrawing?'Exit Simple':'Simple';
 window.dispatchEvent(new Event('cad-simple-workspace-change'));
 $('cadFocusButton')?.setAttribute('aria-pressed',String(!!prefs.focus));
 $('cadFocusButton').textContent=prefs.focus?'⤢ Exit focus':'⛶ Focus';
 doc.querySelectorAll('[data-cad-section]').forEach(ch=>{ch.checked=!!prefs[ch.dataset.cadSection]});
 persist();
 requestAnimationFrame(resizeCAD);
}
const controls=doc.createElement('div');
controls.className='cad-workspace-controls';
controls.innerHTML='<button type="button" class="btn slim cad-full-canvas" id="cadFocusButton" aria-pressed="false" title="Maximum drawing area (F11 within CAD2D)">⛶ Focus</button><button type="button" class="btn slim" id="cadSimpleDrawingButton" aria-pressed="false" title="Simplified drawing workspace · Ctrl+0 / Cmd+0">Simple</button><button type="button" class="btn slim cad-workspace-toggle" id="cadWorkspaceButton" aria-expanded="false">☷ Workspace</button><button type="button" class="btn slim cad-account-btn" id="cadAccountButton" title="Guest trial and account information">Guest</button>';
const right=doc.querySelector('.brandbar>.right');
right?.parentElement.insertBefore(controls,right);
const menu=doc.createElement('section');
menu.className='cad-workspace-menu';
menu.id='cadWorkspaceMenu';
menu.hidden=true;
menu.setAttribute('aria-label','Configure workspace');
menu.innerHTML='<h2>Workspace configuration</h2><p>Make model space larger, move CAD toolbars, or show any palette. Your choices are saved in this browser.</p><div class="cad-workspace-actions"><button type="button" data-cad-action="focus">⛶ Toggle full canvas</button><button type="button" data-cad-action="reset">↺ Reset workspace</button></div><div class="cad-workspace-section">Display</div><div id="cadWorkspaceSections" class="cad-panel-options"></div><div class="cad-workspace-section">Palettes</div><div id="cadWorkspacePalettes" class="cad-panel-options"></div><p>Drag a palette title to float it, resize its bottom-right corner, or dock using ◀ and ▶. Drag the ⠿ ribbon grip to move the top toolbar; drag a group grip to reorder its commands.</p>';
doc.body.appendChild(menu);


const sections=$('cadWorkspaceSections');
[['left','Left palettes'],['right','Right palettes'],['ribbon','Top ribbon'],['quick','Quick tools']].forEach(([key,label])=>{
 const lab=doc.createElement('label');lab.className='cad-toggle-row';
 const check=doc.createElement('input');check.type='checkbox';check.dataset.cadSection=key;check.checked=!!prefs[key];
 lab.append(check,doc.createTextNode(label));
 check.addEventListener('change',()=>{prefs[key]=check.checked;applyPrefs()});
 sections.appendChild(lab);
});
const paletteList=$('cadWorkspacePalettes');
const paletteHiddenKey='cad2d-hidden-palettes-v1';
const hiddenPalettes=new Set(read(paletteHiddenKey,[]));
const paletteInputs=[];
function labelFor(p){return (p.querySelector('.panel-title')?.childNodes[0]?.textContent||'Palette').trim()}
palettes.forEach((panel,index)=>{
 const id=panel.dataset.palette||String(index);
 const lab=doc.createElement('label');lab.className='cad-toggle-row';
 const check=doc.createElement('input');check.type='checkbox';check.checked=!hiddenPalettes.has(id);
 const name=doc.createElement('span');name.textContent=labelFor(panel);name.title=name.textContent;
 lab.append(check,name);paletteList.appendChild(lab);paletteInputs.push([check,panel,id]);
 panel.hidden=hiddenPalettes.has(id);
 check.addEventListener('change',()=>{
  panel.hidden=!check.checked;
  if(check.checked)hiddenPalettes.delete(id);else hiddenPalettes.add(id);
  store(paletteHiddenKey,[...hiddenPalettes]);
  if(check.checked&&innerWidth<=620){
   panel.querySelector('[data-palette-act="float"]')?.click();
   panel.style.left='12px';panel.style.top='118px';
   panel.style.width=Math.min(310,innerWidth-24)+'px';
   panel.style.height=Math.min(340,innerHeight-150)+'px';
  }
  resizeCAD();
 });
});
function closeMenu(){menu.hidden=true;$('cadWorkspaceButton').setAttribute('aria-expanded','false')}
$('cadWorkspaceButton').addEventListener('click',()=>{menu.hidden=!menu.hidden;$('cadWorkspaceButton').setAttribute('aria-expanded',String(!menu.hidden))});
$('cadFocusButton').addEventListener('click',()=>{if(simpleDrawing)simpleDrawing=false;else prefs.focus=!prefs.focus;applyPrefs()});
function setSimpleDrawing(on){simpleDrawing=!!on;closeMenu();applyPrefs()}
$('cadSimpleDrawingButton').addEventListener('click',()=>setSimpleDrawing(!simpleDrawing));
// The existing floating QuickBar is the only permanent control in Simple mode.
// Explicit entry modes: Single is a distraction-free canvas; Workspace restores the full CAD interface.
// Do not reset drawing data, floating palette positions, or individual palette visibility.
function openProfessionalWorkspace(){
 simpleDrawing=false;
 prefs.focus=false;
 prefs.left=true;
 prefs.right=true;
 prefs.ribbon=true;
 closeMenu();
 applyPrefs();
}
function openSingleWorkspace(){
 const layout=window.CAD2D_CORE?.layout;
 if(layout&&layout.active!=='model')layout.switchTo('model');
 setSimpleDrawing(true);
 const bar=$('cadQuickBar');
 if(bar){bar.hidden=false;bar.classList.remove('qb-min');bar.style.removeProperty('display');}
 window.dispatchEvent(new Event('cad-single-entry'));
}
window.CAD2D_SIMPLE_WORKSPACE=Object.freeze({active:()=>simpleDrawing,toggle:()=>setSimpleDrawing(!simpleDrawing),openSingle:openSingleWorkspace,openProfessional:openProfessionalWorkspace});
function isSimpleShortcut(event){
 return (event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&(event.key==='0'||event.code==='Numpad0');
}
// Capture before ordinary CAD key handlers and suppress browser zoom reset when possible.
window.addEventListener('keydown',event=>{
 if(!isSimpleShortcut(event)||!app.getClientRects().length)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(!event.repeat)setSimpleDrawing(!simpleDrawing);
},true);
const simpleCSS=doc.createElement('style');simpleCSS.textContent=`
/* Lite must not depend on the professional grid's row count or explicit row 5. */
.app.cad-simple-drawing.cad-focus{position:relative!important;display:block!important;width:100%!important;height:100%!important;min-height:0!important;overflow:hidden!important;gap:0!important}
.app.cad-simple-drawing :is(.brandbar,.tabbar,.ribbon-shell,.cmd,.status,#ribbonSizer,#cadTextToolbar,.bl-icon-rail,#cadFloatingTools,.cad-palette.floating,.canvas-overlay,#modelScaleBadge,#cadSpaceTabs,.view-tools){display:none!important}
.app.cad-simple-drawing>.workspace{position:absolute!important;inset:0!important;display:block!important;grid-row:auto!important;grid-template-columns:minmax(0,1fr)!important;width:100%!important;height:100%!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;background:#000!important;overflow:hidden!important}
.app.cad-simple-drawing>.workspace>.sidebar,.app.cad-simple-drawing #leftDivider,.app.cad-simple-drawing #rightDivider{display:none!important}
.app.cad-simple-drawing>.workspace>#canvasWrap{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;min-height:0!important;max-height:none!important;max-width:none!important;margin:0!important;padding:0!important;border:0!important;background:#000!important;overflow:hidden!important}
.app.cad-simple-drawing #cadCanvas{display:block!important;width:100%!important;height:100%!important}
.app.cad-simple-drawing #cadQuickBar{display:flex!important;visibility:visible!important;max-width:calc(100% - 8px);overflow-x:auto;scrollbar-width:none}
body:has(.app.cad-simple-drawing)>.cad-palette.floating{display:none!important}
`;doc.head.append(simpleCSS);
menu.addEventListener('click',event=>{
 const action=event.target.closest('[data-cad-action]')?.dataset.cadAction;
 if(action==='focus'){if(simpleDrawing)simpleDrawing=false;else prefs.focus=!prefs.focus;applyPrefs();closeMenu()}
 if(action==='reset'){
  simpleDrawing=false;prefs.left=true;prefs.right=false;prefs.ribbon=true;prefs.quick=false;prefs.focus=false;
  $('resetWorkspace')?.click();
  hiddenPalettes.clear();store(paletteHiddenKey,[]);
  paletteInputs.forEach(([input,p])=>{input.checked=true;p.hidden=false});
  try{localStorage.removeItem('cad2d-palette-geometries-v1')}catch(e){}
  applyPrefs();closeMenu();
 }
});
doc.addEventListener('pointerdown',event=>{if(!menu.hidden&&!menu.contains(event.target)&&!controls.contains(event.target))closeMenu()});
doc.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!menu.hidden)closeMenu();
 if(event.key==='F11'&&!(event.target instanceof HTMLInputElement)&&!(event.target instanceof HTMLTextAreaElement)){
  event.preventDefault();if(simpleDrawing)simpleDrawing=false;else prefs.focus=!prefs.focus;applyPrefs();
 }
});
applyPrefs();

/* Restore floating palette position and dimensions, including resizing; preserve original dock logic. */
const geometryKey='cad2d-palette-geometries-v1';
let positions=read(geometryKey,{});
let restoring=true;
function capturePalette(panel){
 if(restoring||simpleDrawing||!panel.getClientRects().length)return;
 const id=panel.dataset.palette;
 if(!id)return;
 const isFloating=panel.classList.contains('floating');
 const sideName=isFloating?'floating':side.right.contains(panel)?'right':'left';
 positions[id]=isFloating?{
  side:sideName,
  x:parseFloat(panel.style.left)||panel.getBoundingClientRect().left,
  y:parseFloat(panel.style.top)||panel.getBoundingClientRect().top,
  w:parseFloat(panel.style.width)||panel.getBoundingClientRect().width,
  h:parseFloat(panel.style.height)||panel.getBoundingClientRect().height,
  collapsed:panel.classList.contains('collapsed')
 }:{side:sideName,collapsed:panel.classList.contains('collapsed')};
 store(geometryKey,positions);
}
palettes.forEach(panel=>{
 const id=panel.dataset.palette, saved=positions[id];
 if(saved&&saved.side==='floating'){
  panel.querySelector('[data-palette-act="float"]')?.click();
  panel.style.left=clamp(Number(saved.x)||12,0,Math.max(0,innerWidth-160))+'px';
  panel.style.top=clamp(Number(saved.y)||75,0,Math.max(0,innerHeight-60))+'px';
  panel.style.width=clamp(Number(saved.w)||265,205,Math.max(205,innerWidth-16))+'px';
  panel.style.height=clamp(Number(saved.h)||300,115,Math.max(115,innerHeight-85))+'px';
 }
 if(saved&&saved.collapsed!==panel.classList.contains('collapsed'))
  panel.querySelector('[data-palette-act="collapse"]')?.click();
 panel.querySelector('.panel-title')?.addEventListener('pointerup',()=>requestAnimationFrame(()=>capturePalette(panel)));
 panel.querySelector('.palette-actions')?.addEventListener('click',()=>requestAnimationFrame(()=>capturePalette(panel)));
 if(typeof ResizeObserver!=='undefined'){
  let timer;
  new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>capturePalette(panel),220)}).observe(panel);
 }
});
restoring=false;

/* Candado: todas las paletas acopladas a la derecha; sin acoplar a la izquierda ni arrastrar a flotantes. */
if(LAYOUT_LOCK&&side.left&&side.right){
 const toRight=p=>{const b=p.querySelector('[data-palette-act="right"]');if(b)b.click();else side.right.appendChild(p)};
 palettes.forEach(p=>{
  if(side.left.contains(p)||(p.classList.contains('floating')&&p.dataset.palette!=='properties'))toRight(p);
  p.querySelectorAll('[data-palette-act="left"],[data-palette-act="right"],[data-palette-act="float"]').forEach(b=>{b.hidden=true;b.tabIndex=-1});
  const title=p.querySelector('.panel-title');
  if(title){title.title='';p.addEventListener('pointerdown',e=>{if(title.contains(e.target)&&!e.target.closest('button,input,select'))e.stopPropagation()},true)}
 });
 new MutationObserver(()=>palettes.forEach(p=>{if(side.left.contains(p))toRight(p)})).observe(side.left,{childList:true});
 doc.querySelectorAll('[data-cad-section="left"],[data-cad-section="right"]').forEach(ch=>{const row=ch.closest('label');if(row)row.hidden=true});
 const note=doc.createElement('p');note.className='cad-layout-lock-note';note.textContent='🔒 Diseño bloqueado: paletas a la derecha.';
 $('cadWorkspaceSections')?.before(note);
 applyPrefs();
}

/* Reorder ribbon groups by grabbing their individual handles. Per-tab order persists. */
const ribbon=$('ribbon'),tabbar=$('tabs');
const ribbonOrderKey='cad2d-ribbon-groups-v1',ribbonOrders=read(ribbonOrderKey,{});
function activeTab(){return tabbar?.querySelector('.tab.active')?.dataset.tab||'home'}
function groupName(group){return group.dataset.label||group.getAttribute('data-label')||''}
let syncing=false;
function decorateRibbon(){
 if(syncing||!ribbon)return;
 syncing=true;
 const groups=Array.from(ribbon.querySelectorAll(':scope > .group'));
 groups.forEach(g=>{
  if(g.querySelector('.cad-group-handle'))return;
  const grip=doc.createElement('button');
  grip.type='button';grip.className='cad-group-handle';grip.textContent='⠿';grip.title='Drag to reorder this group';grip.draggable=true;
  grip.setAttribute('aria-label','Move '+groupName(g)+' command group');
  grip.addEventListener('dragstart',ev=>{
   try{ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain',groupName(g))}catch(e){}
   ribbon.dataset.cadDragging=groupName(g);
  });
  grip.addEventListener('dragend',()=>{delete ribbon.dataset.cadDragging;ribbon.querySelectorAll('.cad-group-drop').forEach(el=>el.classList.remove('cad-group-drop'))});
  g.addEventListener('dragover',ev=>{if(!ribbon.dataset.cadDragging)return;ev.preventDefault();g.classList.add('cad-group-drop')});
  g.addEventListener('dragleave',()=>g.classList.remove('cad-group-drop'));
  g.addEventListener('drop',ev=>{
   ev.preventDefault();g.classList.remove('cad-group-drop');
   const from=Array.from(ribbon.children).find(ch=>groupName(ch)===ribbon.dataset.cadDragging);
   if(from&&from!==g){
    const rect=g.getBoundingClientRect();
    ribbon.insertBefore(from,ev.clientX<rect.left+rect.width/2?g:g.nextSibling);
    ribbonOrders[activeTab()]=Array.from(ribbon.children).filter(ch=>ch.classList.contains('group')).map(groupName);
    store(ribbonOrderKey,ribbonOrders);
   }
   delete ribbon.dataset.cadDragging;
  });
  g.appendChild(grip);
 });
 const saved=ribbonOrders[activeTab()];
 if(Array.isArray(saved)&&saved.length){
  const ordered=Array.from(ribbon.children).filter(ch=>ch.classList.contains('group'));
  ordered.sort((a,b)=>{
   const ai=saved.indexOf(groupName(a)),bi=saved.indexOf(groupName(b));
   return (ai<0?999:ai)-(bi<0?999:bi);
  });
  if(ordered.some((g,i)=>g!==Array.from(ribbon.children).filter(ch=>ch.classList.contains('group'))[i])) ordered.forEach(g=>ribbon.appendChild(g));
 }
 syncing=false;
}
if(ribbon){
 const observer=new MutationObserver(()=>{if(!syncing)queueMicrotask(decorateRibbon)});
 observer.observe(ribbon,{childList:true});
 decorateRibbon();
}

/* Browser-local 3-month (90-day) guest indication. Never mistake it for secure account enforcement. */
const TRIAL_DAYS=90;
const firstKey='cad2d-guest-first-use-v1';
let first=read(firstKey,null);
if(typeof first!=='number'||first>Date.now()||first<Date.UTC(2020,0,1)){first=Date.now();store(firstKey,first)}
const daysUsed=Math.max(0,Math.floor((Date.now()-first)/86400000));
const daysLeft=Math.max(0,TRIAL_DAYS-daysUsed);
const authConfig=window.CAD2D_AUTH_CONFIG||{};
const loginUrl=typeof authConfig.loginUrl==='string'&&/^https:\/\//.test(authConfig.loginUrl)?authConfig.loginUrl:'';
const authStatusUrl=typeof authConfig.statusUrl==='string'&&/^https:\/\//.test(authConfig.statusUrl)?authConfig.statusUrl:'';
const enforce=authConfig.enforce===true&&!!loginUrl&&!!authStatusUrl;
$('cadAccountButton').textContent='Cuenta';
const authLayer=doc.createElement('div');authLayer.className='cad-auth-backdrop';authLayer.hidden=true;
authLayer.innerHTML='<div class="cad-auth-card" role="dialog" aria-modal="true" aria-labelledby="cadAuthTitle"><div class="cad-auth-overline">CAD2D · ACCOUNT</div><h2 id="cadAuthTitle">Work freely before registration</h2><p id="cadAuthDescription"></p><div class="cad-auth-status" id="cadAuthStatus" aria-live="polite"></div><div class="cad-auth-actions"><button type="button" class="primary" id="cadAuthRegister">Create account / Sign in</button><button type="button" id="cadAuthDismiss">Continue drawing</button></div><p class="cad-auth-note">Your drawings remain stored in your browser unless you export them. This prototype does not upload or synchronize projects.</p></div>';
doc.body.appendChild(authLayer);
const authDescription=$('cadAuthDescription'),authStatus=$('cadAuthStatus'),authRegister=$('cadAuthRegister'),authDismiss=$('cadAuthDismiss');
let locked=false;
function showAuth(isLocked=false){
 locked=isLocked;authLayer.hidden=false;
 const es=/^es/i.test((()=>{try{return localStorage.getItem('cad2d-alias-language')||doc.documentElement.lang||''}catch(e){return ''}})());
 const T=(a,b)=>es?a:b;
 // Signed in: the server's plan is the real one (not this browser's local count).
 const plan=window.CAD2D_PLAN?.status;
 if(plan&&plan.source==='server'&&plan.email){
  locked=false;authLayer.hidden=false;
  const pro=plan.plan==='pro'||plan.plan==='studio';
  const until=plan.trialEndsAt?new Date(plan.trialEndsAt):null,left=until?Math.ceil((until-Date.now())/86400000):0;
  authDescription.textContent=T('Sesión iniciada como ','Signed in as ')+plan.email+'. '+
   (pro?T('Plan '+(plan.plan==='studio'?'Estudio':'Pro')+' activo.','Your '+(plan.plan==='studio'?'Studio':'Pro')+' plan is active.'):
    plan.plan==='trial'&&left>0?(left>730?T('Prueba PRO sin vencimiento.','PRO trial without expiry.'):T('Prueba PRO: quedan '+left+' días de los 90 días gratis.','PRO trial: '+left+' of your 90 free days remaining.')):
    T('Plan gratuito.','Free plan.'));
  authRegister.hidden=true;authDismiss.hidden=false;authDismiss.disabled=false;authStatus.textContent='';authDismiss.focus();
  return;
 }
 const note=daysLeft>0?T('Tu período gratuito de 3 meses (90 días) tiene '+daysLeft+' día'+(daysLeft!==1?'s':'')+' restantes. Podés seguir dibujando sin cuenta.','Your 3-month (90-day) free period has '+daysLeft+' day'+(daysLeft!==1?'s':'')+' remaining. You can keep drawing without an account.'):
  T('Tu período gratuito de 3 meses (90 días) terminó.','Your 3-month (90-day) free period has elapsed.');
 authDescription.textContent=note+(isLocked?T(' Para seguir usando el servicio hace falta crear una cuenta.',' Registration is now required to continue using the hosted service.'):loginUrl?T(' Podés crear tu cuenta cuando quieras.',' You may create your account now.'):T(' El registro de cuentas se habilitará cuando el servicio seguro esté publicado. Mientras tanto, CAD2D funciona como beta pública.',' Account registration will be enabled once the secure service is deployed. Until then, CAD2D remains usable as a public beta.'));
 authRegister.hidden=!loginUrl;
 authDismiss.hidden=isLocked;
 authStatus.textContent='';
 authDismiss.disabled=isLocked;
 authDismiss.focus();
}
authDismiss.addEventListener('click',()=>{if(!locked)authLayer.hidden=true});
authRegister.addEventListener('click',()=>{if(loginUrl)window.location.assign(loginUrl)});
$('cadAccountButton').addEventListener('click',()=>showAuth(false));
async function checkAuthentication(){
 return; // Los planes los maneja cad-plan.js; nunca se bloquea el CAD entero.
 try{
  const response=await fetch(authStatusUrl,{method:'GET',credentials:'include',cache:'no-store',headers:{'Accept':'application/json'}});
  if(!response.ok)throw Error('auth-check-unavailable');
  const session=await response.json();
  if(session&&session.authenticated===true){
   $('cadAccountButton').textContent='My account';
   return;
  }
  showAuth(true);
 }catch(e){
  // Do not lock working drawings due to a down/unconfigured authentication server.
  $('cadAccountButton').textContent='Account service offline';
 }
}
/* Match original five-group Home ribbon; extra properties/export commands remain under Modify/Output and the status/header buttons. */
function restoreHomeRibbon(){
 const active=tabbar?.querySelector('.tab.active')?.dataset.tab||'home';
 app.classList.toggle('cad-classic-home-ribbon',active==='home');
}
restoreHomeRibbon();
tabbar?.addEventListener('click',()=>queueMicrotask(restoreHomeRibbon));
/* Reference-inspired dark taupe preset; respects users' previously chosen palette colors. */
function initializeTaupeWorkspace(){
 const picker=$('cadPaletteHue'),tone=$('cadPaletteTone'),background=$('modelBgColor');
 try{
  if(picker&&!localStorage.getItem('cad2d-palette-hue')){
   picker.value='#39312c';
   picker.dispatchEvent(new Event('input',{bubbles:true}));
  }
  const stored=localStorage.getItem('cad2d-palette-tone-v2');
  if(tone&&(stored===null||stored==='8'||stored==='19')){
   tone.value='11';
   tone.dispatchEvent(new Event('input',{bubbles:true}));
  }
  // Only change untouched default model backgrounds; retain drawings using custom backgrounds.
  const saved=JSON.parse(localStorage.getItem('cad2d-display-colors')||'null');
  const bg=saved?.background;
  if(background&&(!bg||bg==='#10171c')){
   background.value='#0b0d0e';
   background.dispatchEvent(new Event('input',{bubbles:true}));
  }
 }catch(e){/* Appearance preferences are optional. */}
}
/* Visual reference arrangement: layers and object properties at left, Spanish CAD navigation.
   This leaves CAD commands and original panel handlers untouched. */
function useReferenceCadLayout(){
 const navLabels={home:'Home',draw:'Draw',modify:'Modify',annotate:'Annotate',view:'View',output:'Output'};
 doc.querySelectorAll('#tabs [data-tab]').forEach(button=>{
  if(navLabels[button.dataset.tab])button.textContent=navLabels[button.dataset.tab];
 });
 const brand=doc.querySelector('.brand small');
 if(brand)brand.remove();
 const left=side.left;
 if(left){
  const layerPanel=left.querySelector('#layers')?.closest('.panel')||doc.querySelector('#layers')?.closest('.panel');
  const propsPanel=doc.querySelector('#cadPropertiesPanel');
  const settingsPanel=doc.querySelector('#units')?.closest('.panel');
  if(layerPanel&&!layerPanel.classList.contains('floating'))left.prepend(layerPanel);
  if(propsPanel&&!propsPanel.classList.contains('floating')){
   if(layerPanel?.parentElement===left)layerPanel.after(propsPanel);
   else left.prepend(propsPanel);
  }
  if(settingsPanel&&!settingsPanel.classList.contains('floating')&&propsPanel?.parentElement===left){
   propsPanel.after(settingsPanel);
  }
  const nameMap={'Layer manager':'Capas','Object color / CAD properties':'Propiedades','Drawing properties':'Configuración de dibujo',
                 'Display / Cursor colors':'Apariencia y cursor','Blocks / Symbols':'Bloques y símbolos'};
  left.querySelectorAll('.panel-title').forEach(title=>{
   const child=title.querySelector('#layerCount');
   const heading=title.firstChild;
   if(heading?.nodeType===Node.TEXT_NODE){
    const original=heading.textContent.trim();
    if(nameMap[original])heading.textContent=nameMap[original]+' ';
   }
   if(child)child.style.marginLeft='4px';
  });
  const a=doc.getElementById('newLayer'),b=doc.getElementById('removeLayer');
  if(a)a.textContent='+ Añadir capa';if(b)b.textContent='Eliminar';
 }
 // Wider palette for architectural layer names, unless the user already resized it.
 const ws=doc.querySelector('.workspace');
 try{
  if(ws&&!localStorage.getItem('cad2d-left-width'))ws.style.setProperty('--left-width','278px');
 }catch(e){}
 const finder=$('cadCommandSearch');if(finder)finder.placeholder='Comandos (LÍNEA, RECORTAR, ACOTAR...)';
 const command=$('command');if(command)command.placeholder='Escribí un comando o una medida · LINE / LÍNEA · OFFSET 0.20';
 const commandLabel=doc.querySelector('.cmd .command-row b');if(commandLabel)commandLabel.textContent='COMANDO:';
 doc.querySelector('.brandbar')?.setAttribute('aria-label','Blackline CAD · Dibujo Arquitectónico 2D');
}
useReferenceCadLayout();
initializeTaupeWorkspace();
checkAuthentication();
})();


/* BLACKLINE_OPTIONAL_MAC_PALETTES_V1 · Opt-in drawing/modeling docks.
   The legacy right-side palette layout lock stays intact. No geometry or command engine is duplicated. */
(()=>{
'use strict';
const doc=document,app=doc.querySelector('.app'),workspace=doc.querySelector('.workspace'),canvas=doc.getElementById('canvasWrap');
if(!app||!workspace||!canvas||doc.getElementById('blMacPaletteStyle'))return;
const key='blackline-mac-tool-palettes-v1';
let prefs={draw:false,model:false,design:false,bim:false};
try{const saved=JSON.parse(localStorage.getItem(key)||'{}');prefs={draw:saved.draw===true,model:saved.model===true,design:saved.design===true,bim:saved.bim===true};if(prefs.bim){prefs.draw=false;prefs.model=false;prefs.design=false}else if(prefs.design){prefs.draw=false;prefs.model=false}}catch(_){}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(prefs))}catch(_){}};
// La página se escribe en español y se traduce después: el idioma vigente es el elegido por la persona, inglés si no eligió.
const es=()=>{try{return /^es/i.test(localStorage.getItem('cad2d-alias-language')||'')}catch(_){return false}};
const tr=(s,e)=>es()?s:e;
const style=doc.createElement('style');style.id='blMacPaletteStyle';
style.textContent=
'.bl-mac-palette{box-sizing:border-box;min-width:0;width:clamp(174px,15vw,224px);min-height:0;display:flex;flex-direction:column;overflow:hidden;background:#363b43;color:#f0f3f7;border:1px solid #535b66;border-radius:5px;font:12px/1.3 system-ui,-apple-system,sans-serif;z-index:9;isolation:isolate}'+
'.bl-mac-palette[hidden]{display:none!important}.bl-mac-palette button{box-sizing:border-box;cursor:pointer;color:inherit;font:inherit;min-width:0;border:1px solid transparent;background:transparent;box-shadow:none;flex-shrink:0}.bl-mac-palette button:focus-visible,.bl-mac-palette summary:focus-visible{outline:2px solid #8dccf5;outline-offset:-2px}.bl-mac-palette button:hover{background:#505967;border-color:#68778a}.bl-mac-head{display:flex;align-items:stretch;flex-shrink:0;background:#292e36;border-bottom:1px solid #1d2229}.bl-mac-head button{padding:8px 3px;flex:1;font-size:11px;font-weight:650;white-space:nowrap}.bl-mac-head button[aria-selected=true]{background:#414953;color:#fff}.bl-mac-head .bl-mac-close{flex:0 0 27px;font-size:16px}.bl-mac-scroll{overflow:auto;min-height:0;flex:1;scrollbar-width:thin;padding:3px 5px 9px}.bl-mac-group{padding:3px 0 6px;border-bottom:1px solid #21262d}.bl-mac-group summary{cursor:pointer;padding:5px 3px;font-weight:650;color:#edf0f4;font-size:12px;list-style-position:inside}.bl-mac-tools{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2px}.bl-mac-tools button{height:38px;display:flex;align-items:center;justify-content:center;border-radius:4px;padding:3px}.bl-mac-tools svg{display:block;width:28px;height:28px;max-width:100%;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}.bl-mac-tools button[data-tone=blue]{color:#8bd2fa}.bl-mac-tools button[data-tone=gold]{color:#e8cc86}.bl-mac-tools button[data-tone=white]{color:#e3e8ee}.bl-mac-tools button[data-tone=peach]{color:#f3b68d}.bl-mac-tools button[data-tone=green]{color:#a4d9b1}.bl-mac-footer{flex-shrink:0;padding:5px 7px;background:#292e36;color:#c7d0da;font-size:10px;min-height:26px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bl-mac-tools button:disabled{opacity:.35;cursor:not-allowed}'+
'.app.cad-focus #blMacDrawPalette,.app.cad-clean-screen #blMacDrawPalette,.app.cad-simple-drawing #blMacDrawPalette{display:none!important}'+
'@media(min-width:851px){.app.bl-mac2d-open.cad-hide-left:not(.cad-focus):not(.cad-clean-screen):not(.cad-simple-drawing)>.workspace:has(>#canvasWrap){grid-template-columns:clamp(174px,15vw,224px) minmax(0,1fr) var(--right-width,272px)!important}.app.blackline-modern.bl-mac2d-open.cad-hide-left:not(.cad-focus):not(.cad-clean-screen):not(.cad-simple-drawing)>.workspace:has(>#canvasWrap){grid-template-columns:clamp(174px,15vw,224px) minmax(0,1fr) clamp(202px,var(--right-width,396px),48vw)!important}.app.bl-mac2d-open:not(.cad-focus):not(.cad-clean-screen):not(.cad-simple-drawing)>.workspace>#blMacDrawPalette{grid-column:1;grid-row:1;width:100%}.app.bl-mac2d-open:not(.cad-focus):not(.cad-clean-screen):not(.cad-simple-drawing)>.workspace>#canvasWrap{grid-column:2;grid-row:1;min-width:0}.app.bl-mac2d-open:not(.cad-focus):not(.cad-clean-screen):not(.cad-simple-drawing)>.workspace>.sidebar.rightside{grid-column:3;grid-row:1}}'+
'@media(max-width:850px){#blMacDrawPalette{position:absolute;left:0;top:0;bottom:0;width:min(210px,48vw);box-shadow:4px 0 20px #0008}#cad3dLab #blMacModelPalette{position:absolute;left:0;top:0;bottom:0;width:min(210px,48vw);z-index:35}}'+
'#cad3dLab #blMacModelPalette{flex:0 0 clamp(174px,15vw,224px);align-self:stretch;min-height:0;order:-20}#cad3dLab #blMacModelPalette button{min-height:0}'+
'.bl-mac-options{display:flex;flex-direction:column;gap:2px;padding:2px 0}.bl-mac-options label{display:flex;gap:8px;align-items:center;cursor:pointer}.bl-mac-options input{accent-color:#8fc7e8}.bl-mac-launch[aria-pressed=true]{border-color:#8ecbf0!important;color:#bce5ff!important}';
style.textContent+=
'.bl-mac-palette{background:#25282d;border-color:#41464e;border-radius:10px;padding:4px;box-shadow:inset 0 0 0 1px #15191d}.bl-mac-head{background:#191d23;border:0;border-radius:7px;gap:3px;padding:3px}.bl-mac-head button{border-radius:6px;border:1px solid #353e48}.bl-mac-head button[aria-selected=true]{background:#293947;border-color:#7895a7}.bl-mac-scroll{padding:3px 2px}.bl-mac-group{border-color:#3b424b}.bl-mac-group summary{padding:6px 3px;color:#dce2ea}.bl-mac-tools{gap:3px}.bl-mac-tools button{background:#11151b;border:1px solid #30363e;border-radius:7px;height:34px;color:#dae2eb}.bl-mac-tools button svg{width:25px;height:25px}.bl-mac-tools button[data-tone=blue]{color:#c5ddec}.bl-mac-tools button[data-tone=gold]{color:#dccb9e}.bl-mac-tools button[data-tone=peach]{color:#e7c4ab}.bl-mac-tools button[data-tone=green]{color:#b6d7cc}.bl-mac-tools button[hidden],.bl-mac-group[hidden]{display:none!important}.bl-mac-tools .bl-mac-word{font:600 8px/1 system-ui;letter-spacing:-.25px}.bl-mac-search{flex-shrink:0;min-width:0;width:100%;padding:5px 7px;margin:5px 0 1px;background:#11151b;color:#e5ebf1;border:1px solid #3e4650;border-radius:6px;font-size:11px}.bl-mac-footer{background:#191d23;border-radius:5px}';
style.textContent+='.bl-mac-palette{background:#343c47!important;border-color:#485462!important}.bl-mac-tools{gap:1px!important}.bl-mac-tools button{background:transparent!important;border:1px solid transparent!important;border-radius:4px!important;height:34px!important}.bl-mac-tools button:hover{background:#141d27!important;border-color:#708798!important}.bl-mac-tools button svg{width:27px!important;height:27px!important;stroke-width:1.65!important}.bl-mac-scroll{scrollbar-color:#566675 #343c47!important}.bl-mac-tools button[data-tone=blue]{color:#e1e8ef!important}';
style.textContent+='.app.bl-mac2d-open>.workspace>#blMacModelPreview{grid-column:1;grid-row:1;width:100%}.app.cad-focus #blMacModelPreview,.app.cad-clean-screen #blMacModelPreview,.app.cad-simple-drawing #blMacModelPreview{display:none!important}@media(max-width:850px){.app.bl-mac2d-open>.workspace>#blMacModelPreview{position:absolute;left:0;top:0;bottom:0;width:min(210px,48vw);box-shadow:4px 0 20px #0008}}.bl-mac-tools button svg{overflow:visible!important}.bl-mac-launch[aria-pressed=true]{background:#293947!important}';
style.textContent+='.bl-mac-tools button svg.bl-mac-color-icon{stroke:initial!important;stroke-width:1.25!important}.bl-mac-tools button svg.bl-mac-color-icon{stroke:#e5eff9!important}.bl-mac-tools button[data-tone=blue] .bl-mac-native-color{color:#9bcff1!important}.bl-mac-tools button[data-tone=gold] .bl-mac-native-color{color:#f0d18d!important}.bl-mac-tools button[data-tone=peach] .bl-mac-native-color{color:#efb58b!important}.bl-mac-tools button[data-tone=green] .bl-mac-native-color{color:#a4d7b2!important}.bl-mac-tools button svg{width:29px!important;height:29px!important}.bl-mac-tools button{height:36px!important}';
style.textContent+='.app.bl-mac2d-open>.workspace>#blDesign2D{grid-column:1;grid-row:1;width:100%}#cad3dLab #blDesign3D{flex:0 0 clamp(174px,15vw,224px);align-self:stretch;min-height:0;order:-20}.app.cad-focus #blDesign2D,.app.cad-clean-screen #blDesign2D,.app.cad-simple-drawing #blDesign2D{display:none!important}@media(max-width:850px){#blDesign2D{position:absolute;left:0;top:0;bottom:0;width:min(210px,48vw)}#cad3dLab #blDesign3D{position:absolute;left:0;top:0;bottom:0;z-index:35}}.bl-design-tools{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important}.bl-design-tools button{height:64px!important;flex-direction:column;gap:4px;padding:3px!important}.bl-design-tools button span{font-size:10px;line-height:1.1;white-space:normal;text-align:center}.bl-design-tools button svg{width:33px!important;height:33px!important}.bl-design-options{display:grid;gap:4px;margin:3px 0 7px}.bl-design-options label{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:10px}.bl-design-options select{min-width:0;max-width:65%;background:#202b36;color:#e8f1fa;border:1px solid #617386;border-radius:4px;font-size:11px;padding:3px}.bl-mac-head button{font-size:10px!important}.bl-mac-tools button[hidden]{display:none!important}#blMacDrawPalette [data-tone=white] .bl-mac-native-color{color:#e6c587!important}#blMacDrawPalette [data-tone=blue] .bl-mac-native-color{color:#8ed6fc!important}#blMacDrawPalette [data-tone=gold] .bl-mac-native-color{color:#f7c16d!important}#blMacDrawPalette [data-tone=green] .bl-mac-native-color{color:#9ce6b0!important}';
style.textContent+='.app.bl-mac2d-open>.workspace>#blBim2D{grid-column:1;grid-row:1;width:100%}#cad3dLab #blBim3D{flex:0 0 clamp(174px,15vw,224px);align-self:stretch;min-height:0;order:-20}.app.cad-focus #blBim2D,.app.cad-clean-screen #blBim2D,.app.cad-simple-drawing #blBim2D{display:none!important}@media(max-width:850px){#blBim2D{position:absolute;left:0;top:0;bottom:0;width:min(210px,48vw)}#cad3dLab #blBim3D{position:absolute;left:0;top:0;bottom:0;z-index:35}}.bl-design-tools button svg{width:37px!important;height:37px!important;filter:drop-shadow(0 2px 1px #1118)}.bl-design-tools button{height:68px!important}.bl-mac-head button{font-size:10px!important;padding:6px 2px!important}.bl-mac-head .bl-mac-close{flex:0 0 22px!important}.bl-mac-color-icon{filter:drop-shadow(0 1px 1px #1118)}';
/* BLACKLINE_PALETTE_REFINEMENT_V9 · cosmetic only, preserve docking and commands. */
style.textContent+=`
.bl-mac-palette{background:linear-gradient(165deg,#353b43 0%,#30363e 65%,#2e343c 100%)!important;border:1px solid #505964!important;box-shadow:inset 0 1px 0 #ffffff09!important;border-radius:8px!important;padding:4px!important}
.bl-mac-head{background:#272c33!important;padding:2px!important;gap:2px!important;border-radius:6px!important}
.bl-mac-head button{background:transparent!important;border:1px solid transparent!important;color:#b9c2cb!important;font-weight:550!important;min-height:26px!important;padding:4px 2px!important}
.bl-mac-head button[aria-selected=true]{background:linear-gradient(#414d59,#35424e)!important;border-color:#718b9d!important;color:#f1f5f8!important;box-shadow:inset 0 1px 0 #ffffff12!important}
.bl-mac-head button:hover{background:#3e4853!important}
.bl-mac-search{background:#282e35!important;border-color:#424b55!important;color:#e3e9ef!important;border-radius:5px!important;margin:5px 1px 4px!important;width:calc(100% - 2px)!important;min-height:25px!important}
.bl-mac-search::placeholder{color:#a4afb9!important}
.bl-mac-scroll{padding:2px 4px 5px!important;scrollbar-width:thin!important;scrollbar-color:#5f6b77 transparent!important}
.bl-mac-group{padding:4px 0 6px!important;border-bottom:1px solid #20252c!important;box-shadow:0 1px 0 #ffffff06}
.bl-mac-group summary{font-size:11px!important;font-weight:600!important;letter-spacing:.05px!important;color:#e0e5eb!important;padding:6px 1px 7px!important}
.bl-mac-group summary::marker{color:#aebfcd}
.bl-mac-tools{gap:3px 2px!important}
.bl-mac-tools button{height:35px!important;position:relative;border-radius:5px!important;background:transparent!important;border:1px solid transparent!important;transition:background-color .12s,border-color .12s!important;box-shadow:none!important}
.bl-mac-tools button:hover{background:#45515d!important;border-color:#657685!important}
.bl-mac-tools button:active{background:#293a48!important;border-color:#8caabb!important}
.bl-mac-tools button:focus-visible{outline:1px solid #aacddd!important;outline-offset:-2px!important}
.bl-mac-tools button svg{width:26px!important;height:26px!important;max-width:100%!important;filter:none!important;stroke-width:1.25!important;overflow:visible!important}
.bl-mac-tools button svg.bl-mac-color-icon{stroke:#dbe4ec!important;stroke-width:1.15!important}
.bl-mac-tools button svg.bl-mac-native-color{stroke-width:1.35!important;opacity:.95}
#blMacDrawPalette .bl-mac-native-color{color:#d6e0e8!important}
#blMacDrawPalette button[data-tone=blue] .bl-mac-native-color{color:#add2e8!important}
#blMacDrawPalette button[data-tone=gold] .bl-mac-native-color{color:#d8c298!important}
#blMacDrawPalette button[data-tone=green] .bl-mac-native-color{color:#a8d1b7!important}
.bl-mac-footer{background:#262d35!important;border:1px solid #3e4852!important;border-radius:5px!important;color:#bfcbd5!important;font-size:10px!important;padding:5px 7px!important}
.bl-design-tools{gap:4px!important}
.bl-design-tools button{height:62px!important;gap:4px!important}
.bl-design-tools button svg{width:34px!important;height:34px!important;filter:drop-shadow(0 1px 1px #10151b55)!important}
.bl-design-tools button span{color:#d9e1e8!important;font-size:10px!important;font-weight:450!important}
.bl-design-options select{background:#282f37!important;border-color:#515d69!important;border-radius:5px!important}
@media(prefers-reduced-motion:reduce){.bl-mac-tools button{transition:none!important}}
`;
/* BLACKLINE_MAC_HIERARCHY_V10 · reference-derived colours and mixed-size technical groups. */
style.textContent+=`
.bl-mac-palette{background:#3a4352!important;border:1px solid #29313d!important;border-radius:4px!important;box-shadow:none!important;padding:0!important;container-type:inline-size}
.bl-mac-head{background:#303744!important;border-bottom:1px solid #262e39!important;border-radius:0!important;padding:0!important;gap:0!important;min-height:30px}
.bl-mac-head button{border-radius:0!important;border:0!important;border-right:1px solid #28313b!important;min-height:30px!important;font-size:10.5px!important;color:#b6bec9!important;padding:4px 2px!important;font-weight:550!important}
.bl-mac-head button[aria-selected=true]{background:#3a4352!important;color:#f7f7f8!important;border:0!important;box-shadow:inset 0 -2px #8acbf9!important}
.bl-mac-head .bl-mac-close{flex:0 0 22px!important}
.bl-mac-search{width:calc(100% - 10px)!important;margin:5px!important;min-height:24px!important;background:#303946!important;border:1px solid #4d596a!important;color:#e4e9ef!important;border-radius:4px!important;padding:3px 6px!important;font-size:10px!important}
.bl-mac-search::placeholder{color:#adb9c6!important}
.bl-mac-scroll{padding:0 4px 3px!important;scrollbar-color:#657386 #3a4352!important}
.bl-mac-group{border:0!important;border-bottom:1px solid #26313d!important;box-shadow:0 1px 0 #ffffff0b!important;padding:3px 0 5px!important}
.bl-mac-group summary{font-size:11.5px!important;color:#f0f2f4!important;font-weight:600!important;padding:5px 1px 6px!important;line-height:1.2!important}
.bl-mac-group summary::marker{color:#e1e5e9}
.bl-mac-tools.bl-mac-hierarchy{grid-template-columns:repeat(6,minmax(0,1fr))!important;gap:1px!important;grid-auto-flow:row!important;align-items:center}
.bl-mac-hierarchy button{height:29px!important;min-width:0!important;padding:1px!important;border-radius:3px!important}
.bl-mac-hierarchy button svg{width:21px!important;height:21px!important;max-width:100%!important;stroke-width:1.25!important}
.bl-mac-hierarchy button[data-size=primary]{grid-column:span 2;height:46px!important}
.bl-mac-hierarchy button[data-size=primary] svg{width:38px!important;height:38px!important}
.bl-mac-hierarchy button:hover{background:#4b5869!important;border-color:#71879c!important}
.bl-mac-hierarchy button:active{background:#2c3644!important;border-color:#8acbf9!important}
.bl-mac-hierarchy button svg.bl-mac-color-icon{stroke:#d9d9d9!important;stroke-width:1.05!important;filter:none!important}
.bl-mac-hierarchy button .bl-mac-native-color{color:#d9d9d9!important}
.bl-mac-hierarchy button[data-tone=peach] .bl-mac-native-color{color:#f6b78a!important}
.bl-mac-hierarchy button[data-tone=gold] .bl-mac-native-color{color:#f3d786!important}
.bl-mac-hierarchy button[data-tone=green] .bl-mac-native-color{color:#8ad6a3!important}
.bl-mac-group[data-family=solids] button .bl-mac-native-color{color:#8acbf9!important}
.bl-mac-group[data-family=mesh] button .bl-mac-native-color{color:#f3d786!important}
.bl-mac-footer{border:0!important;border-top:1px solid #28313c!important;background:#303946!important;border-radius:0!important;min-height:23px!important;padding:4px 6px!important;font-size:10px!important}
.bl-mac-density{float:right!important;width:17px!important;height:17px!important;font-size:13px!important;line-height:1!important;padding:0!important;opacity:.8}
.bl-mac-density:hover{opacity:1}
.bl-mac-group[data-compact=true] .bl-mac-hierarchy button[data-size=primary]{grid-column:span 1;height:29px!important}
.bl-mac-group[data-compact=true] .bl-mac-hierarchy button[data-size=primary] svg{width:21px!important;height:21px!important}
.bl-design-tools{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:4px!important}
.bl-design-tools button{height:60px!important}
.bl-design-options select{background:#303946!important;border-color:#607083!important}
@container (min-width:205px){.bl-mac-tools.bl-mac-hierarchy{grid-template-columns:repeat(8,minmax(0,1fr))!important}.bl-mac-hierarchy button[data-size=primary]{height:48px!important}.bl-mac-hierarchy button[data-size=primary] svg{width:40px!important;height:40px!important}}
`;
/* BLACKLINE_MAC_DARK_V11 · 18 dic 2026 · pedido del dueño: paleta compacta en gris casi negro (antes #3a4352, muy claro). */
style.textContent+=`
.bl-mac-palette{background:#16181b!important;border-color:#2a2e34!important}
.bl-mac-head{background:#0f1113!important;border-bottom-color:#25292e!important}
.bl-mac-head button{border-right-color:#22262b!important;color:#a9b2bc!important}
.bl-mac-head button[aria-selected=true]{background:#16181b!important;color:#f4f6f8!important}
.bl-mac-head button:hover{background:#1f2328!important}
.bl-mac-search{background:#0f1113!important;border-color:#30353c!important}
.bl-mac-search::placeholder{color:#8b95a0!important}
.bl-mac-scroll{scrollbar-color:#3d434b #16181b!important}
.bl-mac-group{border-bottom-color:#25292e!important;box-shadow:0 1px 0 #ffffff06!important}
.bl-mac-hierarchy button:hover,.bl-mac-tools button:hover{background:#262a30!important;border-color:#4a535d!important}
.bl-mac-hierarchy button:active,.bl-mac-tools button:active{background:#1b2633!important;border-color:#8acbf9!important}
.bl-mac-footer{background:#0f1113!important;border-top-color:#25292e!important;color:#9aa4ae!important}
.bl-design-options select{background:#0f1113!important;border-color:#353b43!important}
`;
/* Modo claro: rótulos y ayudas que quedaban casi del color del fondo. */
style.textContent+=`
.app.bl-light aside.sidebar.rightside .panel-content :is(label,label output,.format-row strong,.format-row span,p,.bl-imported-title,.cad-quick-summary,.cad-quick-help,.font-preview),.app.bl-light header.brandbar label,.app.bl-light .cmd .cad-command-active{color:#2b3640!important}
`;
/* Modo claro: la paleta acompaña en gris espacial (23 dic 2026). Los dibujos se oscurecen en bloque para que se lean. */
style.textContent+=`
.bl-light .bl-mac-palette{background:#b4bac2!important;border-color:#8b929c!important;color:#171c22!important}
.bl-light .bl-mac-head{background:#9ea5ae!important;border-bottom-color:#828a94!important}
.bl-light .bl-mac-head button{border-right-color:#8b929c!important;color:#2a3038!important}
.bl-light .bl-mac-head button[aria-selected=true]{background:#b4bac2!important;color:#0f1317!important;box-shadow:inset 0 -2px #1c62a6!important}
.bl-light .bl-mac-head button:hover{background:#a9b0b9!important}
.bl-light .bl-mac-search{background:#d9dde2!important;border-color:#868e98!important;color:#171c22!important}
.bl-light .bl-mac-search::placeholder{color:#4a525c!important;opacity:1!important}
.bl-light .bl-mac-scroll{scrollbar-color:#767e88 #b4bac2!important}
.bl-light .bl-mac-group{border-bottom-color:#98a0a9!important;box-shadow:0 1px 0 #ffffff38!important}
.bl-light .bl-mac-group summary,.bl-light .bl-mac-group summary::marker,.bl-light .bl-mac-density{color:#171c22!important}
.bl-light .bl-mac-tools button svg{filter:brightness(.4) saturate(1.9)!important}
.bl-light .bl-mac-hierarchy button:hover,.bl-light .bl-mac-tools button:hover{background:#cbd0d6!important;border-color:#7d858f!important}
.bl-light .bl-mac-hierarchy button:active,.bl-light .bl-mac-tools button:active{background:#c3d6ea!important;border-color:#1c62a6!important}
.bl-light .bl-mac-footer{background:#9ea5ae!important;border-top-color:#828a94!important;color:#1f252c!important}
.bl-light .bl-design-tools button span,.bl-light .bl-mac-options label{color:#171c22!important}
.bl-light .bl-design-options select{background:#d9dde2!important;border-color:#868e98!important;color:#171c22!important}
`;
style.textContent+=`.bl-mac-tools button[data-away]{position:relative}.bl-mac-tools button[data-away]::after{content:'2D';position:absolute;right:1px;bottom:0;font:600 8px/1 system-ui,sans-serif;color:#8acbf9}.bl-light .bl-mac-tools button[data-away]::after{color:#1c62a6}`;
doc.head.append(style);
const make=(tag,cls,txt)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e};
const btn=(txt,title,fn)=>{const b=make('button','',txt);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.addEventListener('click',fn);return b};
const resize=()=>requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
const drawGroups=[
 ['Dibujar','Draw','blue',[['line','Línea','Line'],['polyline','Polilínea','Polyline'],['circle','Círculo','Circle'],['rect','Rectángulo','Rectangle'],['arc','Arco','Arc'],['ellipse','Elipse','Ellipse'],['polygon','Polígono','Polygon'],['wall2d','Muro','Wall']]],
 ['Sombreado','Hatch','blue',[['hatch','Sombreado','Hatch'],['boundary','Contorno','Boundary']]],
 ['Bloque','Block','gold',[['block','Crear bloque','Create block'],['insert','Insertar bloque','Insert block'],['blockgallery','Biblioteca de bloques','Block library'],['explode','Descomponer','Explode']]],
 ['Modificar','Modify','white',[['move','Mover','Move'],['copy','Copiar','Copy'],['rotate','Girar','Rotate'],['trimScissor','Tijera','Scissors'],['trim','Recortar','Trim'],['extend','Alargar','Extend'],['offset','Equidistancia','Offset'],['mirror','Simetría','Mirror'],['scale','Escala','Scale'],['stretch','Estirar','Stretch'],['fillet','Empalme','Fillet'],['chamfer','Chaflán','Chamfer'],['array','Matriz','Array'],['arraypolar','Matriz polar','Polar array'],['join','Unir','Join'],['erase','Borrar','Erase']]],
 ['Texto','Text','white',[['text','Texto','Text'],['textstyle','Estilo de texto','Text style']]],
 ['Cota','Dimension','blue',[['dimension','Cota alineada','Dimension'],['dimHorizontal','Cota horizontal','Horizontal dimension'],['dimVertical','Cota vertical','Vertical dimension'],['dimAngular','Cota angular','Angular dimension'],['dimRadius','Radio','Radius'],['dimDiameter','Diámetro','Diameter'],['dimOrdinateX','Coordenada X','Ordinate X'],['dimOrdinateY','Coordenada Y','Ordinate Y']]],
 ['Directriz','Leader','green',[['dimLeader','Directriz','Leader']]],
 ['Tabla','Table','white',[['table','Tabla','Table']]],
 ['Visualizar','View','blue',[['select','Seleccionar','Select'],['pan','Encuadre','Pan'],['zoom','Zoom ventana','Window zoom'],['distance','Medir','Measure'],['area','Área','Area'],['undo','Deshacer','Undo'],['redo','Rehacer','Redo']]]
];
const modelGroups=[
 ['Sólido','Solids','blue',[['BOX','Caja','Box'],['CYLINDER','Cilindro','Cylinder'],['SPHERE','Esfera','Sphere'],['CONE','Cono','Cone'],['WEDGE','Cuña','Wedge'],['PYRAMID','Pirámide','Pyramid'],['TORUS','Toro','Torus'],['EXTRUDE','Extrusión','Extrude'],['PRESSPULL','Empujar/tirar (alcance limitado)','Press/pull (limited)'],['REVOLVE','Revolución','Revolve'],['UNION','Unión','Union'],['SUBTRACT','Sustracción','Subtract'],['INTERSECT','Intersección','Intersect'],['SLICE','Cortar sólido','Slice'],['SHELL','Vaciado','Shell']]],
 ['Superficie','Profiles & surfaces','peach',[['LOFT','Transición de perfiles','Loft'],['SWEEP','Barrido','Sweep'],['EXTRUDEFACE','Extruir cara (alcance limitado)','Extrude face (limited)'],['3DFACE','Cara 3D','3D face']]],
 ['SCP','UCS / XYZ','blue',[['UCS WORLD','SCP universal','World UCS'],['UCS PREVIOUS','SCP anterior','Previous UCS'],['UCS ORIGIN','Origen SCP','UCS origin'],['UCS X','Girar SCP X','UCS X'],['UCS Y','Girar SCP Y','UCS Y'],['UCS Z','Girar SCP Z','UCS Z'],['UCS 3POINT','SCP 3 puntos','3-point UCS']]],
 ['Dibujar','Draw','white',[['LINE','Línea','Line'],['PLINE','Polilínea','Polyline'],['RECTANG','Rectángulo','Rectangle'],['CIRCLE','Círculo','Circle'],['ARC','Arco','Arc'],['ELLIPSE','Elipse','Ellipse'],['3DPOLY','Polilínea 3D','3D polyline']]],
 ['Modificar','Modify','white',[['SELECT','Seleccionar','Select'],['MOVE','Mover','Move'],['COPY','Copiar','Copy'],['ROTATE','Girar (alcance limitado)','Rotate (limited)'],['ERASE','Borrar','Erase'],['MIRROR3D','Simetría 3D','3D mirror'],['3DROTATE','Rotar 3D (alcance limitado)','3D rotate (limited)'],['3DSCALE','Escala 3D (alcance limitado)','3D scale (limited)']]],
 ['Arquitectura BIM','BIM architecture','gold',[['WALL','Muro','Wall'],['SLAB','Losa','Slab'],['FLOOR','Piso','Floor'],['DOOR','Puerta','Door'],['WINDOW','Ventana','Window'],['OPENING','Vano','Opening'],['BIMCOLUMN','Columna BIM','BIM column'],['BIMBEAM','Viga BIM','BIM beam'],['BIMFROM2D','Construir BIM desde planta 2D','Build BIM from 2D']]],
 ['Visualizar','View','green',[['TOP','Planta','Top'],['FRONT','Frente','Front'],['LEFT','Izquierda','Left'],['ISO','Isométrica','Isometric'],['3DORBIT','Órbita','Orbit'],['PAN','Encuadre','Pan'],['ZOOMEXTENTS','Zoom extensión','Zoom extents'],['WIREFRAME','Alámbrico','Wireframe'],['SHADED','Sombreado','Shaded'],['MATERIALS','Materiales','Materials'],['SUN','Sol','Sun']]]
];

/* BLACKLINE_MAC_PALETTE_V2 · All additional entries route to existing command handlers. */
const cmd=(id,s,e,glyph)=>['cmd:'+id,s,e,glyph];
const extend=(groups,name,rows)=>{const g=groups.find(x=>x[1]===name);if(g)g[3].push(...rows)};
extend(drawGroups,'Draw',[
 cmd('SPLINE','Spline','Spline','polyline'),cmd('POINT','Punto','Point','id'),cmd('DONUT','Arandela','Donut','circle'),cmd('REVCLOUD','Nube de revisión','Revision cloud','cloud'),cmd('SKETCH','Boceto libre','Freehand sketch','polyline'),cmd('MLINE','Multilínea (muro)','Multiline (wall)','wall2d'),cmd('CENTERMARK','Marca de centro','Center mark','id'),cmd('CENTERLINE','Eje','Centerline','line'),cmd('DIVIDE','Dividir en partes iguales','Divide into equal parts','divide'),cmd('MEASURE','Puntos a intervalos','Measure intervals','distance')]);
extend(drawGroups,'Hatch',[cmd('HATCHEDIT','Editar sombreado','Edit hatch','hatch'),cmd('HATCHGENERATEBOUNDARY','Contorno de sombreado','Hatch boundary','polygon'),cmd('WIPEOUT','Cobertura','Wipeout','rect')]);
extend(drawGroups,'Block',[cmd('BEDIT','Editar bloque','Block editor','blockgallery'),cmd('WBLOCK','Exportar bloque','Write block','export'),cmd('IMPORTBLOCK','Importar bloque','Import block','open'),cmd('BLOQUENUEVO','Bloque dinámico nuevo','New dynamic block','blockgallery'),cmd('ATTDEF','Definir atributo','Define attribute','text'),cmd('ATTEDIT','Editar atributos','Edit attributes','textstyle'),cmd('ATTEXT','Extraer atributos','Extract attributes','table'),cmd('BCOUNT','Contar bloques','Count blocks','table'),cmd('BURST','Descomponer con atributos','Explode with attributes','explode')]);
extend(drawGroups,'Modify',[cmd('BREAK','Partir','Break','trim'),cmd('BREAKATPOINT','Partir en punto','Break at point','trimScissor'),cmd('LENGTHEN','Longitud','Lengthen','extend'),cmd('ALIGN','Alinear','Align','move'),cmd('PEDIT','Editar polilínea','Polyline editor','polyline'),cmd('ARRAYPATH','Matriz por trayectoria','Path array','arraypolar'),cmd('COPYM','Copia múltiple','Multiple copy','copy'),cmd('BLEND','Enlazar curvas','Blend curves','arc'),cmd('MATCHPROP','Igualar propiedades','Match properties','matchprop'),cmd('OVERKILL','Eliminar duplicados','Remove duplicates','erase'),cmd('OOPS','Recuperar borrado','Restore erased','undo'),cmd('DRAWORDER','Orden de dibujo','Draw order','layers')]);
extend(drawGroups,'Text',[cmd('SPELL','Revisar ortografía','Review spelling','text'),cmd('MTEXT','Texto multilínea','Multiline text','text'),cmd('TEDIT','Editar texto','Edit text','textstyle'),cmd('FIND','Buscar / reemplazar','Find / replace','distance'),cmd('SCALETEXT','Escalar texto','Scale text','scale'),cmd('TEXTALIGN','Alinear texto','Align text','text'),cmd('TCASE','Mayúsculas y minúsculas','Change case','text'),cmd('TCOUNT','Numerar textos','Number text','table'),cmd('TORIENT','Orientar texto','Orient text','rotate'),cmd('TXT2MTXT','Unir textos','Merge text','join')]);
extend(drawGroups,'Dimension',[cmd('DIMSTYLE','Estilos de cota','Dimension styles','dimstyle'),cmd('DIMCONTINUE','Cota continua','Continue dimension','dimHorizontal'),cmd('DIMBASELINE','Cota base','Baseline dimension','dimHorizontal'),cmd('DIMARC','Longitud de arco','Arc length','arc'),cmd('DIMSPACE','Espaciar cotas','Space dimensions','dimHorizontal'),cmd('DIMCENTER','Centro','Center mark','id'),cmd('DEDIT','Editar cota','Edit dimension','dimension'),cmd('QDIM','Cota rápida','Quick dimension','dimension'),cmd('DIMINT','Acotar interiores','Interior dimensions','dimHorizontal'),cmd('DIMEXT','Acotar exteriores','Exterior dimensions','dimVertical'),cmd('DIMAUTO','Acotar planta automáticamente','Auto dimension plan','dimension'),cmd('DIMREASSOCIATE','Asociar cota','Reassociate dimension','dimstyle'),cmd('DIMDISASSOCIATE','Desasociar cota','Disassociate dimension','dimstyle')]);
extend(drawGroups,'Leader',[cmd('QLEADER','Directriz rápida','Quick leader','dimLeader')]);
extend(drawGroups,'Table',[cmd('TABLEIN','Insertar tabla o BIM','Insert table or BIM','open'),cmd('BIMUPDATE','Actualizar tabla BIM','Refresh BIM table','table'),cmd('TABLESTYLE','Estilo de tabla','Table style','table'),cmd('PASTETABLE','Pegar tabla','Paste table','table'),cmd('DOORSCHEDULE','Planilla de aberturas','Opening schedule','table'),cmd('DATAEXTRACTION','Extracción de datos','Data extraction','table'),cmd('SUPERFICIES','Planilla de superficies','Room schedule','area')]);
extend(drawGroups,'View',[cmd('ZOOMEXTENTS','Zoom extensión','Zoom extents','distance'),cmd('ZOOMPREVIOUS','Zoom anterior','Previous zoom','distance'),cmd('ZOOMOBJECT','Zoom objeto','Zoom object','distance'),cmd('REGEN','Regenerar','Regenerate','rotate'),cmd('LIST','Listar objetos','List objects','table'),cmd('MASSPROP','Propiedades geométricas','Mass properties (2D)','area'),cmd('CAL','Calculadora','Calculator','table')]);
drawGroups.push(
 ['Capas y propiedades','Layers & properties','blue',[cmd('LAYER','Capas','Layers','layers'),cmd('PROPERTIES','Propiedades','Properties','color'),cmd('LTYPE','Tipo de línea','Linetype','line'),cmd('LAYISO','Aislar capa','Isolate layer','layers'),cmd('LAYUNISO','Restaurar capas','Restore layers','layers'),cmd('LAYOFF','Apagar capa','Layer off','layers'),cmd('LAYON','Encender capas','Layer on','layers'),cmd('LAYLCK','Bloquear capa','Lock layer','layers'),cmd('LAYULK','Desbloquear capa','Unlock layer','layers'),cmd('LAYMCUR','Capa actual desde objeto','Current layer','layers'),cmd('LAYMCH','Igualar capa','Match layer','layers'),cmd('LAYMRG','Fusionar capas','Merge layers','join'),cmd('LAYERSTATE','Estados de capas','Layer states','layers'),cmd('SETBYLAYER','Propiedades por capa','By layer','color')]],
 ['Selección y precisión','Selection & precision','white',[cmd('SELECTALL','Seleccionar todo','Select all','select'),cmd('QSELECT','Selección avanzada','Quick select','selectsimilar'),cmd('SELECTINVERT','Invertir selección','Invert selection','select'),cmd('DESELECT','Limpiar selección','Deselect','select'),cmd('HIDEOBJECTS','Ocultar objetos','Hide objects','layers'),cmd('UNISOLATEOBJECTS','Mostrar objetos','Restore objects','layers'),cmd('ID','Coordenadas','Point coordinates','id'),cmd('UNITS','Unidades','Units','distance')]],
 ['Arquitectura y BIM','Architecture & BIM','gold',[cmd('MURO','Muro paramétrico','Wall','wall2d'),cmd('ABERTURAS','Aberturas','Openings','blockgallery'),cmd('LOCAL','Local y superficie','Room & area','area'),cmd('BIMLIVE','Cómputo BIM en vivo','Live BIM quantities','table'),cmd('PARAMETRIC','Restricciones geométricas','Constraints','dimension'),cmd('CALIBRATE','Calibrar plano','Calibrate plan','distance')]],
 ['Referencias externas','External references','green',[cmd('XREF','Adjuntar referencia','Attach reference','open'),cmd('XREFMANAGER','Gestionar referencias','Manage references','layers'),cmd('XRELOAD','Recargar referencia','Reload reference','rotate'),cmd('XDETACH','Desvincular referencia','Detach reference','breakLine'),cmd('XBIND','Vincular definitivamente','Bind reference','join'),cmd('IMAGEATTACH','Adjuntar imagen','Attach image','rect')]],
 ['Láminas y exportación','Layouts & export','white',[cmd('LAYOUT','Espacio papel','Paper space','layout'),cmd('NUEVALAMINA','Nueva lámina','New layout','rect'),cmd('TITLEBLOCK','Rótulo','Title block','table'),cmd('CTB','Estilos de impresión','Plot styles','color'),cmd('PLOT','Imprimir PDF','Plot PDF','print'),cmd('BATCHPLOT','PDF multipágina','Batch plot','print'),cmd('SAVE','Guardar DXF','Save DXF','save'),cmd('SAVEDWG','Guardar DWG','Save DWG','save'),cmd('EXPORTMENU','Exportar','Export','export'),cmd('OPEN','Abrir','Open','open')]],
 ['Control y diagnóstico','Quality & diagnostics','white',[cmd('AUDIT','Auditar dibujo','Audit drawing','check'),cmd('RECOVER','Recuperar archivo','Recover file','open'),cmd('DWGCOMPARE','Comparar dibujos','Compare drawings','copy'),cmd('DUPCHECK','Detectar duplicados','Check duplicates','copy'),cmd('PERFORMANCE','Rendimiento','Performance','distance'),cmd('DRAWINGRECOVERY','Copias de seguridad','Drawing recovery','save')]]
);
/* Additional tools routed to existing commands. */
extend(drawGroups,'Draw',[cmd('LINEACONST','Línea de construcción','Construction line','line'),cmd('SEMIRRECTA','Semirrecta','Ray','line')]);
extend(drawGroups,'Modify',[cmd('GRUPO','Agrupar','Group','select'),cmd('DESAGRUPAR','Desagrupar','Ungroup','explode'),cmd('ALFRENTE','Traer al frente','Bring to front','layers'),cmd('ALFONDO','Enviar al fondo','Send to back','layers')]);
extend(drawGroups,'View',[cmd('ANGLE','Medir ángulo','Measure angle','dimAngular')]);
extend(drawGroups,'Layouts & export',[cmd('MVIEW','Ventana gráfica','Viewport','rect')]);
extend(modelGroups,'Solids',[['VOIDEXTRUDE','Extruir vacío','Void extrusion'],['FILLETEDGE','Redondear arista','Fillet edge'],['CHAMFEREDGE','Biselar arista','Chamfer edge'],['OFFSETFACE','Desplazar cara','Offset face'],['SOLIDEDIT','Editar sólido','Solid edit'],['CHECK3D','Comprobar sólido','Check solid'],['MASSPROP','Propiedades de masa','Mass properties']]);
extend(modelGroups,'Profiles & surfaces',[['THICKEN','Espesar','Thicken']]);
extend(modelGroups,'Draw',[['ROUNDRECT','Rectángulo redondeado','Rounded rectangle'],['DIST','Distancia','Distance'],['MEASUREANGLE','Medir ángulo','Measure angle']]);
extend(modelGroups,'Modify',[['3DMOVE','Mover 3D','3D move'],['ROTATEX','Girar X','Rotate X'],['ROTATEY','Girar Y','Rotate Y'],['ROTATEZ','Girar Z','Rotate Z'],['3DARRAY','Matriz 3D','3D array'],['3DALIGN','Alinear 3D','3D align']]);
extend(modelGroups,'UCS / XYZ',[['UCS SAVE','Guardar SCP','Save UCS'],['UCS RESTORE','Restaurar SCP','Restore UCS'],['UCSMAN','Gestionar SCP','Manage UCS'],['UCSICON','Icono SCP','UCS icon']]);
extend(modelGroups,'BIM architecture',[['STAIR','Escalera','Stair'],['RAILING','Baranda','Railing'],['BIMFOOTING','Fundación','Footing'],['BIMLEVEL','Nivel','Level'],['WALLFROM','Muro desde línea','Wall from line']]);
extend(modelGroups,'View',[['RIGHT','Derecha','Right'],['BACK','Posterior','Back'],['BOTTOM','Inferior','Bottom'],['PERSPECTIVE','Perspectiva','Perspective'],['ORTHOGRAPHIC','Ortogonal','Orthographic'],['CAMERA','Cámara','Camera'],['VIEWPREVIOUS','Vista anterior','Previous view']]);
// The mesh editor is not implemented: expose only the real mesh exchange operations.
modelGroups.splice(2,0,['Mallas · intercambio','Mesh exchange','gold',[
 ['STL','Exportar malla STL','Export STL'],['OBJ','Exportar malla OBJ','Export OBJ'],['PLY','Exportar malla PLY','Export PLY']
]]);
const modelGroupNames={
 'Draw':['Dibujar','Draw','white'],'Solids':['Sólidos','Solids','blue'],'Solid editing':['Edición de sólidos','Solid editing','blue'],
 'Modify':['Modificar','Modify','white'],'BIM':['Arquitectura y BIM','Architecture & BIM','gold'],'View & layers':['Vistas y capas','Views & layers','blue'],
 'Materials & lights':['Materiales e iluminación','Materials & lighting','peach'],'Import & export':['Importar / exportar','Import / export','white'],
 'UCS / XYZ':['SCP / XYZ','UCS / XYZ','blue']
};
function complete3DGroups(){
 const seen=new Set(modelGroups.flatMap(g=>g[3].map(row=>row[0])));
 const tabs=Array.from(modelRoot.querySelectorAll('.cad3dCommandRibbon [data-ribbon-panel]'));
 for(const tab of tabs){
  const name=tab.getAttribute('aria-label')||'More',labels=modelGroupNames[name]||['Más herramientas','More tools','white'],rows=[];
  for(const b of tab.querySelectorAll('[data-ribbon-command]')){
   const id=b.dataset.ribbonCommand;if(!id||seen.has(id)||bim3Ids.has(id))continue;
   seen.add(id);const label=b.title||id;rows.push([id,label,label]);
  }
  if(rows.length){
   const existing=modelGroups.find(g=>g[1]===labels[1]||(name==='Solids'&&g[1]==='Solids')||(name==='Solid editing'&&g[1]==='Solids'));
   if(existing)existing[3].push(...rows);else modelGroups.push([...labels,rows]);
  }
 }
}

let drawPanel,draw3Panel,modelPanel,previewPanel,modelRoot,drawLaunch,modelLaunch,drawCheck,modelCheck,visibleLaunch,modelTab,designTab,design2D,design3D,designLaunch,bim2D,bim3D,bimTab,bimLaunch;
function source3d(cmd){return Array.from(modelRoot?.querySelectorAll('[data-ribbon-command]')||[]).find(b=>b.dataset.ribbonCommand===cmd)}
function setPref(which,on){if(on)for(const k of ['draw','model','design','bim'])prefs[k]=k===which;else prefs[which]=false;save();sync();resize()}
function openModel(){setPref('model',true)}
function openDraw(){setPref('draw',true)}
/* Herramientas 2D dentro del 3D: las que el 3D sabe dibujar se usan ahí mismo; las demás (cotas, textos, sombreados, bloques)
   abren el dibujo 2D con la herramienta puesta. */
const draw3={line:'LINE',polyline:'PLINE',circle:'CIRCLE',rect:'RECTANG',arc:'ARC',ellipse:'ELLIPSE',polygon:'POLYGON',wall2d:'WALL',move:'MOVE',copy:'COPY',rotate:'ROTATE',trim:'TRIM',extend:'EXTEND',offset:'OFFSET',mirror:'MIRROR3D',scale:'3DSCALE',stretch:'STRETCH',fillet:'FILLETEDGE',chamfer:'CHAMFEREDGE',array:'3DARRAY',arraypolar:'ARRAYPOLAR',join:'JOIN',erase:'ERASE',explode:'EXPLODE',select:'SELECT',pan:'PAN',zoom:'ZOOM',distance:'DIST',area:'AREA',undo:'UNDO',redo:'REDO',
 'cmd:SPLINE':'SPLINE','cmd:POINT':'POINT','cmd:DONUT':'DONUT','cmd:DIVIDE':'DIVIDE','cmd:MEASURE':'MEASURE','cmd:BREAK':'BREAK','cmd:LENGTHEN':'LENGTHEN','cmd:ALIGN':'3DALIGN','cmd:ARRAYPATH':'ARRAYPATH','cmd:MATCHPROP':'MATCHPROP','cmd:OVERKILL':'OVERKILL','cmd:DOORSCHEDULE':'DOORSCHEDULE'};
function run(mode,id){
 if(mode==='draw3d'){
  const here=draw3[id];if(here){window.BlacklineCAD3D?.run(here);return}
  const host=window.BlacklineCAD3DHost;
  if(host&&!host.closed&&host.BlacklineMacPalettes?.tool){host.focus();host.BlacklineMacPalettes.tool(id);window.BlacklineCAD3DCore?.text(tr('Esa herramienta es del dibujo 2D: quedó lista en su ventana.','That is a 2D drawing tool: it is ready in its window.'));return}
  window.BlacklineCAD3D?.close();run('draw',id);return;
 }
 if(mode==='model'){
  const invoke=()=>{const b=source3d(id);if(b&&!b.disabled){b.click();return true}return false};
  if(window.BlacklineCAD3D?.enabled){if(!invoke())window.CAD2D_CORE?.toast(tr('Herramienta no disponible: ','Tool unavailable: ')+id);return}
  doc.getElementById('cad3dOpen')?.click();
  let attempts=0;const wait=()=>{if(window.BlacklineCAD3D?.enabled&&invoke())return;if(++attempts<160)setTimeout(wait,50);else window.CAD2D_CORE?.toast(tr('Herramienta no disponible: ','Tool unavailable: ')+id)};wait();return;
 }
 const core=window.CAD2D_CORE;
 if(!core)return;
 if(doc.getElementById('command')?.value.trim()){core.toast(tr('Terminá o borrá el comando escrito primero.','Finish or clear the typed command first.'));return}
 if(id.startsWith('cmd:')){core.command(id.slice(4));return}
 if(typeof core.ribbon?.action==='function')core.ribbon.action(id);
 else if(id==='blockgallery')window.CAD2D_BLOCK_BROWSER?.open();
 else if(id==='block'||id==='insert'||id==='textstyle'||id==='undo'||id==='redo')core.command(({block:'BLOCK',insert:'INSERT',textstyle:'STYLE',undo:'UNDO',redo:'REDO'})[id]);
 else if(id==='zoom')core.setTool('zoomWindow');else core.setTool(id);
}
const macPaths={
line:'M4 20L20 4',polyline:'M3 19L8 6L15 16L21 4',circle:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 12L18 6',rect:'M3 5H21V19H3Z',arc:'M3 18H11A7 7 0 0 0 11 4',ellipse:'M3 12a9 6 0 1 0 18 0a9 6 0 1 0-18 0',polygon:'M12 2L21 7V17L12 22L3 17V7Z',wall2d:'M3 20V4H20V8H7V20Z',hatch:'M3 3H21V21H3ZM3 9L9 3M3 15L15 3M3 21L21 3M9 21L21 9M15 21L21 15',boundary:'M3 3H21V21H3ZM7 7H17V17H7Z',block:'M3 4H15V16H3ZM10 13a6 6 0 1 0 12 0a6 6 0 1 0-12 0',copy:'M3 3H15V15H3ZM9 9H21V21H9Z',explode:'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 15H21V21H15Z',move:'M12 2V22M2 12H22M9 5L12 2L15 5M9 19L12 22L15 19M5 9L2 12L5 15M19 9L22 12L19 15',rotate:'M20 9A8 8 0 1 0 20 16M20 3V9H14',trim:'M3 3L21 21M3 21L10 14M14 10L21 3',trimScissor:'M7 9L21 21M7 15L21 3M7 9a3 3 0 1 1-4-4a3 3 0 0 1 4 4M7 15a3 3 0 1 0-4 4a3 3 0 0 0 4-4',extend:'M3 12H20M20 3V21M14 8L18 12L14 16',offset:'M3 20V4H20M8 20V9H20',mirror:'M12 2V22M9 5L2 19H9ZM15 5L22 19H15Z',scale:'M3 21V12H12V21ZM3 21V3H21V21M15 9L21 3',stretch:'M3 6H14V18H3ZM14 12H22M19 9L22 12L19 15',fillet:'M3 21V10Q3 3 10 3H21',chamfer:'M3 21V10L10 3H21',array:'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 15H21V21H15Z',arraypolar:'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 2V5M12 19V22M2 12H5M19 12H22',join:'M3 19L10 12H14L21 5',erase:'M3 15L14 4L21 11L10 22H8ZM7 11L14 18',text:'M4 21L12 3L20 21M7 14H17',textstyle:'M3 20L10 3L17 20M6 13H14M17 18L22 13',dimension:'M3 4V20M21 4V20M3 12H21M7 9L3 12L7 15M17 9L21 12L17 15',dimVertical:'M4 3H20M4 21H20M12 3V21M9 7L12 3L15 7M9 17L12 21L15 17',dimAngular:'M3 21L21 21M3 21L15 3M10 11Q17 14 17 21',dimLeader:'M3 21L12 7H21M3 21L4 14M3 21L10 18',table:'M3 3H21V21H3ZM3 9H21M3 15H21M9 9V21M15 9V21',select:'M3 3H21V21H3Z M8 7L17 13L12 14L10 19Z',pan:'M8 12V5Q10 2 11 5V11V3Q13 1 14 4V11V6Q16 3 17 6V13V9Q20 7 20 11V16Q19 22 12 22L4 13Q3 9 8 12',distance:'M3 17L17 3L21 7L7 21ZM8 12L11 15M12 8L15 11',area:'M3 20V4H21V20ZM7 16L17 8M7 8L17 16',id:'M12 2V22M2 12H22M8 8H16V16H8Z',layers:'M2 8L12 3L22 8L12 13ZM2 13L12 18L22 13M2 18L12 23L22 18',save:'M3 3H18L21 6V21H3ZM7 3V10H17V3M7 21V14H17V21',open:'M2 6H10L13 9H22L19 20H2Z',export:'M3 11V21H21V11M12 16V2M7 7L12 2L17 7',print:'M6 9V3H18V9M6 17H3V9H21V17H18M6 14H18V22H6Z',color:'M3 3H11V11H3ZM13 3H21V11H13ZM3 13H11V21H3ZM13 13H21V21H13Z',check:'M3 12L9 18L21 5',box:'M12 2L22 7V17L12 22L2 17V7ZM2 7L12 12L22 7M12 12V22',cylinder:'M4 6a8 4 0 1 0 16 0a8 4 0 1 0-16 0M4 6V18a8 4 0 0 0 16 0V6',sphere:'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M2 12Q12 18 22 12M12 2Q2 12 12 22Q22 12 12 2',cone:'M12 2L2 18Q12 25 22 18ZM2 18Q12 11 22 18',extrude:'M3 13L12 8L21 13L12 18ZM3 13V19L12 23L21 19V13M12 8V1M8 5L12 1L16 5',ucs:'M4 20V3M4 20H22M4 20L16 8M1 6L4 3L7 6M19 17L22 20L19 23',surface:'M2 17Q8 2 14 8T22 6L18 20Q12 22 8 17T2 17M6 11L18 14',view:'M2 12Q12 1 22 12Q12 23 2 12M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8',door:'M3 21V3H17V21M3 21L12 12M3 8Q12 8 12 12',window:'M3 3H21V21H3ZM12 3V21M3 12H21',sun:'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 1V4M12 20V23M1 12H4M20 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4'};
const macAlias={blockgallery:'block',insert:'copy',dimHorizontal:'dimension',dimRadius:'circle',dimDiameter:'circle',dimOrdinateX:'dimension',dimOrdinateY:'dimVertical',dimstyle:'dimension',undo:'rotate',redo:'rotate',zoom:'view',matchprop:'color',arraypath:'polyline',layout:'rect',selectsimilar:'select',breakLine:'trim',pline:'polyline',rectang:'rect','3dpoly':'polyline',wedge:'box',pyramid:'cone',torus:'circle',presspull:'extrude',revolve:'rotate',union:'box',subtract:'box',intersect:'box',slice:'trim',shell:'box',loft:'surface',sweep:'surface',extrudeface:'extrude','3dface':'surface',mirror3d:'mirror','3drotate':'rotate','3dscale':'scale',wall:'wall2d',slab:'box',floor:'rect',opening:'door',bimcolumn:'cylinder',bimbeam:'box',bimfrom2d:'extrude',top:'view',front:'view',left:'view',iso:'box','3dorbit':'rotate',zoomextents:'view',wireframe:'box',shaded:'box',materials:'color'};
function macVector(id,glyph,mode){
 const raw=id.replace(/^cmd:/,'').toLowerCase(), k=glyph||raw;
 const key=macAlias[k]||macAlias[raw]||k;
 const path=macPaths[key]||macPaths[raw]||(/^ucs/.test(raw)?macPaths.ucs:null)||(/dim|measure/.test(raw)?macPaths.dimension:null)||(/zoom|view/.test(raw)?macPaths.view:null)||(/layer|lay/.test(raw)?macPaths.layers:null)||(/text|att/.test(raw)?macPaths.text:null)||(/mesh|solid|3d/.test(raw)?macPaths.box:null)||(/light|sun/.test(raw)?macPaths.sun:null)||(/surface|face/.test(raw)?macPaths.surface:null)||(/export|import/.test(raw)?macPaths.export:null)||(/select/.test(raw)?macPaths.select:null)||(/rotate|regen/.test(raw)?macPaths.rotate:null)||(/table|schedule/.test(raw)?macPaths.table:null)||(/block/.test(raw)?macPaths.block:null)||macPaths.check;
 const h=make('span');h.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/>'+(['line','polyline','rect','wall2d','polygon'].includes(key)?'<g fill="#83c9f2" stroke="none"><rect x="2" y="18" width="3" height="3"/><rect x="19" y="3" width="3" height="3"/></g>':'')+'</svg>';return h.firstElementChild;
}
/* Original technical, multicolour icons, independent of external assets. */
let macIconSequence=0;
const macShade=(hex,toward,factor)=>'#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*(1-factor)+toward*factor).toString(16).padStart(2,'0')).join('');
const macSvg=(body)=>{
 const h=make('span');const uid='blIcon'+(++macIconSequence);let n=0,defs='';
 // Soft material highlights on filled faces; line-work and small grips stay crisp.
 body=body.replace(/fill="(#[0-9a-fA-F]{6})"/g,(attr,hex)=>{
  if(/^#(?:343c47|10151b)$/i.test(hex))return 'fill="#3a4352"';
  const muted=macShade(hex,160,.025),id=uid+'g'+(++n);
  defs+='<linearGradient id="'+id+'" x1="0%" y1="0%" x2="85%" y2="100%"><stop offset="0%" stop-color="'+macShade(muted,255,.10)+'"/><stop offset="100%" stop-color="'+macShade(muted,0,.045)+'"/></linearGradient>';
  return 'fill="url(#'+id+')"';
 });
 h.innerHTML='<svg class="bl-mac-color-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#dbe4ec" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">'+(defs?'<defs>'+defs+'</defs>':'')+body+'</svg>';
 return h.firstElementChild;
};
const macCube=(x=0,y=0,scale=1,c='#67b9eb')=>'<g transform="translate('+x+' '+y+') scale('+scale+')"><path fill="#b5e1f9" d="M12 2L22 7L12 12L2 7Z"/><path fill="'+c+'" d="M2 7L12 12V22L2 17Z"/><path fill="#326caa" d="M12 12L22 7V17L12 22Z"/></g>';
const macArrow=(color='#67dbef')=>'<path fill="'+color+'" stroke="#dff8ff" d="M12 1L17 7H14V14H10V7H7Z"/>';
const macSurface=(grid=false)=>'<path fill="#e9a46c" d="M2 17Q6 3 12 6T22 5L19 20Q13 23 8 16T2 17Z"/><path stroke="#ffe0bf" d="M3 13Q8 7 12 11T21 10M3 17Q8 12 12 16T20 15"/>'+(grid?'<path stroke="#ffe0bf" d="M7 7L5 17M13 7L11 19M18 8L16 21"/>':'');
const mac3DArt={
 '3DARRAY':()=>macCube(0,0,.47)+macCube(12,0,.47)+macCube(0,12,.47)+macCube(12,12,.47),
 '3DMOVE':()=>macCube(2,7,.66)+'<path stroke="#b5d6e6" stroke-width="1.5" d="M12 2V11M9 5L12 2L15 5M13 11H23M20 8L23 11L20 14"/>',
 '3DROTATE':()=>macCube(4,4,.65)+'<path stroke="#a4d1e4" d="M3 6Q-1 16 9 21M19 5Q26 14 17 21"/><path fill="#d7bd8d" stroke="none" d="M8 17L10 22L5 21M18 17L16 22L21 20"/>',
 '3DSCALE':()=>macCube(0,7,.6)+'<path stroke="#b3d0e2" stroke-dasharray="2 2" d="M2 2H22V22H2Z"/><path stroke="#d7bd8d" d="M12 12L22 2M16 2H22V8"/>',
 'VOIDEXTRUDE':()=>macCube(2,7,.75)+'<path fill="#344651" d="M7 13L12 10L17 13L12 16Z"/><path stroke="#d9a59d" stroke-dasharray="2 1" d="M12 2V11M9 5L12 2L15 5"/>',
 '3DALIGN':()=>macCube(0,3,.55)+macCube(11,9,.55)+'<path stroke="#b8d6e5" stroke-dasharray="2 2" d="M4 3H22M2 20H22"/><path stroke="#d8c192" d="M6 1V5M20 18V22"/>',

 FILLETEDGE:()=>'<path fill="#8fc5e0" d="M2 8L12 2L22 7V16L12 22L2 17Z"/><path fill="#4599c9" d="M2 8L10 12Q14 14 17 10L22 7V16L12 22L2 17Z"/><path stroke="#8cf0f1" stroke-width="2.2" d="M2 8L10 12Q14 14 17 10L22 7"/>',
 CHAMFEREDGE:()=>'<path fill="#c1dce8" d="M2 7L12 2L22 7L17 10L7 5Z"/><path fill="#5e9dc5" d="M2 7L12 13V22L2 17Z"/><path fill="#3a739b" d="M12 13L22 7V17L12 22Z"/><path fill="#91dff1" d="M2 7L7 5L17 10L12 13Z"/>',
 THICKEN:()=>'<path fill="#ac7854" d="M2 12Q8 3 14 8T22 7V15Q18 20 12 16T2 20Z"/><path fill="#f5c08f" d="M2 12Q8 3 14 8T22 7L22 10Q17 15 11 11T2 15Z"/>',
 OFFSETFACE:()=>macCube(0,4,.82)+'<path fill="#73d8ef" d="M12 1L23 6L12 11L1 6Z"/><path stroke="#f8ce83" d="M12 11V16M9 13L12 16L15 13"/>',

BOX:()=>'<path fill="#f1f1f1" stroke="none" d="M3 6L9 1H22L16 6Z"/><path fill="#d9d9d9" stroke="none" d="M3 6H16V22H3Z"/><path fill="#b4b4b4" stroke="none" d="M16 6L22 1V17L16 22Z"/>',CYLINDER:()=>'<path fill="#579bd5" d="M4 6V18A8 4 0 0 0 20 18V6Z"/><ellipse fill="#98d6fa" cx="12" cy="6" rx="8" ry="4"/><path stroke="#c9eafa" d="M7 10V18"/>',
SPHERE:()=>'<circle fill="#428ac9" cx="12" cy="12" r="10"/><path stroke="#bce8ff" d="M2 12Q12 19 22 12M3 8Q12 3 21 8M12 2Q2 12 12 22Q22 12 12 2M12 2V22"/>',
CONE:()=>'<path fill="#4d98d3" d="M12 2L2 18Q12 25 22 18Z"/><path fill="#91cfee" d="M12 2L12 22L2 18Z"/><ellipse fill="#3677b0" cx="12" cy="18" rx="10" ry="4"/>',
WEDGE:()=>'<path fill="#6ab3df" d="M2 18V7L22 18L12 23Z"/><path fill="#bce6fa" d="M2 7L12 2L22 13V18Z"/><path fill="#3475ac" d="M12 23V12L22 7V18Z"/>',
PYRAMID:()=>'<path fill="#9bd2ee" d="M12 2L2 17L12 22Z"/><path fill="#397ab5" d="M12 2L22 17L12 22Z"/>',
TORUS:()=>'<ellipse fill="#69b4e0" cx="12" cy="12" rx="10" ry="8"/><ellipse fill="#343c47" cx="12" cy="11" rx="5" ry="3"/><path stroke="#afe4fa" d="M2 12Q12 23 22 12"/>',
EXTRUDE:()=>macCube(3,7,.75)+macArrow(),PRESSPULL:()=>macCube(3,7,.75)+macArrow('#f2cc72'),
REVOLVE:()=>'<path fill="#72b6dd" d="M8 3H16Q10 8 16 13T18 21H6Q5 17 8 13T8 3Z"/><path stroke="#6ce0f2" stroke-width="2" d="M4 8Q-1 13 6 16M20 8Q25 13 18 16"/><path fill="#6ce0f2" stroke="none" d="M3 13L7 17L2 18M21 13L17 17L22 18"/><path stroke="#f6d17d" stroke-dasharray="2 2" d="M12 1V23"/>',
UNION:()=>'<path fill="#8acbf9" stroke="none" d="M2 9H9V2H22V15H15V22H2Z"/>',
SUBTRACT:()=>macCube(0,0,.75)+macCube(9,9,.59,'#e97d78')+'<path stroke="#ff9b9b" stroke-width="2" d="M16 3H22"/>',
INTERSECT:()=>'<path fill="#4e8dc3" fill-opacity=".8" d="M2 4H15V17H2Z"/><path fill="#8666c6" fill-opacity=".8" d="M9 9H22V22H9Z"/><path fill="#d8a0f3" d="M9 9H15V17H9Z"/>',
SLICE:()=>macCube()+'<path fill="#8fcef0" fill-opacity=".7" d="M2 4L21 17L15 22L0 9Z"/><path stroke="#f5d386" stroke-dasharray="2 2" d="M2 4L21 17"/>',
SHELL:()=>macCube()+'<path fill="#1c415c" d="M12 5L17 7.5L12 10L7 7.5Z"/><path stroke="#9ee1f9" d="M7 7.5L12 8.5L17 7.5"/>',
LOFT:()=>'<path fill="#e2a16e" d="M6 3L18 3L22 20L2 20Z"/><ellipse fill="#ffd6ad" cx="12" cy="3" rx="6" ry="2"/><ellipse stroke="#ffe4ca" cx="12" cy="20" rx="10" ry="3"/><path stroke="#ffe3c8" d="M6 4L5 20M18 4L19 20"/>',
SWEEP:()=>'<path fill="#e4a06b" d="M2 15Q14 18 13 10T22 3L20 9Q16 9 18 15T2 21Z"/><path fill="#fbd6ad" d="M2 15L7 12L7 18L2 21Z"/>',
EXTRUDEFACE:()=>'<path fill="#d99c70" d="M2 16L12 11L22 16L12 21Z"/>'+macArrow('#f2b37c'),
'3DFACE':()=>'<path fill="#d8a37c" d="M2 18L9 3L22 8L16 21Z"/><path stroke="#ffe0b9" d="M2 18L22 8"/>',
MIRROR3D:()=>'<path fill="#73bde7" d="M2 6L8 3V19L2 22ZM16 3L22 6V22L16 19Z"/><path stroke="#e8cb83" stroke-dasharray="2 2" d="M12 2V22"/>',
WIREFRAME:()=>'<path stroke="#9ed9f4" d="M12 2L22 7V17L12 22L2 17V7ZM2 7L12 12L22 7M12 12V22M12 2V12L2 17M12 12L22 17"/>',
SHADED:()=>macCube(),ISO:()=>macCube(),
};
const macGrip=(x,y)=>'<rect x="'+(x-1.25)+'" y="'+(y-1.25)+'" width="2.5" height="2.5" rx=".3" fill="#8acbf9" stroke="none"/>';
const mac2DArt={
 ellipse:()=>'<ellipse cx="12" cy="12" rx="9.5" ry="5.7"/><path stroke="#92c7e2" stroke-width=".8" stroke-dasharray="2 2" d="M2 12H22M12 5V19"/>'+macGrip(2.5,12)+macGrip(12,6.3),
 polygon:()=>'<path fill="#91bbd6" fill-opacity=".12" d="M12 2L21 7V17L12 22L3 17V7Z"/>'+macGrip(12,2)+macGrip(21,17),
 wall2d:()=>'<path fill="#8496a4" fill-opacity=".42" d="M3 21V3H21V7H7V21Z"/><path stroke="#9bc7e0" d="M3 3H21M7 7H21"/>'+macGrip(3,21)+macGrip(21,3),
 lineaconst:()=>'<path stroke="#aecbdf" stroke-dasharray="3 2" d="M1 22L23 2"/>'+macGrip(12,12)+'<path stroke="#e5ca94" d="M8 12H16M12 8V16"/>',
 semirrecta:()=>'<path d="M4 20L21 3M15 3H21V9"/>'+macGrip(4,20),
 sketch:()=>'<path d="M2 18Q5 4 9 12T15 9T22 6"/><path fill="#d8b986" d="M13 17L20 8L23 11L16 20L12 21Z"/>',
 fillet:()=>'<path stroke="#d7e1e9" stroke-dasharray="2 2" d="M3 21V3H21"/><path stroke="#9fcde6" stroke-width="1.7" d="M3 21V12Q3 3 12 3H21"/>',
 chamfer:()=>'<path stroke="#c4d2dc" stroke-dasharray="2 2" d="M3 21V3H21"/><path stroke="#dfc38f" stroke-width="1.7" d="M3 21V10L10 3H21"/>',
 join:()=>'<path stroke="#d6e3ec" d="M2 20L9 13M15 11L22 4"/><path stroke="#9ecdb1" stroke-width="1.6" d="M9 13L15 11"/>'+macGrip(9,13)+macGrip(15,11),
 dimangular:()=>'<path d="M3 21H22M3 21L17 3"/><path stroke="#b2d4e8" d="M10 12Q16 14 16 21"/><path fill="#e2c18e" stroke="none" d="M10 12L14 12L12 15M16 21L14 17L18 18"/>',
 dimradius:()=>'<circle cx="12" cy="12" r="9"/><path stroke="#9cc8e2" d="M12 12L18 6"/><path fill="#e3c38c" stroke="none" d="M18 6L14 7L17 10Z"/>',
 dimdiameter:()=>'<circle cx="12" cy="12" r="9"/><path stroke="#9cc8e2" d="M5 19L19 5"/><path fill="#e3c38c" stroke="none" d="M5 19L6 15L9 18M19 5L15 6L18 9"/>',
 dimleader:()=>'<path d="M3 21L11 8H21"/><path fill="#98cdb0" stroke="none" d="M3 21L4 14L9 18Z"/><circle cx="18" cy="5" r="3"/>',
 textstyle:()=>'<path stroke="#e0e6eb" stroke-width="1.55" d="M3 19L10 3L17 19M6 12H14"/><path fill="#d6b88b" d="M14 20L16 15L21 10L23 12L18 17Z"/>',
 mtext:()=>'<rect x="2" y="3" width="20" height="18" stroke-dasharray="2 2"/><path stroke="#c6dce9" d="M5 7H19M5 11H19M5 15H14"/>',
 blockgallery:()=>'<rect fill="#789bb2" x="2" y="3" width="8" height="8"/><rect fill="#b5c6d2" x="14" y="3" width="8" height="8"/><rect fill="#91b9ca" x="2" y="15" width="8" height="8"/><path stroke="#d9bc88" stroke-width="1.6" d="M14 19H22M18 15V23"/>',

 move:()=>'<path fill="#86cbee" d="M12 1L16 6H13V11H18V8L23 12L18 16V13H13V18H16L12 23L8 18H11V13H6V16L1 12L6 8V11H11V6H8Z"/>',
 copy:()=>'<rect fill="#467f9c" x="2" y="2" width="13" height="13"/><rect fill="#b1d7e8" x="9" y="9" width="13" height="13"/><path stroke="#74d8b1" stroke-width="1.8" d="M15 5H22M18.5 1.5V8.5"/>',
 rotate:()=>'<path stroke="#8dd5f8" stroke-width="2" d="M20 8A8 8 0 1 0 20 17"/><path fill="#e9c478" d="M20 2V9H13Z"/>',
 mirror:()=>'<path fill="#a2c9e3" d="M9 3L2 19H9Z"/><path fill="#5c94bf" d="M15 3L22 19H15Z"/><path stroke="#e9c478" stroke-dasharray="2 2" d="M12 1V23"/>',
 offset:()=>'<path stroke="#d6e2e9" stroke-width="2" d="M3 21V4H21"/><path stroke="#80cafa" stroke-width="2" d="M8 21V9H21"/><path stroke="#f2c879" d="M4 15H8"/>',
 array:()=>'<path fill="#89b5d3" d="M2 2H10V10H2ZM14 2H22V10H14ZM2 14H10V22H2Z"/><path fill="#e2bb74" d="M14 14H22V22H14Z"/>',
 erase:()=>'<path fill="#d4a38b" d="M2 15L13 3L22 11L11 23H8Z"/><path fill="#9dbcd4" d="M2 15L7 10L16 18L11 23H8Z"/>',
 layers:()=>'<path fill="#91b7cf" d="M2 6L12 1L22 6L12 11Z"/><path fill="#bfa575" d="M2 12L12 7L22 12L12 17Z"/><path fill="#76a995" d="M2 18L12 13L22 18L12 23Z"/>',
 table:()=>'<rect fill="#45677c" x="2" y="2" width="20" height="20"/><path fill="#a1c8db" d="M2 2H22V8H2Z"/><path stroke="#d7e9f0" d="M2 8H22M2 15H22M9 8V22M16 8V22"/>',

line:()=>'<path d="M3 21L21 3"/>'+macGrip(3,21)+macGrip(21,3),
polyline:()=>'<path d="M3 20L8 6L15 16L21 4"/>'+[[3,20],[8,6],[15,16],[21,4]].map(p=>macGrip(...p)).join(''),
spline:()=>'<path stroke="#e5eff9" d="M2 19C7 1 15 23 22 4"/>'+macGrip(2,19)+macGrip(22,4),
circle:()=>'<circle cx="12" cy="12" r="9"/><path stroke="#88c9ec" d="M12 12L18 6"/>'+macGrip(12,12),
donut:()=>'<circle fill="#87aabe" cx="12" cy="12" r="9"/><circle fill="#343c47" cx="12" cy="12" r="4"/>',
rect:()=>'<rect x="3" y="5" width="18" height="14"/>'+macGrip(3,5)+macGrip(21,19),
arc:()=>'<path d="M3 19H11A7 7 0 0 0 11 5"/>'+macGrip(3,19)+macGrip(11,5),
point:()=>'<path stroke="#9cd8fa" d="M12 3V21M3 12H21"/><circle fill="#9cd8fa" stroke="none" cx="12" cy="12" r="2.8"/>',
centermark:()=>'<circle stroke="#a6c9df" cx="12" cy="12" r="6"/><path stroke="#7ccbf1" d="M12 2V22M2 12H22"/>',
centerline:()=>'<path stroke="#7ccbf1" stroke-dasharray="6 3 1 3" d="M2 20L22 4"/>',
hatch:()=>'<path fill="#345b75" d="M3 3H21V21H3Z"/><path stroke="#9ad6fa" d="M3 9L9 3M3 15L15 3M3 21L21 3M9 21L21 9M15 21L21 15"/>',
hatchedit:()=>'<path fill="#345b75" d="M2 2H19V19H2Z"/><path stroke="#9ad6fa" d="M2 8L8 2M2 14L14 2M2 19L19 2M8 19L19 8"/><path fill="#efbc78" d="M10 22L12 16L20 8L23 11L15 19Z"/>',
hatchgenerateboundary:()=>'<rect fill="#45667b" x="6" y="6" width="12" height="12"/><path stroke="#9bd4f7" d="M2 2H22V22H2Z"/>'+macGrip(2,2)+macGrip(22,22),
wipeout:()=>'<path fill="#acb8c4" d="M4 5H20V19H4Z"/><path stroke="#6caad3" stroke-dasharray="2 2" d="M2 3H22V21H2Z"/>',
block:()=>'<rect fill="#526c84" x="2" y="4" width="14" height="13"/><circle fill="#83a8c3" cx="15" cy="15" r="6"/><path fill="#f6cd76" stroke="none" d="M18 1L19 5L23 6L19 7L18 11L17 7L13 6L17 5Z"/>',
insert:()=>'<rect fill="#577a94" x="3" y="6" width="14" height="15"/><path fill="#9bd8f4" d="M10 2H21V14H10Z"/><path stroke="#f4d07e" d="M16 4V12M12 8H20"/>',
bedit:()=>'<rect fill="#55758b" x="2" y="4" width="16" height="16"/><path fill="#f1bb74" d="M9 21L11 15L20 6L23 9L14 18Z"/>',
text:()=>'<path stroke="#e8e6d8" stroke-width="2" d="M3 21L12 3L21 21M7 14H17"/>',
dimension:()=>'<path stroke="#99d4f6" d="M3 3V21M21 3V21M3 12H21"/><path fill="#f3ce80" stroke="none" d="M3 12L8 9V15ZM21 12L16 9V15Z"/>',
trimscissor:()=>'<path stroke="#e8eff5" d="M7 9L21 21M7 15L21 3"/><circle fill="#db947e" cx="5" cy="7" r="3"/><circle fill="#db947e" cx="5" cy="17" r="3"/>'
};
function getIcon(mode,id,glyph){
 const raw=id.replace(/^cmd:/,'').toLowerCase(),up=id.toUpperCase();
 if(mode==='model'){
  if(mac3DArt[up])return macSvg(mac3DArt[up]());
  const architecturalKey=({WALL:'wall',DOOR:'door',WINDOW:'window',OPENING:'opening',STAIR:'stair',RAILING:'railing',SLAB:'slab',FLOOR:'slab',BIMCOLUMN:'column',BIMBEAM:'beam',BIMFOOTING:'footing'})[up];if(architecturalKey&&designArt[architecturalKey])return macSvg(designArt[architecturalKey]);
  if(/^UCS/.test(up))return macSvg('<path stroke="#f09283" stroke-width="1.8" d="M5 19L21 19L17 16M21 19L17 22"/><path stroke="#92da9b" stroke-width="1.8" d="M5 19L16 8L11 9M16 8V13"/><path stroke="#82c9f7" stroke-width="1.8" d="M5 19V2L2 6M5 2L8 6"/>'+macGrip(5,19)+(up.includes('PREVIOUS')?'<path stroke="#f5cd76" d="M8 7Q20 0 22 12L18 9"/>':''));
  if(/MESH/.test(up)||['STL','OBJ','PLY'].includes(up))return macSvg('<path fill="#f3d786" d="M2 7L12 2L22 7V16L12 21L2 16Z"/><path stroke="#a38b4d" stroke-width=".75" d="M2 7L12 12L22 7M12 12V21M7 4.5L17 9.5V18.5M17 4.5L7 9.5V18.5M2 11.5L12 16.5L22 11.5"/><path fill="#f7e6b2" stroke="#a38b4d" d="M17 15H20V12L23 17L20 22V19H17Z"/>');
  if(/SURF/.test(up))return macSvg(macSurface(true));
  const original=source3d(id)?.querySelector('svg');if(original){const svg=original.cloneNode(true);svg.classList.add('bl-mac-native-color');return svg;}
 }else{
  const art=mac2DArt[raw]||mac2DArt[String(glyph||'').toLowerCase()];
  if(art)return macSvg(art());
  const original=window.CAD2D_CORE?.ribbon?.icon?.(glyph||id);if(original){const h=make('span');h.innerHTML=original;if(h.firstElementChild){h.firstElementChild.classList.add('bl-mac-native-color');return h.firstElementChild;}}
 }
 if(glyph==='cloud')return macSvg('<path stroke="#b9dcf2" d="M4 8Q0 5 5 3Q8 0 11 3Q15 0 18 4Q24 4 21 9Q25 12 21 16Q24 21 18 21Q15 24 11 21Q7 24 4 20Q0 19 3 15Q0 11 4 8Z"/>');
 if(glyph==='divide')return macSvg('<path d="M2 12H22"/>'+macGrip(3,12)+macGrip(12,12)+macGrip(21,12));
 const svg=macVector(id,glyph,mode);svg.classList.add('bl-mac-native-color');return svg;
}
/* BLACKLINE_DESIGN_PALETTE_V1 · shared architecture workflow, native engines. */
const designArt={
 wall:'<path fill="#ad9478" d="M2 6H22V18H2Z"/><path stroke="#ffdfad" d="M2 12H22M7 6V12M17 6V12M12 12V18"/>',
 door:'<path fill="#7e9cb2" d="M3 3H21V21H18V6H6V21H3Z"/><path fill="#d7ad71" d="M6 6L16 10V23L6 20Z"/><circle fill="#f7df94" cx="13" cy="15" r="1"/>',
 window:'<path fill="#b7e7fa" d="M3 3H21V21H3Z"/><path fill="#4d91c2" d="M5 5H19V19H5Z"/><path stroke="#e6f9ff" d="M12 4V20M4 12H20M6 10L10 6"/>',
 opening:'<path fill="#bea58b" d="M2 4H22V20H17V8H7V20H2Z"/><path stroke="#8bdbfa" stroke-dasharray="2 2" d="M7 20H17"/>',
 slab:'<path fill="#bdd3dc" d="M2 10L13 4L22 9L11 15Z"/><path fill="#789bac" d="M2 10V15L11 20V15ZM11 15L22 9V14L11 20Z"/>',
 stair:'<path fill="#d2b179" d="M2 20H6V16H10V12H14V8H18V4H22V22H2Z"/>',
 railing:'<path stroke="#e9c986" stroke-width="2" d="M3 6L21 3M3 6V21M9 5V20M15 4V19M21 3V18M3 19L21 16"/>',
 column:'<path fill="#a6bdd0" d="M8 3H16V21H8Z"/><path fill="#d8e7ed" d="M5 2H19V5H5ZM5 19H19V22H5Z"/>',
 beam:'<path fill="#8ab3cd" d="M2 5H22V9H14V15H22V19H2V15H10V9H2Z"/>',
 room:'<path fill="#486f68" d="M3 3H21V21H3Z"/><path stroke="#a8e1b1" stroke-dasharray="2 2" d="M6 6H18V18H6Z"/><path stroke="#c6edcf" d="M9 12H15M12 9V15"/>',
 table:'<path fill="#516c83" d="M2 3H22V21H2Z"/><path stroke="#a9d6ef" d="M2 9H22M2 15H22M9 3V21M16 3V21"/>',
 gallery:'<path fill="#72a9cb" d="M2 2H10V10H2ZM14 2H22V10H14ZM2 14H10V22H2Z"/><path stroke="#f7d387" stroke-width="2" d="M18 14V22M14 18H22"/>',
 furniture:'<path fill="#d1ae80" d="M3 7H21V19H3Z"/><path fill="#e0c49b" d="M5 4H19V12H5Z"/><path stroke="#f8dfb5" d="M12 12V19M5 19V22M19 19V22"/>'
};
const designRows2=[
 ['wall','Muro','Wall','WALL'],['door','Puerta','Door','opening:door'],['window','Ventana','Window','opening:window'],['opening','Vano','Opening','opening:void'],
 ['room','Local / superficie','Space / area','LOCAL'],['stair','Escaleras','Stairs','ESCALERA'],['furniture','Mobiliario','Furniture','MOBILIARIO'],['gallery','Galería','Gallery','GALERIA'],
 ['gallery','Baños','Bathrooms','BANO'],['gallery','Cocinas','Kitchens','COCINA'],['door','Cambiar abertura','Replace opening','CAMBIARABERTURA'],['table','Planilla de aberturas','Opening schedule','DOORSCHEDULE'],['table','Superficies','Room schedule','SUPERFICIES'],['table','Cómputo BIM','BIM quantities','BIMLIVE']
];
const designRows3=[
 ['wall','Estilos de muros','Wall styles','WALLSTYLES'],['door','Estilos de puertas','Door styles','DOORSTYLES'],['window','Estilos de ventanas','Window styles','WINDOWSTYLES'],['slab','Estilos de losas','Slab styles','SLABSTYLES'],['opening','Estilos de vanos','Opening styles','OPENINGSTYLES'],['stair','Estilos de escaleras','Stair styles','STAIRSTYLES'],['railing','Estilos de pasamanos','Railing styles','RAILINGSTYLES'],
 ['section','Plano de sección','Section plane','SECTIONPLANE'],['section','Generar sección','Generate section','SECTIONCUT'],['section','Sección a dibujo 2D','Section to 2D','SECTION2D'],['file','Sección a viewport','Section to viewport','SECTIONTOLAYOUT'],['section','Actualizar secciones','Refresh sections','UPDATESECTIONS'],

 ['wall','Muro','Wall','WALL'],['door','Puerta','Door','DOOR'],['window','Ventana','Window','WINDOW'],['opening','Vano','Opening','OPENING'],
 ['slab','Losa','Slab','SLAB'],['slab','Piso','Floor','FLOOR'],['stair','Escalera','Stair','STAIR'],['railing','Baranda','Railing','RAILING'],
 ['column','Columna','Column','BIMCOLUMN'],['beam','Viga','Beam','BIMBEAM'],['slab','Fundación','Footing','BIMFOOTING'],['wall','Muro desde línea','Wall from line','WALLFROM'],['opening','Perforar muro con caja','Cut wall with box','WALLCUT'],['opening','Perforar losa','Cut slab','SLABCUT'],
 ['slab','Nivel','Level','BIMLEVEL'],['gallery','BIM desde planta','BIM from plan','BIMFROM2D'],['table','Cómputo','Quantities','BIMQTO'],['table','Planilla BIM','BIM schedule','BIMSCHEDULE'],['table','Planilla aberturas','Opening schedule','DOORSCHEDULE'],['section','Mostrar corte','Section display','SECTIONDISPLAY']
];
/* BLACKLINE_BIM_PALETTE_V1 · dedicated documentation, information and coordination tools. */
const bimRows2=[
 ['properties','Propiedades BIM','BIM properties','BIMPROPERTIES'],['building','Cómputo en vivo','Live quantities','BIMLIVE'],['table','Planilla en vivo','Live schedule','BIMLIVETABLE'],['table','Planilla BIM','BIM schedule','BIMSCHEDULE'],
 ['audit','Auditar objetos','Audit objects','BIMAUDIT'],['check','Validar modelo','Validate model','BIMVALIDATE'],['tag','Codificar aberturas','Opening codes','BIMCODIGOS'],['cost','Costos 5D','5D costs','BIM5D'],
 ['file','Exportar Excel','Export Excel','BIMEXCEL'],['file','Exportar CSV','Export CSV','BIMCSV'],['file','Exportar JSON','Export JSON','BIMJSON'],['table','Resumen BIM','BIM summary','BIMSUMMARY'],
 ['door','Exportar aberturas','Export openings','BIMOPENINGS'],['room','Exportar locales','Export spaces','BIMSPACES'],['materials','Exportar materiales','Export materials','BIMMATERIALS']
];
const bimRows3=[
 ['wall','Muro 3D','3D wall','WALL'],['slab','Losa 3D','3D slab','SLAB'],['slab','Piso','Floor','FLOOR'],['door','Puerta','Door','DOOR'],['window','Ventana','Window','WINDOW'],['opening','Vano paramétrico','Parametric opening','OPENING'],['stair','Escalera 3D','3D stair','STAIR'],['railing','Baranda / pasamanos 3D','3D railing / handrail','RAILING'],['opening','Perforar muro con caja','Cut wall with box','WALLCUT'],['opening','Perforar losa','Cut slab','SLABCUT'],

 ['column','Columna','Column','BIMCOLUMN'],['beam','Viga','Beam','BIMBEAM'],['column','Columna de perfil','Profile column','COLUMNAPERFIL'],['beam','Viga de perfil','Profile beam','VIGAPERFIL'],['footing','Fundación','Footing','BIMFOOTING'],['levels','Nivel','Level','BIMLEVEL'],
 ['levels','Gestionar niveles','Manage levels','BIMLEVELS'],['wall','Muro BIM','BIM wall','BIMWALL'],['building','BIM desde planta','BIM from plan','BIMFROM2D'],['properties','Seleccionar clase','Select class','BIMSELECTCLASS'],['levels','Seleccionar nivel','Select level','BIMSELECTLEVEL'],
 ['table','Cómputo','Quantities','BIMQTO'],['table','Planilla BIM','BIM schedule','BIMSCHEDULE'],['door','Planilla aberturas','Opening schedule','DOORSCHEDULE'],['table','Planilla de estructura','Structural schedule','STRUCTSCHEDULE'],
 ['audit','Interferencias','Interference','INTERFERE'],['check','Comprobar sólido','Check solid','CHECK3D'],['section','Plano de corte','Section plane','SECTIONPLANE'],['section','Generar corte','Section cut','SECTIONCUT'],['section','Mostrar corte','Section display','SECTIONDISPLAY'],['section','Corte 2D','2D section','SECTION2D'],['file','Corte a lámina','Section to layout','SECTIONTOLAYOUT'],['section','Actualizar cortes','Update sections','UPDATESECTIONS'],
 ['file','Exportar IFC','Export IFC','IFCOUT'],['file','Exportar malla IFC','Export IFC mesh','IFCMESH'],['file','Exportar CSV','Export CSV','BIMCSV'],['file','Exportar JSON','Export JSON','BIMJSON']
];
const bim2Ids=new Set(bimRows2.map(r=>r[3]));
const bim3Ids=new Set(bimRows3.map(r=>r[3]));
// Design retains physical architectural placement; BIM owns data and coordination.
for(let i=designRows2.length-1;i>=0;i--)if(bim2Ids.has(designRows2[i][3]))designRows2.splice(i,1);
for(let i=designRows3.length-1;i>=0;i--)if(bim3Ids.has(designRows3[i][3])&&!['WALL','SLAB','FLOOR','DOOR','WINDOW','OPENING','STAIR','RAILING','BIMCOLUMN','BIMBEAM','BIMFOOTING','SECTIONPLANE','SECTIONCUT','SECTION2D','SECTIONTOLAYOUT','UPDATESECTIONS','SECTIONDISPLAY','WALLCUT','SLABCUT'].includes(designRows3[i][3]))designRows3.splice(i,1);
for(const g of drawGroups)g[3]=g[3].filter(r=>!bim2Ids.has(r[0].replace(/^cmd:/,'')));
for(const g of modelGroups)g[3]=g[3].filter(r=>!bim3Ids.has(r[0]));
// Faceted miniatures use independent SVG paths, not raster screenshots or external icon assets.
Object.assign(designArt,{
 wall:'<path fill="#e4d8c6" d="M2 5L17 1L23 5L8 10Z"/><path fill="#c4aa8b" d="M2 5L8 10V23L2 18Z"/><path fill="#9a785a" d="M8 10L23 5V18L8 23Z"/><path stroke="#eed7ba" stroke-width=".65" d="M8 14L23 9M8 18L23 13M13 8V12M19 6V10M16 12V16M12 17V21M20 14V19"/>',
 door:'<path fill="#dce4df" d="M2 3L17 1L22 4V22L18 23V6L6 8V23L2 20Z"/><path fill="#bb884c" d="M6 8L15 10V22L6 19Z"/><path fill="#d3ab70" stroke="#e9d4ab" stroke-width=".7" d="M8 10L13 11V16L8 15Z"/><circle fill="#f7d77c" cx="13" cy="18" r=".9"/>',
 window:'<path fill="#bfcdd0" d="M2 4L19 1L23 4V20L6 23L2 20Z"/><path fill="#4b8db6" d="M6 6L19 3V18L6 21Z"/><path fill="#a5dbea" stroke="none" d="M7 8L13 6L7 15ZM14 6L18 5V9L14 13Z"/><path stroke="#e3eff3" stroke-width="1.5" d="M12 5V20M6 14L19 11"/>',
 opening:'<path fill="#d5c2a8" d="M2 5L17 1L23 5L8 10Z"/><path fill="#bda58b" d="M2 5L8 10V23L2 18Z"/><path fill="#a68b71" d="M8 10L23 5V18L19 19V10L13 12V21L8 23Z"/><path stroke="#a6e2f4" stroke-dasharray="2 2" d="M13 21L19 19"/>',
 slab:'<path fill="#e0e3dc" d="M1 9L14 3L23 8L10 15Z"/><path fill="#a5b8ba" d="M1 9V14L10 20V15Z"/><path fill="#718b98" d="M10 15L23 8V13L10 20Z"/><path stroke="#f5f1e7" stroke-width=".6" d="M3 10L14 5L20 8"/>',
 stair:'<path fill="#d1b28a" d="M1 18L6 15L6 12L10 10V7L14 5V2L23 6V20L13 23Z"/><path fill="#f2d7ad" d="M1 18L6 15L15 19L10 22ZM6 12L10 10L19 14L15 16ZM10 7L14 5L23 9L19 11ZM14 2L23 6V9L14 5Z"/><path stroke="#866b50" stroke-width=".7" d="M6 15L15 19V16M10 10L19 14V11"/>',
 column:'<path fill="#dce1dd" d="M7 3L13 1L19 4L12 7Z"/><path fill="#b9c7ca" d="M7 3L12 7V21L7 17Z"/><path fill="#829ca7" d="M12 7L19 4V18L12 21Z"/><path fill="#d1d9d8" d="M3 18L12 15L22 19L12 23Z"/>',
 beam:'<path fill="#dbe3e4" d="M2 6L18 1L23 4L7 10Z"/><path fill="#a3b8c2" d="M2 6L7 10V15L2 11Z"/><path fill="#638da6" d="M7 10L23 4V9L7 15Z"/><path fill="#b9cdd5" d="M7 15L23 9V13L7 20Z"/>',
 footing:'<path fill="#aeb5b2" d="M1 15L12 10L23 15L12 21Z"/><path fill="#71878b" d="M1 15V18L12 23L23 18V15L12 21Z"/><path fill="#c3d3d3" d="M8 4L12 2L17 4V15L12 18L8 15Z"/><path stroke="#eff4f2" d="M12 2V18"/>',
 levels:'<path fill="#afc8d2" d="M2 16L13 11L22 15L11 20Z"/><path fill="#86aabd" d="M2 9L13 4L22 8L11 13Z"/><path stroke="#efcc80" stroke-dasharray="2 1" d="M1 4V22M1 8H6M1 15H6"/>',
 building:'<path fill="#d6dfdd" d="M2 8L12 2L23 8L12 14Z"/><path fill="#91adb7" d="M2 8L12 14V23L2 17Z"/><path fill="#63889f" d="M12 14L23 8V17L12 23Z"/><path stroke="#c9eef6" stroke-width=".8" d="M5 12V16M8 14V18M15 14V18M19 12V16"/>',
 properties:'<rect x="3" y="2" width="18" height="21" rx="2" fill="#8babc1"/><path stroke="#eaf5fc" d="M7 6H17M7 11H17M7 16H17"/><circle fill="#efd087" cx="10" cy="6" r="2"/><circle fill="#efd087" cx="15" cy="11" r="2"/><circle fill="#efd087" cx="9" cy="16" r="2"/>',
 audit:'<path fill="#b1c9d8" d="M3 2H15V21H3Z"/><path stroke="#f4f7f9" d="M6 6H12M6 10H12M6 14H10"/><circle fill="#d0a15c" cx="16" cy="15" r="5"/><path stroke="#fce0a3" stroke-width="2" d="M19 19L23 23"/>',
 check:'<path fill="#659e83" d="M12 2L21 5V13Q19 19 12 23Q5 19 3 13V5Z"/><path stroke="#d8f9df" stroke-width="2" d="M7 12L11 16L18 8"/>',
 tag:'<path fill="#c9a768" d="M2 3H13L23 13L13 23L2 12Z"/><circle fill="#343c47" cx="6" cy="7" r="2"/><path stroke="#fff1c9" d="M10 11L16 17M13 8L19 14"/>',
 cost:'<rect fill="#638a78" x="2" y="4" width="15" height="18" rx="1"/><path stroke="#d4f2dd" d="M5 7H14V11H5ZM5 14H7M10 14H12M5 18H7M10 18H12"/><circle fill="#e8bd6c" cx="18" cy="17" r="5"/><path stroke="#fff0b4" d="M18 14V20M16 16H20M16 18H20"/>',
 file:'<path fill="#adc2d2" d="M3 2H15L21 8V22H3Z"/><path fill="#e9f3f7" d="M15 2V8H21Z"/><path stroke="#77d7b4" stroke-width="2" d="M7 13H16M13 10L16 13L13 16"/><path stroke="#e5f1f4" d="M7 18H17"/>',
 materials:'<path fill="#d7bc91" d="M2 4H14V13H2Z"/><path fill="#8db9bc" d="M9 9H21V18H9Z"/><path fill="#a9acb0" d="M3 15H15V23H3Z"/>',
 section:'<path fill="#89acbb" d="M2 5L12 1L22 6V19L12 23L2 18Z"/><path fill="#d5d7cc" d="M12 1V23L2 18V5Z"/><path stroke="#8c9f9f" stroke-width=".8" d="M2 8L12 3M2 12L12 7M2 16L12 11M5 20L12 15"/><path stroke="#f1c273" stroke-dasharray="2 2" d="M12 1V23"/>'
});
function designPanel(is3D,isBIM=false){
 const el=make('aside','bl-mac-palette bl-design-palette');el.id=isBIM?(is3D?'blBim3D':'blBim2D'):(is3D?'blDesign3D':'blDesign2D');el.hidden=true;
 const active=isBIM?'bim':'design';el.setAttribute('aria-label',isBIM?'BIM':tr('Diseño arquitectónico','Architectural design'));
 const head=make('div','bl-mac-head');
 for(const [id,label] of [['draw','2D'],['model','3D'],['design','Design'],['bim','BIM']]){
  const b=btn(label,label,()=>setPref(id,true));b.setAttribute('aria-selected',String(id===active));head.append(b);
 }
 const close=btn('«',tr('Ocultar paleta','Hide palette'),()=>setPref(active,false));close.className='bl-mac-close';head.append(close);el.append(head);
 const search=make('input','bl-mac-search');search.type='search';search.placeholder=tr('Buscar objeto…','Find an object…');search.setAttribute('aria-label',search.placeholder);el.append(search);
 const sc=make('div','bl-mac-scroll');const foot=make('div','bl-mac-footer',isBIM?tr('Información y coordinación BIM','BIM information & coordination'):is3D?tr('Objetos arquitectónicos 3D','3D architectural objects'):tr('Objetos de arquitectura 2D','2D architectural objects'));
 const options=make('div','bl-design-options');
 const sel=(label,rows)=>{const l=make('label');l.append(make('span','',label));const a=make('select');for(const [v,t] of rows){const o=make('option','',t);o.value=v;a.append(o)}l.append(a);options.append(l);return a};
 const doorWidth=sel(tr('Puerta','Door'),[.6,.65,.7,.75,.8,.85,.9,.95,1,1.1,1.2].map(w=>[String(Math.round(w*100)).padStart(3,'0'),w.toFixed(2)+' m']));doorWidth.value='090';
 const side=sel(tr('Giro','Swing'),[['izquierda',tr('Izquierda','Left')],['derecha',tr('Derecha','Right')]]);
 const windowWidth=sel(tr('Ventana','Window'),[.6,.75,.9,1,1.2,1.5,1.8,2.1,2.4,3].map(w=>[String(Math.round(w*100)).padStart(3,'0'),w.toFixed(2)+' m']));windowWidth.value='120';
 const windowType=sel(tr('Marco','Frame'),[['simple',tr('Simple','Single')],['parteluz',tr('Parteluz','Mullion')]]);
 const voidWidth=sel(tr('Vano','Opening'),[.7,.8,.9,1,1.2,1.5,1.8,2.4,3].map(w=>[String(Math.round(w*100)).padStart(3,'0'),w.toFixed(2)+' m']));voidWidth.value='100';
 if(!is3D&&!isBIM)sc.append(options);
 const rows=isBIM?(is3D?bimRows3:bimRows2):(is3D?designRows3:designRows2);
 const grid=make('div','bl-mac-tools bl-design-tools');
 for(const [art,spanish,english,command] of rows){
  const label=tr(spanish,english),b=btn('',label+' · '+command,()=>{
   if(is3D){run('model',command);return}
   if(!command.startsWith('opening:')){run('draw','cmd:'+command);return}
   if(doc.getElementById('command')?.value.trim())return window.CAD2D_CORE?.toast(tr('Terminá el comando actual.','Finish the current command.'));
   const id=command==='opening:door'?'Puerta abatible '+doorWidth.value+' · '+side.value:command==='opening:void'?'Vano libre '+voidWidth.value:windowType.value==='parteluz'?'Ventana marco + parteluz '+windowWidth.value:'Ventana marco simple '+windowWidth.value;
   if(!window.CAD2D_INSERT_LIBRARY_BLOCK?.(id))window.CAD2D_CORE?.toast(tr('Tipo no disponible; elegí otra medida.','Type unavailable; choose another width.'));
  });b.dataset[isBIM?'bimCommand':'designCommand']=command;if(is3D&&modelRoot&&!source3d(command))b.disabled=true;b.append(macSvg(designArt[art]),make('span','',label));grid.append(b);
 }
 windowType.addEventListener('change',()=>{for(const o of windowWidth.options)o.disabled=windowType.value==='parteluz'&&!['120','150','180','210','240','300'].includes(o.value);if(windowWidth.selectedOptions[0]?.disabled)windowWidth.value='120'});
 search.addEventListener('keydown',e=>e.stopPropagation());search.addEventListener('input',()=>{const q=search.value.toLowerCase();for(const b of grid.children)b.hidden=!b.title.toLowerCase().includes(q)});
 sc.append(grid);el.append(sc,foot);return el;
}
/* Visual hierarchy only: all command rows remain bound to their original dispatcher. */
const macPrimary={
 Draw:['line','arc','circle','rect'],
 Hatch:['hatch','hatchedit','boundary'],
 Block:['block','insert','bedit','blockgallery'],
 Modify:['move','copy','rotate','trimscissor'],
 Text:['text','textstyle'],Dimension:['dimension','dimhorizontal'],Leader:['dimleader','qleader'],
 Table:['table','tablein','pastetable'],View:['select','pan','zoom','zoomextents'],
 Solids:['box','extrude','union','subtract'],
 'Profiles & surfaces':['loft','sweep','3dface','thicken'],
 'UCS / XYZ':['ucs world','ucs x','ucs 3point'],
 'Mesh exchange':['open','stl','obj','ply'],
 'Solid editing':['union','subtract','intersect','shell'],
 'Architecture & BIM':['wall','door','window','opening'],
 'BIM architecture':['wall','door','window','opening']
};
function macLayoutRows(items,group,mode){
 const ids=mode==='model'&&group==='Draw'?['arc','circle','rectang','3dface']:mode==='model'&&group==='Modify'?['3dmove','3drotate','move','mirror3d']:mode==='model'&&group==='View'?['iso','3dorbit','top','front']:macPrimary[group]||[];
 const ordered=items.map((row,index)=>({row,index,rank:ids.indexOf(row[0].replace(/^cmd:/,'').toLowerCase())}));
 return ordered.sort((a,b)=>(a.rank<0?1000+a.index:a.rank)-(b.rank<0?1000+b.index:b.rank));
}
function macFamily(group){return group==='Solids'||group==='Solid editing'?'solids':group==='Profiles & surfaces'?'surface':group==='Mesh exchange'?'mesh':'drawing'}
function macGroupDensity(group,summary){
 const gear=btn('⚙',tr('Cambiar tamaño de iconos del grupo','Toggle group icon size'),()=>{
  const compact=group.dataset.compact!=='true';group.dataset.compact=String(compact);gear.setAttribute('aria-pressed',String(compact));
 });
 gear.className='bl-mac-density';gear.setAttribute('aria-pressed','false');
 gear.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});summary.append(gear);
}
function panel(mode,groups){
 const el=make('aside','bl-mac-palette');el.id=mode==='draw'?'blMacDrawPalette':mode==='draw3d'?'blMacDrawPalette3D':'blMacModelPalette';const flat=mode!=='model';el.hidden=true;el.setAttribute('aria-label',tr('Paleta de herramientas '+(flat?'2D':'3D'),flat?'2D tool palette':'3D tool palette'));
 const head=make('div','bl-mac-head');head.setAttribute('role','tablist');
 for(const [type,s,e,fn] of [['draw','Dibujo','Drawing',openDraw],['model','Modelado','Modeling',openModel],['design','Diseño','Design',()=>setPref('design',true)],['bim','BIM','BIM',()=>setPref('bim',true)]]){
  const b=btn(tr(s,e),tr(s,e),fn);b.setAttribute('role','tab');b.setAttribute('aria-selected',String(type==='draw'?flat:mode===type));head.append(b);
 }
 const close=btn('«',tr('Ocultar paleta','Hide palette'),()=>setPref(mode,false));close.className='bl-mac-close';head.append(close);el.append(head);
 const search=make('input','bl-mac-search');search.type='search';search.placeholder=tr('Buscar herramienta…','Find a tool…');search.setAttribute('aria-label',search.placeholder);el.append(search);
 const sc=make('div','bl-mac-scroll'),footer=make('div','bl-mac-footer',tr('Elegí una herramienta','Choose a tool'));
 for(const [s,e,tone,items] of groups){
  const group=make('details','bl-mac-group');group.open=groups.indexOf(groups.find(g=>g[0]===s))<8;group.dataset.family=macFamily(e);const summary=make('summary','',tr(s,e));macGroupDensity(group,summary);group.append(summary);
  const grid=make('div','bl-mac-tools bl-mac-hierarchy');
  for(const {row:[id,spanish,english,glyph],rank} of macLayoutRows(items,e,mode)){
   const away=mode==='draw3d'&&!draw3[id],label=tr(spanish,english)+(away?tr(' (se abre en el dibujo 2D)',' (opens in the 2D drawing)'):''),b=btn('',label+' · '+id.replace(/^cmd:/,''),()=>run(mode,id));if(away)b.dataset.away='';b.dataset.tone=tone;b.dataset.blMacCommand=id;b.dataset.size=rank>=0?'primary':'secondary';
   const svg=getIcon(mode==='draw3d'?'draw':mode,id,glyph);
   b.append(svg||macVector(id,glyph,mode));
   if(mode==='model'&&modelRoot&&!source3d(id))b.disabled=true;
   const show=()=>footer.textContent=label+' · '+id;b.addEventListener('pointerenter',show);b.addEventListener('focus',show);grid.append(b);
  }
  group.append(grid);sc.append(group);
 }
 search.addEventListener('keydown',e=>e.stopPropagation());search.addEventListener('input',()=>{const q=search.value.trim().toLowerCase();for(const group of sc.querySelectorAll('details')){let any=false;for(const b of group.querySelectorAll('.bl-mac-tools button')){const show=!q||b.title.toLowerCase().includes(q);b.hidden=!show;any||=show}group.hidden=!any;if(q&&any)group.open=true}});
 el.append(sc,footer);return el;
}
function sync(){
 const in3D=!!modelRoot&&!modelRoot.hidden;
 if(draw3Panel)draw3Panel.hidden=!prefs.draw||!in3D;
 if(drawPanel){drawPanel.hidden=!prefs.draw||in3D;app.classList.toggle('bl-mac2d-open',(prefs.draw||prefs.model||prefs.design||prefs.bim)&&!in3D)}
 if(design2D)design2D.hidden=!prefs.design||in3D;
 if(design3D)design3D.hidden=!prefs.design||!in3D;
 if(bim2D)bim2D.hidden=!prefs.bim||in3D;
 if(bim3D)bim3D.hidden=!prefs.bim||!in3D;
 for(const b of [bimTab,bimLaunch])if(b)b.setAttribute('aria-pressed',String(prefs.bim));
 for(const b of [designTab,designLaunch])if(b)b.setAttribute('aria-pressed',String(prefs.design));
 if(previewPanel)previewPanel.hidden=!prefs.model||in3D;
 if(modelPanel)modelPanel.hidden=!prefs.model||!in3D;
 if(drawLaunch)drawLaunch.setAttribute('aria-pressed',String(prefs.draw));
 if(modelLaunch)modelLaunch.setAttribute('aria-pressed',String(prefs.model));
 if(visibleLaunch){visibleLaunch.setAttribute('aria-pressed',String(prefs.draw));visibleLaunch.setAttribute('aria-expanded',String(prefs.draw&&!in3D))}
 if(modelTab){modelTab.setAttribute('aria-pressed',String(prefs.model));modelTab.setAttribute('aria-expanded',String(prefs.model))}
 if(drawCheck)drawCheck.checked=prefs.draw;
 if(modelCheck)modelCheck.checked=prefs.model;
}
drawPanel=panel('draw',drawGroups);workspace.insertBefore(drawPanel,canvas);
design2D=designPanel(false);workspace.insertBefore(design2D,canvas);
bim2D=designPanel(false,true);workspace.insertBefore(bim2D,canvas);
previewPanel=panel('model',modelGroups);previewPanel.id='blMacModelPreview';workspace.insertBefore(previewPanel,canvas);
const controls=doc.querySelector('.cad-workspace-controls');
if(controls){
 drawLaunch=btn(tr('Paletas','Palettes'),tr('Mostrar/ocultar paleta izquierda de dibujo 2D','Show/hide left 2D drawing palette'),()=>setPref('draw',!prefs.draw));drawLaunch.className='btn slim bl-mac-launch';controls.insertBefore(drawLaunch,doc.getElementById('cadWorkspaceButton'));
}
const menu=doc.getElementById('cadWorkspaceMenu');
if(menu){
 const options=make('div','bl-mac-options');
 options.append(make('div','cad-workspace-section',tr('Paletas opcionales a la izquierda','Optional left tool palettes')));
 for(const [mode,s,e] of [['draw','Dibujo 2D','2D drawing'],['model','Modelado 3D','3D modeling']]){
  const l=make('label','cad-toggle-row'),ch=make('input');ch.type='checkbox';ch.checked=prefs[mode];ch.addEventListener('change',()=>setPref(mode,ch.checked));
  l.append(ch,doc.createTextNode(tr(s,e)));options.append(l);if(mode==='draw')drawCheck=ch;else modelCheck=ch;
 }
 menu.append(options);
 const note=menu.querySelector('.cad-layout-lock-note');if(note)note.textContent=tr('Paletas originales a la derecha; herramientas 2D/3D izquierdas opcionales.','Original palettes stay on the right; optional 2D/3D tools on the left.');
}
function mountModel(){
 const root=doc.getElementById('cad3dLab');if(!root||root===modelRoot)return;
 const body=root.querySelector('.body'),head=root.querySelector('.head');if(!body||!head)return;
 modelRoot=root;complete3DGroups();modelPanel=panel('model',modelGroups);body.prepend(modelPanel);draw3Panel=panel('draw3d',drawGroups);body.prepend(draw3Panel);design3D=designPanel(true);body.prepend(design3D);bim3D=designPanel(true,true);body.prepend(bim3D);
 const next=panel('model',modelGroups);next.id='blMacModelPreview';previewPanel.replaceWith(next);previewPanel=next;
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
 modelLaunch=btn(tr('Paleta 3D','3D palette'),tr('Mostrar/ocultar paleta izquierda de modelado 3D','Show/hide left 3D modeling palette'),()=>setPref('model',!prefs.model));modelLaunch.className='btn bl-mac-launch';
 head.insertBefore(modelLaunch,head.querySelector('[data-max]'));designLaunch=btn('Design',tr('Paleta de diseño arquitectónico','Architectural design palette'),()=>setPref('design',!prefs.design));designLaunch.className='btn bl-mac-launch';head.insertBefore(designLaunch,head.querySelector('[data-max]'));bimLaunch=btn('BIM',tr('Paleta BIM','BIM palette'),()=>setPref('bim',!prefs.bim));bimLaunch.className='btn bl-mac-launch';head.insertBefore(bimLaunch,head.querySelector('[data-max]'));sync();resize();
}
const modelObserver=new MutationObserver(mountModel);
modelObserver.observe(app,{childList:true});
modelObserver.observe(doc.body,{childList:true});
mountModel();
/* BLACKLINE_MAC_PALETTE_LAUNCH_V3 · prominent fixed entry, independent of ribbon tabs. */
const tabbar=doc.getElementById('tabs');
if(tabbar){
 const launch=(mode,label)=>{const b=btn(label,tr('Mostrar / ocultar herramientas ','Show / hide tools ')+label,()=>{
 if(app.classList.contains('cad-simple-drawing')||app.classList.contains('cad-focus'))window.CAD2D_SIMPLE_WORKSPACE?.openProfessional();
 setPref(mode,!prefs[mode]);
 });b.className='btn slim bl-mac-launch';b.setAttribute('aria-expanded','false');return b};
 visibleLaunch=launch('draw','2D');visibleLaunch.id='blMacPaletteToggle';visibleLaunch.setAttribute('aria-controls','blMacDrawPalette');
 modelTab=launch('model','3D');modelTab.id='blMacModelToggle';modelTab.setAttribute('aria-controls','blMacModelPreview');
 const anchor=tabbar.querySelector('[data-tab="architecture"],[data-tab="arch"]')||Array.from(tabbar.children).find(b=>/^(Architecture|Arquitectura)$/i.test(b.textContent.trim()))||tabbar.querySelector('[data-tab="home"]');
 designTab=launch('design','Design');designTab.id='blDesignToggle';designTab.setAttribute('aria-controls','blDesign2D');
 bimTab=launch('bim','BIM');bimTab.id='blBimToggle';bimTab.setAttribute('aria-controls','blBim2D');
 if(anchor)anchor.after(visibleLaunch,modelTab,designTab,bimTab);else tabbar.prepend(visibleLaunch,modelTab,designTab,bimTab);
}
const direct=new URLSearchParams(location.search).get('palette');
if(direct==='draw'||direct==='2d'){setPref('draw',true)}
else if(direct==='model'||direct==='3d'){setPref('model',true)}
else if(direct==='design'){setPref('design',true)}
else if(direct==='bim'){setPref('bim',true)}
sync();resize();
window.BlacklineMacPalettes=Object.freeze({tool:id=>{if(drawGroups.some(g=>g[3].some(q=>q[0]===id)))run('draw',id)},show2D:()=>setPref('draw',true),hide2D:()=>setPref('draw',false),show3D:openModel,hide3D:()=>setPref('model',false),showDesign:()=>setPref('design',true),hideDesign:()=>setPref('design',false),showBIM:()=>setPref('bim',true),hideBIM:()=>setPref('bim',false),get preferences(){return {...prefs}}});
})();
