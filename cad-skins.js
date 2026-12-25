/* CAD2D3D BIM — "Interfaz" menu: interchangeable interface skins.
   The default interface (Clásica) stays exactly as it is and is what every new user sees.
   A skin only sets .app[data-bl-skin] (styles in cad-skins.css); no command, tool, geometry,
   canvas colour or palette position is changed, and the single right-hand palette column is kept.
   One exception, asked for by the owner: Cápsulas and Axonométrico also show the sheet in their own paper
   colours. They are never stored and the person's own colours come back when leaving them.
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
  ['pop','Pop','Pop','#26d4ec','#ffd23f','#ff3d9a','#111111'],
 ['capsulas','Capsules','Cápsulas','#ffffff','#f9c62f','#dd0b2c','#2557d6'],
 ['axon','Axonometric','Axonométrico','#ebe9e6','#f5f3f1','#ff5348','#111111'],
 ['blueprint','Blueprint','Cianotipia','#0b3160','#11427a','#ffffff','#9fbde0'],
 ['drafting','Drafting table','Tablero','#e3d9c3','#f4eee0','#b8322a','#2a2722'],
 ['concrete','Concrete','Hormigón','#38393c','#3d3e42','#ff7a1a','#a3a19b'],
 ['bauhaus','Bauhaus','Bauhaus','#efeadb','#efeadb','#d62828','#1d4e9e'],
 ['terminal','Terminal','Terminal','#060a06','#071007','#4dff6a','#2e9e42'],
 ['contrast','High contrast','Alto contraste','#000000','#000000','#ffd400','#ffffff']
 ];
 const valid=new Set(SKINS.map(s=>s[0]));
 const es=()=>{const v=document.querySelector('.brandbar select')?.value||'';return v?/^es/i.test(v):/^es/i.test(document.documentElement.lang||'')};

 function read(){try{const v=localStorage.getItem(KEY)||'';return valid.has(v)?v:''}catch(e){return ''}}
 // Sheet colours of Cápsulas and Axonométrico: paper, grid, axes, cursor, selection. Shown, never stored.
 const FIELDS=['modelBgColor','modelGridColor','modelAxesColor','cursorColor','selectionColor'],PAPERS={axon:['#ebe9e6','#f2c8c3','#d9625a','#d13a2f','#e0392d'],capsulas:['#ffffff','#e9dfda','#b9aca6','#dd0b2c','#2557d6']};
 let own=null;
 function sheet(values){
  let kept=null,ok=false;try{kept=localStorage.getItem('cad2d-display-colors');ok=true}catch(e){}
  FIELDS.forEach((f,i)=>{const el=document.getElementById(f);if(el&&values[i]){el.value=values[i];el.dispatchEvent(new Event('input',{bubbles:true}))}});
  if(ok)try{if(kept===null)localStorage.removeItem('cad2d-display-colors');else localStorage.setItem('cad2d-display-colors',kept)}catch(e){}
 }
 function paperFor(id){
  const now=FIELDS.map(f=>document.getElementById(f)?.value||''),mine=Object.values(PAPERS).some(p=>p[0]===now[0]);
  if(PAPERS[id]){if(!own)own=now;sheet(PAPERS[id])}
  else if(own){const back=own;own=null;if(mine)sheet(back)}
 }
 function apply(id,save){
  if(id)app.dataset.blSkin=id;else delete app.dataset.blSkin;
  paperFor(id);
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
  '.app nav.bl-icon-rail>button.bl-skin-extra{display:none!important}'+
  '#cadSkinPanel{position:fixed;z-index:2147482000;width:440px;max-height:calc(100vh - 70px);overflow-y:auto;scrollbar-width:none;padding:14px;border-radius:16px;background:#3c3f44;border:1px solid #5b6068;box-shadow:0 18px 48px #000a;color:#eef1f4;font:13px/1.4 system-ui,-apple-system,Segoe UI,Arial,sans-serif}'+
  '#cadSkinPanel strong{display:block;font-size:14px;margin:0 0 2px}#cadSkinPanel p{margin:0 0 10px;color:#c3c8ce;font-size:12px}'+
  '#cadSkinPanel .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#cadSkinPanel::-webkit-scrollbar{display:none}'+
  '#cadSkinPanel button[data-skin]{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:6px;padding:7px;border-radius:12px;background:#2b2e33;border:2px solid #555b63}'+
  '#cadSkinPanel button[data-skin]:hover{border-color:#8f97a1}#cadSkinPanel button[data-skin][aria-pressed=true]{border-color:#7ed3e6;box-shadow:0 0 0 2px #7ed3e655}'+
  '#cadSkinPanel button[data-skin]:focus-visible{outline:2px solid #7ed3e6;outline-offset:2px}'+
  '#cadSkinPanel .mini{position:relative;height:46px;border-radius:7px;overflow:hidden;background:#262a30}'+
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
  panel.style.left=Math.round(Math.max(8,Math.min(innerWidth-448,r.right-440)))+'px';
 }
 function open(){render();panel.hidden=false;place();btn.setAttribute('aria-expanded','true');panel.querySelector('button[aria-pressed=true]')?.focus()}
 function close(){if(panel.hidden)return;panel.hidden=true;btn.setAttribute('aria-expanded','false')}
 btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();panel.hidden?open():close()});
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&e.target!==btn&&!btn.contains(e.target))close()},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){close();btn.focus()}});
 window.addEventListener('resize',()=>{if(!panel.hidden)place()});


 // Extra tools for the left toolbar, shown only inside a skin (the default toolbar is unchanged).
 // Each one runs the existing ribbon command; no tool is duplicated or reimplemented.
 (function addSkinTools(){
  const rail=document.querySelector('nav.bl-icon-rail');if(!rail||rail.querySelector('.bl-skin-extra'))return;
  const I={
   polygon:'<path d="M12 3 20.5 9.2 17.3 19.5H6.7L3.5 9.2Z"/>',
   hatch:'<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 12 12 4M4 20 20 4M12 20l8-8"/>',
   text:'<path d="M4 5h16M12 5v15M8 20h8"/>',
   drSpline:'<path d="M3 17c3-9 6-9 9-3s6 6 9-5"/>',
   offset:'<path d="M4 19 16 7M9 20 21 8M4 7h10"/>',
   extend:'<path d="M4 12h12M13 8l4 4-4 4M20 4v16"/>',
   fillet:'<path d="M4 20V12A8 8 0 0 1 12 4h8"/>',
   chamfer:'<path d="M4 20v-9l7-7h9"/>',
   mirror:'<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7 4 17h5ZM15 7l5 10h-5Z"/>',
   scale:'<rect x="3" y="11" width="10" height="10" rx="1"/><path d="M13 11 21 3M15 3h6v6"/>',
   stretch:'<path d="M3 8h8v8H3zM11 12h10M18 9l3 3-3 3"/>',
   array:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
   explode:'<path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>',
   erase:'<path d="m4 14 10-10 7 7-10 10H8zM8 21h13"/>',
   distance:'<path d="M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2"/>',
   area:'<path d="M4 4h16v16H4z"/><path d="M8 16l8-8M8 12l4-4M12 16l4-4" opacity=".7"/>'
  };
  // [key, ES, EN, tab, insert after rail command]
  const T=[
   ['polygon','Polígono','Polygon','draw','ellipse'],['hatch','Sombreado','Hatch','draw','polygon'],
   ['text','Texto','Text','home','hatch'],['drSpline','Spline','Spline','draw','text'],
   ['offset','Desfase','Offset','modify','rotate'],['extend','Alargar','Extend','modify','offset'],
   ['fillet','Empalme','Fillet','modify','extend'],['chamfer','Chaflán','Chamfer','modify','fillet'],
   ['mirror','Simetría','Mirror','modify','chamfer'],['scale','Escala','Scale','modify','mirror'],
   ['stretch','Estirar','Stretch','modify','scale'],['array','Matriz','Array','modify','stretch'],
   ['explode','Descomponer','Explode','modify','array'],['erase','Borrar','Erase','modify','explode'],
   ['distance','Medir','Measure','home','dimension'],['area','Área','Area','draw','distance']
  ];
  const run=(key,tab)=>{
   let tool=document.querySelector('#ribbon [data-tool="'+key+'"]');
   if(tool){tool.click();return;}
   const nav=document.querySelector('#tabs .tab[data-tab="'+tab+'"]');if(!nav)return;
   nav.click();requestAnimationFrame(()=>{tool=document.querySelector('#ribbon [data-tool="'+key+'"]');if(tool)tool.click();});
  };
  for(const [key,esT,enT,tab,after] of T){
   const b=document.createElement('button');b.type='button';b.className='bl-skin-extra';b.dataset.blCommand=key;
   b.dataset.titleEs=esT;b.dataset.titleEn=enT;b.title=es()?esT:enT;b.setAttribute('aria-label',b.title);
   b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+I[key]+'</svg>';
   b.addEventListener('click',()=>run(key,tab));
   const ref=rail.querySelector('[data-bl-command="'+after+'"]');
   if(ref)ref.after(b);else rail.append(b);
  }
 })();
 document.querySelector('.brandbar select')?.addEventListener('change',()=>setTimeout(()=>{render();document.querySelectorAll('nav.bl-icon-rail .bl-skin-extra').forEach(b=>{b.title=es()?b.dataset.titleEs:b.dataset.titleEn;b.setAttribute('aria-label',b.title)})},60));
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
