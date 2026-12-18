/* CAD2D3D BIM — "Interfaz" menu: interchangeable interface skins.
   The default interface (Clásica) stays exactly as it is and is what every new user sees.
   A skin only sets .app[data-bl-skin] (styles in cad-skins.css); no command, tool, geometry,
   canvas colour or palette position is changed, and the single right-hand palette column is kept.
   The choice is saved per browser in localStorage ('cad2d-ui-skin'). */
(function initInterfaceSkins(){
 'use strict';
 const KEY='cad2d-ui-skin';
 const app=document.querySelector('.app');
 const host=document.getElementById('cadAppearanceControls');
 if(!app||!host||document.getElementById('cadSkinBtn'))return;
 // [id, English, Spanish, preview colours: bar, panel, accent, second accent]
 const SKINS=[
  ['','Classic','Clásica','#141a22','#1b232c','#8bc7de','#d3b47a'],
  ['pro','Pro dark','Pro oscuro','#25292e','#2d3238','#3fc6dc','#f0c56d'],
  ['minimal','Minimal','Minimal','#1b1d21','#202329','#e3a43a','#8a929b'],
  ['neon','Neon','Neón','#1c1f25','#1a1e25','#33e0ff','#ff3cac'],
  ['pop','Pop','Pop','#26d4ec','#ffd23f','#ff3d9a','#111111']
 ];
 const valid=new Set(SKINS.map(s=>s[0]));
 const es=()=>/^es/i.test(document.documentElement.lang||'')||/^es/i.test(document.querySelector('.brandbar select')?.value||'');

 function read(){try{const v=localStorage.getItem(KEY)||'';return valid.has(v)?v:''}catch(e){return ''}}
 function apply(id,save){
  if(id)app.dataset.blSkin=id;else delete app.dataset.blSkin;
  if(save)try{if(id)localStorage.setItem(KEY,id);else localStorage.removeItem(KEY)}catch(e){}
  panel.querySelectorAll('button[data-skin]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.skin===id)));
  window.dispatchEvent(new Event('resize'));
 }

 // Button, placed just before Background and styled like it.
 const btn=document.createElement('button');
 btn.type='button';btn.id='cadSkinBtn';btn.className='btn slim';
 btn.setAttribute('aria-haspopup','dialog');btn.setAttribute('aria-expanded','false');
 btn.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/></svg><span></span>';
 const bg=document.getElementById('cadLexiconBackgroundBtn');
 if(bg)host.insertBefore(btn,bg);else host.append(btn);

 const panel=document.createElement('div');
 panel.id='cadSkinPanel';panel.setAttribute('role','dialog');panel.hidden=true;
 const style=document.createElement('style');
 style.textContent=
  '#cadSkinPanel{position:fixed;z-index:2147482000;width:320px;padding:14px;border-radius:16px;background:#3c3f44;border:1px solid #5b6068;box-shadow:0 18px 48px #000a;color:#eef1f4;font:13px/1.4 system-ui,-apple-system,Segoe UI,Arial,sans-serif}'+
  '#cadSkinPanel strong{display:block;font-size:14px;margin:0 0 2px}#cadSkinPanel p{margin:0 0 10px;color:#c3c8ce;font-size:12px}'+
  '#cadSkinPanel .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}'+
  '#cadSkinPanel button[data-skin]{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:6px;padding:7px;border-radius:12px;background:#2b2e33;border:2px solid #555b63}'+
  '#cadSkinPanel button[data-skin]:hover{border-color:#8f97a1}#cadSkinPanel button[data-skin][aria-pressed=true]{border-color:#7ed3e6;box-shadow:0 0 0 2px #7ed3e655}'+
  '#cadSkinPanel button[data-skin]:focus-visible{outline:2px solid #7ed3e6;outline-offset:2px}'+
  '#cadSkinPanel .mini{position:relative;height:54px;border-radius:7px;overflow:hidden;background:#262a30}'+
  '#cadSkinPanel .mini i{position:absolute;display:block}'+
  '#cadSkinPanel .mini .b{left:0;right:0;top:0;height:10px}#cadSkinPanel .mini .r{left:5px;top:15px;width:15px;bottom:6px;border-radius:4px}'+
  '#cadSkinPanel .mini .c{left:26px;right:5px;bottom:6px;height:8px;border-radius:3px}#cadSkinPanel .mini .x{left:52%;top:18px;width:1px;height:18px}#cadSkinPanel .mini .y{left:calc(52% - 9px);top:27px;width:18px;height:1px}'+
  '.app .brandbar #cadAppearanceControls #cadSkinBtn.btn.slim{display:inline-flex!important;align-items:center!important;gap:6px!important;white-space:nowrap!important;flex-direction:row!important}.app .brandbar #cadAppearanceControls #cadSkinBtn.btn.slim svg{flex:0 0 auto}'+
  '@media (max-width:1499px){.app .brandbar #cadAppearanceControls #cadSkinBtn.btn.slim>span{display:none!important}.app .brandbar #cadAppearanceControls #cadSkinBtn.btn.slim{width:36px!important;min-width:36px!important;padding:0!important;justify-content:center!important}}'+
  '@media (max-width:1359px){.app .brandbar #cadAppearanceControls #cadSkinBtn.btn.slim{display:none!important}}'+
  '#cadSkinFromBg{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:space-between;width:100%;margin:0 0 10px;padding:8px 10px;border-radius:10px;background:#2b2e33;border:1px solid #5b6068;color:#eef1f4;font:600 13px system-ui,sans-serif}#cadSkinFromBg:hover{border-color:#8f97a1}'+
  '#cadSkinPanel .name{font-size:12.5px;font-weight:600}#cadSkinPanel .def{font-weight:400;color:#aeb4bb;font-size:11px}';
 document.head.append(style);

 function render(){
  const ES=es();
  btn.querySelector('span').textContent=ES?'Interfaz':'Interface';
  btn.title=ES?'Elegir la interfaz del programa':'Choose the program interface';
  btn.setAttribute('aria-label',btn.title);
  panel.setAttribute('aria-label',btn.title);
  panel.innerHTML='<strong>'+(ES?'Interfaz':'Interface')+'</strong><p>'+(ES?'Cambia el aspecto de barras, paletas y línea de comandos. Las herramientas y el dibujo no cambian.':'Changes how bars, palettes and the command line look. Tools and drawing stay the same.')+'</p><div class="grid"></div>';
  const grid=panel.querySelector('.grid');
  for(const [id,en,esName,bar,pnl,acc,acc2] of SKINS){
   const b=document.createElement('button');b.type='button';b.dataset.skin=id;
   const label=ES?esName:en;b.setAttribute('aria-label',label);
   const border=id==='pop'?'border:1.5px solid #111;':id==='neon'?'box-shadow:0 0 6px '+acc+';':'';
   b.innerHTML='<span class="mini"><i class="b" style="background:'+bar+'"></i><i class="r" style="background:'+pnl+';'+border+'"></i><i class="c" style="background:'+(id==='pop'?'#1e2a3a':pnl)+';'+(id==='neon'?'box-shadow:0 0 5px '+acc2+';':'')+'"></i><i class="x" style="background:'+acc+'"></i><i class="y" style="background:'+acc2+'"></i></span>'+
    '<span class="name">'+label+(id?'':' <span class="def">'+(ES?'· por defecto':'· default')+'</span>')+'</span>';
   b.addEventListener('click',()=>apply(id,true));
   grid.append(b);
  }
  panel.querySelectorAll('button[data-skin]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.skin===(app.dataset.blSkin||''))));
 }
 document.body.append(panel);

 let anchor=btn;
 function place(){
  const vis=btn.getBoundingClientRect().width>0;
  const r=(vis?btn:(document.getElementById('cadLexiconBackgroundBtn')||btn)).getBoundingClientRect();
  panel.style.top=Math.round(r.bottom+8)+'px';
  panel.style.left=Math.round(Math.max(8,Math.min(innerWidth-328,r.right-320)))+'px';
 }
 function open(){render();panel.hidden=false;place();btn.setAttribute('aria-expanded','true');panel.querySelector('button[aria-pressed=true]')?.focus()}
 function close(){if(panel.hidden)return;panel.hidden=true;btn.setAttribute('aria-expanded','false')}
 btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();panel.hidden?open():close()});
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&e.target!==btn&&!btn.contains(e.target))close()},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){close();btn.focus()}});
 window.addEventListener('resize',()=>{if(!panel.hidden)place()});

 document.querySelector('.brandbar select')?.addEventListener('change',()=>setTimeout(render,60));
 // Same menu from inside the Background panel (always reachable, also on narrow screens).
 const bgPanel=document.getElementById('cadLexiconBackgroundPalette');
 if(bgPanel&&!document.getElementById('cadSkinFromBg')){
  const entry=document.createElement('button');entry.type='button';entry.id='cadSkinFromBg';
  const label=()=>{entry.innerHTML='<span>'+(es()?'Interfaz del programa':'Program interface')+'</span><span aria-hidden="true">›</span>'};label();
  entry.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();document.getElementById('cadLexiconBackgroundBtn')?.click();label();setTimeout(open,30)});
  bgPanel.prepend(entry);
 }
 render();
 apply(read(),false);
 window.CAD2D_UI_SKINS={list:()=>SKINS.map(s=>s[0]||'classic'),get:()=>app.dataset.blSkin||'classic',set:id=>apply(id==='classic'?'':(valid.has(id)?id:''),true)};
})();
