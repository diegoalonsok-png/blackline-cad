/* Barra rápida flotante y horizontal (estilo paleta compacta): zoom +, zoom −, zoom extensión,
   texto, cotas, PDF, bloques y sombreado. Se arrastra por toda la ventana; la posición se recuerda. */
(function(){
 'use strict';
 const CORE=window.CAD2D_CORE;if(!CORE||document.getElementById('cadQuickBar'))return;
 const wrap=document.getElementById('canvasWrap');if(!wrap)return;
 const run=cmd=>()=>CORE.command(cmd);
 const click=id=>()=>document.getElementById(id)?.click();
 const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
 // Bilingual, on-demand explanations. Never sends drawing data to a voice service.
 const voiceLessons=Object.freeze({
  LINE:['Draw straight segments. Select the starting point, then the next point. Press Escape to finish.','Dibuja segmentos rectos. Seleccioná el punto inicial y después el siguiente. Presioná Escape para terminar.'],
  PLINE:['Draw connected segments as one polyline. Choose successive vertices. Use Close to close the outline.','Dibuja segmentos unidos como una polilínea. Indicá los vértices sucesivos. Usá Cerrar para cerrar el perímetro.'],
  WALL:['Start a wall by choosing its first point and direction. Set thickness and justification using the available wall options.','Iniciá un muro indicando el primer punto y la dirección. Ajustá el espesor y la justificación con las opciones del muro.'],
  OFFSET:['Create a parallel or concentric copy. Set the offset distance, choose an object and the side.','Creá una copia paralela o concéntrica. Indicá la distancia, elegí el objeto y el lado.'],
  TRIM:['Remove unwanted portions of objects. Choose the trimming operation and select the portion to remove.','Eliminá los tramos sobrantes. Activá el recorte y seleccioná la porción que querés quitar.'],
  HATCH:['Apply a pattern or fill to a closed boundary. Select the region and review the pattern, scale and angle.','Aplicá un patrón o relleno a un contorno cerrado. Elegí la región y revisá el patrón, la escala y el ángulo.'],
  DIM:['Create a dimension. Select the points or object to measure, then position the dimension line.','Creá una cota. Seleccioná los puntos o el objeto que querés medir y ubicá la línea de cota.'],
  TEXT:['Insert a text annotation. Choose its position, enter the text and review its size and orientation.','Insertá una anotación. Elegí su posición, escribí el texto y revisá su tamaño y orientación.'],
  BLOCKS:['Open the block library, choose a symbol and specify its insertion point. Review dimensions and rotation when available.','Abrí la biblioteca de bloques, elegí un símbolo e indicá su punto de inserción. Revisá dimensiones y giro cuando estén disponibles.'],
  EXTRUDE:['In the 3D workspace, select a suitable closed profile and specify its extrusion height. Check the resulting solid.','En el espacio 3D, seleccioná un perfil cerrado adecuado e indicá la altura de extrusión. Revisá el sólido obtenido.'],
  SUBTRACT:['In the 3D workspace, select the solid to keep and the cutting solid. Review the preview before confirming subtraction.','En el espacio 3D, seleccioná el sólido que querés conservar y el sólido de corte. Revisá la vista previa antes de confirmar la sustracción.'],
  SELECT:['Use selection to choose existing objects before editing. Click an object or drag a selection window.','Usá Seleccionar para elegir objetos existentes antes de editarlos. Hacé clic en un objeto o arrastrá una ventana de selección.'],
  RECTANG:['Choose two opposite corners to draw a rectangle. Check the resulting dimensions.','Elegí dos esquinas opuestas para dibujar un rectángulo. Comprobá las dimensiones resultantes.'],
  CIRCLE:['Specify the centre and then the radius of the circle.','Indicá el centro y después el radio del círculo.'],
  MOVE:['Select the objects to move, specify a base point and then the destination.','Seleccioná los objetos a mover, indicá un punto base y después el destino.'],
  COPY:['Select the objects to duplicate and specify the base and destination points.','Seleccioná los objetos a duplicar e indicá el punto base y el destino.'],
  ROTATE:['Select the objects, choose the rotation centre and enter or indicate the angle.','Seleccioná los objetos, elegí el centro de giro e ingresá o indicá el ángulo.'],
  MIRROR:['Select objects and specify two points on the mirror axis. Review whether to keep the originals.','Seleccioná los objetos e indicá dos puntos del eje de simetría. Revisá si se conservan los originales.'],
  SCALE:['Select objects and a base point, then specify a scale factor. A factor of two doubles the dimensions.','Seleccioná objetos y un punto base; después indicá un factor de escala. Un factor de dos duplica las dimensiones.'],
  ERASE:['Select the objects to remove and confirm the operation if prompted. Use Undo if necessary.','Seleccioná los objetos a eliminar y confirmá si se solicita. Usá Deshacer si es necesario.'],
  FILLET:['Set the desired rounding radius and select the two compatible objects. Check the junction.','Indicá el radio de redondeo y seleccioná los dos objetos compatibles. Revisá la unión.'],
  UNDO:['Undo the latest drawing edit. Check the result before continuing.','Deshacé la última edición del dibujo. Comprobá el resultado antes de continuar.'],
  REDO:['Restore an edit that was undone, when the history permits it.','Recuperá una edición deshecha cuando el historial lo permita.'],
  ZOOMEXTENTS:['Fit the drawing geometry into the available viewport without changing its real dimensions.','Ajustá la geometría del dibujo al espacio visible sin cambiar sus dimensiones reales.'],
  AUDIT:['Inspect the drawing for invalid geometry and missing references. Review the report before accepting repairs.','Revisá la geometría inválida y las referencias faltantes. Leé el informe antes de aceptar reparaciones.'],
  SIMPLE:['Switch between the full workspace and the minimal floating toolbar with Control zero or Command zero on Mac.','Alterná entre el entorno completo y la barra flotante mínima con Control cero o Comando cero en Mac.'],
  ARQASSIST:['Open ArqAssist and describe the room, dimensions or block you need. Review the proposal before inserting it.','Abrí ArqAssist y describí el ambiente, las dimensiones o el bloque que necesitás. Revisá la propuesta antes de insertarla.']
 });
 function localGuideVoice(voices,lang){
  const code=lang.toLowerCase().split('-')[0];
  return voices.find(v=>v.localService===true&&v.lang?.toLowerCase()===lang.toLowerCase())||voices.find(v=>v.localService===true&&v.lang?.toLowerCase().split('-')[0]===code)||null;
 }
 let guideDialog=null,guideUtterance=null;
 function openVoiceGuide(){
  if(!guideDialog){
   const dlg=document.createElement('dialog');dlg.id='cadVoiceGuide';dlg.setAttribute('aria-label','Blackline Voice Guide');
   dlg.style.cssText='width:min(440px,calc(100vw - 32px));padding:16px;border:1px solid #7c838a;border-radius:12px;background:#202326;color:#f2f5f7;font:14px Arial,sans-serif';
   dlg.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><strong>Blackline Voice Guide</strong><button type="button" data-guide="close" aria-label="Close">×</button></div><div style="display:grid;gap:10px;margin-top:14px"><label>Command <select data-guide="command"></select></label><label>Language <select data-guide="language"><option value="en-US">English</option><option value="es-AR">Español</option></select></label><p data-guide="lesson" style="line-height:1.5;margin:4px 0;min-height:65px"></p><label>Speed <input data-guide="rate" type="range" min="0.7" max="1.3" step="0.1" value="1"></label><label>Volume <input data-guide="volume" type="range" min="0" max="1" step="0.1" value="1"></label><div style="display:flex;gap:8px"><button type="button" data-guide="play">▶ Listen</button><button type="button" data-guide="stop">■ Stop</button></div><small data-guide="status" role="status"></small></div>';
   const get=k=>dlg.querySelector('[data-guide="'+k+'"]'),command=get('command'),language=get('language'),status=get('status');
   for(const name of Object.keys(voiceLessons)){const opt=document.createElement('option');opt.value=name;opt.textContent=name;command.append(opt)}
   const stop=()=>{if(guideUtterance){guideUtterance.onend=null;guideUtterance.onerror=null;window.speechSynthesis?.cancel();guideUtterance=null}};
   const render=()=>{stop();get('lesson').textContent=voiceLessons[command.value][language.value==='es-AR'?1:0];status.textContent='';};
   command.addEventListener('change',render);language.addEventListener('change',render);
   get('play').addEventListener('click',()=>{
    stop();const synth=window.speechSynthesis,Utterance=window.SpeechSynthesisUtterance;
    const voice=synth&&Utterance&&localGuideVoice(synth.getVoices(),language.value);
    if(!voice){status.textContent=language.value==='es-AR'?'No hay voz local disponible. Podés leer las instrucciones.':'No local voice available. Read the instructions above.';return;}
    const u=new Utterance(get('lesson').textContent);guideUtterance=u;u.voice=voice;u.lang=voice.lang;u.rate=Number(get('rate').value);u.volume=Number(get('volume').value);
    u.onend=()=>{if(guideUtterance===u){guideUtterance=null;status.textContent=''}};
    u.onerror=()=>{if(guideUtterance===u){guideUtterance=null;status.textContent='Audio unavailable / Audio no disponible'}};
    status.textContent=language.value==='es-AR'?'Reproduciendo…':'Playing…';try{synth.speak(u)}catch(e){guideUtterance=null;status.textContent='Audio unavailable / Audio no disponible'}
   });
   get('stop').addEventListener('click',()=>{stop();status.textContent=''});get('close').addEventListener('click',()=>dlg.close());
   dlg.addEventListener('close',()=>{stop();status.textContent=''});document.body.append(dlg);guideDialog=dlg;render();
  }
  if(!guideDialog.open){if(typeof guideDialog.showModal==='function')guideDialog.showModal();else CORE.toast('Voice Guide dialog is unavailable in this browser');}
 }
 // Ver el dibujo 2D en 3D con un estilo visual elegido.
 function openView3D(anchor){
  const btn=anchor instanceof Element?anchor:document.querySelector('#cadQuickBar [data-qb="view3d"]');let m=document.getElementById('cadView3DMenu');
  if(m){m.remove();return}
  m=document.createElement('div');m.id='cadView3DMenu';m.setAttribute('role','menu');
  m.innerHTML='<strong>VER EN 3D</strong>'+[['wire3d','Alámbrico'],['shaded-edges','Sólido'],['realistic','Colores y materiales'],['model-sun','Maqueta con sol']].map(([k,t])=>`<button type="button" role="menuitem" data-style="${k}">${t}</button>`).join('');
  Object.assign(m.style,{position:'fixed',zIndex:'200',display:'grid',gap:'3px',padding:'8px',minWidth:'190px',background:'#1d2a35',color:'#eef5fa',border:'1px solid #7993a7',borderRadius:'10px',boxShadow:'0 10px 25px #0009',font:'13px Inter,Arial,sans-serif'});
  document.body.append(m);const r=btn.getBoundingClientRect();m.style.left=Math.max(4,Math.min(r.left,innerWidth-m.offsetWidth-4))+'px';m.style.top=Math.max(4,Math.min(innerHeight-m.offsetHeight-4,btn.id==='cadViewportCube'||r.top-m.offsetHeight-8<4?r.bottom+6:r.top-m.offsetHeight-8))+'px';
  m.querySelectorAll('button').forEach(b=>{Object.assign(b.style,{all:'unset',cursor:'pointer',padding:'8px 10px',borderRadius:'6px'});b.onmouseenter=()=>b.style.background='#3b566c';b.onmouseleave=()=>b.style.background='';
   b.onclick=async()=>{m.remove();try{if(!window.BlacklineCAD3D)document.getElementById('cad3dOpen')?.click();for(let i=0;i<100&&!window.BlacklineCAD3D?.viewFrom2D;i++)await new Promise(r=>setTimeout(r,100));
    if(!window.BlacklineCAD3D?.viewFrom2D)return CORE.toast('El módulo 3D no está disponible');if(!(CORE.state?.entities||[]).length&&window.cadInsertDxfPlan){await window.cadInsertDxfPlan('examples/plantas/vivienda-planta-baja.dxf','Planta baja',{quiet:true,base:{x:0,y:0}});CORE.toast?.('Dibujo vacío: se cargó la planta de ejemplo');}await window.BlacklineCAD3D.viewFrom2D(b.dataset.style)}catch(e){CORE.toast(String(e?.message||e))}}});
  setTimeout(()=>document.addEventListener('pointerdown',function off(e){if(!m.contains(e.target)&&!btn.contains(e.target)){m.remove()}document.removeEventListener('pointerdown',off,true)},true),0);
 }
 window.CAD2D_VIEW3D_MENU=openView3D;
 // Cubo chico junto al rótulo TOP · 2D MODEL SPACE: ver en perspectiva y elegir estilo visual.
 (function viewportCube(){
  const ov=document.querySelector('.canvas-overlay');if(!ov||document.getElementById('cadViewportCube'))return;
  const b=document.createElement('button');b.type='button';b.id='cadViewportCube';b.title='Ver en 3D · perspectiva y estilo visual';b.setAttribute('aria-label',b.title);
  b.innerHTML='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg><span>3D</span>';
  Object.assign(b.style,{all:'unset',boxSizing:'border-box',pointerEvents:'auto',cursor:'pointer',display:'inline-flex',alignItems:'center',gap:'4px',marginLeft:'8px',padding:'2px 7px',border:'1px solid #5d7486',borderRadius:'6px',font:'600 11px Inter,Arial,sans-serif',color:'#d9e6ef',background:'#24333f',verticalAlign:'middle'});
  b.onmouseenter=()=>b.style.background='#3b566c';b.onmouseleave=()=>b.style.background='#24333f';
  b.addEventListener('pointerdown',e=>e.stopPropagation());
  b.onclick=e=>{e.stopPropagation();openView3D(b)};
  const brk=ov.querySelector('br');ov.insertBefore(b,brk||null);
 })();
 const items=[
  ['zoomIn','Zoom +','<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6M10 7v6M7 10h6"/>',click('zoomIn')],
  ['zoomOut','Zoom −','<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6M7 10h6"/>',click('zoomOut')],
  ['zoomExt','Zoom extents · ZE','<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><rect x="8" y="8" width="8" height="8" rx="1"/>',run('ZOOMEXTENTS')],
  null,
  ['simpleSelect','Select','<path d="M4 3v17l5-5 4 7 3-2-4-7 7-1Z"/>',()=>CORE.setTool('select')],
  ['simpleLine','Line · L','<path d="M4 20 20 4"/>',run('LINE')],
  ['simplePolyline','Polyline · PL','<path d="M3 18 9 6 15 14 21 4"/>',run('PLINE')],
  ['simpleWall','Wall','<path d="M3 7h18v10H3zM3 12h18M9 7v5M15 12v5"/>',run('WALLADD')],
  ['text','Text · T','<path d="M5 5h14M12 5v14M9 19h6"/>',run('TEXT')],
  ['dimension','Cota / Dimension · DIM','<path d="M4 5v14M20 5v14M4 12h16m-13-3-3 3 3 3m10-6 3 3-3 3"/>',run('DIM')],
  ['hatch','Hatch · H (patterns & gradient)','<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 10 10 3.5M3.5 16.5 16.5 3.5M7 20.5 20.5 7M13.5 20.5l7-7"/>',run('HATCH')],
  ['blocks','Blocks · gallery','<rect x="3" y="3" width="7.5" height="7.5" rx="1"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1"/>',()=>{if(window.CAD2D_SIMPLE_WORKSPACE?.active())return window.CAD2D_ARQ?.openGallery?.();const b=document.querySelector('[data-tool="blockgallery"]');if(b)b.click();else window.CAD2D_ARQ?.openGallery?.()}],
  ['view3d','Ver en 3D · estilos visuales','<path d="M12 2 21 7v10l-9 5-9-5V7Z"/><path d="m3 7 9 5 9-5M12 12v10"/>',openView3D],
  ['pdf','Plot / PDF · Ctrl+P','<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><text x="7.3" y="17" font-size="5.4" font-weight="700" font-family="Arial" fill="currentColor" stroke="none">PDF</text>',run('PLOT')],
  null,
  ['simple','Simple / full workspace · Ctrl+0 / Cmd+0','<path d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><path d="M9 12h6"/>',()=>window.CAD2D_SIMPLE_WORKSPACE?.toggle()],
  ['voiceGuide','Voice Guide · command explanations','<path d="M3 9v6h4l5 4V5L7 9H3zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',openVoiceGuide],
  ['arqassist','ARQASSIST · Show / hide architectural AI','<path d="M3 21V5h18v16H3zM3 13h8V5M11 13h10M11 13v4"/><path d="M15 21v-4h6"/>',()=>{const toggle=window.CAD2D_EXTENSIONS?.toggleArchitectureBar;if(toggle)toggle();else CORE.command('ARQASSIST')}],
  ['ficha','House data sheet · areas, heights and openings','<path d="M3 11 9 5l6 6v9H3z"/><path d="M7 20v-5h4v5"/><path d="M18 7h3M18 12h3M18 17h3"/>',()=>window.CAD2D_HOUSE_SHEET?window.CAD2D_HOUSE_SHEET.open():CORE.command('HOUSESHEET')],
  ['search','Search the web · Blackline Search','<circle cx="10.5" cy="10.5" r="7"/><path d="M15.600 15.600 21 21M10.500 13.600V7.600M8 10l2.500-2.500L13 10"/>',()=>window.open('/search/','_blank','noopener')],
  ['foreman','Foreman · checks and corrects the plan: doors, layers, dimensions / Capataz: revisa y corrige la planta','<path d="M2.5 18.500h19M4.5 18.500v-2.700a7.5 7.5 0 0 1 15 0v2.700M10 12V6.200c0-.7.5-1.2 1.2-1.200h1.600c.7 0 1.2.5 1.2 1.200V12"/>',()=>window.BlacklineForeman?window.BlacklineForeman.run():CORE.command('CAPATAZ')],
  ['mind','Mind · opens the AI with this drawing / Mind: abre la IA con este dibujo','<path d="M4 19V5l8 9.500L20 5v14"/><circle cx="12" cy="18.6" r=".9" fill="currentColor"/>',()=>{if(!window.BlacklineTransfer?.mind())window.open('/mind/','_blank','noopener')}]
 ];
 const css=document.createElement('style');
 css.textContent=`:is(#cadQuickBar,#cadArqInstructionBar){position:absolute;z-index:40;display:flex;align-items:center;gap:2px;padding:5px 8px 5px 4px;border-radius:999px;background:#202326;border:1.5px solid #7c838a;box-shadow:0 8px 22px #0008;user-select:none;touch-action:none}
:is(#cadQuickBar,#cadArqInstructionBar) button{all:unset;cursor:pointer;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;color:#f2f5f7}
:is(#cadQuickBar,#cadArqInstructionBar) button:hover{background:#3a4046}
#cadQuickBar button.arq-toggle-active{background:#3a4046;color:#9adff3}
:is(#cadQuickBar,#cadArqInstructionBar) button:focus-visible{outline:2px solid #9adff3}
:is(#cadQuickBar,#cadArqInstructionBar) svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
:is(#cadQuickBar,#cadArqInstructionBar) .qb-handle{cursor:grab;width:22px;color:#c9d0d6;font-size:15px;letter-spacing:-2px}
:is(#cadQuickBar,#cadArqInstructionBar) .qb-handle:active{cursor:grabbing}
:is(#cadQuickBar,#cadArqInstructionBar) .qb-sep{width:1px;height:22px;background:#4e555c;margin:0 4px}
:is(#cadQuickBar,#cadArqInstructionBar).qb-min button:not(.qb-handle):not(.qb-toggle),:is(#cadQuickBar,#cadArqInstructionBar).qb-min .qb-sep{display:none}
.bl-light :is(#cadQuickBar,#cadArqInstructionBar){background:#ffffff;border-color:#9aa6ae}
.bl-light :is(#cadQuickBar,#cadArqInstructionBar) button{color:#18232b}
 .bl-light :is(#cadQuickBar,#cadArqInstructionBar) button:hover{background:#e6edf2}
#cadQuickBar button[data-qb^="simple"]:not([data-qb="simple"]){display:none}
body:has(.app.cad-simple-drawing) #cadQuickBar button[data-qb^="simple"]{display:grid}
body:has(.app.cad-simple-drawing) #cadQuickBar.qb-min button{display:grid}
#cadQuickBar button[data-qb="simple"][aria-pressed="true"]{background:#3a4046;color:#9adff3}`;
 css.textContent+=`\nbody:has(.app.bl-light) #cadQuickBar{background:#fff;border-color:#9aa6ae}body:has(.app.bl-light) #cadQuickBar button{color:#18232b}body:has(.app.bl-light) #cadQuickBar button:hover{background:#e6edf2}`;
 // Desktop density is local to the movable bar; leave the ArqAssist instruction bar unchanged.
 css.textContent+=`
 @media(min-width:1100px){
  :root body:has(.app.blackline-modern) #cadQuickBar{gap:2px!important;padding:3px 18px 3px 5px!important;border-width:1px!important;max-width:calc(100vw - 8px)!important}
  :root body:has(.app.blackline-modern) #cadQuickBar button:not(.qb-handle){box-sizing:border-box!important;width:27px!important;height:27px!important;min-width:27px!important;min-height:27px!important;max-width:27px!important;max-height:27px!important;padding:3px!important}
  :root body:has(.app.blackline-modern) #cadQuickBar svg{width:18px!important;height:18px!important}
  :root body:has(.app.blackline-modern) #cadQuickBar .qb-handle{width:20px!important;height:27px!important;min-height:27px!important;flex-shrink:0}
  :root body:has(.app.blackline-modern) #cadQuickBar .qb-sep{height:18px;margin:0 2px;flex-shrink:0}
 }
 body:has(.app[data-bl-chalk]) #cadQuickBar{background:var(--chalk-base,#202326);color:var(--chalk-ink,#f2f5f7);border-color:var(--chalk-edge,#7c838a)}
 #cadQuickBar .qb-grip{position:absolute;right:3px;bottom:3px;width:13px;height:13px;cursor:nwse-resize;touch-action:none;opacity:.55;border-radius:3px;background:linear-gradient(135deg,transparent 0 45%,currentColor 45% 52%,transparent 52% 64%,currentColor 64% 71%,transparent 71% 83%,currentColor 83% 90%,transparent 90%);color:#c9d0d6}
 #cadQuickBar .qb-grip:hover,#cadQuickBar .qb-grip:focus-visible{opacity:1;outline:none;background-color:#3a4046}
 #cadQuickBar.qb-min .qb-grip{display:none}
 #cadQuickBar.qb-sized{border-radius:14px!important;align-content:flex-start;justify-content:flex-start;padding-right:6px!important;padding-bottom:14px!important}
 #cadQuickBar.qb-sized .qb-sep{display:none!important}
 :root body:has(.app.blackline-modern) #cadQuickBar.qb-sized{padding:3px 5px 14px 5px!important}
 #cadQuickBar.qb-col .qb-sep{display:none!important}
 #cadQuickBar.qb-col .qb-handle{transform:rotate(90deg)}
 `;
 document.head.append(css);
 const bar=document.createElement('div');bar.id='cadQuickBar';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Quick CAD bar');
 const handle=document.createElement('button');handle.className='qb-handle';handle.type='button';handle.title='Arrastrar por toda la ventana / Drag anywhere · doble clic para plegar · flechas para mover';handle.setAttribute('aria-label','Move quick toolbar / Mover barra rápida');handle.setAttribute('aria-expanded','true');handle.textContent='⠿';bar.append(handle);
 for(const it of items){
  if(!it){const s=document.createElement('span');s.className='qb-sep';bar.append(s);continue}
  const [id,title,d,fn]=it,b=document.createElement('button');b.type='button';b.dataset.qb=id;if(id==='simple'){b.classList.add('qb-toggle');b.setAttribute('aria-pressed','false')}b.title=title;b.setAttribute('aria-label',title);b.innerHTML=svg(d);
  b.addEventListener('click',e=>{e.stopPropagation();try{fn()}catch(err){CORE.toast(String(err?.message||err))}});bar.append(b);
 }
 // Tamaño y forma a gusto del dibujante (18 dic 2026): la esquina ◢ se arrastra hacia abajo, a la izquierda
 // o a la derecha; más alta que ancha la barra pasa a columnas (vertical). Doble clic en la esquina la restablece.
 const grip=document.createElement('span');grip.className='qb-grip';grip.tabIndex=0;grip.setAttribute('role','separator');
 grip.title='Arrastrar para cambiar tamaño y forma · más alta que ancha = vertical · doble clic restablece / Drag to resize · double-click resets';grip.setAttribute('aria-label','Resize quick toolbar / Cambiar tamaño de la barra');
 bar.append(grip);
 document.body.append(bar);
 const SIZE_KEY='cad2d-quickbar-size-v1';
 let sized=null;// [ancho, alto] pedidos por el dibujante
 const applySize=(w,h)=>{
  if(!Number.isFinite(w)||!Number.isFinite(h)){sized=null;bar.classList.remove('qb-sized','qb-col');bar.style.width='';bar.style.minHeight='';return}
  const vw=document.documentElement.clientWidth-8,vh=document.documentElement.clientHeight-8;
  w=Math.round(clamp(w,48,vw));h=Math.round(clamp(h,44,vh));sized=[w,h];
  const vertical=h>w*1.2;bar.classList.add('qb-sized');bar.classList.toggle('qb-col',vertical);
  const btn=bar.querySelector('button[data-qb]:not([hidden])'),cs=getComputedStyle(bar),gap=parseFloat(cs.columnGap)||2;
  const cell=(btn?.offsetWidth||34)+gap,padX=(parseFloat(cs.paddingLeft)||4)+(parseFloat(cs.paddingRight)||16)+4,padY=(parseFloat(cs.paddingTop)||4)+(parseFloat(cs.paddingBottom)||14)+4;
  if(vertical){// tirar hacia abajo: tantas columnas como hagan falta para entrar en ese alto
   const n=[...bar.children].filter(c=>c.matches('button')&&getComputedStyle(c).display!=='none').length,rows=Math.max(1,Math.floor((h-padY)/cell)),cols=Math.max(1,Math.ceil(n/rows));
   w=Math.min(vw,Math.max(48,Math.round(cols*cell+padX)));
  }
  bar.style.width=w+'px';bar.style.minHeight=Math.min(h,vh)+'px';
 };
 const saveSize=()=>{try{sized?localStorage.setItem(SIZE_KEY,JSON.stringify(sized)):localStorage.removeItem(SIZE_KEY)}catch(e){}};
 const KEY='cad2d-quickbar-viewport-pos-v2';
 Object.assign(bar.style,{position:'fixed',zIndex:'90',right:'auto',bottom:'auto',maxWidth:'calc(100vw - 8px)',flexWrap:'wrap',boxSizing:'border-box'});
 const clamp=(value,low,high)=>Math.max(low,Math.min(Math.max(low,high),value));
 const place=(x,y)=>{
  const L=4,T=4,R=Math.max(L,document.documentElement.clientWidth-4),B=Math.max(T,document.documentElement.clientHeight-4);
  bar.style.maxWidth=(R-L)+'px';bar.style.maxHeight=(B-T)+'px';bar.style.overflow='auto';
  x=clamp(x,L,R-bar.offsetWidth);y=clamp(y,T,B-bar.offsetHeight);
  bar.style.left=x+'px';bar.style.top=y+'px';return [x,y];
 };
 const current=()=>{const r=bar.getBoundingClientRect();return [r.left,r.top]};
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(current()))}catch(e){}};
 let pos=null;try{pos=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
 try{const sz=JSON.parse(localStorage.getItem(SIZE_KEY)||'null');if(Array.isArray(sz)&&sz.length===2)applySize(...sz.map(Number))}catch(e){}
 requestAnimationFrame(()=>{const r=wrap.getBoundingClientRect();if(Array.isArray(pos)&&pos.length===2&&pos.every(Number.isFinite))place(...pos);else place(r.left+(r.width-bar.offsetWidth)/2,r.bottom-bar.offsetHeight-58)});
 const reclamp=()=>{if(bar.offsetWidth&&bar.offsetHeight)place(...current())};
 window.addEventListener('resize',reclamp);
 if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(reclamp);observer.observe(wrap);observer.observe(bar);}
 window.addEventListener('scroll',reclamp,true);
 window.addEventListener('cad-simple-workspace-change',()=>{const active=!!window.CAD2D_SIMPLE_WORKSPACE?.active();bar.querySelector('[data-qb="simple"]')?.setAttribute('aria-pressed',String(active));requestAnimationFrame(reclamp)});
 let drag=null;
 handle.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;const [x,y]=current();drag={id:e.pointerId,dx:e.clientX-x,dy:e.clientY-y};handle.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation()});
 handle.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId){place(e.clientX-drag.dx,e.clientY-drag.dy);e.preventDefault();e.stopPropagation()}});
 const finish=e=>{if(drag?.id!==e.pointerId)return;drag=null;save()};
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(ev,finish);
 const toggleCompact=()=>{const collapsed=bar.classList.toggle('qb-min');handle.setAttribute('aria-expanded',String(!collapsed));requestAnimationFrame(()=>{reclamp();save()})};
 handle.addEventListener('dblclick',toggleCompact);
 handle.addEventListener('keydown',e=>{
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(delta){const [x,y]=current(),step=e.shiftKey?32:8;place(x+delta[0]*step,y+delta[1]*step);save()}
  else if(e.key==='Enter'||e.key===' '){toggleCompact()}
  else if(e.key==='Home'){const r=wrap.getBoundingClientRect();place(r.left+(r.width-bar.offsetWidth)/2,r.bottom-bar.offsetHeight-58);save()}
  else return;
  e.preventDefault();e.stopPropagation();
 });
 let rs=null;
 grip.addEventListener('pointerdown',e=>{if(e.button!==0||rs)return;const r=bar.getBoundingClientRect();rs={id:e.pointerId,x:e.clientX,y:e.clientY,w:r.width,h:sized?Math.max(sized[1],r.height):r.height};grip.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation()});
 grip.addEventListener('pointermove',e=>{if(rs?.id!==e.pointerId)return;applySize(rs.w+e.clientX-rs.x,rs.h+e.clientY-rs.y);reclamp();e.preventDefault();e.stopPropagation()});
 const endResize=e=>{if(rs?.id!==e.pointerId)return;rs=null;saveSize();save()};
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(ev,endResize);
 grip.addEventListener('dblclick',e=>{e.stopPropagation();applySize();saveSize();requestAnimationFrame(()=>{reclamp();save()})});
 grip.addEventListener('keydown',e=>{
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(d){const r=bar.getBoundingClientRect(),k=e.shiftKey?40:12;applySize(r.width+d[0]*k,r.height+d[1]*k);reclamp();saveSize();save()}
  else if(e.key==='Escape'||e.key==='Home'){applySize();saveSize();reclamp()}else return;
  e.preventDefault();e.stopPropagation();
 });
 window.CAD2D_QUICKBAR_SIZE=Object.freeze({set:(w,h)=>{applySize(w,h);reclamp();saveSize()},reset:()=>{applySize();reclamp();saveSize()}});
 // Que los clics en la barra no lleguen al dibujo.
 for(const ev of ['pointerdown','mousedown','contextmenu','wheel'])bar.addEventListener(ev,e=>e.stopPropagation());
})();
