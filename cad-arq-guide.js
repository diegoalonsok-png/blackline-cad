/* ArqAssist · carátula explicativa y bibliotecas completas (Blackline Plans y Blackline Blocks).
   La carátula explica cómo funciona el asistente y ofrece ejemplos que se dibujan con un clic.
   Las bibliotecas abren las páginas reales de Plans y Blocks dentro del CAD (modo embed=cad, sin
   publicidad): sus botones «Insertar» mandan la planta o el bloque al dibujo por el canal
   blackline-block-transfer, el mismo que usan las pestañas del sitio. */
(function(){
'use strict';
const KEY='cad2d-arq-guide-seen';
const es=()=>/^es/i.test(document.documentElement.lang||'')||(()=>{try{return localStorage.getItem('cad2d-ui-language')==='es'||localStorage.getItem('cad2d-alias-language')==='es'}catch(e){return false}})();
const T=(a,b)=>es()?a:b;
const EXAMPLES=()=>[
 [T('Diseñar una vivienda','Design a home'),[
  ['casa de 75 m2 con 2 baños',T('2 dormitorios, cocina y living propuestos','2 bedrooms, kitchen and living proposed')],
  ['casa de 120 m2 con 3 dormitorios, uno en suite, y 2 baños',T('suite con baño privado','suite with private bath')],
  ['casa de 90 m2 con 3 dormitorios, 2 baños y lavadero',''],
  ['departamento de 50 m2 con 1 dormitorio',''],
  ['monoambiente de 35 m2',T('cocina integrada al estar','kitchen open to living')],
  ['casa de 75 m2 con 2 baños y 3 variantes',T('tres distribuciones para comparar','three layouts to compare')]]],
 [T('Ambientes y equipamiento','Rooms and fixtures'),[
  ['baño con ducha y bidet de 1.80 x 2.40',''],
  ['cocina de 3 x 2,4',''],
  ['dormitorio de 3 x 3,5 con baño en suite',''],
  ['living comedor de 5 x 4',''],
  ['habitaciones x 5',T('cinco dormitorios en fila','five bedrooms in a row')]]],
 [T('Programas y conjuntos','Programmes and sets'),[
  ['aula de 9 x 8 para 30 alumnos',''],
  ['restaurante de 12 x 10 para 40 personas',''],
  ['auditorio de 15 x 20 para 120 personas',''],
  ['baños públicos de 8 x 5 con 4 inodoros y 3 lavatorios',''],
  ['cocheras x 6 de 2,5 x 5',''],
  ['pileta 8 x 4','']]]
];
function css(){
 if(document.getElementById('cadArqGuideStyle'))return;
 const s=document.createElement('style');s.id='cadArqGuideStyle';s.textContent=`
#cadArqGuide{position:absolute;z-index:1190;left:50%;top:12px;transform:translateX(-50%);width:min(760px,calc(100% - 24px));max-height:calc(100% - 90px);overflow:auto;box-sizing:border-box;background:#1b2026;color:#e8edf1;border:1px solid #3a434c;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.45);padding:18px 20px;font:13px/1.45 Arial,sans-serif;scrollbar-width:none}
#cadArqGuide::-webkit-scrollbar{display:none}
#cadArqGuide h2{margin:0 0 2px;font:700 17px Arial,sans-serif;letter-spacing:.02em}
#cadArqGuide .sub{color:#9fb0bd;margin:0 0 12px}
#cadArqGuide .steps{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:0 0 14px}
#cadArqGuide .step{background:#232a31;border-radius:12px;padding:10px 12px}
#cadArqGuide .step b{display:block;color:#9adff3;font-size:12px;margin-bottom:2px}
#cadArqGuide h3{margin:12px 0 6px;font:700 12px Arial,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#c9d4dc}
#cadArqGuide .ex{display:flex;flex-wrap:wrap;gap:6px}
#cadArqGuide .ex button,#cadArqGuide .libs button{background:#2a333b;color:#eef3f6;border:1px solid #3c4851;border-radius:999px;padding:6px 11px;font:12px Arial,sans-serif;cursor:pointer;text-align:left}
#cadArqGuide .ex button:hover,#cadArqGuide .libs button:hover{background:#34414b;border-color:#9adff3}
#cadArqGuide .ex small{color:#9fb0bd;margin-left:4px}
#cadArqGuide .libs{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
#cadArqGuide .libs button{border-radius:12px;padding:10px 12px}
#cadArqGuide .libs button span{display:block;color:#9fb0bd;font-size:11px;margin-top:2px}
#cadArqGuide .note{color:#9fb0bd;font-size:11.5px;margin:14px 0 0}
#cadArqGuide .foot{display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:10px}
#cadArqGuide .foot label{color:#9fb0bd;font-size:12px}
#cadArqGuide .close{position:absolute;right:12px;top:10px;background:none;border:0;color:#c9d4dc;font-size:20px;cursor:pointer}
#cadArqGuide .ok{background:#9adff3;color:#10202a;border:0;border-radius:999px;padding:7px 16px;font:700 12px Arial,sans-serif;cursor:pointer}
.bl-light #cadArqGuide{background:#fbfcfd;color:#17222a;border-color:#cdd6dd}
.bl-light #cadArqGuide .step{background:#eef3f6}.bl-light #cadArqGuide .step b{color:#0f6f8c}
.bl-light #cadArqGuide .ex button,.bl-light #cadArqGuide .libs button{background:#eef3f6;color:#17222a;border-color:#cdd6dd}
.bl-light #cadArqGuide .sub,.bl-light #cadArqGuide .ex small,.bl-light #cadArqGuide .libs button span,.bl-light #cadArqGuide .note,.bl-light #cadArqGuide .foot label{color:#55646f}
.bl-light #cadArqGuide h3,.bl-light #cadArqGuide .close{color:#33434f}
@media (max-width:720px){#cadArqGuide .steps,#cadArqGuide .libs{grid-template-columns:1fr}}
#cadArqInstructionBar [data-arq-help]{font:700 13px Arial,sans-serif}
#cadArqLibrary{position:absolute;z-index:1200;right:14px;top:56px;width:min(1040px,calc(100% - 28px));height:calc(100% - 76px);display:flex;flex-direction:column;background:#1b2026;border:1px solid #3a434c;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.45);overflow:hidden;font:13px Arial,sans-serif;color:#e8edf1}
#cadArqLibrary header{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #313a42}
#cadArqLibrary header b{font-size:12px;letter-spacing:.06em;margin-right:4px}
#cadArqLibrary [role=tab]{background:#2a333b;color:#eef3f6;border:1px solid #3c4851;border-radius:999px;padding:5px 12px;font:12px Arial,sans-serif;cursor:pointer}
#cadArqLibrary [role=tab][aria-selected=true]{background:#9adff3;color:#10202a;border-color:#9adff3;font-weight:700}
#cadArqLibrary input{flex:1;min-width:80px;background:#11161a;color:#eef3f6;border:1px solid #3c4851;border-radius:999px;padding:6px 12px;font:12px Arial,sans-serif}
#cadArqLibrary header button.icon{background:none;border:0;color:#c9d4dc;font-size:18px;cursor:pointer;padding:0 6px}
#cadArqLibrary iframe{flex:1;border:0;width:100%;background:#fff}
#cadArqLibrary .hint{padding:5px 12px;color:#9fb0bd;font-size:11.5px;border-top:1px solid #313a42}
#cadArqLibrary.min{height:auto;width:auto}#cadArqLibrary.min iframe,#cadArqLibrary.min .hint,#cadArqLibrary.min input,#cadArqLibrary.min [role=tab]{display:none}
.bl-light #cadArqLibrary{background:#fbfcfd;color:#17222a;border-color:#cdd6dd}
.bl-light #cadArqLibrary [role=tab]{background:#eef3f6;color:#17222a;border-color:#cdd6dd}
.bl-light #cadArqLibrary input{background:#fff;color:#17222a;border-color:#cdd6dd}
.bl-light #cadArqLibrary header button.icon{color:#33434f}
`;document.head.append(s);
}
function host(){return document.getElementById('canvasWrap')||document.body}
function bar(){return document.getElementById('cadArqInstructionBar')}
function runExample(text){
 closeGuide();
 if(!bar())window.CAD2D_EXTENSIONS?.commands?.ARQASSIST?.();
 const b=bar(),input=b?.querySelector('[data-arq-text]'),run=b?.querySelector('[data-arq-run]');
 if(!input||!run)return;
 input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));
 setTimeout(()=>run.click(),30);
}
function closeGuide(){document.getElementById('cadArqGuide')?.remove();document.removeEventListener('keydown',escGuide,true)}
function escGuide(e){if(e.key==='Escape'){e.stopPropagation();closeGuide()}}
function openGuide(){
 css();closeGuide();
 const g=document.createElement('section');g.id='cadArqGuide';g.setAttribute('role','dialog');g.setAttribute('aria-label','ArqAssist');g.setAttribute('translate','no');g.dataset.noCadTranslate='';
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
 g.innerHTML='<button class="close" type="button" aria-label="'+T('Cerrar','Close')+'">×</button>'+
  '<h2>ArqAssist · '+T('asistente de arquitectura','architecture assistant')+'</h2>'+
  '<p class="sub">'+T('Escribí lo que necesitás con tus palabras. ArqAssist diseña la planta con muros, puertas, ventanas y equipamiento reales, o busca la planta o el bloque en las bibliotecas.','Describe what you need in your own words. ArqAssist designs the plan with real walls, doors, windows and fixtures, or finds the plan or block in the libraries.')+'</p>'+
  '<div class="steps">'+
   '<div class="step"><b>1 · '+T('Escribí o dictá','Type or dictate')+'</b>'+T('«casa de 75 m² con 2 baños», «baño de 1,80 × 2,40», «aula para 30 alumnos». Superficie, cantidades y medidas en metros.','“75 m² house with 2 bathrooms”, “1.80 × 2.40 bathroom”. Area, counts and sizes in metres.')+'</div>'+
   '<div class="step"><b>2 · '+T('ArqAssist resuelve','ArqAssist solves')+'</b>'+T('Completa lo que falta (dormitorios, cocina, living), ajusta la superficie y verifica que los sanitarios entren con sus pasos libres. ¿Otra idea? Presioná Dibujar de nuevo: propone otra distribución, hasta 12.','Fills in what is missing, fits the area and checks fixture clearances. Press Draw again for another layout, up to 12.')+'</div>'+
   '<div class="step"><b>3 · '+T('Clic en el origen','Click the origin')+'</b>'+T('Se inserta en el dibujo: muros nativos que se cortan solos con las aberturas y bloques dinámicos. Todo queda editable y pasa al 3D/BIM.','It is inserted as native walls cut by openings and dynamic blocks. Everything stays editable and goes to 3D/BIM.')+'</div>'+
  '</div>'+
  EXAMPLES().map(([title,list])=>'<h3>'+esc(title)+'</h3><div class="ex">'+list.map(([q,n])=>'<button type="button" data-example="'+esc(q)+'">'+esc(q)+(n?'<small>· '+esc(n)+'</small>':'')+'</button>').join('')+'</div>').join('')+
  '<h3>'+T('Bibliotecas completas','Complete libraries')+'</h3><div class="libs">'+
   '<button type="button" data-lib="plans">'+T('Todas las plantas','All floor plans')+'<span>Blackline Plans · '+T('viviendas, obras de autor, cortes, vistas y detalles','houses, master works, sections, elevations and details')+'</span></button>'+
   '<button type="button" data-lib="blocks">'+T('Todos los bloques','All blocks')+'<span>Blackline Blocks · '+T('sanitarios, cocinas, muebles, puertas, ventanas, 2D y 3D','fixtures, kitchens, furniture, doors, windows, 2D and 3D')+'</span></button>'+
   '<button type="button" data-lib="hatches">'+T('Todos los sombreados','All hatch patterns')+'<span>Blackline Hatches · '+T('más de 1.000 tramas de arquitectura, también con color','1,000+ architectural patterns, colour fills included')+'</span></button>'+
   '<button type="button" data-lib="textures">'+T('Texturas para 3D','3D textures')+'<span>Blackline Textures · '+T('color, bump, normal y rugosidad de 284 materiales','colour, bump, normal and roughness of 284 materials')+'</span></button>'+
   '<button type="button" data-cmd="LAMINA">'+T('Láminas con rótulo','Sheets with title block')+'<span>'+T('DIN/ISO A0 a A4, ANSI A a E, ARCH A a E1 e IRAM: alrededor del plano o como layout','DIN/ISO A0 to A4, ANSI A to E, ARCH A to E1 and IRAM: around the plan or as a layout')+'</span></button>'+
   '<button type="button" data-cmd="ARQPLANTA">'+T('Planta del catálogo por nombre','Catalogue plan by name')+'<span>'+T('comando ARQPLANTA: «dormitorio doble», «plan-015»','ARQPLANTA command: “double bedroom”, “plan-015”')+'</span></button>'+
  '</div>'+
  '<p class="note">'+T('Cada propuesta es un anteproyecto editable: no verifica estructura, terreno ni normativa. Si pedís algo que todavía no dibuja (garage, patio, quincho, planta alta), dibuja la vivienda completa y te avisa qué falta agregar. Los pedidos tipo «planta de casas», «Mies» o «baños» abren las galerías de referencia.','Each proposal is an editable preliminary design: it does not check structure, site or codes. If you ask for something it does not draw yet (garage, courtyard, upper floor), it draws the complete home and tells you what to add.')+'</p>'+
  '<p class="note"><a href="'+(es()?'/manual-comandos#arqassist':'/cad-command-reference#arqassist')+'" target="_blank" rel="noopener" style="color:inherit">'+T('Guía paso a paso en el manual de comandos ↗','Step-by-step guide in the command manual ↗')+'</a></p>'+
  '<div class="foot"><label><input type="checkbox" data-hide> '+T('No mostrar al abrir ArqAssist','Do not show when opening ArqAssist')+'</label><button class="ok" type="button">'+T('Empezar','Start')+'</button></div>';
 host().append(g);
 // La carátula termina por encima de la barra de ArqAssist, sin taparla.
 const b=bar(),h=host();if(b&&h){const top=b.getBoundingClientRect().top-h.getBoundingClientRect().top;if(top>200)g.style.maxHeight=Math.max(220,top-24)+'px'}
 const hide=g.querySelector('[data-hide]');try{hide.checked=localStorage.getItem(KEY)==='1'}catch(e){}
 hide.onchange=()=>{try{localStorage.setItem(KEY,hide.checked?'1':'0')}catch(e){}};
 g.addEventListener('click',e=>{
  const ex=e.target.closest('[data-example]');if(ex)return runExample(ex.dataset.example);
  const lib=e.target.closest('[data-lib]');if(lib){closeGuide();return openLibrary(lib.dataset.lib,bar()?.querySelector('[data-arq-text]')?.value||'')}
  const cmd=e.target.closest('[data-cmd]');if(cmd){closeGuide();return window.CAD2D_EXTENSIONS?.commands?.[cmd.dataset.cmd]?.()}
  if(e.target.closest('.close,.ok')){closeGuide();bar()?.querySelector('[data-arq-text]')?.focus()}
 });
 g.addEventListener('keydown',e=>e.stopPropagation());
 document.addEventListener('keydown',escGuide,true);
 try{if(localStorage.getItem(KEY)===null)localStorage.setItem(KEY,'0')}catch(e){}
}
/* ---- Bibliotecas ---- */
let channel=null;
function libraryUrl(kind,q){
 const p=new URLSearchParams({embed:'cad',lang:es()?'es':'en'});
 const clean=String(q||'').replace(/^\s*(?:(?:ver|mostrar|mostrame|buscar|busca|abrir|show|find|open)\s+)?(?:(?:todas?|todos?|all)\s+)?(?:(?:las|los|the)\s+)?(?:plantas?|planos?|bloques?|blocks?|plans?|biblioteca|library)?\s*(?:de|del|of)?\s*/i,'').trim().slice(0,120);
 if(clean)p.set('q',clean);
 return (kind==='blocks'?'/blocks/':kind==='hatches'?'/hatches/':kind==='textures'?'/textures/':'/plans/')+'?'+p;
}
function openLibrary(kind='plans',q=''){
 css();
 let panel=document.getElementById('cadArqLibrary');
 if(!panel){
  panel=document.createElement('section');panel.id='cadArqLibrary';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',T('Bibliotecas Blackline','Blackline libraries'));panel.setAttribute('translate','no');panel.dataset.noCadTranslate='';
  panel.innerHTML='<header><b>'+T('BIBLIOTECAS','LIBRARIES')+'</b><button type="button" role="tab" data-kind="plans">'+T('Plantas · Plans','Floor plans · Plans')+'</button><button type="button" role="tab" data-kind="blocks">'+T('Bloques · Blocks','Blocks')+'</button><button type="button" role="tab" data-kind="hatches">'+T('Sombreados · Hatches','Hatches')+'</button><button type="button" role="tab" data-kind="textures">'+T('Texturas','Textures')+'</button><input type="search" aria-label="'+T('Buscar','Search')+'" placeholder="'+T('Buscar: casa 120 m², Palladio, inodoro, puerta…','Search: 120 m² house, Palladio, toilet, door…')+'"><button type="button" class="icon" data-min title="'+T('Achicar','Minimise')+'" aria-label="'+T('Achicar','Minimise')+'">▁</button><button type="button" class="icon" data-close title="'+T('Cerrar','Close')+'" aria-label="'+T('Cerrar','Close')+'">×</button></header><iframe title="'+T('Biblioteca','Library')+'" referrerpolicy="same-origin"></iframe><div class="hint">'+T('«Insertar en CAD» manda la planta o el bloque al dibujo: el panel se achica y hacés clic donde ubicarlo. También podés arrastrarlo al dibujo.','“Insert in CAD” sends it to the drawing: the panel shrinks and you click where to place it. You can also drag it.')+'</div>';
  host().append(panel);
  const input=panel.querySelector('input');
  panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')panel.remove();if(e.key==='Enter'&&e.target===input)load(panel.dataset.kind,input.value)});
  panel.addEventListener('click',e=>{
   const tab=e.target.closest('[role=tab]');if(tab)return load(tab.dataset.kind,input.value);
   if(e.target.closest('[data-close]'))return panel.remove();
   if(e.target.closest('[data-min]'))return panel.classList.toggle('min');
  });
  if(!channel&&'BroadcastChannel' in window){
   channel=new BroadcastChannel('blackline-block-transfer');
   // El CAD recibe la planta o el bloque por este mismo canal; acá solo se libera el dibujo para ubicarlo.
   channel.onmessage=ev=>{if(ev.data?.type==='insert')document.getElementById('cadArqLibrary')?.classList.add('min')};
  }
 }
 function load(k,text){
  panel.dataset.kind=k;panel.classList.remove('min');
  for(const t of panel.querySelectorAll('[role=tab]'))t.setAttribute('aria-selected',String(t.dataset.kind===k));
  const input=panel.querySelector('input');input.value=text||'';
  panel.querySelector('iframe').src=libraryUrl(k,text);
 }
 load(kind,q);
 return panel;
}
/* ---- Botón «?» en la barra de ArqAssist y carátula la primera vez ---- */
function decorate(b){
 if(!b||b.querySelector('[data-arq-help]'))return;
 css();
 const help=document.createElement('button');help.type='button';help.dataset.arqHelp='';help.textContent='?';help.title=T('Cómo funciona ArqAssist · ejemplos y bibliotecas','How ArqAssist works · examples and libraries');help.setAttribute('aria-label',help.title);
 const run=b.querySelector('[data-arq-run]');b.insertBefore(help,run||null);
 help.onclick=()=>document.getElementById('cadArqGuide')?closeGuide():openGuide();
 let seen=null;try{seen=localStorage.getItem(KEY)}catch(e){}
 // Quien llega desde el buscador ya trae su pedido: la carátula no se le pone delante.
 if(seen===null&&!window.CAD2D_ARQ_PENDING&&b.style.display!=='none')setTimeout(openGuide,250);
}
// Pedidos de biblioteca escritos en ArqAssist: «todas las plantas», «todos los bloques», «biblioteca de bloques…».
function libraryRequest(raw){
 const q=String(raw||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 if(/^(?:(?:ver|mostrar|mostrame|abrir|buscar|busca|show|open|find)\s+)?(?:(?:todos|todas|all)\s+)(?:(?:los|las|the)\s+)?(?:bloques|blocks)\b/.test(q)||/^(?:biblioteca|galeria|libreria)\s+(?:de\s+)?bloques\b/.test(q)||/^blackline blocks\b/.test(q))return 'blocks';
 if(/^(?:(?:ver|mostrar|mostrame|abrir|buscar|busca|show|open|find)\s+)?(?:(?:todos|todas|all)\s+)(?:(?:los|las|the)\s+)?(?:plantas|planos|plans)\b/.test(q)||/^(?:biblioteca|galeria)\s+(?:de\s+)?(?:plantas|planos)\b/.test(q)||/^blackline plans\b/.test(q)||/^(?:biblioteca|bibliotecas|library|libraries)$/.test(q))return 'plans';
 return null;
}
document.addEventListener('keydown',e=>{
 const t=e.target;if(e.key!=='Enter'||e.shiftKey||!t?.matches?.('#cadArqInstructionBar [data-arq-text]'))return;
 const kind=libraryRequest(t.value);if(!kind)return;e.preventDefault();e.stopImmediatePropagation();openLibrary(kind,t.value);
},true);
document.addEventListener('click',e=>{
 const run=e.target.closest?.('#cadArqInstructionBar [data-arq-run]');if(!run)return;
 const text=bar()?.querySelector('[data-arq-text]')?.value;const kind=libraryRequest(text);if(!kind)return;
 e.preventDefault();e.stopImmediatePropagation();openLibrary(kind,text);
},true);
const watch=()=>{const b=bar();if(b)decorate(b)};
new MutationObserver(watch).observe(document.documentElement,{childList:true,subtree:true});
watch();
const EXT=window.CAD2D_EXTENSIONS;
if(EXT?.commands){
 EXT.commands.ARQAYUDA=EXT.commands.ARQHELP=EXT.commands.ARQGUIA=()=>{if(!bar())EXT.commands.ARQASSIST?.();openGuide()};
 // BIBLIOTECA ya es un alias de GALERIA: las bibliotecas web usan nombres propios.
 EXT.commands.PLANTASWEB=EXT.commands.PLANS=()=>openLibrary('plans');
 EXT.commands.TEXTURES=EXT.commands.TEXTURAS=EXT.commands.TEXTURELIB=()=>openLibrary('textures');
 EXT.commands.HATCHES=EXT.commands.SOMBREADOS=EXT.commands.HATCHLIB=()=>openLibrary('hatches');
 EXT.commands.BLOCKS=EXT.commands.BLOQUESWEB=()=>openLibrary('blocks');
}
window.CAD2D_ARQ_GUIDE={open:openGuide,close:closeGuide,openLibrary,libraryRequest,libraryUrl};
})();
