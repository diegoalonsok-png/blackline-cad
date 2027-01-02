/* Block Browser: ventana flotante grande para trabajar con muchos bloques dinámicos a la vez.
   Esquinas redondeadas, se mueve desde la barra de título y se agranda desde cualquier borde o esquina.
   Pestañas: Todo · Plantas · Cortes y vistas · Símbolos. Categorías, búsqueda y tamaño de miniaturas.
   Clic en una miniatura → se inserta en el dibujo (la ventana queda abierta para seguir trabajando).
   Comandos: BLOCKBROWSER · BB · BLOQUES+ · GALERIA. */
(function(){
 'use strict';
 const CORE=window.CAD2D_CORE,ARQ=window.CAD2D_ARQ,LIB=window.CAD2D_ARQ_LIBRARY;
 if(!CORE||!ARQ||!LIB||window.CAD2D_BLOCK_BROWSER)return;
 const es=()=>{try{return /^es/i.test(localStorage.getItem('cad2d-alias-language')||'')}catch(e){return false}};
 const T=(en,sp)=>es()?sp:en;
 const tr=t=>window.BlacklineUILanguage?.translate?.(t)??t;
 // Paper swatches only change thumbnail previews, never CAD geometry or print settings.
 const PAPERS=[
  {id:'cream',label:'crema',bg:'#fffaf0',ink:'#293238'},
  {id:'white',label:'blanco',bg:'#ffffff',ink:'#20272d'},
  {id:'ivory',label:'marfil',bg:'#f4ecd8',ink:'#293238'},
  {id:'gray',label:'gris claro',bg:'#e5e7e9',ink:'#252b30'},
  {id:'vintage-blue',label:'celeste viejo',bg:'#f5f8f9',ink:'#293238'},
  {id:'kraft',label:'papel kraft',bg:'#d5c19e',ink:'#292929'},
  {id:'rose',label:'rosado',bg:'#f4ded8',ink:'#2a292b'},
  {id:'blue',label:'azul técnico',bg:'#28465c',ink:'#f5f8fc'},
  {id:'black',label:'negro',bg:'#22272b',ink:'#f7f7f3'}
 ];
 const paperControls=()=>'<span class="paper-palette" role="group" aria-label="Probar fondo de papel">'+PAPERS.map(p=>'<button type="button" data-paper="'+p.id+'" style="--paper-swatch:'+p.bg+'" title="Papel '+p.label+'" aria-label="Papel '+p.label+'"></button>').join('')+'</span>';
 const stairOriginal=it=>/^(?:esc-(?:recta|L|U|caracol|rampa)|cv-(?:escalera-corte|escalon-detalle|baranda-fre))$/.test(String(it.id||''));
 const stairFamily=it=>stairOriginal(it)||/escaler|escal[oó]n|stair|pasamanos|baranda|railing|handrail|\brampa\b|\bramp\b/i.test([it.cat,it.name,it.family].join(' '));
 const VIEWS={
  all:{en:'All',es:'Todo',cats:null},
  visual:{en:'Visual gallery',es:'Galería visual',item:it=>stairOriginal(it)||/^userdx4-/.test(it.id)||/^(?:olymp26-|olymp2-|cc0-fp-|bl-view-window-)/.test(it.id)||
    /^(?:dk-arbol-vista|dk-arbol-invierno|dk-arbol-radial|dk-arbusto-arbol|dk-arbol-hojas|dk-arbol-ramas|dk-dos-arboles|dk-ventana-2x2-vista|dk-ventana-bano-vista)$/.test(it.id)},
  dk:{en:'Blackline library',es:'Biblioteca Blackline',item:it=>/^dk-|^doc-/.test(it.id)},
  bath:{en:'Bathrooms',es:'Baños',family:'Baños'},
  kitchen:{en:'Kitchens',es:'Cocinas',family:'Cocinas'},
  bedroom:{en:'Bedrooms',es:'Dormitorios',family:'Dormitorios'},
  vehicles:{en:'Vehicles',es:'Vehículos',family:'Vehículos'},
  carpentry:{en:'Doors & windows',es:'Puertas y ventanas',family:'Puertas y ventanas'},
  furniture:{en:'Furniture',es:'Mobiliario',family:'Mobiliario'},
  stairs:{en:'Stairs & railings',es:'Escaleras y barandas',family:'Escaleras'},
  houses:{en:'Houses & dwellings',es:'Casas y viviendas',family:'Casas y viviendas'},
  plan:{en:'Plans',es:'Plantas',mode:'Planta'},
  section:{en:'Sections & elevations',es:'Cortes y vistas',mode:'Vistas'},
  archive:{en:'Recovered views',es:'Vistas recuperadas',item:it=>archivedView(it)},
  olymp3:{en:'2D blocks · 1,000+ vectors',es:'Bloques 2D · 1.000+ vectores',item:it=>stairOriginal(it)||/^(?:olymp3-|userdx4-)/.test(it.id)},
  imported:{en:'Imported blocks',es:'Bloques importados',item:it=>/^userdx4-/.test(it.id)},
  doorElev:{en:'Door elevations',es:'Puertas en vista',item:it=>/puerta|door/i.test(it.name)&&/vista|alzado|elevaci/i.test(it.name)},
  windowElev:{en:'Window elevations',es:'Ventanas en vista',item:it=>/ventana|ventanal|window|paño fijo|pano fijo/i.test(it.name)&&/vista|alzado|elevaci/i.test(it.name)},
  fridgeElev:{en:'Fridge elevations',es:'Heladeras en vista',item:it=>/heladera|refrigerador|fridge|freezer/i.test(it.name)&&/vista|alzado|elevaci/i.test(it.name)},
  symbol:{en:'Symbols',es:'Símbolos',cats:c=>c==='Símbolos'},
  doc:{en:'Documentation (levels, axes, sections…)',es:'Documentación (niveles, ejes, cortes…)',cats:c=>c==='Documentación'}
 };
 const KEY='cad2d-block-browser';
 let st={x:null,y:null,w:980,h:640,view:'all',cat:'',q:'',size:120,paper:'vintage-blue'};
 try{Object.assign(st,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
 // One-time palette synchronization: both entry points start with the reference blue paper.
 if(st.paperThemeRevision!==2){st.paper='vintage-blue';st.paperThemeRevision=2;try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}}
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
 const css=document.createElement('style');
 css.textContent=`#cadBlockBrowser{position:fixed;z-index:9000;display:flex;flex-direction:column;background:#141b22;border:1px solid #4a6070;border-radius:18px;box-shadow:0 26px 70px #000a;color:#e6eef3;font:13px/1.35 system-ui,-apple-system,Segoe UI,Arial,sans-serif;overflow:hidden;min-width:420px;min-height:300px}
#cadBlockBrowser .hd{display:flex;align-items:center;gap:10px;padding:10px 12px 10px 16px;background:#1b252e;border-bottom:1px solid #2d3d49;cursor:move;user-select:none}
#cadBlockBrowser .hd b{font-size:12px;letter-spacing:.08em;color:#a9cbdc;flex:1}
#cadBlockBrowser .hd button{all:unset;cursor:pointer;width:26px;height:26px;display:grid;place-items:center;border-radius:8px;color:#c9d6de;font-size:15px}
#cadBlockBrowser .hd button:hover{background:#2b3a46}
#cadBlockBrowser .tabs{display:flex;gap:6px;padding:10px 14px 0;flex-wrap:wrap}
#cadBlockBrowser .tabs button{all:unset;cursor:pointer;padding:7px 14px;border-radius:999px;border:1px solid #3b4f5d;color:#cfdbe2}
#cadBlockBrowser .tabs button.house{margin-left:auto;border-color:#d3b47a;color:#f3dcae}
#cadBlockBrowser .tabs button.on{background:#d4a748;border-color:#d4a748;color:#17120a;font-weight:700}
#cadBlockBrowser .tools{display:flex;gap:10px;align-items:center;padding:10px 14px;border-bottom:1px solid #26333d}
#cadBlockBrowser input[type=search]{flex:1;min-width:120px;background:#0e1419;border:1px solid #3b4f5d;border-radius:10px;padding:8px 12px;color:#e6eef3;font:inherit}
#cadBlockBrowser .tools label{display:flex;gap:6px;align-items:center;color:#9fb0bb;font-size:12px;white-space:nowrap}
#cadBlockBrowser .main{flex:1;display:grid;grid-template-columns:210px 1fr;min-height:0}
#cadBlockBrowser .cats{overflow:auto;border-right:1px solid #26333d;padding:8px}
#cadBlockBrowser .cats button{all:unset;box-sizing:border-box;cursor:pointer;display:flex;justify-content:space-between;width:100%;padding:7px 10px;border-radius:9px;color:#cfdbe2}
#cadBlockBrowser .cats button:hover{background:#1f2b34}#cadBlockBrowser .cats button.on{background:#24384a;color:#fff}
#cadBlockBrowser .cats small{color:#7f95a3}
#cadBlockBrowser .grid{overflow:auto;padding:12px;display:grid;gap:10px;align-content:start}
#cadBlockBrowser .card{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid #33475a;border-radius:12px;background:#10171d;color:#dce9f2;min-width:0}
#cadBlockBrowser .card:hover{border-color:#9adff3;background:#132029}#cadBlockBrowser .card.armed{border-color:#d4a748;box-shadow:0 0 0 3px #d4a74833}
#cadBlockBrowser .card .nm{font-size:12px;color:#e8eef2;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
#cadBlockBrowser .card .mt{font-size:11px;color:#8fd0e4}
#cadBlockBrowser .card .pro{align-self:flex-start;font-size:9px;font-weight:700;padding:1px 6px;border-radius:6px;background:#c79a3a;color:#111}
#cadBlockBrowser .card .archive-label{align-self:flex-start;font-size:9px;letter-spacing:.04em;color:#b9b2a4;border:1px solid #687078;border-radius:5px;padding:1px 5px}
#cadBlockBrowser.visual .card .archive-label{color:#6a5846;border-color:#b5a385}
#cadBlockBrowser .ft{padding:7px 14px;border-top:1px solid #26333d;color:#8ea2ae;font-size:12px}
#cadBlockBrowser .rz{position:absolute;z-index:2}#cadBlockBrowser .rz.e{right:0;top:0;bottom:0;width:7px;cursor:ew-resize}#cadBlockBrowser .rz.s{left:0;right:0;bottom:0;height:7px;cursor:ns-resize}
#cadBlockBrowser .rz.w{left:0;top:0;bottom:0;width:7px;cursor:ew-resize}#cadBlockBrowser .rz.n{left:0;right:0;top:0;height:5px;cursor:ns-resize}
#cadBlockBrowser .rz.se{right:0;bottom:0;width:18px;height:18px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 55%,#6c8597 55%,#6c8597 62%,transparent 62%,transparent 72%,#6c8597 72%,#6c8597 79%,transparent 79%)}
/* Architectural cream-background visual catalog: no changes to CAD workspace/theme. */
#cadBlockBrowser.visual{background:#efe4cc;border-color:#a88b60;color:#272921}
#cadBlockBrowser.visual .hd{background:#ddcba8;border-color:#baa17c}
#cadBlockBrowser.visual .hd b{color:#47392c}
#cadBlockBrowser.visual .hd button{color:#3c3429}
#cadBlockBrowser.visual .hd button:hover{background:#d1bd98}
#cadBlockBrowser.visual .tabs{background:#eee0c1}
#cadBlockBrowser.visual .tabs button{color:#4b4232;border-color:#c4ad83}
#cadBlockBrowser.visual .tabs button.on{background:#73562e;border-color:#73562e;color:#fffaf0}
#cadBlockBrowser.visual .tools{background:#f3e8d3;border-color:#ccb997}
#cadBlockBrowser.visual .tools label{color:#4b4539}
/* Match only the DXF import button to the existing palette. */
#cadBlockBrowser .tools button[data-a="local-pack"]{appearance:none;-webkit-appearance:none;box-sizing:border-box;background:#1b252e;border:1px solid #3b4f5d;color:#cfdbe2;font:inherit;font-weight:500;border-radius:9px;padding:7px 14px;min-height:34px;cursor:pointer;white-space:nowrap;box-shadow:none}
#cadBlockBrowser .tools button[data-a="local-pack"]:hover{background:#273943;border-color:#82bbd2}
#cadBlockBrowser .tools button[data-a="local-pack"]:active{filter:brightness(.94)}
#cadBlockBrowser .tools button[data-a="local-pack"]:focus-visible{outline:2px solid #82bbd2;outline-offset:3px}
#cadBlockBrowser.visual .tools button[data-a="local-pack"]{background:#f3e8d3;border-color:#c4ad83;color:#4b4232}
#cadBlockBrowser.visual .tools button[data-a="local-pack"]:hover{background:#e7d7b9;border-color:#927447}
#cadBlockBrowser.visual .tools button[data-a="local-pack"]:focus-visible{outline-color:#927447}
.bl-light #cadBlockBrowser:not(.visual) .tools button[data-a="local-pack"]{background:#f4f6f7;border-color:#9aaab3;color:#354550}
.bl-light #cadBlockBrowser:not(.visual) .tools button[data-a="local-pack"]:hover{background:#e4ebef;border-color:#57778a}
.bl-light #cadBlockBrowser:not(.visual) .tools button[data-a="local-pack"]:focus-visible{outline-color:#57778a}

#cadBlockBrowser.visual input[type=search]{background:#fffaf0;color:#29302b;border-color:#c7b28c}
#cadBlockBrowser.visual .cats{background:#e7d7b9;border-color:#cab38b}
#cadBlockBrowser.visual .cats button{color:#3e3a31}
#cadBlockBrowser.visual .cats button.on{background:#fdf7e9;color:#2d2920}
#cadBlockBrowser.visual .cats button:hover{background:#f4e8d0}
#cadBlockBrowser.visual .cats small{color:#695943}
#cadBlockBrowser.visual .grid{background:#f3ead8;gap:14px}
#cadBlockBrowser.visual .card{background:#fffaf0;color:#2c302f;border:1px solid #cbb796;border-radius:8px;padding:12px;box-shadow:0 3px 10px #765b3012}
#cadBlockBrowser.visual .card:hover{background:#fffcf6;border-color:#897047;box-shadow:0 4px 16px #765b3033}
#cadBlockBrowser.visual .card.armed{border-color:#815b28;box-shadow:0 0 0 3px #bfa16f66}
#cadBlockBrowser.visual .card svg{max-width:100%;overflow:visible}
#cadBlockBrowser .paper-palette{display:none;align-items:center;gap:9px;flex-wrap:wrap;padding:2px 0}
#cadBlockBrowser.visual .paper-palette{display:flex}
#cadBlockBrowser .paper-palette button{all:unset;display:block;box-sizing:border-box;cursor:pointer;width:23px;height:23px;flex:0 0 23px;border-radius:50%;background:var(--paper-swatch);border:1px solid #9c8b70}
#cadBlockBrowser .paper-palette button:hover{transform:scale(1.1)}
#cadBlockBrowser .paper-palette button[aria-pressed=true]{outline:2px solid #8a6231;outline-offset:2px}
#cadBlockBrowser.visual .card .preview{display:grid;place-items:center;padding:7px;background:var(--paper-bg,#fffaf0);border:1px solid #c8bca8;border-radius:4px;color:var(--paper-ink,#293238);width:100%;box-sizing:border-box;min-width:0}
#cadBlockBrowser.visual .card .preview svg{color:inherit}
#cadBlockBrowser .static-block-preview{filter:var(--static-preview-filter,none);max-height:220px}
/* Static SVGs use dark ink; adapt only their presentation to the browser theme. */
#cadBlockBrowser:not(.visual) .static-block-preview{filter:brightness(0) invert(.88)}
.bl-light #cadBlockBrowser:not(.visual) .static-block-preview{filter:none}
#cadBlockBrowser.visual .tools{flex-wrap:wrap}
#cadBlockBrowser.visual .paper-palette{flex:1 0 auto}
#cadBlockBrowser.visual .card .nm{color:#35362e;font-weight:600}
#cadBlockBrowser.visual .card .mt{color:#725b39}
#cadBlockBrowser.visual .ft{background:#eee0c1;border-color:#c6ae87;color:#4f493d}
#cadBlockBrowser.min .tabs,#cadBlockBrowser.min .tools,#cadBlockBrowser.min .main,#cadBlockBrowser.min .ft,#cadBlockBrowser.min .rz{display:none}
#cadBlockBrowser.min{min-height:0;height:auto!important}
@media (max-width:640px){#cadBlockBrowser .main{grid-template-columns:1fr}#cadBlockBrowser .cats{display:none}}
.bl-light #cadBlockBrowser{background:#f6f8fa;color:#16212a;border-color:#b8c5ce}
.bl-light #cadBlockBrowser .hd{background:#e6edf2;border-color:#cbd6dd}.bl-light #cadBlockBrowser .hd b{color:#2b5468}.bl-light #cadBlockBrowser .hd button{color:#2a3a44}
.bl-light #cadBlockBrowser .card{background:#fff;color:#1f2b33;border-color:#c8d3da}.bl-light #cadBlockBrowser .card .nm{color:#16212a}.bl-light #cadBlockBrowser .card .mt{color:#21708a}
.bl-light #cadBlockBrowser .cats button,.bl-light #cadBlockBrowser .tabs button{color:#22323c}.bl-light #cadBlockBrowser .cats button.on{background:#d5e6ef}
.bl-light #cadBlockBrowser input[type=search]{background:#fff;color:#16212a;border-color:#b8c5ce}
.bl-light #cadBlockBrowser.visual{background:#efe4cc;color:#272921}
.bl-light #cadBlockBrowser.visual .hd{background:#ddcba8}
.bl-light #cadBlockBrowser.visual .card{background:#fffaf0;color:#293238;border-color:#cbb796}
.bl-light #cadBlockBrowser.visual .card .nm{color:#35362e}
.bl-light #cadBlockBrowser.visual .card .mt{color:#725b39}
.bl-light #cadBlockBrowser.visual input[type=search]{background:#fffaf0;color:#29302b;border-color:#c7b28c}`;
 css.textContent+=`
#cadBlockBrowser.compact-search{min-width:0;min-height:0;border-radius:18px}
#cadBlockBrowser.compact-search .tabs,#cadBlockBrowser.compact-search .cats,#cadBlockBrowser.compact-search .tools label,#cadBlockBrowser.compact-search .paper-palette,#cadBlockBrowser.compact-search [data-a=local-pack],#cadBlockBrowser.compact-search [data-a=max],#cadBlockBrowser.compact-search .rz{display:none}
#cadBlockBrowser.compact-search .main{grid-template-columns:minmax(0,1fr)}
#cadBlockBrowser.compact-search .grid{gap:8px;padding:8px;grid-auto-rows:minmax(0,1fr);align-content:start}
#cadBlockBrowser.compact-search .card{min-height:0;padding:6px;gap:3px;overflow:hidden}
#cadBlockBrowser.compact-search .card .preview{min-height:0!important;flex:1;height:76px;padding:3px;overflow:hidden}
#cadBlockBrowser.compact-search .card .preview svg,#cadBlockBrowser.compact-search .card .preview img{height:100%!important;max-height:76px!important;width:100%}
#cadBlockBrowser.compact-search .card .nm,#cadBlockBrowser.compact-search .card .mt{font-size:11px;line-height:1.2}
#cadBlockBrowser.compact-search .ft{display:flex;align-items:center;justify-content:space-between;gap:5px;padding:7px 10px}
#cadBlockBrowser.compact-search .ft button{border:1px solid #b8a17a;border-radius:7px;background:#fffaf0;color:#51432e;padding:4px 9px;cursor:pointer}
#cadBlockBrowser.compact-search .ft button:disabled{opacity:.35;cursor:default}
#cadBlockBrowser.compact-search.min .ft{display:none}
`;
 css.textContent+=`
#cadBlockBrowser .arq-source-tabs,#cadBlockBrowser .arq-ref-filters,#cadBlockBrowser .arq-filter-strip{display:none}
/* One scrollable line for sources, actions, area and typology filters. */
#cadBlockBrowser.web-reference:not(.min) .arq-filter-strip{display:flex;flex:none;min-width:0;max-width:100%;box-sizing:border-box;align-items:center;gap:5px;padding:4px 9px;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:thin;background:#ede2cc}
#cadBlockBrowser.web-reference .arq-filter-strip :is(.arq-source-tabs,.web-links,.area-links){flex:none;flex-wrap:nowrap;padding:0;align-items:center}
#cadBlockBrowser .arq-filter-strip button{flex:none;white-space:nowrap}
#cadBlockBrowser .arq-filter-strip:focus-visible{outline:2px solid #8cb6ca;outline-offset:-2px}
#cadBlockBrowser.visual.web-reference.house-gallery .arq-filter-strip{background:#292f37;scrollbar-color:#687582 #292f37}
#cadBlockBrowser.web-reference:not(.min) .arq-source-tabs,#cadBlockBrowser.live-refs:not(.min) .arq-ref-filters{display:flex;flex-wrap:wrap;gap:5px;padding:5px 9px;background:#ede2cc;flex-shrink:0}
#cadBlockBrowser .arq-source-tabs button,#cadBlockBrowser .arq-ref-filters button,#cadBlockBrowser .arq-ref-filters select{border:1px solid #b8a17a;background:#fffaf0;color:#51432e;border-radius:6px;padding:5px 9px;font-size:12px;cursor:pointer}
#cadBlockBrowser .arq-source-tabs button[aria-selected=true]{background:#85683e;color:white}
#cadBlockBrowser.live-refs .web-links,#cadBlockBrowser.live-refs .area-links{display:none!important}
#cadBlockBrowser.live-refs .grid{display:block!important;columns:3 170px;column-gap:10px;padding:10px;overflow:auto}
#cadBlockBrowser.web-reference.live-refs .web-card{display:inline-flex;width:100%;box-sizing:border-box;break-inside:avoid;margin:0 0 10px;vertical-align:top}
#cadBlockBrowser.web-reference.live-refs .web-card img{width:100%;height:auto;min-height:0;max-height:290px;object-fit:contain;flex:none;display:block}
#cadBlockBrowser.web-reference.live-refs .web-card a{white-space:normal;overflow-wrap:anywhere;font-size:12px}
#cadBlockBrowser .web-links{display:none}
#cadBlockBrowser.web-reference .web-links{display:flex;gap:4px;flex-wrap:wrap;padding:5px 9px;background:#ede2cc}
#cadBlockBrowser.web-reference .tools{padding:6px 9px}
#cadBlockBrowser.house-gallery .web-links{display:none}
#cadBlockBrowser.house-gallery .area-links button[aria-pressed=true]{background:#85683e;color:#fff}
#cadBlockBrowser.visual.web-reference button[data-ref-type][aria-pressed=true]{background:#85683e;color:#fff}
#cadBlockBrowser.house-gallery .grid{grid-template-rows:repeat(2,minmax(170px,1fr));overflow:auto;gap:10px;padding:10px}
#cadBlockBrowser.house-gallery .web-card img{height:0;flex:1 1 0;min-height:100px;width:100%;object-fit:contain;display:block;background:#fff}
#cadBlockBrowser.compact-search .rz.se{display:block;touch-action:none;z-index:10}
#cadBlockBrowser.web-reference .web-card img{height:0;flex:1 1 70px;min-height:48px;max-height:none}
#cadBlockBrowser.web-reference .area-links{display:flex;flex-wrap:wrap;gap:4px;padding:4px 9px;background:#ede2cc}
#cadBlockBrowser.web-reference .area-links button{border:1px solid #b8a17a;background:#fffaf0;color:#51432e;border-radius:6px;padding:3px 7px;cursor:pointer;font-size:11px}
#cadBlockBrowser:not(.web-reference) .area-links,#cadBlockBrowser.min .area-links{display:none}
#cadBlockBrowser.web-reference .tools input{min-width:0}
#cadBlockBrowser.web-reference .grid{grid-template-rows:none;grid-auto-rows:minmax(230px,auto);align-content:start;overflow-y:auto;min-height:0}
#cadBlockBrowser.web-reference .main{min-height:0;overflow:hidden}
#cadBlockBrowser.web-reference .web-card .plan-preview{height:160px;min-height:160px;flex:none;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:5px;overflow:hidden}
#cadBlockBrowser.web-reference .web-card .plan-preview img{display:block;width:100%;height:100%;min-height:0;object-fit:contain;flex:none}
#cadBlockBrowser.web-reference .web-card .plan-preview span{padding:10px;text-align:center;color:#75674f;font-size:12px}
#cadBlockBrowser.web-reference .web-card a{flex:none;min-height:14px}
#cadBlockBrowser.web-reference .web-card>span{flex:none}
#cadBlockBrowser.web-reference .web-card button{min-height:29px}
#cadBlockBrowser.web-reference .web-links,#cadBlockBrowser.web-reference .area-links,#cadBlockBrowser.web-reference .tools{flex-shrink:0}
#cadBlockBrowser.web-reference .web-card{display:flex;flex-direction:column;min-height:0;padding:5px;gap:3px;border:1px solid #cbb796;border-radius:8px;background:#fffaf0;color:#293238;overflow:hidden}
#cadBlockBrowser.web-reference .web-card img{width:100%;min-height:0;flex:1;object-fit:contain;background:#fff}
#cadBlockBrowser.web-reference .web-card a{color:#59482d;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cadBlockBrowser.web-reference .web-card button,#cadBlockBrowser.web-reference .web-links button{border:1px solid #b8a17a;background:#fffaf0;color:#51432e;border-radius:6px;padding:3px 6px;cursor:pointer;font-size:11px}
#cadBlockBrowser.web-reference.min .web-links{display:none}
/* ArqAssist uses the same cream gallery cards, paper and ink as the full visual gallery. */
#cadBlockBrowser.visual.arq-block-search .grid{gap:10px;padding:10px;grid-auto-rows:max-content;align-content:start;align-items:start;overflow:auto}
#cadBlockBrowser.visual.arq-block-search .card{min-height:0;min-width:0;padding:8px;gap:4px;overflow:hidden}
#cadBlockBrowser.visual.arq-block-search .card .preview{background:var(--paper-bg,#f5f8f9);border:1px solid #c8bca8;color:var(--paper-ink,#293238);padding:8px;flex:0 0 116px;height:116px;max-height:116px;min-height:0!important;overflow:hidden;isolation:isolate;grid-template: minmax(0,1fr)/minmax(0,1fr)}
#cadBlockBrowser.visual.arq-block-search .card .preview svg,#cadBlockBrowser.visual.arq-block-search .card .preview img{display:block;width:100%;height:100%!important;max-height:100%!important;object-fit:contain;max-width:100%;min-width:0;min-height:0;overflow:hidden}
#cadBlockBrowser.visual.arq-block-search .card .nm{font-size:12px;line-height:1.35}
#cadBlockBrowser.visual.arq-block-search .card .mt{font-size:11px;line-height:1.35}
#cadBlockBrowser.visual .card .preview .uploaded-cad-preview{background:transparent;mix-blend-mode:multiply;filter:contrast(1.4);object-fit:contain}
#cadBlockBrowser.visual .card .preview svg.personal-cad-preview{background:transparent!important}
#cadBlockBrowser.visual[data-paper-tone=light] .card .preview{isolation:isolate}
#cadBlockBrowser.visual[data-paper-tone=light] .card .preview img{background:transparent;mix-blend-mode:multiply}
#cadBlockBrowser.visual[data-paper-tone=dark] .card .preview .uploaded-cad-preview{mix-blend-mode:screen;filter:invert(1) contrast(1.4)}
#cadBlockBrowser.visual.web-reference .web-card .plan-preview{background:#f5f8f9;border-color:#c8bca8;isolation:isolate}
#cadBlockBrowser.visual.web-reference .web-card .plan-preview img{background:transparent;mix-blend-mode:multiply}

/* Drawing sheets: size rows from complete card contents, not available panel height. */
#cadBlockBrowser.visual.web-reference.sheet-gallery:not(.live-refs) .grid{grid-template-rows:none;grid-auto-rows:max-content;align-content:start;align-items:start;overflow-y:auto;min-height:0}
#cadBlockBrowser.visual.web-reference.sheet-gallery .web-card{box-sizing:border-box;min-width:0;min-height:max-content;overflow:visible;padding:7px;gap:5px}
#cadBlockBrowser.visual.web-reference.sheet-gallery .web-card .plan-preview{height:136px;min-height:136px;flex:0 0 136px}
#cadBlockBrowser.visual.web-reference.sheet-gallery .web-card>span{white-space:normal;overflow-wrap:anywhere;line-height:1.35}
#cadBlockBrowser.visual.web-reference.sheet-gallery .web-card> a{white-space:normal;overflow-wrap:anywhere;line-height:1.3}
#cadBlockBrowser.visual.web-reference.sheet-gallery .sheet-actions{display:flex;gap:5px;flex:none;align-items:stretch;min-height:34px}
#cadBlockBrowser.visual.web-reference.sheet-gallery .sheet-actions button,#cadBlockBrowser.visual.web-reference.sheet-gallery .sheet-actions .sheet-download{box-sizing:border-box;min-height:34px;background:#fffaf0;color:#51432e;border:1px solid #b8a17a;border-radius:6px;padding:6px 9px;line-height:1.25;white-space:normal;text-align:center;font-size:11px}
#cadBlockBrowser.visual.web-reference.sheet-gallery .sheet-actions button{min-width:0;flex:1}
#cadBlockBrowser.visual.web-reference.sheet-gallery .sheet-actions .sheet-download{display:flex;align-items:center;justify-content:center;flex:none;text-decoration:none}
#cadBlockBrowser.visual.web-reference.sheet-gallery .sheet-actions button:hover,#cadBlockBrowser.visual.web-reference.sheet-gallery .sheet-download:hover{background:#e9dcc2}
#cadBlockBrowser.web-reference.sheet-gallery:not(.live-refs) .area-links [data-area],#cadBlockBrowser.web-reference.sheet-gallery:not(.live-refs) .area-links [data-typology]{display:none}
#cadBlockBrowser.web-reference.sheet-gallery:not(.live-refs) .area-links [data-web=sheets]{background:#85683e;color:#fff}


/* Four plan sheets in one row, with a charcoal palette and neutral grey paper. */
#cadBlockBrowser.visual.web-reference.house-gallery{background:#242930;color:#e4e8ec;border-color:#515a65;color-scheme:dark}
#cadBlockBrowser.visual.web-reference.house-gallery .hd,#cadBlockBrowser.visual.web-reference.house-gallery .tools,#cadBlockBrowser.visual.web-reference.house-gallery .arq-source-tabs,#cadBlockBrowser.visual.web-reference.house-gallery .area-links,#cadBlockBrowser.visual.web-reference.house-gallery .ft{background:#292f37;border-color:#464f59;color:#e4e8ec}
#cadBlockBrowser.visual.web-reference.house-gallery .hd b,#cadBlockBrowser.visual.web-reference.house-gallery .hd button{color:#e4e8ec}
#cadBlockBrowser.visual.web-reference.house-gallery input[type=search],#cadBlockBrowser.visual.web-reference.house-gallery button:not([data-a]){background:#20252b;color:#e4e8ec;border-color:#535d68}
#cadBlockBrowser.visual.web-reference.house-gallery button[aria-pressed=true],#cadBlockBrowser.visual.web-reference.house-gallery button[aria-selected=true]{background:#435664;color:#fff;border-color:#8cb6ca}
#cadBlockBrowser.visual.web-reference.house-gallery .grid{display:grid;grid-template-rows:minmax(0,1fr);grid-auto-rows:minmax(0,1fr);align-content:stretch;align-items:stretch;background:#1b2026;overflow:hidden;gap:10px;padding:10px;touch-action:pan-y;user-select:none;cursor:grab;overscroll-behavior:contain}
#cadBlockBrowser.visual.web-reference.house-gallery .grid:focus-visible{outline:2px solid #8cb6ca;outline-offset:-2px}
#cadBlockBrowser.visual.web-reference.house-gallery .grid.is-swiping{cursor:grabbing}
#cadBlockBrowser.visual.web-reference.house-gallery .web-card{background:#30363e;color:#e4e8ec;border:1px solid #515a65;min-width:0;min-height:0;padding:7px;gap:5px;box-shadow:0 3px 10px #0004;transform:translateX(var(--house-drag,0px))}
#cadBlockBrowser.visual.web-reference.house-gallery .web-card .plan-preview{background:#b5b9bd;border:1px solid #8c939a;min-height:0;height:0;flex:1 1 0;padding:6px;box-sizing:border-box}
#cadBlockBrowser.visual.web-reference.house-gallery .web-card .plan-preview img{background:transparent;mix-blend-mode:multiply;filter:contrast(1.18);pointer-events:none}
#cadBlockBrowser.visual.web-reference.house-gallery .web-card .plan-preview span{color:#263039}
#cadBlockBrowser.visual.web-reference.house-gallery .web-card a{color:#c8e1ee;font-size:11px}
#cadBlockBrowser.visual.web-reference.house-gallery .web-card>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#cadBlockBrowser.visual.web-reference.house-gallery .grid[data-slide="1"] .web-card{animation:house-sheet-next .25s cubic-bezier(.2,.7,.2,1)}
#cadBlockBrowser.visual.web-reference.house-gallery .grid[data-slide="-1"] .web-card{animation:house-sheet-prev .25s cubic-bezier(.2,.7,.2,1)}
@keyframes house-sheet-next{from{transform:translateX(18%);opacity:.55}to{transform:translateX(0);opacity:1}}
@keyframes house-sheet-prev{from{transform:translateX(-18%);opacity:.55}to{transform:translateX(0);opacity:1}}
@media(prefers-reduced-motion:reduce){#cadBlockBrowser.visual.web-reference.house-gallery .grid .web-card{animation:none!important}}
#cadBlockBrowser.site-plans-gallery.house-gallery .area-links [data-web]:not([data-web=all-houses]):not([data-area]):not([data-storeys]){display:none}
`;document.head.append(css);

 let el=null,armedId=null,visibleCount=st.view==='olymp3'?18:72;
 const pageSize=()=>st.view==='visual'?12:st.view==='olymp3'?18:72;
 let catalogOpening=null,selectionEpoch=0;
 function loadOlimpiadas(){const pkg=window.CAD2D_OLYMPIADAS3;
  if(!pkg||pkg.catalogReady||catalogOpening||pkg.loaded===pkg.total)return;
  catalogOpening=(async()=>{
   try{await pkg.loadCatalog();paint()}
   catch(err){CORE.toast(T('Block catalog unavailable. Reopen the gallery to retry.','Catálogo de bloques no disponible. Volvé a abrir la galería para reintentar.'))}
  })().catch(err=>CORE.toast('Bloques 2D: '+err.message)).finally(()=>{catalogOpening=null});
 }
 function galleryItems(){
  const base=LIB.library,remote=window.CAD2D_OLYMPIADAS3?.catalog||[];
  if(!remote.length)return base;
  const ids=new Set(base.map(it=>it.id)),sources=new Set(base.map(it=>String(it.source||'').toLowerCase()).filter(Boolean));
  return base.concat(remote.filter(it=>!ids.has(it.id)&&!sources.has(String(it.source||'').toLowerCase())));
 }
 // Quality gate: the temporary schematic views26 set remains in source for
 // backward compatibility, but is not advertised as production CAD drafting.
 // Quality review hid older schematic views, not their editable geometry.
 // Recover access only in view-specific tabs, retaining curated main gallery.
 const archivedView=it=>Boolean(it.hideFromGallery||/^views26-/.test(it.id));
 const archiveTabs=new Set(['section','archive','doorElev','windowElev','fridgeElev']);
 const items=()=>galleryItems().filter(it=>(commandGallery&&String(st.q||'').trim())||(!/^views26-/.test(it.id)&&
   (!it.hideFromGallery||(archiveTabs.has(st.view)&&it.hideFromGallery&&/^(?:cv-|vm-|alz-)/.test(it.id))||(stairOriginal(it)&&['all','visual','olymp3','stairs','plan','section'].includes(st.view)))));
 const familyOf=it=>{
  const id=String(it.id||'').toLowerCase(),c=String(it.cat||'').toLowerCase(),n=String(it.name||'').toLowerCase();
  // Explicit botanical names and source IDs take precedence over generic keyword matches.
  if(/árbol|arbol|arbusto|palmera|vegetaci[oó]n|planta ornamental|planta en maceta|follaje|con[ií]fera|cactus|\b(?:tree|trees|shrub|shrubs|bush|bushes|foliage|potted plant)\b/.test(n)||/^(?:olymp3-|olymp2-)?ca[-_]arb[-_]/.test(id))return 'Exterior';
  if(stairFamily(it))return 'Escaleras';
  if(/^(?:casas?(?: y viviendas)?|viviendas?|houses?(?: & dwellings| plans)?|homes?|dwellings?|residential)$/i.test(c)||/^(?:3d\s+)?(?:casas?|viviendas?|houses?|homes?|dwellings?)(?:\s|$)/i.test(n))return 'Casas y viviendas';
  if(/^userdx4-/.test(it.id))return it.cat||'Sin clasificar';
  if(/sanit|bañ|bath|inodoro|bidet|lavatorio|ducha|mingitorio|vanitory|bañera|jacuzzi|wc\b|toilet|urinal|shower/.test(c+' '+n)||/^san-|^ca_ba_/.test(id))return 'Baños';
  if(/cocina|kitchen|heladera|freezer|horno|anafe|lavavajillas|microondas|campana|extractor|cafetera|lavarropas|secarropas|vinoteca|induc|refrig/.test(c+' '+n)||/^kq-|^ca_co_/.test(id))return 'Cocinas';
  if(/dormitorio|bedroom|cama|cucheta|cuna|colchón|mattress|bunk|crib|placard/.test(c+' '+n)||/^dor-|^ca_dorm/.test(id))return 'Dormitorios';
  if(/vehículo|\bauto(?:s|móvil|móviles)?\b|camión|colectivo|\b(?:bus|buses|autobús|autobuses|omnibus|ómnibus|pickup|van|vans|car|cars|truck|trucks)\b|furgón|coupé|tractor|\bmoto(?:s|cicleta|cicletas)?\b|biciclet|vehic/.test(c+' '+n)||/^veh-|^ca_auto|^ca_v_(?:bus|cam|moto)/.test(id))return 'Vehículos';
  if(/puerta|ventana|carpinter|persiana|abertura|door|window|marco|muro cortina|dvh|opening|umbral/.test(c+' '+n)||/^alz-puerta|^ca_puerta/.test(id))return 'Puertas y ventanas';
  if(/escritorio|oficina|office|mesa reunión/.test(c+' '+n)||/^ca_ofic/.test(id))return 'Oficina';
  if(/mobili|furniture|sillón|sofá|silla|mesa|estante|biblioteca|mueble|shelf|sofa|chair|desk/.test(c+' '+n)||/^mob-|^ca_mueb/.test(id))return 'Mobiliario';
  if(/exterior|outdoor|árbol|arbusto|planta ornamental|palmera|tree/.test(c+' '+n)||/^ext-|^ca_arb/.test(id))return 'Exterior';
  if(/persona|people|person|figura humana/.test(c+' '+n)||/^pv-|^ca_pers/.test(id))return 'Personas';
  if(/símbolo|symbol/.test(c+' '+n))return 'Símbolos';
  if(/document|cota|nivel|eje/.test(c+' '+n))return 'Documentación';
  return it.cat||'Otros';
 };
 const modeOf=it=>{
  const n=String(it.name||'').toLowerCase(),id=String(it.id||'').toLowerCase(),c=String(it.cat||'');
  if(/corte|sección|section|perfil|sectional/.test(n)||/\bsection\b/.test(id))return 'Corte';
  if(/vista|alzado|elevac|frontal|posterior|lateral|elevation/.test(n)||c==='Alzados'||c==='Mobiliario en vista'||/^ca_puerta_elev|^bl-view-window-|^olymp2-ca-puerta-elev/.test(id))return 'Alzado';
  if(c==='Cortes y vistas'||c==='Mobiliario en vista')return 'Alzado';
  return 'Planta';
 };
 const inView=it=>{const v=VIEWS[st.view];if(!v)return true;if(v.item)return v.item(it);
  if(v.family)return familyOf(it)===v.family;
  if(v.mode==='Planta')return modeOf(it)==='Planta'&&it.cat!=='Símbolos'&&it.cat!=='Documentación';
  if(v.mode==='Vistas')return modeOf(it)!=='Planta';
  return !v.cats||v.cats(it.cat)};
 const groupOf=it=>VIEWS[st.view]?.family?modeOf(it):familyOf(it);
 const cm=v=>Math.round(v*100);
 const blockTerms=[
 ['anafe anafes cooktop cooktops hob hobs placa',/\b(?:anafes?|cooktops?|hobs?|placa de coccion)\b/],
 ['horno hornos oven ovens',/\b(?:hornos?|ovens?)\b/],
 ['cocina a gas|gas stove|stove|estufa',/\b(?:cocina a gas|gas stove|stoves?|ranges?|cocina con horno)\b/],
 ['microondas microwave microwaves',/\b(?:microondas|microwaves?)\b/],
 ['palmera palmeras palm',/\b(?:palmeras?|palm)\b/],
 ['persona personas person people',/\b(?:personas?|person|people|human)\b/],
 ['camion camiones truck trucks',/\b(?:camion(?:es)?|trucks?)\b/],
 ['bicicleta bicicletas bicycle bicycles',/\b(?:bicicletas?|bicycles?|bikes?)\b/],
 ['moto motos motorcycle motorcycles',/\b(?:motos?|motocicletas?|motorcycles?)\b/],
 ['inodoro toilet toilets inodoros wc retrete retretes',/\b(?:inodoros?|toilets?|wc|retretes?|water closet)\b/],
 ['bidet bidets bidé bidés bides',/\b(?:bidet|bide)s?\b/],
 ['lavabo lavatorio bacha sink washbasin',/\b(?:lavabos?|lavatorios?|bachas?|sinks?|washbasins?|vanitory)\b/],
 ['ducha shower showers duchas',/\b(?:duchas?|showers?)\b/],
 ['bañadera bañera bathtub bathtubs banadera banera',/\b(?:banaderas?|baneras?|bathtubs?)\b/],
 ['puerta puertas door doors',/\b(?:puertas?|doors?)\b/],
 ['ventana ventanas window windows',/\b(?:ventanas?|ventanales?|windows?)\b/],
 ['escalera escaleras stair stairs staircase',/\b(?:escaleras?|stairs?|staircases?)\b/],
 ['heladera refrigerador fridge refrigerator',/\b(?:heladeras?|refrigeradores?|fridges?|refrigerators?)\b/],
 ['silla sillas chair chairs',/\b(?:sillas?|chairs?)\b/],
 ['mesa mesas table tables',/\b(?:mesas?|tables?)\b/],
 ['cama camas bed beds',/\b(?:camas?|beds?)\b/],
 ['sofa sofá sillon sillón couch',/\b(?:sofas?|sillones?|sillon|couches?|couch)\b/],
 ['auto autos car cars coche coches',/\b(?:autos?|automoviles?|automovil|cars?|coches?)\b/],
 ['arbol árbol tree trees arboles árboles',/\b(?:arbol(?:es)?|trees?)\b/]
 ];
 const normalizeTerm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 const termIndex=new Map(blockTerms.flatMap(([keys,re])=>(keys.includes('|')?keys.split('|'):keys.split(' ')).map(k=>[normalizeTerm(k),re])));
 // Shared name matching for native, imported, personal and document CAD blocks.
 const matchNorm=s=>normalizeTerm(s).replace(/[^a-z0-9]+/g,' ').trim();
 const matchWords=s=>matchNorm(s).split(/\s+/).filter(Boolean);
 const wordForms=w=>[w,...(w.length>3&&w.endsWith('s')?[w.slice(0,-1)]:[]),...(w.length>4&&w.endsWith('es')?[w.slice(0,-2)]:[])];
 function editDistance(a,b){let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;}return row[b.length];}
 const residentialWords=['casa','casas','vivienda','viviendas','house','houses','home','homes','dwelling','dwellings'];
 const isHouseBlockQuery=raw=>/^(?:(?:plantas?|planos?|floor plans?|plans?)\s+(?:de\s+|of\s+)?)?(?:casas?|viviendas?|houses?|homes?|dwellings?)(?:\s|$)/.test(matchNorm(raw));
 const extraAliases=[
 [residentialWords.join(' '),residentialWords.join(' ')],
 ['auto autos automovil automoviles coche coches car cars vehicle vehicles vehiculo vehiculos','auto autos automovil automoviles coche coches car cars vehicle vehicles vehiculo vehiculos'],
 ['bidet bidets bide bides','bidet bidets bide bides'],
 ['enchufe enchufes tomacorriente tomacorrientes toma socket outlet','enchufe enchufes tomacorriente tomacorrientes toma socket outlet'],
 ['grifo griferia canilla faucet tap','grifo griferia canilla faucet tap'],
 ['baranda barandas pasamanos railing handrail','baranda barandas pasamanos railing handrail'],
 ['sillon sillones sofa sofas couch couches','sillon sillones sofa sofas couch couches'],
 ['lavatorio lavatorios lavabo lavabos washbasin basin vanitory bacha','lavatorio lavatorios lavabo lavabos washbasin basin vanitory bacha'],
 ['discapacitado discapacitados accesible accessible wheelchair pmr','discapacitado discapacitados accesible accessible wheelchair pmr'],
 ['computadora ordenador computer pc','computadora ordenador computer pc'],
 ['camioneta camionetas pickup suv','camioneta camionetas pickup suv']
 ].map(([a,b])=>[a.split(' '),b.split(' ')]);
 const aliasesFor=w=>extraAliases.find(([a])=>a.includes(w))?.[1]||[];
 function wordMatch(w,words,allowFuzzy=true){
  const forms=wordForms(w),aliases=aliasesFor(w),rx=termIndex.get(w);
  if(words.some(t=>forms.some(v=>wordForms(t).includes(v))))return 0;
  if(words.some(t=>aliases.includes(t))||(rx&&rx.test(words.join(' '))))return 1;
  if(residentialWords.includes(w))return -1; // Never confuse casa with cama, caja or similarly spelled blocks.
  if(w.length>=3&&!termIndex.has(w)&&!aliases.length&&words.some(t=>t.startsWith(w)&&t.length<=w.length+7))return 2;
  if(allowFuzzy&&w.length>=4&&words.some(t=>t.length>=4&&Math.abs(t.length-w.length)<=(w.length>=7?2:1)&&editDistance(w,t)<=(w.length>=7?2:1)))return 4;
  return -1;
 }
 function nameMatchRank(raw,primary,secondary='',category=''){
  const q=matchNorm(raw),p=matchNorm(primary),s=matchNorm(secondary),cat=matchNorm(category);
  if(!q)return 0;if(q===p)return 0;
  const words=matchWords(q),pw=matchWords(p),sw=matchWords(s),cw=matchWords(cat);let rank=0;
  for(const w of words){let n=wordMatch(w,pw);if(n<0){n=wordMatch(w,sw);if(n>=0)n+=8;}
   // A known object must match its name/identifier, never an entire unrelated category.
   if(n<0&&!termIndex.has(w)&&!aliasesFor(w).length){n=wordMatch(w,cw,false);if(n>=0)n+=18;}
   if(n<0)return -1;rank+=n;
  }return rank+1;
 }
 function blockQuery(raw){
  const q=normalizeTerm(raw).replace(/^\s*(?:(?:buscar|busca|mostrar|insertar|colocar|search|find|show|insert|place)\s+)?(?:bloques?|blocks?)\s+(?:de\s+|of\s+)?/,'').replace(/^\s*(?:buscar|busca|mostrar|insertar|colocar|search|find|show|insert|place)\s+/,'');
  const mode=/\b(?:cortes?|secciones?|seccion|sections?|sectional|cross.section)\b/.test(q)?'Corte':/\b(?:vistas?|alzados?|elevaciones?|elevacion|elevations?|front|side|frontal|laterales?|perfil|posterior|rear|costado|frente|trasera|trasero|atras|detras|back)\b/.test(q)?'Alzado':/\b(?:plantas?|top|plan|arriba|superior)\b/.test(q)?'Planta':null;
  const direction=/\b(?:laterales?|perfil|side|costado)\b/.test(q)?'side':/\b(?:frontal|front|frente)\b/.test(q)?'front':/\b(?:posterior|rear|trasera|trasero|atras|detras|back)\b/.test(q)?'rear':null;
  const text=q.replace(/\b(?:en|de|del|la|el|los|las|un|una|desde|visto|vista|in|of|the|from|cortes?|secciones?|seccion|sections?|sectional|cross.section|vistas?|alzados?|elevaciones?|elevacion|elevations?|front|side|frontal|laterales?|perfil|posterior|rear|costado|frente|trasera|trasero|atras|detras|back|plantas?|top|plan|arriba|superior|view)\b/g,' ').replace(/\s+/g,' ').trim();
  return {q,mode,direction,text};
 }
 function blockMatchRank(it,query){
  const {q,mode,direction,text}=query;if(!q)return 0;
  const name=normalizeTerm([it.name,tr(it.name),String(it.id||'').replace(/[_-]/g,' '),String(it.source||'').replace(/[_-]/g,' ')].filter(Boolean).join(' '));
  if(residentialWords.includes(text)&&familyOf(it)==='Casas y viviendas'&&(!mode||modeOf(it)===mode))return 0;
  const rank=nameMatchRank(text,it.name,[tr(it.name),it.id,it.source,...(Array.isArray(it.tags)?it.tags:[])].filter(Boolean).join(' '),[it.cat,tr(it.cat),familyOf(it)].join(' '));
  if(rank<0)return -1;
  const actual=modeOf(it);
  if(direction&&!(direction==='side'?/lateral|perfil|side|\blat\b/:direction==='front'?/frontal|front|\bfre\b/:/posterior|rear|trasera/).test(name))return -1;
  if(!mode||actual===mode)return rank*3;
  // Furniture shown in a building section may be an elevation rather than a cut through the object.
  // Label these alternatives explicitly, after true section blocks.
  if(mode==='Corte'&&actual==='Alzado'&&text&&!direction)return rank*3+1;
  return -1;
 }
 function filtered(pool=items().filter(inView)){
  const query=blockQuery(st.q);
  return pool.filter(it=>(!st.cat||groupOf(it)===st.cat)&&blockMatchRank(it,query)>=0);
 }
 // Nombres visibles simples; identificadores, definiciones y búsqueda original intactos.
 function simpleBlockNames(){
  const counters=Object.create(null),out=new Map();
  const patterns=[['Puerta',/\b(?:puerta|door|porton|portón)\b/i],['Ventana',/\b(?:ventana|ventanal|window)\b/i],['Escalera',/\b(?:escalera|stair)\b/i],['Inodoro',/\b(?:inodoro|toilet|wc)\b/i],['Bañadera',/\b(?:bañadera|bañera|bathtub)\b/i],['Auto',/\b(?:auto|automóvil|coche|car)\b/i],['Camión',/\b(?:camión|camion|truck)\b/i],['Árbol',/\b(?:árbol|arbol|tree)\b/i],['Heladera',/\b(?:heladera|refrigerador|fridge)\b/i],['Cocina',/\b(?:cocina|kitchen)\b/i]];
  for(const it of galleryItems().slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)))){
   const candidate=patterns.find(p=>p[1].test(String(it.name||'')))?.[0];
   if(candidate){counters[candidate]=(counters[candidate]||0)+1;out.set(it.id,candidate+' '+counters[candidate]);}
  }
  return out;
 }
 const simpleName=(it,names)=>{const n=names.get(it.id)||(it.en&&!es()?it.en:tr(it.name));return /^userdx4-/.test(it.id)?n.replace(/ · escala estimada| · parcial/g,'')+(it.importFlags&1?' · '+T('check scale','revisar escala'):'')+(it.importFlags&6?' · '+T('partial','parcial'):''):n};
 // Prebuilt thumbnails are optional; local geometry remains the insertion source.
 let previewObserver=null,previewFrame=0,previewQueue=[],previewEpoch=0,staticIds=new Set(),staticLoad=null;
 function loadStaticPreviews(){
  if(staticLoad)return staticLoad;
  staticLoad=fetch('/assets/block-previews/v1/catalog.json',{cache:'default'}).then(r=>{if(!r.ok)throw Error('no preview catalog');return r.json()}).then(data=>{
   if(data.version!==1||!Array.isArray(data.blocks))return;
   staticIds=new Set(data.blocks.map(x=>x.id).filter(x=>/^olymp3-[a-z0-9_-]+$/i.test(x)));
   if(el&&el.style.display!=='none'&&!el.classList.contains('min'))paint();
  }).catch(()=>{staticLoad=null});
  return staticLoad;
 }
 function resetPreviews(){
  previewEpoch++;previewObserver?.disconnect();previewObserver=null;previewQueue=[];
  if(previewFrame)cancelAnimationFrame(previewFrame);previewFrame=0;
 }
 function mountPreviews(grid){
  const epoch=previewEpoch;
  function render(node){
   if(epoch!==previewEpoch||!node.isConnected)return;
   const id=node.dataset.previewId,h=Number(node.dataset.previewHeight);
   const dk=window.CAD2D_DK_DEMAND?.has(id),olymp=staticIds.has(id)||(/^olymp3-/.test(id)&&window.CAD2D_OLYMPIADAS3?.catalogReady);
   if(dk||olymp){
    const img=document.createElement('img');img.alt=T('Block preview','Vista previa del bloque');img.decoding='async';img.loading='eager';
    img.style.cssText='display:block;width:100%;height:'+Math.max(40,Math.min(400,h||96))+'px;object-fit:contain';
    img.className='static-block-preview';
    node.setAttribute('aria-busy','true');
    img.onload=()=>{if(epoch===previewEpoch&&node.isConnected)node.removeAttribute('aria-busy')};
    img.onerror=()=>{if(epoch===previewEpoch&&node.isConnected){node.removeAttribute('aria-busy');node.textContent=T('Preview unavailable','Miniatura no disponible')}};
    // IntersectionObserver already limits requests to visible or nearby cards.
    // Never generate/download CAD geometry to paint a cloud thumbnail.
    img.src=(dk?'assets/blackline-dk-demand-v1/':'/assets/block-previews/v1/')+encodeURIComponent(id)+'.svg';node.replaceChildren(img);
   }else{try{node.innerHTML=ARQ.thumb(id,h)}catch(e){node.textContent='—'}}
  }
  function pump(){
   previewFrame=0;if(epoch!==previewEpoch)return;
   const until=performance.now()+6;
   do{const node=previewQueue.shift();if(!node)break;render(node)}while(previewQueue.length&&performance.now()<until);
   if(previewQueue.length)previewFrame=requestAnimationFrame(pump);
  }
  const enqueue=node=>{previewQueue.push(node);if(!previewFrame)previewFrame=requestAnimationFrame(pump)};
  const nodes=grid.querySelectorAll('[data-preview-id]');
  if(typeof IntersectionObserver==='function'){
   previewObserver=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){previewObserver?.unobserve(entry.target);enqueue(entry.target)}},{root:grid,rootMargin:'120px'});
   nodes.forEach(node=>previewObserver.observe(node));
  }else nodes.forEach(enqueue);
 }
 let personalBlocks=null,personalLoad=null,uploadedSearch={q:null,rows:[],pending:false};
 const extraMatches=new Map(),houseBlockMatches=new Map();
 let houseBlockRequest=null;
 function uniqueHouseBlockRows(rows){
  const seen=new Set();return rows.filter(it=>{if(!editableGalleryItem(it)||!isScaleFloorPlan(it))return false;const key=it.planId?'plan:'+it.planId:'cad:'+it.cadUrl;if(seen.has(key))return false;seen.add(key);return true;});
 }
 function houseBlockRows(raw){
  const key=matchNorm(raw)||'casas';
  if(houseBlockRequest?.key===key)return houseBlockRequest;
  const request={key,rows:[],pending:true,error:false};houseBlockRequest=request;
  const query=String(raw||'Casas').replace(/\bdwellings?\b/gi,'houses'),typ=arqTypology(query),area=parseArea(query);
  Promise.allSettled([localHousePreviews(query),uploadedHousePreviews(area,typ)]).then(results=>{
   request.rows=uniqueHouseBlockRows(results.flatMap(r=>r.status==='fulfilled'?r.value:[])).sort(houseAreaSort);
   request.error=results.some(r=>r.status==='rejected');
  }).catch(()=>{request.error=true;}).finally(()=>{request.pending=false;if(houseBlockRequest===request&&!webMode&&!commandGallery)paint();});
  return request;
 }
 function loadPersonalBlocks(){
  if(personalBlocks!==null||personalLoad||!CORE.personalBlocks)return;
  personalLoad=CORE.personalBlocks.read().then(rows=>{personalBlocks=Array.isArray(rows)?rows:[];}).catch(()=>{personalBlocks=[];}).finally(()=>{personalLoad=null;if(commandGallery&&!webMode)paint();});
 }
 document.addEventListener('cad-personal-blocks-changed',()=>{personalBlocks=null;if(commandGallery&&!webMode){loadPersonalBlocks();paint();}});
 function extraSearch(query){
  extraMatches.clear();if(!query.q||!query.text)return [];
  const out=[];const add=(key,name,def,personal,uploaded)=>{if(!uploaded&&(!def?.entities?.length||def.xref))return;const rank=uploaded?uploaded.searchRank:nameMatchRank(query.text,name);if(rank<0)return;const item={id:key,name,cat:'Mis bloques',w:0,d:0,extraRank:rank*3,extra:true};extraMatches.set(key,{name,def,personal,uploaded});out.push(item);};
  Object.entries(CORE.state.blocks||{}).forEach(([name,def],i)=>add('doc-search-'+i,name,def,null,null));
  (personalBlocks||[]).forEach((item,i)=>add('saved-search-'+i,item.name,item.definition,item,null));
  if(uploadedSearch.q!==query.q||(!uploadedSearch.pending&&Date.now()-(uploadedSearch.fetchedAt||0)>=60000)){const request={q:query.q,rows:[],pending:true,fetchedAt:Date.now()};uploadedSearch=request;userCadMatches(query.q,Infinity).then(rows=>{request.rows=rows;}).catch(()=>{}).finally(()=>{request.pending=false;if(uploadedSearch===request&&commandGallery&&!webMode&&blockQuery(st.q).q===request.q)paint();});}
  uploadedSearch.rows.forEach((item,i)=>add('upload-search-'+i,item.title,null,null,item));
  return out;
 }
 function paint(){
  if(!el||el.style.display==='none'||el.classList.contains('min'))return;
  if(webMode){paintWeb();return;}
  resetPreviews();
  const allItems=items(),pool=allItems.filter(inView),names=simpleBlockNames(),counts=new Map();
  // Con texto de búsqueda, los contadores muestran cuántos bloques coinciden (antes contaban la colección entera).
  const countQuery=blockQuery(st.q);
  for(const it of pool){if(countQuery.q&&blockMatchRank(it,countQuery)<0)continue;const cat=groupOf(it);counts.set(cat,(counts.get(cat)||0)+1)}
  const visual=commandGallery||st.view==='visual'||st.view==='olymp3'||st.view==='imported';
  const paper=PAPERS.find(p=>p.id===st.paper)||PAPERS[0];
  el.style.setProperty('--paper-bg',paper.bg);
  el.dataset.paperTone=['blue','black'].includes(paper.id)?'dark':'light';
  el.style.setProperty('--paper-ink',paper.ink);
  el.style.setProperty('--static-preview-filter',['blue','black'].includes(paper.id)?'invert(1)':'none');
  el.querySelectorAll('[data-paper]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.paper===paper.id)));
  el.classList.remove('web-reference','house-gallery','live-refs');el.classList.toggle('arq-block-search',commandGallery);el.classList.toggle('visual',visual);el.classList.toggle('compact-search',commandGallery);
  el.setAttribute('aria-label',visual?T('Visual block gallery','Galería visual de bloques'):'Block browser');
  el.querySelector('.hd b').textContent=visual?'BLACKLINE CAD · '+T('VISUAL GALLERY','GALERÍA VISUAL'):'BLACKLINE CAD · '+T('BLOCK BROWSER','EXPLORADOR DE BLOQUES');
  el.querySelectorAll('.tabs button').forEach(b=>{b.classList.toggle('on',b.dataset.v===st.view);if(b.dataset.v==='imported')b.textContent=T('Imported blocks','Bloques importados')+' · '+allItems.filter(it=>/^userdx4-/.test(it.id)).length;});
  const wantsHouses=!commandGallery&&(!countQuery.mode||countQuery.mode==='Planta')&&(st.view==='houses'||((st.view==='all'||st.view==='plan')&&isHouseBlockQuery(st.q)));
  const houseRequest=wantsHouses?houseBlockRows(st.q||'Casas'):null;
  if(houseRequest?.rows.length){const cat=st.view==='houses'?'Planta':'Casas y viviendas';counts.set(cat,(counts.get(cat)||0)+houseRequest.rows.length);}
  const cats=[...counts.keys()].sort((a,b)=>a.localeCompare(b,es()?'es':'en'));
  if(st.cat&&!cats.includes(st.cat))st.cat='';
  const count=c=>c?(counts.get(c)||0):[...counts.values()].reduce((x,y)=>x+y,0);
  el.querySelector('.cats').innerHTML=`<button data-c="" class="${st.cat?'':'on'}"><span>${T('All categories','Todas las categorías')}</span><small>${count('')}</small></button>`+
   cats.map(c=>`<button data-c="${c}" class="${st.cat===c?'on':''}"><span>${tr(c)}</span><small>${count(c)}</small></button>`).join('');
  let list=filtered(pool),widened=false;const grid=el.querySelector('.grid');
  // Sin resultados en la colección elegida (p. ej. «Dormitorios» + «casas»): buscar en todas antes de decir que no hay.
  if(!list.length&&countQuery.q&&st.view!=='all'){const wide=allItems.filter(it=>blockMatchRank(it,countQuery)>=0);if(wide.length){list=wide;widened=true;}}
  // Plurales y sinónimos frecuentes: «casas» → casa / vivienda / house; «mesas» → mesa…
  if(!list.length&&countQuery.q&&!isHouseBlockQuery(st.q)){
   const SYN={casa:['vivienda','house','planta'],vivienda:['casa','house'],house:['casa','vivienda'],auto:['car','vehiculo'],arbol:['tree'],persona:['person','figura']};
   const sing=String(st.q).trim().split(/\s+/).map(w=>w.length>4&&/es$/i.test(w)&&!/[aeiou]es$/i.test(w)?w.slice(0,-2):w.length>3&&/s$/i.test(w)?w.slice(0,-1):w).join(' ');
   const key=sing.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
   for(const alt of [sing,...(SYN[key]||[])]){const qq=blockQuery(alt);if(!qq.q)continue;let hit=pool.filter(it=>blockMatchRank(it,qq)>=0);if(!hit.length){hit=allItems.filter(it=>blockMatchRank(it,qq)>=0);if(hit.length)widened=true;}if(hit.length){list=hit;break;}}
  }
  const searchQuery=blockQuery(st.q);if(commandGallery&&searchQuery.q){loadPersonalBlocks();list.push(...extraSearch(searchQuery));}else extraMatches.clear();
  houseBlockMatches.clear();
  if(houseRequest&&(!st.cat||st.cat===(st.view==='houses'?'Planta':'Casas y viviendas'))){
   for(const item of houseRequest.rows){const id='house-catalogue-'+houseBlockMatches.size;houseBlockMatches.set(id,item);list.push({id,name:item.title,houseCatalogue:true});}
  }
  if(visual)list.sort((a,b)=>{
   const rank=x=>/^(?:dk-arbol|dk-dos-arboles|dk-arbusto-arbol)/.test(x.id)?0:familyOf(x)==='Exterior'?1:2;
   return (a.extra?a.extraRank:blockMatchRank(a,searchQuery))-(b.extra?b.extraRank:blockMatchRank(b,searchQuery))||Number(archivedView(a))-Number(archivedView(b))||Number(!!a.extra)-Number(!!b.extra)||rank(a)-rank(b)||a.name.localeCompare(b.name,es()?'es':'en');
  });
  searchPage=Math.min(searchPage,Math.max(0,Math.ceil(list.length/4)-1));const shown=commandGallery?list.slice(searchPage*4,searchPage*4+4):list.slice(0,visibleCount),cardSize=visual?Math.max(170,st.size):st.size;
  grid.style.gridTemplateColumns=commandGallery?'repeat(2,minmax(0,1fr))':`repeat(auto-fill,minmax(${cardSize}px,1fr))`;
  grid.innerHTML=shown.map(it=>it.houseCatalogue?`<button class="card" data-house-catalogue="${it.id}"></button>`:it.extra?`<button class="card" data-extra-id="${it.id}"></button>`:`<button class="card${it.id===armedId?' armed':''}" data-id="${it.id}" title="${simpleName(it,names)} · ${T('Click to select, then click on drawing','Clic para seleccionar, luego clic en el plano')}"><span class="preview" data-preview-id="${it.id}" data-preview-height="${visual?Math.max(145,Math.round(cardSize*.9)):Math.round(st.size*.72)}" style="min-height:${visual?Math.max(145,Math.round(cardSize*.9)):Math.round(st.size*.72)}px"></span>${it.pro?'<span class="pro">PRO</span>':''}${archivedView(it)?'<span class="archive-label" title="Bloque histórico o esquemático; verificar detalle y escala">'+T('HISTORICAL / SCHEMATIC','HISTÓRICO / ESQUEMÁTICO')+'</span>':''}<span class="nm">${simpleName(it,names)}</span>${commandGallery&&st.q?'<span class="mt">'+({Planta:T('Plan','Planta'),Corte:T('Section','Corte'),Alzado:T('Elevation','Alzado')}[modeOf(it)])+(blockMatchRank(it,searchQuery)%3===1?' · '+T('related view','vista relacionada'):'')+'</span>':''}<span class="mt">${cm(it.w)}×${cm(it.d)} cm${it.wMax>it.wMin||it.dMax>it.dMin?' · ↔':''}</span></button>`).join('')||`<p style="color:inherit;padding:20px">${T('No blocks match.','No hay bloques que coincidan.')}</p>`;
  if(list.length&&!counts.size){const all=el.querySelector('.cats button[data-c=""] small');if(all)all.textContent=String(list.length);}
  if(widened){const note=document.createElement('p');note.className='widened-note';note.style.cssText='grid-column:1/-1;margin:0 0 6px;font-size:12px;opacity:.85';note.textContent=T('No matches in this collection: showing results from all collections.','Sin resultados en esta colección: se muestran resultados de todas las colecciones.');grid.prepend(note);}
  if(houseRequest&&(houseRequest.pending||houseRequest.error)){const note=document.createElement('p');note.style.cssText='grid-column:1/-1;margin:0;padding:8px';note.textContent=houseRequest.pending?T('Loading editable house plans…','Cargando plantas de viviendas editables…'):T('Part of the house catalogue is unavailable; reopen to retry.','Una parte del catálogo de viviendas no está disponible; reabrí para reintentar.');grid.prepend(note);}
  for(const node of grid.querySelectorAll('[data-house-catalogue]')){
   const item=houseBlockMatches.get(node.dataset.houseCatalogue);if(!item)continue;
   const preview=document.createElement('span');preview.className='preview';const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.style.cssText='width:100%;height:100%;object-fit:contain;background:#fff';img.src=item.thumb;img.alt=T('Editable floor plan','Planta editable');img.onerror=()=>{preview.textContent='CAD';};preview.append(img);
   const name=document.createElement('span');name.className='nm';name.textContent=item.title;
   const meta=document.createElement('span');meta.className='mt';meta.textContent=(Number.isFinite(item.area)?item.area+' m² · ':'')+T('Insert CAD','Insertar CAD');node.append(preview,name,meta);
  }
  for(const node of grid.querySelectorAll('[data-extra-id]')){
   const item=extraMatches.get(node.dataset.extraId);if(!item)continue;
   const preview=document.createElement('span');preview.className='preview';
   if(item.uploaded){const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.className='uploaded-cad-preview';img.src=item.uploaded.thumb;img.alt='CAD';img.onerror=()=>{preview.textContent='CAD';};preview.append(img);}
   else if(CORE.personalBlocks?.preview){try{const svg=CORE.personalBlocks.preview(item.def);svg.classList.add('personal-cad-preview');preview.append(svg);}catch(e){preview.textContent='CAD';}}
   else preview.textContent='CAD';
   const name=document.createElement('span');name.className='nm';name.textContent=item.name;
   const meta=document.createElement('span');meta.className='mt';meta.textContent=item.uploaded?'DXF':item.personal?T('Saved block','Bloque guardado'):T('Drawing block','Bloque del plano');
   node.append(preview,name,meta);
  }
  mountPreviews(grid);

  if(!commandGallery&&list.length>shown.length)grid.insertAdjacentHTML('beforeend',`<button class="card" data-more="1" style="justify-content:center;align-items:center;min-height:110px;text-align:center">${T('Show more','Mostrar más')} · ${list.length-shown.length} ${T('remaining','restantes')}</button>`);
  el.querySelector('.ft').textContent=visual
   ?T(`${list.length} detailed blocks · Click the preview, then click the drawing to place it · Esc cancels`,`${list.length} bloques detallados · Clic en la imagen y después en el plano para colocarlo · Esc cancela`)
   :T(`${list.length} of ${allItems.length+(houseRequest?.rows.length||0)} blocks · click a block, then click in the drawing · ↔ = resizable with grips`,`${list.length} de ${allItems.length+(houseRequest?.rows.length||0)} bloques · clic en un bloque y luego en el dibujo · ↔ = se ajusta con pinzas`);
  if(commandGallery){const ft=el.querySelector('.ft');ft.replaceChildren();const prev=document.createElement('button'),next=document.createElement('button'),label=document.createElement('span');prev.dataset.page='-1';next.dataset.page='1';prev.textContent='‹';next.textContent='›';prev.setAttribute('aria-label',T('Previous four','Cuatro anteriores'));next.setAttribute('aria-label',T('Next four','Cuatro siguientes'));prev.disabled=searchPage===0;next.disabled=(searchPage+1)*4>=list.length;label.textContent=list.length?((searchPage*4+1)+'–'+Math.min((searchPage+1)*4,list.length)+' / '+list.length):'0';ft.append(prev,label,next);return;}
  const pkg=window.CAD2D_OLYMPIADAS3;
  if(pkg&&!pkg.catalogReady&&(pkg.loading||pkg.loaded<pkg.total))el.querySelector('.ft').textContent+=' · Bloques '+pkg.loaded+'/'+pkg.total+(pkg.loading?' · cargando…':'');
 }
 function place(){
  const W=innerWidth,H=innerHeight;if(commandGallery&&compactRect){const c=compactRect;c.w=Math.min(Math.max(300,c.w||370),W-16);c.h=Math.min(Math.max(320,c.h||420),H-16);c.x=Math.max(8,Math.min(W-c.w-8,c.x));c.y=Math.max(8,Math.min(H-c.h-8,c.y));Object.assign(el.style,{left:c.x+'px',top:c.y+'px',width:c.w+'px',height:c.h+'px'});return;}st.w=Math.min(Math.max(420,st.w),W-16);st.h=Math.min(Math.max(300,st.h),H-16);
  if(st.x===null){st.x=Math.round((W-st.w)/2);st.y=Math.round(Math.max(60,(H-st.h)/2))}
  st.x=Math.max(8-st.w+120,Math.min(W-120,st.x));st.y=Math.max(4,Math.min(H-44,st.y));
  Object.assign(el.style,{left:st.x+'px',top:st.y+'px',width:st.w+'px',height:st.h+'px'});
 }
 function openBlockBrowser(){
  if(webMode||commandGallery)close();
  selectionEpoch++;st.view='all';st.cat='';st.q='';visibleCount=pageSize();searchPage=0;houseBlockRequest=null;save();
  const q=el?.querySelector('input[type=search]');if(q)q.value='';open();
 }
 function open(){
  if(!webMode)loadStaticPreviews();
  if(el){el.classList.remove('min');el.style.display='flex';place();paint();if(!webMode)loadOlimpiadas();el.querySelector('input').focus();return}
  el=document.createElement('div');el.id='cadBlockBrowser';el.setAttribute('role','dialog');el.setAttribute('aria-label','Block browser');
  el.innerHTML=`<div class="hd"><b>BLACKLINE CAD · ${T('BLOCK BROWSER','EXPLORADOR DE BLOQUES')}</b><button data-a="min" title="${T('Collapse','Plegar')}">▁</button><button data-a="max" title="${T('Maximize','Maximizar')}">▢</button><button data-a="close" title="${T('Close · Esc','Cerrar · Esc')}">×</button></div>
<div class="tabs">${Object.entries(VIEWS).map(([k,v])=>`<button data-v="${k}">${es()?v.es:v.en}</button>`).join('')}</div>
<div class="tools"><input type="search" placeholder="${T('Search: toilet, kitchen, car, section, north…','Buscar: inodoro, cocina, auto, corte, norte…')}" value=""><label>${T('Size','Tamaño')} <input type="range" min="84" max="220" step="4" value="${st.size}"></label>${paperControls()}<button type="button" data-a="local-pack" title="Importar ZIP completos, DWG, DXF o paquete JSON local">${T("Import ZIP / DWG / DXF","Importar ZIP / DWG / DXF")}</button></div>
<div class="arq-filter-strip" role="region" tabindex="0" aria-label="${T('Scrollable filters','Filtros desplazables')}"><div class="arq-source-tabs" role="tablist" aria-label="ArqAssist source"><button type="button" role="tab" aria-selected="true" data-source-tab="cad">${T("Editable CAD","CAD editable")}</button><button type="button" role="tab" aria-selected="false" data-source-tab="live">${T("Online images","Imágenes de arquitectura")}</button><button type="button" role="tab" aria-selected="false" data-web="site-plans">${T("Plans site · All","Site de plantas · Todas")}</button><button type="button" role="tab" aria-selected="false" data-web="my-plans">${T("My plans","Mis plantas")}</button></div><div class="web-links"><button data-web="search">Buscar / Search</button><button data-web="file">Archivo / File</button><button data-web="url">URL</button></div><div class="area-links"><button data-web="all-houses">${T('All','Todas')}</button><button data-web="sheets">${T('Sheets','Láminas')}</button>${[['Baños','Bathrooms'],['Instalaciones sanitarias','Plumbing details'],['Cocinas','Kitchens'],['Dormitorios','Bedrooms'],['Placard + Vestidor','Closets & walk-ins'],['Detalles','Details'],['Cotas','Dimensions'],['Bloques de documentación','Documentation blocks']].map(([es,en])=>`<button data-web="ref-type" data-ref-type="${es}">${T(en,es)}</button>`).join('')}<button data-web="two-storey" data-storeys="2">${T('2-storey houses','Casas de 2 plantas')}</button>${[30,45,60,70,75,90,100,120,150,180,200,250].map(n=>`<button data-web="area" data-area="${n}">${n} m²</button>`).join('')}${ARQ_TYPOLOGIES.filter(([k])=>DEVELOPED_ARQ_TYPOLOGIES.has(k)).map(([k,es,en])=>`<button data-web="typology" data-typology="${k}">${T(en,es)}</button>`).join('')}</div></div><div class="arq-ref-filters"></div><div class="main"><div class="cats"></div><div class="grid"></div></div><div class="ft"></div>
<span class="rz n" data-r="n"></span><span class="rz e" data-r="e"></span><span class="rz s" data-r="s"></span><span class="rz w" data-r="w"></span><span class="rz se" data-r="se"></span>`;
  document.body.append(el);place();
  const q=el.querySelector('input[type=search]');q.value=st.q;installHouseSwipe(el.querySelector('.grid'));installFilterStrip(el.querySelector('.arq-filter-strip'));
  let repaintFrame=0;const schedulePaint=()=>{if(!repaintFrame)repaintFrame=requestAnimationFrame(()=>{repaintFrame=0;paint()})};
  let planTimer=0;
  const showPlans=()=>sitePlansMode?searchSitePlans(q.value):openSitePlans(q.value);
  q.addEventListener('keydown',e=>{
   if(e.key!=='Enter'||e.isComposing)return;
   clearTimeout(planTimer);
   if(!liveRefs&&isPlanGalleryQuery(q.value)){e.preventDefault();e.stopPropagation();showPlans();return;}
   if(webMode){e.preventDefault();e.stopPropagation();if(liveRefs)searchLiveRefs(q.value);else searchWeb(q.value);}
  });
  q.addEventListener('input',e=>{
   clearTimeout(planTimer);
   if(!e.isComposing&&!liveRefs&&isPlanGalleryQuery(q.value)){
    const term=q.value;
    planTimer=setTimeout(()=>{if(document.activeElement===q&&!liveRefs&&q.value===term&&el.style.display!=='none')showPlans();},320);
   }
  });
  q.addEventListener('input',()=>{selectionEpoch++;st.q=q.value;searchPage=0;visibleCount=pageSize();if(liveRefs){refEpoch++;refController?.abort();refRows=[];refStatus=T('Press Enter to search','Presioná Enter para buscar');}else if(webMode){webEpoch++;webController?.abort();webItems=[];webStatus=T('Press Enter to search','Presioná Enter para buscar');}else if(!commandGallery){st.cat='';if(isHouseBlockQuery(st.q)){st.view='all';visibleCount=pageSize();}save();}schedulePaint()});
  el.querySelector('input[type=range]').addEventListener('input',e=>{st.size=Number(e.target.value);save();schedulePaint()});
  el.addEventListener('click',async e=>{
   const sourceTab=e.target.closest('[data-source-tab]');if(sourceTab){switchReferenceTab(sourceTab.dataset.sourceTab);return;}
   const liveAction=e.target.closest('[data-live-action]');if(liveAction){handleLiveAction(liveAction);return;}
   const online=e.target.closest('[data-online]');if(online){openWeb(online.dataset.online);return;}const action=e.target.closest('[data-web]');if(action){handleWebAction(action);return;}const page=e.target.closest('[data-page]');if(page){selectionEpoch++;if(houseMode&&!liveRefs)moveHousePage(Number(page.dataset.page));else{searchPage=Math.max(0,searchPage+Number(page.dataset.page));paint();}return;}const a=e.target.closest('[data-a]')?.dataset.a;
   if(a==='local-pack'){if(window.CAD2D_LOCAL_VECTOR_PACKS)window.CAD2D_LOCAL_VECTOR_PACKS.choose();else CORE.toast('Importador DXF todavía no disponible');return;}
   if(a==='close')return close();
   if(a==='min'){selectionEpoch++;el.classList.toggle('min');if(!el.classList.contains('min'))paint();else{resetPreviews();el.querySelector('.grid')?.replaceChildren()}return}
   if(a==='max'){if(commandGallery)return;const full=st.w>=innerWidth-30&&st.h>=innerHeight-30;if(full){Object.assign(st,st.prev||{w:980,h:640,x:null,y:null})}else{st.prev={x:st.x,y:st.y,w:st.w,h:st.h};Object.assign(st,{x:8,y:8,w:innerWidth-16,h:innerHeight-16})}place();save();return}
   const paperButton=e.target.closest('[data-paper]');if(paperButton){st.paper=paperButton.dataset.paper;save();paint();return}
   const v=e.target.closest('[data-v]')?.dataset.v;if(v){selectionEpoch++;st.view=v;st.cat='';if(v==='houses'){st.q='';q.value='';houseBlockRequest=null;}visibleCount=pageSize();save();paint();return}
   const c=e.target.closest('[data-c]');if(c){selectionEpoch++;st.cat=c.dataset.c;visibleCount=pageSize();save();paint();return}
   if(e.target.closest('[data-more]')){const grid=el.querySelector('.grid'),pos=grid.scrollTop;visibleCount+=pageSize();paint();el.querySelector('.grid').scrollTop=pos;return}
   const house=e.target.closest('[data-house-catalogue]');
   if(house){const item=houseBlockMatches.get(house.dataset.houseCatalogue);if(!item||!editableGalleryItem(item))return;const epoch=++selectionEpoch,initial=CORE.state,entities=initial.entities,blocks=initial.blocks;const current=()=>epoch===selectionEpoch&&el?.style.display!=='none'&&CORE.state.entities===entities&&CORE.state.blocks===blocks&&CORE.state.tool==='select'&&!CORE.state.stage?.length;
    if(!current())return CORE.toast(T('Finish the current CAD command','Terminá el comando CAD actual'));
    house.disabled=true;try{let ok;if(item.planId){if(!window.CAD2D_INSERT_CATALOGUE_PLAN)throw Error('Importador CAD no disponible');ok=await window.CAD2D_INSERT_CATALOGUE_PLAN(item.planId,current);}else{if(!window.cadInsertDxfPlan)throw Error('Importador DXF no disponible');ok=await window.cadInsertDxfPlan(item.cadUrl,item.title,uploadedInsertOptions(item,current));}if(ok)close();}catch(err){CORE.toast(String(err?.message||err));}finally{house.disabled=false;}return;
   }
   const extra=e.target.closest('[data-extra-id]');
   if(extra){const item=extraMatches.get(extra.dataset.extraId);if(!item)return;const epoch=++selectionEpoch,initial=CORE.state;const entities=initial.entities,blocks=initial.blocks;const current=()=>epoch===selectionEpoch&&el?.style.display!=='none'&&CORE.state.entities===entities&&CORE.state.blocks===blocks&&CORE.state.tool==='select'&&!CORE.state.stage?.length;
    if(!current())return CORE.toast(T('Finish the current CAD command','Terminá el comando CAD actual'));
    try{if(item.uploaded){extra.disabled=true;try{if(!window.cadInsertDxfPlan)throw Error('Importador DXF no disponible');const ok=await window.cadInsertDxfPlan(item.uploaded.cadUrl,item.name,uploadedInsertOptions(item.uploaded,current));if(ok)close();}finally{extra.disabled=false;}}
     else if(item.personal){if(!CORE.personalBlocks?.insert)throw Error('Biblioteca no disponible');CORE.personalBlocks.insert(item.personal);close();}
     else{window.BlacklineBlockAPI.selectBlock(item.name);close();}
    }catch(err){CORE.toast(String(err?.message||err));}return;
   }
   const card=e.target.closest('[data-id]');
   if(card){
    const targetId=card.dataset.id,epoch=++selectionEpoch,initial=CORE.state;
    const entities=initial.entities,blocks=initial.blocks,tool=initial.tool,stageLength=initial.stage?.length;
    const current=()=>epoch===selectionEpoch&&el&&el.style.display!=='none'&&!el.classList.contains('min')&&CORE.state.entities===entities&&CORE.state.blocks===blocks&&CORE.state.tool===tool&&CORE.state.stage?.length===stageLength;
    try{
     let insertId=targetId;
     const item=LIB.library.find(x=>x.id===targetId),dk=window.CAD2D_DK_DEMAND;
     const olymp=!item&&/^olymp3-/.test(targetId);
     const remote=item?.remoteDK&&!(item.dxfPlan&&window.cadInsertDxfPlan)&&dk&&!dk.isReady(targetId)&&ARQ.canEdit(targetId);
     if(olymp||remote){
      card.setAttribute('aria-busy','true');CORE.toast(T('Downloading block…','Descargando bloque…'));
      try{if(olymp)insertId=await window.CAD2D_OLYMPIADAS3.ensureBlock(targetId);else await dk.prepare(targetId)}
      finally{card.removeAttribute('aria-busy')}
     }
     if(!current())return;
     if(await ARQ.insert(insertId,undefined,undefined,current)===false||epoch!==selectionEpoch)return;
     armedId=targetId;
     if(commandGallery){close();CORE.toast(T('Click in the drawing to place it · Esc cancels','Hacé clic en el dibujo para ubicarlo · Esc cancela'));return}
    }catch(err){if(epoch===selectionEpoch)CORE.toast(String(err?.message||err));return}
    el.querySelectorAll('.card').forEach(x=>x.classList.toggle('armed',x.dataset.id===armedId));
    CORE.toast(T('Click in the drawing to place it · Esc cancels','Hacé clic en el dibujo para ubicarlo · Esc cancela'));
   }
  });
  // Mover desde la barra de título.
  const hd=el.querySelector('.hd');let drag=null;
  hd.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;const p=commandGallery?compactRect:st;drag={dx:e.clientX-p.x,dy:e.clientY-p.y};hd.setPointerCapture(e.pointerId)});
  hd.addEventListener('pointermove',e=>{if(!drag)return;const p=commandGallery?compactRect:st;p.x=e.clientX-drag.dx;p.y=e.clientY-drag.dy;place()});
  hd.addEventListener('pointerup',()=>{if(drag){drag=null;if(houseMode)rememberHouseRect();else save()}});
  hd.addEventListener('dblclick',e=>{if(!e.target.closest('button'))el.querySelector('[data-a=max]').click()});
  // Agrandar desde bordes y esquina.
  el.querySelectorAll('.rz').forEach(h=>{
   let r=null;
   h.addEventListener('pointerdown',e=>{const p=commandGallery?compactRect:st;r={mx:e.clientX,my:e.clientY,x:p.x,y:p.y,w:p.w,h:p.h,k:h.dataset.r};h.setPointerCapture(e.pointerId);e.preventDefault()});
   h.addEventListener('pointermove',e=>{if(!r)return;const dx=e.clientX-r.mx,dy=e.clientY-r.my;
    const p=commandGallery?compactRect:st;if(r.k.includes('e'))p.w=r.w+dx;if(r.k.includes('s'))p.h=r.h+dy;
    if(r.k==='w'){st.w=Math.max(420,r.w-dx);st.x=r.x+(r.w-st.w)}if(r.k==='n'){st.h=Math.max(300,r.h-dy);st.y=r.y+(r.h-st.h)}
    place()});
   h.addEventListener('pointerup',()=>{if(r){r=null;if(houseMode)rememberHouseRect();else save()}});
  });
  for(const ev of ['pointerdown','wheel','contextmenu'])el.addEventListener(ev,e=>e.stopPropagation());
  paint();if(!webMode)loadOlimpiadas();q.focus();
 }
 function close(){sitePlansMode=false;leaveLiveRefs();stopHouseRefresh();rememberHouseRect();classicMode=false;el?.querySelectorAll('.classic-links').forEach(n=>n.remove());houseMode=false;webMode=false;webController?.abort();webEpoch++;commandGallery=false;compactRect=null;selectionEpoch++;resetPreviews();if(el){el.style.display='none';el.querySelector('.grid')?.replaceChildren()}armedId=null}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el&&el.style.display!=='none'){selectionEpoch++;if(document.activeElement&&el.contains(document.activeElement)){close();e.stopPropagation()}}},true);
 window.addEventListener('resize',()=>{if(el&&el.style.display!=='none')place()});
 function openOlimpiadas(){st.view='olymp3';st.cat='';st.q='';visibleCount=18;save();open();
  const q=el?.querySelector('input[type=search]');if(q)q.value='';paint();
 }
 function openRecovered(){st.view='archive';st.cat='';st.q='';visibleCount=72;save();open();
  const q=el?.querySelector('input[type=search]');if(q)q.value='';paint();
 }
 function openVisual(){st.view='visual';st.cat='';st.q='';visibleCount=12;save();open();
  const q=el?.querySelector('input[type=search]');if(q)q.value='';paint();
 }
 function openImported(){st.view='imported';st.cat='';st.q='';visibleCount=72;save();open();const q=el?.querySelector('input[type=search]');if(q)q.value='';paint()}
 let commandGallery=false,searchPage=0,compactRect=null;
 let classicMode=false,classicLinks=[],classicModern=false,classicIndex=[];
 let houseMode=false,webMode=false,webItems=[],webStatus='',webEpoch=0,webController=null,webArea=null;
 let houseRefreshTimer=null,houseQuery='',sitePlansMode=false,houseSlide=0;
 function stopHouseRefresh(){clearTimeout(houseRefreshTimer);houseRefreshTimer=null;}
 function scheduleHouseRefresh(){stopHouseRefresh();if(houseMode)houseRefreshTimer=setTimeout(refreshHouseGallery,60000);}
 async function refreshHouseGallery(){
  const epoch=webEpoch;if(!houseMode)return;
  try{if(!el||el.style.display==='none'||el.classList.contains('min')||document.hidden||el.querySelector('.grid button:disabled'))return;
   const typ=arqTypology(houseQuery),refCategory=typ?'typology':houseRefCategory(houseQuery),refsOnly=(/referencias|references/i.test(houseQuery)||(!typ&&!!refCategory))&&!webArea;const [archive,mine]=await Promise.all([archivedReferences(houseQuery).catch(()=>[]),refsOnly||(typ&&!isResidentialType(typ))?Promise.resolve([]):uploadedHousePreviews(webArea,typ).catch(()=>[])]);const next=mine.concat(archive.filter(x=>(!refsOnly||!!refCategory||(!x.planId&&!x.cadUrl))&&houseAreaMatch(x,webArea)));
   if(epoch!==webEpoch||!houseMode)return;
   const seen=new Set(webItems.map(x=>x.url||x.cadUrl||x.thumb));const added=next.filter(x=>{const key=x.url||x.cadUrl||x.thumb;if(!key||seen.has(key))return false;seen.add(key);return true;});
   if(added.length){webItems=webItems.concat(added).sort(houseAreaSort);webStatus='';paintWeb();}
  }catch(e){}finally{if(epoch===webEpoch&&houseMode)scheduleHouseRefresh();}
 }

 function openSearch(term){sitePlansMode=false;leaveLiveRefs();if(sheetQuery(term))return openWeb(term);if(importedPlanQuery(term))return openWeb(term);if((isResidentialType(arqTypology(term))||/\b(?:casas?|viviendas?|houses?|homes?)\b/i.test(term))&&!/\b(?:cortes?|sections?|alzados?|elevations?|fachadas?|facades?|instalaciones|plumbing|detalles?|details?)\b/i.test(term))return openHouses(term,/\b(?:cad|dwg|dxf)\b/i.test(term));if(/^\s*(?:(?:plantas?|planos?)\s+de\s+)?(?:casas?|viviendas?|houses?|homes?)(?:\s+(?:floor\s+)?plans?)?\s*$/i.test(String(term||'')))return openHouses(term);if(!/\b(?:cad|dwg|dxf|cortes?|sections?|alzados?|elevations?|fachadas?|facades?|instalaciones|plumbing|detalles?|details?)\b/i.test(term)&&(generalPlanQuery(term)||arqTypology(term)||/\b(?:casas?|viviendas?|houses?|homes?|plantas?|planos?|floor plans?)\b/i.test(term)))return openSitePlans(term);if(generalPlanQuery(term)||roomQuery(term)||strictRoomCategory(term))return openWeb(term);stopHouseRefresh();classicMode=false;el?.querySelectorAll('.classic-links').forEach(n=>n.remove());houseMode=false;webMode=false;webController?.abort();st.view='all';st.cat='';st.q=term;visibleCount=4;searchPage=0;commandGallery=true;selectionEpoch++;const bar=document.getElementById('cadArqInstructionBar')?.getBoundingClientRect();compactRect={x:bar?bar.left:Math.max(8,(innerWidth-460)/2),y:bar?bar.bottom+8:80,w:460,h:580};open();const q=el?.querySelector('input[type=search]');if(q)q.value=term;el.querySelector('.grid').scrollTop=0}
 
 // Tipologías del catálogo de referencias (Commons + propias). Orden: lo específico antes que lo genérico.
 const RESIDENTIAL_TYPES=[
  ['casa-lineal','Casas lineales','Linear houses',/\b(?:lineal(?:es)?|longitudinal(?:es)?|linear houses?|narrow houses?)\b/],
  ['casa-compacta','Casas compactas','Compact houses',/\b(?:compact[ao]s?|compact houses?|tiny houses?|microcasas?)\b/],
  ['casa-cuadrada','Casas cuadradas','Square houses',/\b(?:cuadrad[ao]s?|square houses?)\b/],
  ['casa-rectangular','Casas rectangulares','Rectangular houses',/\b(?:rectangular(?:es)?|rectangular houses?)\b/],
  ['casa-l','Casas en L','L-shaped houses',/\b(?:casas? en l|l shaped houses?|l-shape)\b/],
  ['casa-u','Casas en U','U-shaped houses',/\b(?:casas? en u|u shaped houses?|u-shape)\b/],
  ['casa-t','Casas en T','T-shaped houses',/\b(?:casas? en t|planta en t|t shaped houses?|t-shape)\b/],
  ['casa-pabellones','Casas de pabellones','Pavilion houses',/\b(?:pabellon(?:es)?|pavilions?)\b/],
  ['duplex','Dúplex','Duplexes',/\b(?:duplex(?:es)?|dos niveles|two storey|two story|two levels)\b/],
  ['apartamento','Apartamentos','Apartments',/\b(?:apartamentos?|departamentos?|apartments?|flats?|estudios?|studios?)\b/],
  ['casa-terraza','Casas con terraza','Terrace houses',/\b(?:casas? con terraza|terraza|veranda|deck|terrace houses?)\b/],
  ['una-planta','Una planta','Single storey',/\b(?:una planta|single storey|single story|one level)\b/],
  ['tipologia-pendiente','Sin clasificar','Unclassified',/\b(?:sin clasificar|unclassified)\b/]
 ];
 const ARQ_TYPOLOGIES=[
  ...RESIDENTIAL_TYPES,
  ['casa-patio','Casas con patio','Courtyard houses',/\b(?:casas? (?:con|de) patio|casa patio|courtyard houses?|patio houses?|domus)\b/],
  ['casa-hilera','Casas en hilera','Row houses',/\b(?:casas? en hilera|casas? adosadas?|adosadas|townhouses?|row ?houses?|terraced houses?)\b/],
  ['villa','Villas','Villas',/\b(?:villas?|quintas?)\b/],
  ['vivienda-colectiva','Vivienda colectiva','Apartment buildings',/\b(?:edificios? de (?:viviendas?|departamentos?)|viviendas? colectivas?|multifamiliar(?:es)?|apartment buildings?|bloques? de viviendas?|housing blocks?)\b/],
  ['oficinas','Edificios de oficinas','Office buildings',/\b(?:edificios? de oficinas?|office buildings?|bancos?|banks?)\b/],
  ['edificio-publico','Edificios públicos','Civic buildings',/\b(?:edificios? publicos?|ayuntamientos?|municipalidad(?:es)?|tribunal(?:es)?|town halls?|city halls?|civic buildings?)\b/],
  ['iglesia','Iglesias','Churches',/\b(?:iglesias?|catedral(?:es)?|capillas?|basilicas?|monasterios?|churches?|cathedrals?|chapels?)\b/],
  ['templo','Templos','Temples',/\b(?:templos?|mezquitas?|sinagogas?|temples?|mosques?|synagogues?)\b/],
  ['teatro','Teatros','Theatres',/\b(?:teatros?|auditorios?|operas?|cines?|estadios?|theat(?:re|er)s?|auditoriums?|stadiums?)\b/],
  ['museo','Museos','Museums',/\b(?:museos?|museums?)\b/],
  ['escuela','Escuelas','Schools',/\b(?:escuelas?|colegios?|universidad(?:es)?|schools?|universit(?:y|ies)|colleges?)\b/],
  ['hospital','Hospitales','Hospitals',/\b(?:hospital(?:es)?|clinicas?|hospitals?|clinics?)\b/],
  ['biblioteca','Bibliotecas','Libraries',/\b(?:bibliotecas?|librar(?:y|ies))\b/],
  ['estacion','Estaciones','Stations',/\b(?:estacion(?:es)?|aeropuertos?|stations?|airports?)\b/],
  ['palacio','Palacios y castillos','Palaces & castles',/\b(?:palacios?|castillos?|fortalezas?|palaces?|castles?)\b/],
  ['hotel','Hoteles','Hotels',/\b(?:hotel(?:es)?|hotels?)\b/],
  ['industrial','Industriales','Industrial',/\b(?:industrial(?:es)?|fabricas?|galpon(?:es)?|depositos?|factor(?:y|ies)|warehouses?)\b/],
  ['comercial','Mercados y comercios','Markets & shops',/\b(?:mercados?|comercios?|comerciales?|tiendas?|markets?|shops?)\b/],
  ['termas','Termas','Baths',/\b(?:termas|thermae|public baths?)\b/],
  ['edificios','Todos los edificios','All buildings',/\b(?:todos los edificios|edificios?|buildings?|obras|otras obras|other works)\b/]
 ];
 // Show only typologies with developed, editable native CAD plans; retain the search vocabulary for future catalogue expansion.
 const DEVELOPED_ARQ_TYPOLOGIES=new Set(['casa-patio','casa-hilera','villa',...RESIDENTIAL_TYPES.map(t=>t[0])]);
 function arqTypology(raw){const q=String(raw||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();if(!q)return null;const bare=q.replace(/\s+(?:de\s+)?\d+(?:[.,]\d+)?\s*(?:m²|m2|sqm|metros cuadrados)\s*$/i,'').trim();const hit=ARQ_TYPOLOGIES.find(t=>t[1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')===bare||t[2].toLowerCase()===bare)||ARQ_TYPOLOGIES.find(t=>t[3].test(q));return hit?hit[0]:null;}
 function isResidentialType(typ){return DEVELOPED_ARQ_TYPOLOGIES.has(typ);}
 function typologyMatch(x,typ){return typ==='edificios'?x.category==='building':x.typology===typ||Array.isArray(x.typologies)&&x.typologies.includes(typ);}
 function strictRoomCategory(raw){
  const q=String(raw||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(/\b(?:banos?|baths?|bathrooms?|restrooms?|washrooms?|toilets?|toilettes?|sanitarios?|vestuarios?|locker rooms?)\b/.test(q))return 'bathroom';
  if(/\b(?:cocinas?|kitchens?)\b/.test(q))return 'kitchen';
  if(/\b(?:placares?|placards?|vestidores?|roperos?|closets?|walk-?ins?|wardrobes?|dressing rooms?)\b/.test(q))return 'closet';
  if(/\b(?:dormis?|dormitorios?|habitaciones?|suites?|bedrooms?|ensuite)\b/.test(q))return 'bedroom';
  return null;
 }
 function roomImagesOnly(raw){return /\b(?:jpg|jpeg|png)\b/i.test(String(raw||'').normalize('NFD').replace(/[\u0300-\u036f]/g,''));}
 // Only editable drawings or explicitly reviewed architectural floor-plan raster images.
 // A category, title or generic photo-search tag alone is NOT evidence of plan content.
 function verifiedRoomReference(item,category){
  if(!item||item.category!==category)return false;
  if(item.cadUrl&&/\.(?:dxf|dwg)(?:[?#]|$)/i.test(item.cadUrl))return true;
  return item.floorPlanVerified===true&&typeof item.url==='string'&&/\.(?:jpe?g|png|webp)(?:[?#]|$)/i.test(item.url);
 }
 // Architectural searches accept technical drawings, not photographs of completed buildings.
 function technicalDrawingTitle(title){
  const q=String(title||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[_-]/g,' ');
  if(/\b(?:photos?|photographs?|photography|fotos?|fotografias?|renders?|renderings?|perspectives?|perspectivas?|aerial|street view|vista aerea|interior view|exterior view)\b/.test(q))return false;
  return /\b(?:floor\s*plans?|floorplans?|ground floor plan|site plans?|building plans?|architectural plans?|architectural drawings?|technical drawings?|construction drawings?|blueprints?|cross sections?|section drawings?|elevation drawings?|plantas? arquitectonicas?|plantas? bajas?|plantas? de piso|planos? arquitectonicos?|planos? de planta|cortes? arquitectonicos?|alzados? arquitectonicos?|fachadas? dibujadas?|grundriss|grundrisse|pianta|piante|plattegrond|ichnographia)\b/.test(q);
 }
 function architecturalDrawingSearch(raw){
  const q=String(raw||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  return /\b(?:casas?|viviendas?|houses?|homes?|edificios?|buildings?|departamentos?|apartments?|iglesias?|churches?|museos?|museums?|escuelas?|schools?|oficinas?|offices?|teatros?|theatres?|theaters?|templos?|temples?|palacios?|palaces?|hoteles?|hotels?|plantas?|planos?|floor plans?|fachadas?|facades?|cortes?|sections?|alzados?|elevations?)\b/.test(q);
 }
 // Strict catalogue admission: only approved floor plans and sections.
 function approvedArchitecturalDrawing(x){
  if(!x||typeof x!=='object')return false;
  if(x.classic===true&&x.cadUrl)return x.kind==='plate'&&['floor-plan','section','elevation','technical-detail'].includes(x.drawingType)&&x.local===true&&/\.(?:dwg|dxf)(?:[?#]|$)/i.test(x.cadUrl);
  if(x.classic===true)return ((x.kind==='plate'&&['floor-plan','section','elevation','technical-detail'].includes(x.drawingType))||(x.kind==='portrait'&&x.drawingType==='portrait'))&&['jpg','png'].includes(x.format)&&typeof x.url==='string'&&x.url.startsWith('/classics/img?u=')&&/^https:\/\/commons\.wikimedia\.org\//.test(x.source||'');
  if(x.planId&&/^plan-\d+$/.test(x.planId)&&x.local===true)return true;
  if(x.planId&&/^T-[A-Z0-9-]{1,8}-\d{3}[a-z]$/.test(x.planId)&&x.tipo===x.planId&&x.local===true)return true;
  if(x.tipo&&/^T-[A-Z0-9-]{1,8}-\d{3}[a-z]$/.test(x.tipo)&&x.cadUrl&&x.cadUrl===x.dxfGz&&x.local===true)return true;
  if(x.cadUrl&&/\.(?:dwg|dxf)(?:[?#]|$)/i.test(x.cadUrl))return x.roomCad===true||['floor-plan','section','elevation','technical-detail'].includes(x.drawingType)||(['dimension','documentation'].includes(x.category)&&x.drawingType===x.category);
  return ['floor-plan','section'].includes(x.drawingType)&&x.floorPlanVerified===true&&typeof x.url==='string'&&/\.(?:jpe?g|png)(?:[?#]|$)/i.test(x.url);
 }
 // Gallery is CAD-only: raster references remain in storage, never in search results.
 function editableGalleryItem(x){return approvedArchitecturalDrawing(x)&&!!(x.planId||x.cadUrl);}
 function cadFirst(x){return x.cadUrl?0:x.planId?1:2;}
 function onlyArchitecturalDrawings(items){const rank={'floor-plan':0,section:1,elevation:2,'technical-detail':3,portrait:4};const view=x=>rank[x.drawingType??(x.planId||x.roomCad?'floor-plan':'technical-detail')]??3;return items.filter(approvedArchitecturalDrawing).sort((a,b)=>view(a)-view(b)||cadFirst(a)-cadFirst(b));}
 function houseRefCategory(raw){
  const q=String(raw||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(/\b(?:cotas?|acotaciones?|dimensions?|dimensioning)\b/.test(q))return 'dimension';
  if(/\b(?:bloques? de documentacion|bloques? documentacion|documentation blocks?|annotation blocks?)\b/.test(q))return 'documentation';
  if(!/\b(?:referencias?|references?|jpg|jpeg|png|webp|imagenes?|images?|fotos?|photos?)\b/.test(q))return null;
  const room=strictRoomCategory(q);if(room)return room;
  if(/\b(?:dormitorios?|habitaciones?|suites?|bedrooms?)\b/.test(q))return 'bedroom';
  if(/\b(?:detalles?|details?)\b/.test(q))return 'detail';
  return null;
 }
 function safeHttps(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch(e){return null}}
 function cleanMeta(value){return String(value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,500)}
 function parseArea(value){const m=String(value).match(/(\d+(?:[.,]\d+)?)\s*(?:m(?:ts?)?\s*(?:²|2|\^2)|sqm|square metres|square meters|metros cuadrados)/i);return m?Number(m[1].replace(',','.')):null}
 function webQuery(raw){const area=parseArea(raw),q=String(raw).trim();if(area&&/casa|vivienda|house|home/i.test(q))return 'house floor plan '+area+' square meters';return q.replace(/^(?:web|referencias?|reference|buscar web)\s*:?\s*/i,'')}

 // Order rule: plans → sections → elevations → other drawings → photos / perspectives.
 function viewRank(it){const t=String((it.title||'')+' '+(it.license||'')+' '+(it._tags||'')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  if(it.kind==='photo'||/\b(?:photo|foto|fotografia|perspectiva|perspective|render|vista aerea|aerial|interior view|exterior view)\b/.test(t)&&!/\b(?:plan|planta|pianta|grundriss)\b/.test(t))return 5;
  if(/\b(?:floor ?plans?|floorplan|plan|plans|planta|plantas|pianta|piante|plano|planos|grundriss|plattegrond|ichnographia)\b/.test(t))return 0;
  if(/\b(?:sections?|seccion|secciones|corte|cortes|sezione|sezioni|coupe|schnitt|cross.section)\b/.test(t))return 1;
  if(/\b(?:elevations?|alzado|alzados|fachada|fachadas|facade|prospetto|alzato|elevation|aufriss|orthographia|vista|vistas)\b/.test(t))return 2;
  if(/\b(?:details?|detalles?|constructiv[oa]s?|drawings?|dibujos?|symbols?|simbolos?|svg|pdf|diagrams?|esquemas?|blueprints?|cad|dwg|dxf|axonometr\w*|isometr\w*|engravings?|grabados?|lamina|plate|tavola|planche|icon)\b/.test(t))return 3;
  if(it.kind==='cover')return 4;
  return it.classic&&it.kind==='plate'?3:5;}
 function sortViews(list){return list.map((x,i)=>[viewRank(x),i,x]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);}
 const REF_EN=[[/\bdetalles? constructivos?\b/g,'construction detail'],[/\bdetalles?\b/g,'detail'],[/\binodoros?\b|\bwc\b/g,'toilet'],[/\bbid[eé]s?\b/g,'bidet'],[/\blavatorios?\b|\blavabos?\b|\bpiletas?\b/g,'washbasin'],[/\bba[nñ]eras?\b|\bba[nñ]aderas?\b/g,'bathtub'],[/\bduchas?\b/g,'shower'],[/\bmesadas?\b/g,'countertop'],[/\bheladeras?\b/g,'refrigerator'],[/\bpuertas?\b/g,'door'],[/\bventanas?\b/g,'window'],[/\b[aá]rbol(?:es)?\b/g,'tree'],[/\bautos?\b|\bcoches?\b/g,'car'],[/\bcamas?\b/g,'bed'],[/\bsof[aá]s?\b/g,'sofa'],[/\bmesas?\b/g,'table'],[/\bsillas?\b/g,'chair'],[/\bpersonas?\b|\bfiguras? humanas?\b/g,'human figure'],[/\bsimbolos?\b|\bbloques?\b/g,'symbol'],[/\bmuros?\b/g,'wall'],[/\bcubiertas?\b|\btechos?\b/g,'roof'],[/\bfundaci[oó]n(?:es)?\b|\bcimientos?\b/g,'foundation'],[/\bplantas?\b|\bplanos?\b/g,'floor plan'],[/\bcasas?\b|\bviviendas?\b/g,'house'],[/\bpatios?\b/g,'courtyard'],[/\bcortes?\b|\bsecci[oó]n(?:es)?\b/g,'section'],[/\bfachadas?\b|\balzados?\b/g,'facade elevation'],[/\bdepartamentos?\b/g,'apartment'],[/\bedificios?\b/g,'building'],[/\biglesias?\b/g,'church'],[/\bmuseos?\b/g,'museum'],[/\bescuelas?\b/g,'school'],[/\boficinas?\b/g,'office'],[/\bteatros?\b/g,'theatre'],[/\btemplos?\b/g,'temple'],[/\bpalacios?\b/g,'palace'],[/\bvillas?\b/g,'villa'],[/\bjard[ií]n(?:es)?\b/g,'garden'],[/\bescaleras?\b/g,'stair'],[/\bdormitorios?\b/g,'bedroom'],[/\bcocinas?\b/g,'kitchen'],[/\bba[nñ]os?\b/g,'bathroom'],[/\bpiscinas?\b/g,'pool'],[/\b(?:de|del|la|las|el|los|con|y|un|una|en|para)\b/g,' ']];
 function refQuery(raw){let q=webQuery(raw).toLowerCase();for(const [re,en] of REF_EN)q=q.replace(re,en);q=q.replace(/\s+/g,' ').trim();if(/\b(?:toilet|bidet|washbasin|bathtub|shower|countertop|refrigerator|door|window|tree|car|bed|sofa|table|chair|human figure)\b/.test(q)&&!/\b(?:plan|symbol|elevation|section)\b/.test(q))q+=' symbol plan';else if(!/\b(?:plan|section|facade|elevation|detail|symbol)\b/.test(q))q+=' architecture';return q;}
 const MODERN_RE=/\b(?:le ?corbusier|corbu|mies|frank lloyd wright|gropius|aalto|louis kahn|niemeyer|tadao ando|zaha|gehry|koolhaas|siza|barragan|utzon|scarpa|botta|herzog|eisenman|venturi|aldo rossi)\b/i,DRAW_RE=/\b(?:plan|plans|planta|plantas|plano|planos|section|sections|corte|cortes|seccion|elevation|alzado|fachada|drawing|dibujo|sketch|croquis|grundriss|pianta)\b/i;
 let localGalleryPromise=null,houseTypologyPromise=null;
 function houseTypologyIndex(){
  if(!houseTypologyPromise)houseTypologyPromise=fetch(new URL('assets/arq-tipologias/v1/index.json?v=20261210-tipologias2',document.baseURI)).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(rows=>{if(!Array.isArray(rows))throw Error('Invalid typology catalogue');return rows}).catch(e=>{houseTypologyPromise=null;throw e});
  return houseTypologyPromise;
 }
 let ambientesPromise=null;
 function ambientesHouses(){if(!ambientesPromise)ambientesPromise=fetch(new URL('assets/ambientes/v1/index.json?v=20261230-placares',document.baseURI)).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(d=>Array.isArray(d?.items)?d.items:[]).catch(e=>{ambientesPromise=null;throw e});return ambientesPromise}
 function localGallery(){
  if(!localGalleryPromise)localGalleryPromise=fetch(new URL('assets/arq-catalogue/v1/index.json?v=20261129-house-pilot905',document.baseURI)).then(r=>{if(!r.ok)throw Error('Catálogo no disponible');return r.json()}).then(rows=>rows.filter(row=>!['plan-901','plan-902','plan-904','plan-066'].includes(row.id))).catch(e=>{localGalleryPromise=null;throw e});
  return localGalleryPromise;
 }
 // Bilingual room search. Explicit raster requests keep the reference route.
 function referenceSheetQuery(raw){
  const q=String(raw||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(!/\b(?:banos?|bathrooms?|toilettes?)\b/.test(q)||/\b(?:generar|crear|dibuj\w*|disen\w*|generate|draw|create|design)\b/.test(q))return null;
  const code=q.match(/\b(?:banos?|bathrooms?|lamina|sheet|modelo|model)\s*[-#]?\s*(\d{1,2})([a-lv])\b/);
  const sheet=q.match(/\b(?:lamina|sheet)\s*[-#]?\s*(\d{1,2})\b/);
  const elevation=/\b(?:alzados?|vistas? (?:de )?fron\w*|elevations?)\b/.test(q);
  const dims=q.match(/(\d+(?:[.,]\d+)?)\s*(?:m\s*)?[x×]\s*(\d+(?:[.,]\d+)?)/);
  const searchSize=dims&&/\b(?:buscar|busca|ver|mostrar|search|find|planos?|plantas?|plans?|catalogo|catalogue)\b/.test(q);
  if(!code&&!sheet&&!elevation&&!searchSize&&!/\b(?:laminas?|sheets?|dxfs?|referencias?|references?)\b/.test(q))return null;
  return {category:'bathroom',referenceSheets:true,terms:[],
   sheet:code?code[1].padStart(2,'0')+code[2].toUpperCase():sheet?sheet[1].padStart(2,'0'):'',
   drawingType:elevation||code?.[2]==='v'?'elevation':'floor-plan',
   dimensions:searchSize?dims.slice(1,3).map(n=>Number(n.replace(',','.'))):null};
 }
 function roomQuery(raw){
  const plumbing=String(raw||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(/\b(?:banos?|bathrooms?|sanitari\w*|cloacal\w*|plumbing)\b/.test(plumbing)&&/\b(?:instalacion(?:es)?|desagues?|cloacal\w*|sanitari\w*|plumbing|drainage|agua (?:fria|caliente))\b/.test(plumbing)&&!/\b(?:crear|generar|dibujar|draw|create|generate)\b/.test(plumbing)){
   const code=plumbing.match(/\b(?:0?[1-7])\b/);
   return {category:'bathroom',terms:['instalacion'],installationDetails:true,installationNumber:code?Number(code[0]):null};
  }
  const sheet=referenceSheetQuery(raw);if(sheet)return sheet;
  const q=String(raw||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9×.]+/g,' ').trim();
  if(!q||/\b(?:jpg|jpeg|png|webp|imagenes?|images?|fotos?|photos?|referencias?|references?|web|dibujar|generar|crear|disenar|draw|generate|create|design)\b/.test(q)||/\d/.test(q))return null;
  const clean=q.replace(/\b(?:por favor|please|quiero|necesito|busca|buscar|buscame|mostrame|mostrar|ver|find|search|show|me|i|want|need|insertar|insert|planos?|plantas?|floor|plans?|cad|dwg|dxf|modelos?|models?|de|del|para|en|un|una|el|la|los|las|the|a|an|of|for|complete|completos?|completas?)\b/g,' ').replace(/\s+/g,' ').trim();
  const categories=[['bathroom',/\b(?:banos?|baths?|bathrooms?|restrooms?|washrooms?|toilettes?|vestuarios?|locker rooms?)\b/],['kitchen',/\b(?:cocinas?|kitchens?)\b/],['living',/\b(?:living rooms?|livingrooms?|livings?|salon(?:es)?|salas? de estar|salas? estar|estancias?|lounges?|sitting rooms?)\b/]];
  const hit=categories.find(([,re])=>re.test(clean));if(!hit)return null;
  const rest=clean.replace(hit[1],' ').replace(/\s+/g,' ').trim();
  const groups=[['gym',/\b(?:gym|gimnasios?|vestuarios?|locker|sports?|deportiv[oa]s?|piscinas?|pools?)\b/],['theatre',/\b(?:teatros?|theatres?|theaters?|cines?|cinemas?|auditorios?|auditoriums?|foyer)\b/],['school',/\b(?:escuelas?|schools?|colegios?|institucional|institutional|canteen|comedor)\b/],['office',/\b(?:oficinas?|offices?|comercio|retail|shopping)\b/],['public',/\b(?:public[oa]s?|collective|colectiv[oa]s?)\b/],['industrial',/\b(?:industriales?|industrial|comercial(?:es)?|commercial)\b/],['restaurant',/\b(?:restaurantes?|restaurants?|gastronomia)\b/],['hotel',/\b(?:hoteles?|hotels?|hospitality)\b/],['catering',/\b(?:catering|produccion|production)\b/],['accessible',/\b(?:accesibles?|accessible|adaptad[oa]s?|discapacitad[oa]s?|discapacidad|silla de ruedas|wheelchair|disabled|handicap\w*|movilidad reducida|pmr)\b/],['compact',/\b(?:compact[oa]s?|compact|small|pequen[oa]s?)\b/],['dining',/\b(?:comedor|dining|integrado|open plan)\b/],['family',/\b(?:familiar|family|lectura|reading)\b/],['reception',/\b(?:recepcion|reception|espera|waiting)\b/],['sectional',/\b(?:sofa en l|sectional)\b/],['formal',/\bformal\b/]];
  const matches=groups.filter(([k,re])=>re.test(clean)&&!(hit[0]==='living'&&k==='school')&&!(hit[0]!=='living'&&['dining','family','reception','sectional','formal'].includes(k))).map(([k])=>k);
  if(rest&&!matches.length&&!/^(?:con ducha|con banera|with shower|with bathtub|ensuite|en suite|residencial|residential)$/.test(rest))return null;
  return {category:hit[0],terms:matches};
 }
 // Bloques DWG/DXF subidos por el titular (R2 · assets/user-cad/v1, importados por import-r2-cad-blocks).
 let userCadPromise=null,userCadFetchedAt=0;
 // User rejected these two CALCOPY houses (gallery positions 189–190). Keep original R2 assets, exclude from all gallery searches by stable ID.
 const rejectedUserCadIds=new Set(['calcopy-20261127-17','calcopy-20261127-h']);
 // User rejected two more house drawings on 2026-12-02; exact normalized titles (R2 IDs not available in Git).
 const rejectedUserCadTitles=new Set(['casa angular with two cocheras and terraza','casa de dos alas con dormitorio en diagonal']);
 function userCadIndex(){if(userCadPromise&&Date.now()-userCadFetchedAt>=60000)userCadPromise=null;if(!userCadPromise){userCadFetchedAt=Date.now();userCadPromise=fetch(new URL('assets/user-cad/v1/catalog.json',document.baseURI),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(d=>(Array.isArray(d.items)?d.items:[]).filter(x=>x&&x.status==='ready'&&!rejectedUserCadIds.has(x.id)&&!rejectedUserCadTitles.has(ucNorm(x.name||x.title))&&!/^simbocad/i.test(String(x.category||''))&&/^assets\/user-cad\/v1\/[a-z0-9_-]+-[0-9a-f]{12}\.dxf$/.test(x.dxf||'')&&/^assets\/user-cad\/v1\/[a-z0-9_-]+-[0-9a-f]{12}\.webp$/.test(x.preview||''))).then(rows=>{const seen=new Set();return rows.filter(x=>{const h=(String(x.dwg||x.dxf).match(/-([0-9a-f]{12})\.(?:dwg|dxf)$/)||[])[1];if(!h)return true;if(seen.has(h))return false;seen.add(h);return true;});}).catch(e=>{userCadPromise=null;return []});}return userCadPromise;}
 const UCAD_SYN=[[/\bbanos?\b|\bsanitari\w*|\bbaths?\b|\bbathrooms?\b|\btoilets?\b/,'bano sanitario bathroom toilet'],[/\bdiscapacit\w*|\baccesib\w*|\bsilla de ruedas\b|\bwheelchair\b|\bdisabled\b|\bpmr\b/,'accesibilidad accesible discapacitados silla ruedas wheelchair'],[/\belectric\w*|\benchufes?\b|\btomas?\b|\bllaves?\b|\btomacorrientes?\b/,'electrica electrico toma llave'],[/\binodoros?\b|\bwc\b/,'inodoro wc'],[/\bbid[eé]s?\b/,'bidet bide'],[/\bba[nñ]e(?:ra|ras)\b|\bba[nñ]aderas?\b|\bbathtubs?\b/,'banera banadera'],[/\blavatorios?\b|\bpiletas?\b|\blavabos?\b/,'lavatorio pileta']];
/* «Casas de 2 plantas»: dos plantas, 2 plantas, planta alta, dúplex, two-storey, 2 storey. */
 const twoStoreyQuery=q=>/\b(?:dos|2)\s*(?:plantas|pisos|niveles)\b|\bplanta alta\b|\bd[uú]plex\b|\b(?:two|2)\s*[- ]?\s*stor(?:e?ys?|ies)\b/i.test(String(q||'')),twoStoreyPlan=t=>/\bdos plantas\b|\bplanta alta\b|\bd[uú]plex\b|\btwo[- ]stor(?:e?y|ies)\b/i.test(String(t||''));
 const ucNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[_-]+/g,' ').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
 // Uploaded architectural plans are assemblies, never single object blocks.
 function uploadedIsFloorPlan(row){
  const cat=ucNorm(row?.category),type=ucNorm(row?.drawingType||row?.drawing_type||row?.kind||row?.type);
  if(/^(?:house|houses|casa|casas|vivienda|viviendas|house plans|floor plan|floor plans|room plan|room plans|planta|plantas)$/.test(cat)||/^(?:floor plan|room plan|house plan|planta|planta arquitectonica)$/.test(type))return true;
  const title=ucNorm(row?.name||row?.title),tags=(Array.isArray(row?.tags)?row.tags:[row?.tags]).map(ucNorm);
  if(tags.some(t=>/^(?:floor plan|room plan|house plan|planta arquitectonica|planta completa|editable plan)$/.test(t)))return true;
  // A bathroom category may also contain an individual toilet or basin.
  return /^(?:bathroom|kitchen|living|bedroom|bano|cocina|dormitorio|living comedor)$/.test(cat)&&
   /(?:^|\s)(?:planta|plan|layout|complete room|completo|completa|distribucion)(?:\s|$)/.test(title)&&
   !/(?:^|\s)(?:elevation|alzado|section|corte|detalle|detail)(?:\s|$)/.test(title);
 }
 function importedPlanQuery(raw){
  const q=ucNorm(raw).replace(/^(?:buscar|mostrar|ver|search|show|find)\s+/,'');
  const batch=q.match(/^(?:plantas? |planos? |floor plans? |lote |batch )?(zip\d{1,4}|arq \d{8} zip\d{1,4}(?: \d{2})?)$/);
  if(batch)return {batch:batch[1]};
  if(/^(?:plantas?|planos?|viviendas?|casas?|floor plans?|house plans?) (?:cad )?(?:importad[oa]s?|subid[oa]s?|uploaded|imported|recientes|recent)$|^(?:uploaded|imported|recent) (?:floor plans?|house plans?)$/.test(q))return {batch:null};
  return null;
 }
 async function importedPlanPreviews(request){
  const root=new URL('./',document.baseURI),rows=await userCadIndex();
  return rows.filter(x=>uploadedIsFloorPlan(x)&&(!request.batch||(' '+ucNorm(x.id)+' ').includes(' '+request.batch+' '))).reverse().map(x=>({title:x.name||x.id,category:x.category,area:uploadedArea(x),areaBasis:x.area_basis,floorPlan:true,drawingType:'floor-plan',thumb:new URL(x.preview,root).href,cadUrl:new URL(x.dxf,root).href,source:new URL(x.dxf,root).href,license:T('Editable DXF','DXF editable'),roomCad:true,local:true}));
 }
 function uploadedArea(row){const a=row?.area;return typeof a==='number'&&Number.isFinite(a)&&a>0?a:null;}
 function houseAreaMatch(item,target){return !target||(Number.isFinite(item.area)&&Math.abs(item.area-target)<=Math.max(5,target*.08));}
 function houseAreaSort(a,b){return (Number.isFinite(a.area)?a.area:Infinity)-(Number.isFinite(b.area)?b.area:Infinity)||String(a.title||'').localeCompare(String(b.title||''));}

 async function referenceDxfHouses(target,typ){
  if(target)return []; // no verified built area on these reference reconstructions
  const root=new URL('./',document.baseURI);
  try{const r=await fetch(new URL('assets/arq-reference-dxf/v1/index.json?v=20261201',root));if(!r.ok)return [];
   const rows=await r.json();if(!Array.isArray(rows))return [];
   return rows.filter(x=>/^ref-20261201-\d{2}$/.test(x.id)&&x.dxf==='assets/arq-reference-dxf/v1/'+x.id+'.dxf'&&x.preview==='assets/arq-reference-dxf/v1/'+x.id+'.svg'&&(!typ||typologyMatch(x,typ))).map(x=>({title:x.name+' · '+T('estimated scale','escala estimada'),category:'house',typologies:x.typologies,area:null,areaBasis:x.area_basis,thumb:new URL(x.preview,root).href,cadUrl:new URL(x.dxf,root).href,source:new URL(x.dxf,root).href,license:T('User supplied reference · editable preliminary DXF','Referencia aportada · DXF preliminar editable'),roomCad:true,local:true,floorPlan:true,drawingType:'floor-plan'}));
  }catch(e){return []}
 }
 async function uploadedHousePreviews(target,typ=null){const root=new URL('./',document.baseURI);const reference=await referenceDxfHouses(target,typ);return reference.concat((await userCadIndex()).filter(x=>uploadedIsFloorPlan(x)&&/^(house|houses|casa|casas|vivienda|viviendas|house plans)$/.test(ucNorm(x.category))).filter(x=>!typ||typologyMatch(x,typ)).map(x=>({title:x.name||x.id,category:x.category,typology:x.typology,typologies:x.typologies,projectId:x.project_id,level:x.level,area:uploadedArea(x),areaBasis:x.area_basis,areaGroup:x.area_group,floorPlan:true,drawingType:'floor-plan',thumb:new URL(x.preview,root).href,cadUrl:new URL(x.dxf,root).href,source:new URL(x.dxf,root).href,license:T('Editable DXF','DXF editable'),roomCad:true,local:true})).filter(x=>houseAreaMatch(x,target)).sort(houseAreaSort));}
 function uploadedInsertOptions(item,isCurrent){
  return {isCurrent,asBlock:!(item?.floorPlan===true||uploadedIsFloorPlan(item)),preservePlanBlocks:item?.floorPlan===true||uploadedIsFloorPlan(item)};
 }
 async function userCadMatches(raw,max=60){
  const rows=await userCadIndex();if(!rows.length)return [];
  const q=ucNorm(raw).replace(/\b(?:de|del|para|con|en|un|una|el|la|los|las|y|o|ver|buscar|insertar|bloques?|blocks?|planta|plantas|cad|dwg|dxf|the|a|of|for|with)\b/g,' ').replace(/\s+/g,' ').trim();
  if(!q)return [];
  const scored=rows.map(x=>[nameMatchRank(q,x.name,[x.id,x.original_name,x.filename,Array.isArray(x.tags)?x.tags.join(' '):x.tags].filter(Boolean).join(' '),[x.category,x.category_title].join(' ')),x]).filter(([rank])=>rank>=0).sort((a,b)=>a[0]-b[0]||String(a[1].name).localeCompare(String(b[1].name))).slice(0,max);
  const root=new URL('./',document.baseURI);
  return scored.map(([searchRank,x])=>({searchRank,title:x.name||x.id,category:x.category,area:uploadedArea(x),areaBasis:x.area_basis,floorPlan:uploadedIsFloorPlan(x),drawingType:uploadedIsFloorPlan(x)?'floor-plan':ucNorm(x.category)==='detail'?'technical-detail':'cad-block',thumb:new URL(x.preview,root).href,cadUrl:new URL(x.dxf,root).href,source:new URL(x.dxf,root).href,license:T('DWG/DXF uploaded · ','DWG/DXF propio · ')+(x.category_title||x.category||''),roomCad:true,local:true}));
 }
 let roomCADPromise=null;
 function roomCADIndex(){if(!roomCADPromise)roomCADPromise=fetch(new URL('assets/arq-room-cad/v1/index.json?v=20261207-bath-install',document.baseURI)).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(d=>{if(d.schema!=='blackline-room-cad-v1'||d.units!=='m'||!Array.isArray(d.items))throw Error('Invalid CAD catalogue');return d.items}).catch(e=>{roomCADPromise=null;throw e});return roomCADPromise}
 function sheetDescriptor(row){
  if(!/^bath-[0-9]{2}[a-lv]$/.test(row.id)||!row.sheet)return null;
  const base=new URL('assets/arq-room-cad/v1/sheets/'+row.id,document.baseURI).href;
  return {title:T(row.en,row.es),searchText:row.es+' '+row.en+' '+row.tags,
   category:'bathroom',drawingType:row.drawingType,area:row.area,sheet:row.sheet,note:row.note,
   thumb:base+'.svg',cadUrl:base+'.dxf',source:base+'.dxf',
   license:T('Reference sheet · editable DXF','Lámina de referencia · DXF editable'),roomCad:true,local:true};
 }
 function matchingSheetRows(rows,query={}){
  return rows.filter(row=>typeof row.sheet==='string'&&row.sheet.length>0&&(!query.sheet||row.sheet.startsWith(query.sheet))&&
   (!query.drawingType||row.drawingType===query.drawingType)&&
   (!query.dimensions||Math.abs(row.w-query.dimensions[0])<.00051&&Math.abs(row.d-query.dimensions[1])<.00051)&&
   roomTermsMatch(row,query.terms||[])).map(sheetDescriptor).filter(Boolean);
 }
 async function showBathroomSheets(grid,current){
  grid.textContent=T('Loading bathroom drawings…','Cargando planos de baños…');
  try{
   const rows=matchingSheetRows(await roomCADIndex());
   if(!current())return;
   const fragment=document.createDocumentFragment();
   for(const item of rows){
    const b=document.createElement('button');b.type='button';b.className='btn';b.dataset.bathSheet=item.sheet;
    b.title=item.title+(item.note?' · '+item.note:'');b.setAttribute('aria-label',item.searchText);
    b.style.cssText='padding:4px;min-width:0;white-space:normal';
    const img=document.createElement('img');img.src=item.thumb;img.alt='';img.loading='lazy';img.decoding='async';
    img.style.cssText='display:block;width:100%;height:68px;object-fit:contain;filter:none!important';
    const label=document.createElement('span');label.textContent=item.title;label.style.cssText='display:block;font-size:11px;line-height:1.25';
    b.append(img,label);b.onclick=async()=>{b.disabled=true;try{await window.cadInsertDxfPlan(item.cadUrl,item.title,{referenceSheet:true,isCurrent:current})}finally{b.disabled=false}};
    fragment.append(b);
   }
   grid.replaceChildren(fragment);
   // A search may have been typed while the catalogue was loading.
   grid.closest('.panel')?.querySelector('.bl-block-search')?.dispatchEvent(new Event('input'));
  }catch(e){if(current())grid.textContent=T('Could not load the drawings. Select this category to retry.','No se pudieron cargar los planos. Volvé a elegir la categoría.')}
 }
 function roomTermsMatch(it,terms){if(!terms.length)return true;const t=(it.tags||'')+' '+(it.es||'')+' '+(it.en||'')+' '+(it.name||'');const q=t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');return terms.some(k=>q.includes(k)||k==='accessible'&&/accesible|accessible/.test(q)||k==='compact'&&/compact/.test(q)||k==='sectional'&&/sofa en l/.test(q)||k==='public'&&/public|colectiv/.test(q));}
 async function localRoomPreviews(query){
  if(query.installationDetails){
   const rows=await roomCADIndex(),base=new URL('assets/arq-room-cad/v1/',document.baseURI);
   return rows.filter(r=>r.installationDetail===true&&/^bath-install-0[1-7]$/.test(r.id)&&(!query.installationNumber||Number(r.id.slice(-2))===query.installationNumber)).map(r=>{const u=new URL(r.id+'.dxf',base).href;return {title:T(r.en,r.es),searchText:r.tags,note:r.note,category:'bathroom',drawingType:'floor-plan',area:null,thumb:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(r.preview),cadUrl:u,source:u,license:T('User reference · preliminary editable DXF · verify scale','Referencia aportada · DXF preliminar editable · verificar escala'),roomCad:true,local:true};});
  }
  if(query.referenceSheets)return matchingSheetRows(await roomCADIndex(),query);
  const cat=query.category,terms=query.terms,base=new URL('assets/arq-room-cad/v1/',document.baseURI),nativeBase=new URL('assets/arq-catalogue/v1/',document.baseURI);
  const [newRows,nativeRows,ambRows]=await Promise.all([roomCADIndex().catch(()=>[]),cat==='living'?Promise.resolve([]):localGallery().catch(()=>[]),ambientesHouses().catch(()=>[])]);
  /* Los ambientes del stock de Plans (baños con bidé y lavatorio doble donde entra, suites, cocinas, livings), con su DXF editable: van primero. */const ab=new URL('assets/ambientes/v1/',document.baseURI),amb=ambRows.filter(x=>x.cat===cat&&/^amb-[a-z0-9-]+$/.test(x.id)&&roomTermsMatch(x,terms)).map(x=>({title:T(x.en,x.es),category:cat,drawingType:'floor-plan',area:Math.round(x.w*x.d*100)/100,floorPlan:true,thumb:new URL(x.id+'.svg?v=20261226-banos',ab).href,url:new URL(x.id+'.svg?v=20261226-banos',ab).href,source:new URL(x.id+'.dxf',ab).href,cadUrl:new URL(x.id+'.dxf?v=20261226-banos',ab).href,license:T('CAD2D3D plan · editable DXF','Planta CAD2D3D · DXF editable'),roomCad:true,local:true}));
  const dxf=newRows.filter(x=>x.category===cat&&roomTermsMatch(x,terms)&&/^[a-z0-9-]+$/.test(x.id)&&typeof x.preview==='string'&&x.preview.startsWith('<svg ')).map(x=>{const u=new URL(x.id+'.dxf',base).href;return {title:T(x.en,x.es),category:cat,drawingType:'floor-plan',area:x.area,thumb:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(x.preview),cadUrl:u,source:u,license:T('DXF · editable · concept plan','DXF · editable · anteproyecto'),roomCad:true,local:true};});
  const native=nativeRows.filter(x=>x.category===cat&&(!terms.length||roomTermsMatch(x,terms))).map(x=>({title:x.name,category:cat,drawingType:'floor-plan',area:x.area,thumb:new URL(x.id+'.svg?v=20261127-bathroom-catalogue6',nativeBase).href,source:new URL(x.id+'.svg?v=20261127-bathroom-catalogue6',nativeBase).href,license:T('Native CAD · editable','CAD nativo · editable'),local:true,planId:x.id,roomCad:true}));
  const user=await userCadMatches([cat==='bathroom'?'baño':cat==='kitchen'?'cocina':cat==='closet'?'placard':'living',...terms.map(t=>t==='accessible'?'discapacitados':t)].join(' ')).catch(()=>[]);
  const sheets=cat==='bathroom'?matchingSheetRows(newRows,{terms,drawingType:'floor-plan'}):[];
  // Technical references are visible in the bathroom gallery as well as the dedicated tab.
  const installations=cat==='bathroom'&&!terms.length?dxf.filter(x=>/\/bath-install-0[1-7]\.dxf$/.test(x.cadUrl)):[];
  return amb.concat(installations,sheets,user,dxf.filter(x=>!installations.includes(x)),native);
 }
 function isPlanGalleryQuery(raw){return /^(?:(?:(?:plantas?|planos?) (?:de )?)?(?:casas?|viviendas?|houses?|homes?)(?: (?:floor )?plans?)?|(?:plantas?|planos?) (?:de )?(?:arquitectura|arquitectonic[oa]s?)|(?:architectural |architecture )?(?:floor )?plans?)$/.test(ucNorm(raw));}
 function generalPlanQuery(raw){const q=String(raw||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();return /^(?:(?:plantas?|planos?|(?:floor )?plans?)(?:\s+(?:de\s+)?(?:arquitectura|architectural|architecture|arquitectonic[oa]s?|cad|dwg|dxf))?|architectural (?:floor )?plans?)$/.test(q);}
 function localHouseTypologyMatch(x,typ){
  if(!typ)return true;
  if(typologyMatch(x,typ))return true;
  const q=ucNorm([x.typology,x.schemeName,x.name].filter(Boolean).join(' '));
  if(typ==='casa-patio')return /\b(?:courtyard|patio|domus)\b/.test(q);
  const t=ARQ_TYPOLOGIES.find(t=>t[0]===typ);return !!t&&t[3].test(q);
 }
 async function localHousePreviews(raw){
  const typ=arqTypology(raw);
  if(!typ&&!generalPlanQuery(raw)&&!/\b(?:casa|casas|vivienda|viviendas|house|houses|home|homes|duplex|d[uú]plex|dos plantas|two[- ]stor(?:e?y|ies))\b/i.test(raw)&&!twoStoreyQuery(raw))return [];
  const a=parseArea(raw),[rows,ix,amb]=await Promise.all([localGallery().catch(()=>[]),houseTypologyIndex().catch(()=>[]),ambientesHouses().catch(()=>[])]),base=new URL('assets/arq-catalogue/v1/',document.baseURI);
  const tb=new URL('assets/arq-tipologias/v1/',document.baseURI);let tip=[];
  try{if(Array.isArray(ix))tip=ix.filter(x=>/^T-[A-Z0-9-]{1,8}-\d{3}[a-z]$/.test(x.code)&&localHouseTypologyMatch(x,typ)&&(!a||Math.abs(x.area-a)<=Math.max(5,a*.08))).map(x=>({title:x.name+' · '+x.schemeName,area:x.area,houseScheme:x.schemeName,houseVariantKey:x.code.slice(0,-1),thumb:new URL(x.code+'.webp',tb).href,url:new URL(x.code+'.jpg',tb).href,source:new URL(x.code+'.jpg',tb).href,license:T('CAD2D3D typology · DXF and DWG by layers','Tipología CAD2D3D · DXF y DWG por capas'),local:true,category:x.dorms===0?'apartment':'house',drawingType:'floor-plan',floorPlan:true,roomCad:true,cadUrl:new URL(x.code+'.dxf.gz',tb).href,tipo:x.code,dxfGz:new URL(x.code+'.dxf.gz',tb).href,dwg:new URL(x.code+'.dwg',tb).href,dims:x.dims}));}catch(e){}
  /* Las casas del stock de ambientes (la de dos plantas, departamentos), con su DXF editable; las de dos plantas primero. */
  const ab=new URL('assets/ambientes/v1/',document.baseURI),two=/dos plantas|two-storey|duplex/i,want2=two.test(raw)||twoStoreyQuery(raw)||twoStoreyQuery(ucNorm(raw));
  const own=amb.filter(x=>x.cat==='house'&&/^amb-[a-z0-9-]+$/.test(x.id)&&(!typ||localHouseTypologyMatch({name:x.es+' '+x.en},typ))&&(!want2||two.test(x.es+' '+x.en))&&(!a||Math.abs(x.w*x.d-a)<=Math.max(5,a*.15))).sort((p,q)=>two.test(q.es)-two.test(p.es)).map(x=>({title:T(x.en,x.es),category:'house',area:Math.round(x.w*x.d),houseScheme:'ambientes',floorPlan:true,drawingType:'floor-plan',thumb:new URL(x.id+'.svg?v=20261226-banos',ab).href,url:new URL(x.id+'.svg?v=20261226-banos',ab).href,source:new URL(x.id+'.dxf',ab).href,cadUrl:new URL(x.id+'.dxf?v=20261226-banos',ab).href,license:T(two.test(x.es)?'Ground and upper floor on one sheet · editable DXF':'CAD2D3D plan · editable DXF',two.test(x.es)?'Planta baja y planta alta en una lámina · DXF editable':'Planta CAD2D3D · DXF editable'),roomCad:true,local:true}));
  if(want2)return own;
  return own.concat(tip).concat(rows.filter(x=>x.category==='house'&&localHouseTypologyMatch(x,typ)&&(!a||Math.abs(x.area-a)<=Math.max(5,a*.15))).map(x=>({title:x.name,area:x.area,houseScheme:x.typology||'legacy-native',thumb:new URL(x.id+'.svg',base).href,url:new URL(x.id+'.svg',base).href,source:new URL(x.id+'.svg',base).href,license:T('Own preliminary plan','Planta propia preliminar'),local:true,planId:x.id})));
 }
 // Interleave distinct architectural schemes before repeating a family.
 function diversifyHousePlans(items){
  const groups=new Map(),other=[],seen=new Set();
  for(const x of items){if(!x.houseScheme){other.push(x);continue;}
   // Variant suffixes denote the same indexed base scheme; keep distinct cards
   // available on later pages rather than presenting two graphic styles first.
   const key=x.houseVariantKey||x.planId;
   const duplicate=key&&seen.has(key);
   if(key)seen.add(key);
   const family=x.houseScheme+(duplicate?' / alternate finish':'');
   if(!groups.has(family))groups.set(family,[]);groups.get(family).push(x);
  }
  const primary=[...groups].filter(([k])=>!k.endsWith(' / alternate finish')).map(([,g])=>g),alternate=[...groups].filter(([k])=>k.endsWith(' / alternate finish')).map(([,g])=>g);
  const out=[];for(let i=0;primary.some(g=>i<g.length);i++)for(const g of primary)if(g[i])out.push(g[i]);
  return out.concat(...alternate,other);
 }
 function isScaleFloorPlan(item){return !!item&&!item.classic&&(item.floorPlanVerified===true||item.drawingType==='floor-plan'||item.category==='house'||item.category==='bathroom'||item.planId&&Number.isFinite(item.area))&&!/\b(?:section|elevation|corte|vista|fachada)\b/i.test(String(item.drawingType||''));}
 const rejectedRasterUrls=new Set();
 let rasterInsertBusy=false;
 async function insertLocalPreview(item){
  if(rasterInsertBusy)throw Error('Ya se está cargando una imagen.');
  if(!item.url||rejectedRasterUrls.has(item.url))throw Error('Imagen excluida de esta sesión por seguridad.');
  rasterInsertBusy=true;
  try{
   const u=new URL(item.url,document.baseURI);if(u.protocol!=='https:'&&u.origin!==location.origin)throw Error('Origen de imagen no admitido');
   const r=await fetch(u,{signal:AbortSignal.timeout(12000),credentials:'omit'});if(!r.ok)throw Error('Imagen no disponible');
   const max=12*1024*1024;if(Number(r.headers.get('content-length'))>max)throw Error('Imagen demasiado pesada');
   const type=(r.headers.get('content-type')||'').split(';')[0].toLowerCase(),ext=({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif','image/bmp':'bmp'})[type];if(!ext)throw Error('Formato raster no admitido; utilizá el CAD editable o una imagen PNG/JPG/WebP.');
   if(!r.body)throw Error('Imagen sin datos');
   const rd=r.body.getReader(),parts=[];let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>max)throw Error('Imagen demasiado pesada');parts.push(value)}}finally{await rd.cancel().catch(()=>{})}
   const ok=await importReference(new File(parts,(item.title||'referencia')+'.'+ext,{type}),{autoToiletScale:isScaleFloorPlan(item)});
   if(ok===false)throw Error('Imagen rechazada por el importador CAD.');
   return true;
  }catch(e){rejectedRasterUrls.add(item.url);if(webMode)paintWeb();throw e}finally{rasterInsertBusy=false;}
 }

 let archiveIndexPromise=null,archiveIndexTime=0;
 async function archivedReferences(raw){
  const base=new URL('assets/architecture-references/',document.baseURI);
  const read=async name=>{try{const r=await fetch(new URL(name,base),{cache:'no-cache'});if(!r.ok)return [];const rows=await r.json();return Array.isArray(rows)?rows:[]}catch(e){return []}};
  if(!archiveIndexPromise||Date.now()-archiveIndexTime>=30000){
   archiveIndexTime=Date.now();
   archiveIndexPromise=Promise.all([read('index.json'),read('user-house-plans.json'),read('drive-house-references.json'),read('r2-house-plans.json')]).then(([archive,uploads,driveRefs,r2Refs])=>[...new Map(archive.concat(uploads,driveRefs,r2Refs).filter(x=>x&&typeof x.original==='string').map(x=>[x.original,x])).values()]);
  }
  const rows=await archiveIndexPromise;
  const area=parseArea(raw),typ=arqTypology(raw),category=typ?null:houseRefCategory(raw),house=!typ&&/\b(?:casa|casas|vivienda|viviendas|house|houses|home|homes)\b/i.test(raw);
  const file=v=>{if(typeof v!=='string'||!/^[\w./-]+$/.test(v)||v.includes('..')||v.startsWith('/'))return null;return new URL(v,base).href;};
  return rows.filter(x=>(/^(?:CC0|CC BY(?:-SA)?(?: [\d.]+)?|Public domain)$/i.test(x.license||'')||x.license==='User supplied'&&['house','bathroom','kitchen','bedroom','detail','dimension','documentation'].includes(x.category)&&/^(?:house|bathroom|kitchen|bedroom|detail|dimension|documentation)\/(?:\d+|unverified)\/user-[\w-]+\.(?:png|jpe?g|webp|dwg|dxf)$/i.test(x.original||''))&&(typ?typologyMatch(x,typ):category?x.category===category:(!house||x.category==='house'))&&(!area||Number.isFinite(x.area)&&Math.abs(x.area-area)<=Math.max(5,area*.15))).map(x=>{
   const original=file(x.original),image=file(x.image)||(/\.(?:png|jpe?g|webp|pdf)$/i.test(original||'')?original:null),cad=file(x.cad)||(/\.(?:dxf|dwg)$/i.test(original||'')?original:null);
   return {title:x.title,architect:x.architect||null,category:x.category,typology:x.typology||null,floorPlanVerified:x.floorPlanVerified===true,drawingType:x.drawingType,area:x.area??null,thumb:file(x.thumb)||(/\.(?:png|jpe?g|webp)$/i.test(image||'')?image:null),url:image,cadUrl:cad,source:x.license==='User supplied'?original:safeHttps(x.source),license:x.license==='User supplied'?(x.area==null?T('Reference image','Imagen de referencia'):T('Reference image · Approximate area','Imagen de referencia · Superficie aproximada')):x.license+' · '+(x.author||'')};
  }).filter(x=>x.thumb&&x.source&&approvedArchitecturalDrawing(x));
 }
 // Public-domain plates of historical treatises (Palladio, Vitruvio, Serlio…), served by the
 // site's own Cloudflare functions: /classics/search (Commons, PD only) and /classics/img (cache).
 async function searchClassics(raw){
  webController?.abort();const ctrl=new AbortController();webController=ctrl;const epoch=++webEpoch;
  st.q=raw;searchPage=0;webItems=[];webArea=null;webStatus=T('Loading classic plans…','Cargando plantas clásicas…');paintWeb();
  try{
   const [res,archive]=await Promise.all([fetch('/classics/search?q='+encodeURIComponent(raw)+'&v=11',{signal:ctrl.signal,credentials:'omit'}),archivedReferences('').catch(()=>[])]);
   const data=await res.json();if(epoch!==webEpoch||!classicMode)return;
   if(!res.ok||!Array.isArray(data.items))throw Error(data?.error||'HTTP '+res.status);
   const img=u=>'/classics/img?u='+encodeURIComponent(u);
   classicIndex=Array.isArray(data.index)?data.index:[];classicLinks=Array.isArray(data.links)?data.links.filter(l=>/^https:\/\//.test(l.u)):[];classicModern=!!data.modern;webItems=onlyArchitecturalDrawings(data.items.filter(x=>x.kind==='plate'||x.kind==='portrait').map(x=>({title:x.title,area:null,classic:true,kind:x.kind,drawingType:x.drawingType,format:x.format,local:true,thumb:img(x.thumb),url:img(x.image),source:x.page,license:[x.author,x.license,x.credit].filter(Boolean).join(' · ')})));
   webItems=webItems.concat(data.items.filter(x=>x.kind==='photo').slice(0,10).map(x=>({title:x.title,area:null,classic:true,kind:'photo',drawingType:'photo',local:true,thumb:img(x.thumb),url:img(x.image),source:x.page,license:T('Photo','Foto')+' · '+[x.license,x.credit].filter(Boolean).join(' · ')})));
   const normalizeAuthor=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\([^)]*\)/g,'').trim();
   const authors=(Array.isArray(data.authors)?data.authors:[]).map(normalizeAuthor);
   const authorCAD=archive.filter(x=>x.cadUrl&&x.architect&&authors.includes(normalizeAuthor(x.architect))).map(x=>({...x,classic:true,kind:'plate',local:true,license:[x.architect,x.license,'CAD'].filter(Boolean).join(' · ')}));
   // Orden de arquitecto: plantas → cortes → vistas → fotos de las obras → retrato al final (nunca al revés).
   const photos=webItems.filter(x=>x.kind==='photo'),portraits=webItems.filter(x=>x.kind==='portrait');webItems=onlyArchitecturalDrawings(authorCAD.concat(webItems.filter(x=>x.kind!=='photo'&&x.kind!=='portrait'))).concat(photos,portraits);
   webStatus=webItems.length?'':T('Nothing found. Try another work or author: Palladio, Vitruvio, Serlio, Piranesi, Ledoux, Viollet-le-Duc, Choisy, Mies, Le Corbusier.','No encontré resultados. Probá otra obra o autor: Palladio, Vitruvio, Serlio, Piranesi, Ledoux, Viollet-le-Duc, Choisy, Mies, Le Corbusier.');
  }catch(e){if(e.name==='AbortError'||epoch!==webEpoch)return;webStatus=T('Classic library unavailable. Retry.','Biblioteca clásica no disponible. Volvé a buscar.');}
  if(epoch===webEpoch&&classicMode)paintWeb();
 }
 function openClassics(term='Plantas clásicas'){sitePlansMode=false;leaveLiveRefs();
  stopHouseRefresh();webController?.abort();classicMode=true;houseMode=false;webMode=true;webItems=[];webStatus='';commandGallery=true;searchPage=0;selectionEpoch++;st.q=term;
  const bar=document.getElementById('cadArqInstructionBar')?.getBoundingClientRect();
  compactRect={x:bar?bar.left:40,y:bar?bar.bottom+8:80,w:Math.min(760,innerWidth-16),h:Math.min(690,innerHeight-16)};open();el.querySelector('input[type=search]').value=term;searchClassics(term);
 }
 function sheetQuery(raw){return /\b(?:laminas?|rotulos?|drawing sheets?|sheets?|title blocks?)\b/.test(ucNorm(raw));}
 async function searchSheets(raw){
  stopHouseRefresh();houseMode=false;classicMode=false;webController?.abort();const epoch=++webEpoch;webArea=null;st.q=raw;searchPage=0;webItems=[];webStatus=T('Loading drawing sheets…','Cargando láminas…');paintWeb();
  try{const root=new URL('assets/arq-sheets/v1/',document.baseURI),res=await fetch(new URL('index.json',root));if(!res.ok)throw Error('HTTP '+res.status);const rows=await res.json();if(epoch!==webEpoch||!webMode)return;
   const q=ucNorm(raw),family=/\bframeless\b/.test(q)?null:/\b(?:iso|din)\b/.test(q)?'iso-din':/\biram\b/.test(q)?'iram':/\b(?:ansi|asme|asis)\b/.test(q)?'ansi':/\barch\b/.test(q)?'arch':null,format=q.match(/\ba[0-4]\b/)?.[0]||(family==='ansi'||family==='arch'?q.match(/\b[a-e]\b/)?.[0]:null);
   webItems=rows.filter(x=>/^(?:iso-din|iram|ansi|arch)-[a-z0-4]+$/.test(x.id)&&x.dxf===x.id+'.dxf'&&x.preview===x.id+'.svg'&&(!family||x.family===family)&&(!format||x.format.toLowerCase()===format)).map(x=>({title:x.label+' · '+x.format+' · '+x.width+' × '+x.height+' mm',category:'documentation',drawingType:'documentation',sheetTemplate:true,license:T('Editable template · standards review pending','Plantilla editable · validación normativa pendiente'),thumb:new URL(x.preview,root).href,cadUrl:new URL(x.dxf,root).href,source:new URL(x.dxf,root).href,roomCad:true,local:true}));webStatus=webItems.length?'':T('No matching sheets.','No se encontraron láminas.');paintWeb();
  }catch(e){if(epoch===webEpoch){webStatus=T('Sheet catalogue unavailable.','Catálogo de láminas no disponible.');paintWeb();}}
 }
 async function searchWeb(raw){
  if(sitePlansMode)return searchSitePlans(raw);
  if(sheetQuery(raw))return searchSheets(raw);
  const imported=importedPlanQuery(raw);if(imported&&!classicMode){if(houseMode){houseMode=false;stopHouseRefresh();}webController?.abort();const epoch=++webEpoch;webArea=null;st.q=raw;searchPage=0;webItems=[];webStatus=T('Loading imported CAD plans…','Cargando plantas CAD importadas…');paintWeb();try{const rows=await importedPlanPreviews(imported);if(epoch!==webEpoch||!webMode)return;webItems=rows;webStatus=rows.length?'':T('No imported CAD plans found.','No se encontraron plantas CAD importadas.');paintWeb();}catch(e){if(epoch===webEpoch){webStatus=T('Catalogue unavailable. Retry.','Catálogo no disponible. Volvé a buscar.');paintWeb();}}return;}
  if(classicMode&&(strictRoomCategory(raw)||roomQuery(raw)))return openWeb(raw);
  if(classicMode)return searchClassics(raw);
  if(houseMode)return searchHouseGallery(raw);
  const query=webQuery(raw);if(!query)return;
  webController?.abort();const ctrl=new AbortController();webController=ctrl;const epoch=++webEpoch;
  webArea=parseArea(raw);st.q=raw;searchPage=0;webItems=[];webStatus=T('Searching open references…','Buscando referencias libres…');paintWeb();
  const strictCategory=strictRoomCategory(raw);
  const room=roomQuery(raw)||(strictCategory?{category:strictCategory,terms:strictCategory==='bedroom'&&/\b(?:suites?|ensuite)\b/i.test(raw)?['suite']:[]}:null);
  if(room){
   try{
    const [own,archive]=await Promise.all([localRoomPreviews(room),(room.referenceSheets||room.installationDetails||room.category==='living')?Promise.resolve([]):archivedReferences('References '+room.category).catch(()=>[])]);
    if(epoch!==webEpoch||!webMode||ctrl.signal.aborted)return;
    const refs=archive.filter(x=>(!strictCategory||verifiedRoomReference(x,strictCategory))&&(!room.terms.length||roomTermsMatch({name:x.title},room.terms)));
    webItems=own.concat(refs).filter(editableGalleryItem);webStatus=webItems.length?'':T('No matching editable plans yet. Try the room name alone.','Todavía no hay plantas editables para esa búsqueda. Probá el nombre del ambiente solo.');paintWeb();
   }catch(e){if(epoch===webEpoch){webStatus=T('Room catalogue unavailable. Retry.','Catálogo de ambientes no disponible. Volvé a buscar.');paintWeb();}}
   return;
  }
  // The former generic web-reference page is retired. Search the curated catalogue only.
  try{
   const [own,archive,mine]=await Promise.all([localHousePreviews(raw).catch(()=>[]),archivedReferences(raw).catch(()=>[]),generalPlanQuery(raw)?uploadedHousePreviews(parseArea(raw)).catch(()=>[]):Promise.resolve([])]);
   if(epoch!==webEpoch||!webMode||ctrl.signal.aborted)return;
   const normalize=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
   const q=normalize(raw).replace(/\b(?:referencias?|references?|web|plantas?|planos?|floor|plans?|cortes?|sections?|arquitectura|architecture|arquitectonic[oa]s?|architectural|dwg|dxf|jpg|png|de|del|the|of)\b/g,' ').trim();
   const terms=q.split(/\s+/).filter(x=>x.length>2);
   const general=!terms.length||/\b(?:casas?|viviendas?|houses?|homes?)\b/.test(q);
   const typ=arqTypology(raw),refCategory=houseRefCategory(raw);const match=x=>typ?typologyMatch(x,typ):refCategory?x.category===refCategory:general||terms.every(t=>normalize([x.title,x.category].join(' ')).includes(t));
   webItems=onlyArchitecturalDrawings(mine.concat(own,archive.filter(match)));
   webStatus=webItems.length?'':T('No approved architectural plans or sections found.','No hay plantas o cortes arquitectónicos aprobados para esta búsqueda.');paintWeb();
  }catch(e){if(epoch===webEpoch){webStatus=T('Catalogue unavailable. Retry.','Catálogo no disponible. Volvé a buscar.');paintWeb();}}
 }

 // Live raster references are a separate view. No file import, proxy or persistent storage.
 let liveRefs=false,refEpoch=0,refController=null,refRows=[],refStatus='',refPage=1,refMore=false,refArea='',refStyle='',refType='all',refPrevious=null;
 const REF_STYLES=[['','Any style','Todos los estilos'],['modern','Modern','Moderna'],['minimalist','Minimalist','Minimalista'],['brutalist','Brutalist','Brutalista'],['traditional','Traditional','Tradicional'],['courtyard','Courtyard','Patio central'],['L-shaped','L-shaped','En L'],['U-shaped','U-shaped','En U'],['T-shaped','T-shaped','En T'],['apartment','Apartment','Departamento'],['duplex','Duplex','Dúplex']];
 const REF_TYPES=[['all','All','Todas'],['plan','Floor plans','Plantas'],['section','Sections','Cortes'],['detail','Construction details','Detalles constructivos'],['elevation','Elevations','Alzados'],['axon','Axonometric','Axonometrías']];
 const DRAWING_PATTERNS={plan:/\b(?:floor\s*plans?|floorplans?|plans?|plantas?|planos?|grundriss|pianta|plattegrond|blueprint)\b/i,section:/\b(?:sections?|cross.section|cortes?|secci[oó]n(?:es)?|schnitt|sezione|coupe)\b/i,detail:/\b(?:details?|detalles?|d[eé]tails?|construction detail|baudetail)\b/i,elevation:/\b(?:elevations?|facades?|façades?|fachadas?|alzados?|ansicht|prospetto)\b/i,axon:/\b(?:axonometric|axonometry|axonometr[ií]a|isometric|exploded drawing)\b/i};
 function liveQuery(raw,area,style,type='plan'){
  let q=String(raw||'').trim().slice(0,180).replace(/\b(?:m2|m²|sqm|square meters)\b/gi,' square meters');
  q=q.replace(/\b(?:casas?|viviendas?)\b/gi,'house').replace(/\b(?:plantas?|planos?)\b/gi,'floor plan').replace(/\b(?:cocinas?)\b/gi,'kitchen').replace(/\b(?:baños?|banos?)\b/gi,'bathroom').replace(/\b(?:dormitorios?)\b/gi,'bedroom').replace(/\b(?:moderna?|modernas?)\b/gi,'modern').replace(/\b(?:minimalista|minimalistas)\b/gi,'minimalist');
  if(!q)q='house';
  q=q.replace(/\b(?:detalles? constructivos?|construction details?|detalles?)\b/gi,'construction detail').replace(/\b(?:cortes? arquitect[oó]nicos?|cortes?|secci[oó]n(?:es)?)\b/gi,'architectural section').replace(/\b(?:alzados?|fachadas?)\b/gi,'architectural elevation').replace(/\baxonometr[ií]as?\b/gi,'axonometric drawing');
  const suffix={plan:'floor plan',section:'architectural section',detail:'construction detail',elevation:'architectural elevation',axon:'axonometric drawing',all:'architectural drawing'}[type]||'floor plan';
  if(type!=='all'&&!DRAWING_PATTERNS[type]?.test(q))q+=' '+suffix;
  else if(type==='all'&&!Object.values(DRAWING_PATTERNS).some(re=>re.test(q)))q+=' '+suffix;
  if(area&&!parseArea(q))q+=' '+area+' square meters';if(style&&!q.toLowerCase().includes(style.toLowerCase()))q+=' '+style;
  return q.replace(/\s+/g,' ').trim();
 }
 function liveThumb(u){const v=safeHttps(u);if(!v)return null;const p=new URL(v);return (p.hostname==='upload.wikimedia.org'||p.hostname==='thumb.wikimedia.org'||p.hostname==='api.openverse.org'&&/^\/v1\/images\/[a-f0-9-]+\/thumb\/?$/i.test(p.pathname))?v:null;}
 function normalizeLiveRows(openverse,commons,type='plan'){
  const rows=[],seen=new Set();
  const add=(title,thumb,source,creator,license,tags='')=>{
   title=cleanMeta(title);thumb=liveThumb(thumb);source=safeHttps(source);
   const kinds=Object.entries(DRAWING_PATTERNS).filter(([,re])=>re.test(title+' '+tags)).map(([k])=>k);
   if(!title||!thumb||!source||seen.has(source)||seen.has(thumb)||!(type==='all'?kinds.length:kinds.includes(type)))return;
   seen.add(source);seen.add(thumb);rows.push({title,thumb,source,creator:cleanMeta(creator),license:cleanMeta(license),kind:type==='all'?(['detail','section','elevation','axon','plan'].find(k=>kinds.includes(k))||'plan'):type});
  };
  for(const x of (Array.isArray(openverse?.results)?openverse.results:[])){if(x.mature)continue;add(x.title,x.thumbnail,x.foreign_landing_url,x.creator,x.license,(x.tags||[]).map(t=>t.name).join(' '));}
  for(const x of Object.values(commons?.query?.pages||{})){const m=x.imageinfo?.[0];if(!m||!/^image\//.test(m.mime||''))continue;add(String(x.title||'').replace(/^File:/,'').replace(/\.[a-z0-9]+$/i,''),m.thumburl,m.descriptionurl,m.extmetadata?.Artist?.value,m.extmetadata?.LicenseShortName?.value);}
  return rows;
 }
 function syncSourceTabs(){el?.querySelectorAll('[data-source-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.sourceTab===(liveRefs?'live':sitePlansMode?'site':'cad'))));el?.querySelector('[data-web=site-plans]')?.setAttribute('aria-selected',String(sitePlansMode&&!liveRefs));const my=myPlansQuery(st.q)&&sitePlansMode&&!liveRefs;el?.querySelector('[data-web=my-plans]')?.setAttribute('aria-selected',String(my));if(my)el.querySelector('[data-web=site-plans]')?.setAttribute('aria-selected','false');}
 function leaveLiveRefs(){if(!liveRefs)return;liveRefs=false;refEpoch++;refController?.abort();refRows=[];refPrevious=null;el?.classList.remove('live-refs');}
 function switchReferenceTab(tab){
  if(tab==='cad'&&sitePlansMode&&!liveRefs)return openHouses('Casas',true);
  if(tab==='live'&&!liveRefs){
   refPrevious={query:st.q,house:houseMode,classic:classicMode,site:sitePlansMode};stopHouseRefresh();webController?.abort();webEpoch++;selectionEpoch++;liveRefs=true;refArea='';refStyle='';refType='all';
   const q=el.querySelector('input[type=search]');q.value=st.q||'';if(/^(?:casas?|houses?|viviendas?)$/i.test(q.value.trim()))q.value='';searchLiveRefs(q.value);
  }else if(tab==='cad'&&liveRefs){const previous=refPrevious;leaveLiveRefs();const q=previous?.query||'Casas';if(previous?.site)openSitePlans(previous.query||'');else if(previous?.classic)openClassics(q);else if(previous?.house)openHouses(q,true);else openWeb(q);}
 }
 async function searchLiveRefs(raw,page=1){
  if(!liveRefs)return;refController?.abort();const ctrl=new AbortController();refController=ctrl;const epoch=++refEpoch;
  st.q=String(raw||'');refPage=page;refRows=[];refMore=false;refStatus=T('Searching online plan images…','Buscando imágenes de plantas en línea…');paintLiveRefs();
  const q=liveQuery(raw,refArea,refStyle,refType);
  const ov=new URL('https://api.openverse.org/v1/images/');ov.search=new URLSearchParams({q,page:String(page),page_size:'24',mature:'false'}).toString();
  const co=new URL('https://commons.wikimedia.org/w/api.php');co.search=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'search',gsrnamespace:'6',gsrsearch:q,gsrlimit:'24',gsroffset:String((page-1)*24),prop:'imageinfo',iiprop:'url|mime|extmetadata',iiurlwidth:'480'}).toString();
  const read=async u=>{const response=await fetch(u,{signal:ctrl.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('HTTP '+response.status);return response.json();};
  const timer=setTimeout(()=>ctrl.abort(),12000);
  try{const results=await Promise.allSettled([read(ov),read(co)]);if(epoch!==refEpoch||!liveRefs)return;
   const a=results[0].status==='fulfilled'?results[0].value:null,b=results[1].status==='fulfilled'?results[1].value:null;
   refRows=normalizeLiveRows(a,b,refType);refMore=!!(a&&Number(a.page_count)>page||b?.continue);
   refStatus=refRows.length?'':a||b?T('No matching images. Try a simpler search, or open Pinterest / Google Images.','No se encontraron imágenes. Probá una búsqueda más simple o abrí Pinterest / Google Imágenes.'):T('Online sources unavailable. Retry or open Pinterest / Google Images.','Fuentes en línea no disponibles. Reintentá o abrí Pinterest / Google Imágenes.');
  }finally{clearTimeout(timer);if(epoch===refEpoch&&liveRefs)paintLiveRefs();}
 }
 function handleLiveAction(b){
  const a=b.dataset.liveAction,q=el.querySelector('input[type=search]').value;
  if(a==='type'){refType=b.dataset.drawingType;return searchLiveRefs(q);}
  if(a==='search')return searchLiveRefs(q);
  if(a==='page')return searchLiveRefs(q,Math.max(1,refPage+Number(b.dataset.direction)));
  if(a==='google'||a==='pinterest'){const text=encodeURIComponent(liveQuery(q,refArea,refStyle,refType));window.open(a==='google'?'https://www.google.com/search?tbm=isch&q='+text:'https://www.pinterest.com/search/pins/?q='+text,'_blank','noopener,noreferrer');}
 }
 function paintLiveRefs(){
  if(!el||!liveRefs||el.style.display==='none'||el.classList.contains('min'))return;
  resetPreviews();el.classList.remove('arq-block-search','house-gallery');el.classList.add('visual','compact-search','web-reference','live-refs');syncSourceTabs();
  el.querySelector('.hd b').textContent='ARQASSIST · '+T('ONLINE ARCHITECTURAL IMAGES','IMÁGENES DE ARQUITECTURA EN LÍNEA');
  const filters=el.querySelector('.arq-ref-filters');filters.replaceChildren();
  const button=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.liveAction=action;return b;};
  const types=document.createElement('div');types.style.cssText='display:flex;flex-wrap:wrap;gap:5px;flex-basis:100%';for(const [k,en,sp] of REF_TYPES){const b=button(T(en,sp),'type');b.dataset.drawingType=k;b.setAttribute('aria-pressed',String(refType===k));if(refType===k){b.style.background='#85683e';b.style.color='white';}types.append(b);}filters.append(types,button(T('Search','Buscar'),'search'));
  const area=document.createElement('select');area.setAttribute('aria-label',T('Area','Superficie'));area.append(new Option(T('Any area','Todas las superficies'),''));
  for(const n of [25,30,36,45,50,60,70,75,80,90,100,120,150,180,200,250,300,400,500])area.append(new Option(n+' m²',String(n)));area.value=refArea;area.onchange=()=>{refArea=area.value;searchLiveRefs(el.querySelector('input[type=search]').value)};filters.append(area);
  const style=document.createElement('select');style.setAttribute('aria-label',T('Style','Estilo'));for(const [k,en,sp] of REF_STYLES)style.append(new Option(T(en,sp),k));style.value=refStyle;style.onchange=()=>{refStyle=style.value;searchLiveRefs(el.querySelector('input[type=search]').value)};filters.append(style,button('Pinterest ↗','pinterest'),button('Google Images ↗','google'));
  const grid=el.querySelector('.grid');grid.replaceChildren();grid.scrollTop=0;grid.parentNode.querySelectorAll(':scope>.classic-links').forEach(n=>n.remove());
  for(const item of refRows){
   const card=document.createElement('article');card.className='web-card';
   const link=document.createElement('a');link.href=item.source;link.target='_blank';link.rel='noopener noreferrer';link.title=item.title;
   const img=document.createElement('img');img.alt=item.title;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.onerror=()=>{img.replaceWith(document.createTextNode(T('Image unavailable','Imagen no disponible')));};img.src=item.thumb;link.append(img);
   const title=document.createElement('a');title.href=item.source;title.target='_blank';title.rel='noopener noreferrer';title.textContent=item.title;
   const credit=document.createElement('span');credit.style.fontSize='11px';credit.textContent=[(()=>{const t=REF_TYPES.find(r=>r[0]===item.kind);return t?T(t[1],t[2]):'';})(),item.creator,item.license,T('Area/style not verified','Superficie/estilo sin verificar')].filter(Boolean).join(' · ');
   card.append(link,title,credit);grid.append(card);
  }
  if(!refRows.length){const p=document.createElement('p');p.textContent=refStatus;p.style.cssText='column-span:all;padding:10px;color:#51432e';grid.append(p);}
  const ft=el.querySelector('.ft');ft.replaceChildren();const prev=button('‹','page'),next=button('›','page'),label=document.createElement('span');prev.dataset.direction='-1';next.dataset.direction='1';prev.disabled=refPage<=1;next.disabled=!refMore;label.textContent=T('Page ','Página ')+refPage+' · '+T('Online references only','Solo referencias en línea');ft.append(prev,label,next);
 }

 // Validate only the visible house page before rendering it; rejected plans never occupy a visible slot. Other galleries retain full validation.
 const sanitaryGalleryResults=new Map();
 let sanitaryGalleryRun=null;
 function needsSanitaryPreview(item){return !!item.planId;}
 function sanitaryGalleryResult(item){const r=sanitaryGalleryResults.get(item.planId);return r&&(!r.failed||r.epoch===webEpoch)?r:null;}
 function filterSanitaryGallery(per){
  if(!window.CAD2D_SANITARY_PREVIEW)return true;
  const before=webItems.length;
  webItems=webItems.filter(item=>{if(!needsSanitaryPreview(item))return true;const r=sanitaryGalleryResult(item);if(!r||(!r.failed&&!r.issues.length&&!!r.preview))return true;if(item.sitePlan){item.planId=null;item.tipo=null;item.cadUrl=null;item.siteReference=true;item.license+=' · '+T('CAD validation failed; reference only','CAD no validado; solo referencia');return true;}return false;});
  searchPage=Math.min(searchPage,Math.max(0,Math.ceil(webItems.length/per)-1));
  const candidates=houseMode?webItems.slice(searchPage*per,searchPage*per+per):webItems;
  const pending=[...new Set(candidates.filter(item=>needsSanitaryPreview(item)&&!sanitaryGalleryResult(item)).map(item=>item.planId))];
  if(!pending.length){if(before&&!webItems.length)webStatus=T('No approved plans for this search.','No hay plantas aprobadas para esta búsqueda.');return true;}
  const epoch=webEpoch;
  if(sanitaryGalleryRun?.epoch!==epoch){
   const job={epoch};sanitaryGalleryRun=job;
   let cursor=0;
   const worker=async()=>{while(epoch===webEpoch&&cursor<pending.length){const id=pending[cursor++];try{const result=await window.CAD2D_SANITARY_PREVIEW(id);sanitaryGalleryResults.set(id,result);}catch(e){if(epoch===webEpoch)sanitaryGalleryResults.set(id,{failed:true,epoch});}}};
   Promise.all(Array.from({length:Math.min(8,pending.length)},worker)).finally(()=>{if(sanitaryGalleryRun===job)sanitaryGalleryRun=null;if(epoch===webEpoch&&webMode)paintWeb();});
  }
  return false;
 }
 function moveHousePage(direction){
  if(!houseMode||liveRefs||!el||el.classList.contains('min'))return false;
  const next=Math.max(0,Math.min(Math.max(0,Math.ceil(webItems.length/4)-1),searchPage+Math.sign(direction)));
  if(next===searchPage)return false;
  houseSlide=Math.sign(direction);searchPage=next;selectionEpoch++;paintWeb();return true;
 }
 function installFilterStrip(strip){
  strip.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey||strip.scrollWidth<=strip.clientWidth)return;const dx=e.deltaX||e.deltaY;if(!dx)return;const distance=dx*(e.deltaMode===1?16:e.deltaMode===2?strip.clientWidth:1);const before=strip.scrollLeft;strip.scrollLeft+=distance;if(strip.scrollLeft!==before)e.preventDefault();},{passive:false});
  strip.addEventListener('keydown',e=>{if(e.target!==strip||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();if(e.key==='Home')strip.scrollLeft=0;else if(e.key==='End')strip.scrollLeft=strip.scrollWidth;else strip.scrollLeft+=(e.key==='ArrowLeft'?-1:1)*Math.max(80,strip.clientWidth*.6);});
 }
 function installHouseSwipe(grid){
  let drag=null,wheelTotal=0,wheelLocked=false,wheelTimer=0;
  const active=()=>houseMode&&!liveRefs&&el?.classList.contains('house-gallery');
  const clear=()=>{grid.classList.remove('is-swiping');grid.style.removeProperty('--house-drag');drag=null;};
  grid.addEventListener('pointerdown',e=>{if(!active()||e.button!==0||e.target.closest('button,a,input,select'))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};grid.setPointerCapture(e.pointerId);});
  grid.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>8){grid.classList.add('is-swiping');grid.style.setProperty('--house-drag',Math.max(-100,Math.min(100,dx*.4))+'px');}});
  grid.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;clear();if(active()&&Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.15)moveHousePage(dx<0?1:-1);});
  grid.addEventListener('pointercancel',clear);grid.addEventListener('lostpointercapture',clear);
  grid.addEventListener('wheel',e=>{if(!active()||e.ctrlKey||e.metaKey)return;const dx=e.shiftKey?(e.deltaX||e.deltaY):e.deltaX;if(!dx||(!e.shiftKey&&Math.abs(dx)<Math.abs(e.deltaY)))return;e.preventDefault();clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>{wheelLocked=false;wheelTotal=0;},180);if(wheelLocked)return;wheelTotal+=dx*(e.deltaMode===1?16:e.deltaMode===2?grid.clientWidth:1);if(Math.abs(wheelTotal)>=55){wheelLocked=true;moveHousePage(Math.sign(wheelTotal));}},{passive:false});
  grid.addEventListener('keydown',e=>{if(!active()||!['ArrowLeft','ArrowRight'].includes(e.key)||e.target!==grid)return;e.preventDefault();e.stopPropagation();moveHousePage(e.key==='ArrowRight'?1:-1);});
 }
 function paintWeb(){
  if(!el||!webMode||el.style.display==='none'||el.classList.contains('min'))return;
  el.classList.toggle('sheet-gallery',!liveRefs&&sheetQuery(st.q));if(liveRefs){paintLiveRefs();return;}el.classList.remove('live-refs');syncSourceTabs();
  const beforeCADFilter=webItems.length;webItems=houseMode&&sitePlansMode?webItems.filter(x=>editableGalleryItem(x)||x.siteReference===true):onlyArchitecturalDrawings(webItems).filter(editableGalleryItem);if(beforeCADFilter&&!webItems.length)webStatus=T('No editable CAD drawings available for this search.','No hay planos CAD editables para esta búsqueda.');
  const roomRequest=roomQuery(st.q),roomCat=strictRoomCategory(st.q)||roomRequest?.category;
  if(roomCat&&!classicMode&&!sitePlansMode)webItems=webItems.filter(x=>x.category===roomCat&&x.drawingType===(roomRequest?.drawingType||'floor-plan')&&(x.roomCad===true||verifiedRoomReference(x,roomCat)));
  resetPreviews();el.classList.remove('arq-block-search');el.classList.add('visual','compact-search','web-reference');el.classList.toggle('house-gallery',houseMode);el.classList.toggle('site-plans-gallery',houseMode&&sitePlansMode);el.querySelector('.hd b').textContent='ARQASSIST · '+(sheetQuery(st.q)?T('DRAWING SHEETS','LÁMINAS'):classicMode?(classicModern?T('MODERN MASTERS · TECHNICAL DRAWINGS','MAESTROS MODERNOS · DIBUJOS TÉCNICOS'):T('CLASSIC PLANS · PUBLIC DOMAIN','PLANTAS CLÁSICAS · DOMINIO PÚBLICO')):houseMode?(sitePlansMode?T('PLANS SITE · LIBRARY','SITE DE PLANTAS · BIBLIOTECA'):houseRefCategory(st.q)?T('ARCHITECTURAL PLANS & SECTIONS','PLANTAS Y CORTES DE ARQUITECTURA'):T('HOUSE PLANS','PLANTAS DE VIVIENDAS')):(roomRequest?.installationDetails?T('BATHROOM PLUMBING · EDITABLE CAD','INSTALACIONES SANITARIAS · CAD EDITABLE'):(roomQuery(st.q)||strictRoomCategory(st.q))?T('EDITABLE CAD PLANS','PLANTAS CAD EDITABLES'):T('ARCHITECTURAL PLANS & SECTIONS','PLANTAS Y CORTES DE ARQUITECTURA')));
  /* El botón del ambiente buscado queda marcado y a la vista. */{let on=null;el.querySelectorAll('[data-ref-type]').forEach(b=>{const is=!houseMode&&!!roomCat&&strictRoomCategory(b.dataset.refType)===roomCat;b.setAttribute('aria-pressed',String(is));if(is&&!on)on=b});const key=on?roomCat:'';if(on&&el.dataset.roomShown!==key){const strip=on.closest('.arq-filter-strip')||on.parentElement,A=strip.getBoundingClientRect(),B=on.getBoundingClientRect();strip.scrollLeft+=B.left-A.left-(A.width-B.width)/2}el.dataset.roomShown=key}
  el.querySelectorAll('[data-area]').forEach(b=>b.setAttribute('aria-pressed',String(houseMode&&Number(b.dataset.area)===webArea)));el.querySelectorAll('[data-storeys]').forEach(b=>b.setAttribute('aria-pressed',String(houseMode&&twoStoreyQuery(st.q))));el.querySelectorAll('[data-typology]').forEach(b=>b.setAttribute('aria-pressed',String(houseMode&&b.dataset.typology===arqTypology(st.q))));const grid=el.querySelector('.grid');const per=houseMode?4:sheetQuery(st.q)?6:9,cols=houseMode?4:3;grid.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';grid.tabIndex=houseMode?0:-1;if(houseMode)grid.setAttribute('aria-label',T('Plans: swipe horizontally or use arrow keys','Plantas: deslizá horizontalmente o usá las flechas'));else grid.removeAttribute('aria-label');grid.replaceChildren();grid.parentNode.querySelectorAll(':scope>.classic-links').forEach(n=>n.remove());if(classicMode&&classicIndex.length){const row=document.createElement('div');row.className='classic-links';row.style.cssText='margin:6px 8px 2px;display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:11px;color:#51432e;max-height:118px;overflow:auto';const lb=document.createElement('b');lb.textContent=T('Authors:','Autores:');row.append(lb);for(const x of classicIndex){const b=document.createElement('button');b.type='button';b.textContent=x.label;b.title=x.modern?T('Modern master · source links','Maestro moderno · enlaces a fuentes'):T('Plans and sections','Plantas y cortes');b.style.cssText='padding:2px 8px;border:1px solid #b7a17a;border-radius:999px;background:'+(x.modern?'#efe6d4':'#fff8ea')+';color:#3b2f1c;font-size:11px;cursor:pointer';b.onclick=()=>{const inp=el.querySelector('input[type=search]');inp.value=x.q;searchClassics(x.q);};row.append(b);}grid.parentNode.insertBefore(row,grid);}
  if(classicMode&&(classicLinks.length||classicModern)){const row=document.createElement('div');row.className='classic-links';row.style.cssText='margin:6px 8px 2px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:11px;color:#51432e';const lb=document.createElement('b');lb.textContent=T('Codices and sources:','Códices y fuentes:');row.append(lb);for(const l of classicLinks){const a=document.createElement('a');a.href=l.u;a.target='_blank';a.rel='noopener noreferrer';a.textContent=l.t+' ↗';a.title=l.a||'';a.style.cssText='padding:3px 8px;border:1px solid #b7a17a;border-radius:999px;color:#3b2f1c;text-decoration:none;background:#fff8ea';row.append(a);}if(classicModern){const n=document.createElement('span');n.style.cssText='flex-basis:100%;opacity:.8';n.textContent=T('Editable CAD plans, sections, elevations and technical details only.','Solo plantas, cortes, alzados y detalles técnicos en CAD editable.');row.append(n);}grid.parentNode.insertBefore(row,grid);}
  if(houseMode&&sitePlansMode&&houseGenerate){const row=document.createElement('div');row.className='classic-links';row.style.cssText='display:flex;gap:8px;align-items:center;margin:4px 8px;flex-wrap:wrap';const hint=document.createElement('span');hint.textContent=T('Choose a saved plan or generate a new one.','Elegí una planta guardada o generá una nueva.');hint.style.flex='1';const create=document.createElement('button');create.type='button';create.textContent=T('Generate new plan','Generar planta nueva');create.onclick=()=>{const fn=houseGenerate;houseGenerate=null;fn?.();};row.append(hint,create);grid.parentNode.insertBefore(row,grid);}
  if(!filterSanitaryGallery(per)){
   const p=document.createElement('p');p.style.cssText='grid-column:1/-1;color:#51432e;font-size:12px';p.textContent=T('Loading approved plans…','Cargando plantas aprobadas…');grid.append(p);el.querySelector('.ft').replaceChildren();return;
  }
  searchPage=Math.min(searchPage,Math.max(0,Math.ceil(webItems.length/per)-1));
  for(const [offset,item] of webItems.slice(searchPage*per,searchPage*per+per).entries()){
   const card=document.createElement('div');card.className='web-card';
   const preview=document.createElement('div');preview.className='plan-preview';
   const img=document.createElement('img');img.alt=item.title||'Planta';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
   img.onerror=()=>{const notice=document.createElement('span');notice.textContent=T('Preview unavailable','Miniatura no disponible');preview.replaceChildren(notice);};
   preview.append(img);if(!needsSanitaryPreview(item)&&item.thumb&&(item.sitePlan||item.local&&/\.svg(?:[?#]|$)/i.test(item.thumb)||item.thumb!==item.url)&&!/\/classics\/img\?/i.test(item.thumb))img.src=item.thumb;else{const notice=document.createElement('span');notice.textContent='CAD';preview.replaceChildren(notice);}
   const name=document.createElement('a');name.href=item.source;name.target='_blank';name.rel='noopener noreferrer';name.textContent=item.title;name.title=item.note?item.title+' · '+item.note:item.title;
   const info=document.createElement('span');info.style.fontSize='10px';const fileType=item.siteReference?T('Reference','Referencia'):item.cadUrl?(/\.dwg(?:[?#]|$)/i.test(item.cadUrl)?'DWG':'DXF'):item.planId?'CAD':item.format?item.format.toUpperCase():/\.png(?:[?#]|$)/i.test(item.url||'')?'PNG':'JPG';info.textContent=item.sheetTemplate?'DXF · '+item.license:item.sheet&&item.drawingType==='elevation'?fileType+' · '+item.license:fileType+' · '+(item.classic?item.license:(Number.isFinite(item.area)?(item.areaBasis==='wall-envelope-estimate'?'≈ ':'')+Number(item.area.toFixed(2))+' m²'+(item.areaBasis==='wall-envelope-estimate'?T(' (envelope)',' (envolvente)'):item.areaBasis==='reference-reported'?T(' (reference)',' (referencia)'):''):T('Area unverified','Superficie sin verificar'))+' · '+item.license);
   const actions=document.createElement('div');actions.style.cssText='display:flex;gap:4px;flex:none';if(item.sheetTemplate)actions.className='sheet-actions';card.append(preview,name,info,actions);if(item.planId||item.cadUrl){const cad=document.createElement('button');cad.dataset.web='cad';cad.dataset.index=String(searchPage*per+offset);cad.textContent=T('Insert CAD','Insertar CAD');cad.style.flex='1';actions.append(cad);}if(item.siteReference){const view=document.createElement('a');view.href=item.source;view.target='_blank';view.rel='noopener noreferrer';view.textContent=T('Open sheet','Abrir lámina');actions.append(view);}if(item.sheetTemplate){const dl=document.createElement('a');dl.href=item.cadUrl;dl.download='';dl.textContent='DXF';dl.className='sheet-download';dl.setAttribute('aria-label',T('Download DXF','Descargar DXF'));actions.append(dl);}if(item.tipo){for(const [k,lab] of [['dxf','DXF'],['dwg','DWG']]){const d=document.createElement('button');d.dataset.web='dl-'+k;d.dataset.index=String(searchPage*per+offset);d.textContent=lab;d.title=T('Download ','Descargar ')+lab;d.style.flex='none';d.style.padding='0 7px';actions.append(d);}}grid.append(card);
   if(needsSanitaryPreview(item)&&window.CAD2D_SANITARY_PREVIEW){
    const r=sanitaryGalleryResult(item);
    if(r?.preview&&!r.issues.length){img.onerror=()=>{card.remove();};if(!img.isConnected)preview.replaceChildren(img);img.src=r.preview;if(!item.sitePlan)name.href=r.preview;for(const b of actions.querySelectorAll('button'))if(/^dl-/.test(b.dataset.web||'')){b.disabled=true;b.title=T('Regenerate export from editable CAD','Regenerar exportación desde el CAD editable');}}
   }
  }
  if(!webItems.length){const p=document.createElement('p');p.style.cssText='grid-column:1/-1;color:inherit;font-size:12px';p.textContent=webStatus;grid.append(p)}
  if(houseMode){grid.removeAttribute('data-slide');if(houseSlide){void grid.offsetWidth;grid.dataset.slide=String(houseSlide);houseSlide=0;}}else grid.removeAttribute('data-slide');const ft=el.querySelector('.ft');ft.replaceChildren();const prev=document.createElement('button'),next=document.createElement('button'),label=document.createElement('span');prev.dataset.page='-1';next.dataset.page='1';prev.textContent='‹';next.textContent='›';prev.setAttribute('aria-label',T('Previous four plans','Cuatro plantas anteriores'));next.setAttribute('aria-label',T('Next four plans','Cuatro plantas siguientes'));prev.disabled=searchPage===0;next.disabled=(searchPage+1)*per>=webItems.length;label.textContent=webItems.length?((searchPage*per+1)+'–'+Math.min((searchPage+1)*per,webItems.length)+' / '+webItems.length):'0';if(houseMode&&webItems.some(item=>needsSanitaryPreview(item)&&!sanitaryGalleryResult(item))){label.title=T('Indexed results; remaining pages are verified when opened','Resultados indexados; las páginas restantes se verifican al abrirlas');}ft.append(prev,label,next);
 }
 async function importReference(f,opts={}){if(!window.CAD2D_IMPORT_REFERENCE)throw Error('Importador no disponible');const ok=await window.CAD2D_IMPORT_REFERENCE(f,opts);if(ok!==false)close();return ok}
 async function importWebUrl(url,opts={}){
  const u=safeHttps(url);if(!u)throw Error('URL HTTPS inválida');const ext=new URL(u).pathname.match(/\.(pdf|png|jpe?g|webp|dxf|dwg)$/i)?.[1];if(!ext)throw Error('Usá un enlace directo PDF, PNG, JPG, DXF o DWG');
  const res=await fetch(u,{credentials:'omit',signal:AbortSignal.timeout(20000)});if(!res.ok)throw Error('HTTP '+res.status);
  if(/text\/html/i.test(res.headers.get('content-type')||''))throw Error('El enlace es una página, no un archivo');
  const max=/^(?:png|jpe?g|webp)$/i.test(ext)?12*1024*1024:30*1024*1024;if(Number(res.headers.get('content-length'))>max)throw Error('Máximo 30 MB');
  const reader=res.body.getReader(),parts=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw Error('Máximo 30 MB');parts.push(value)}}finally{await reader.cancel().catch(()=>{})}
  const ok=await importReference(new File(parts,'referencia.'+ext.toLowerCase(),{type:res.headers.get('content-type')||''}),opts);if(ok===false)throw Error('Archivo rechazado por el importador CAD.');
 }
 async function handleWebAction(button){
  const a=button.dataset.web,q=el.querySelector('input[type=search]').value;
  if(a==='insert-trace')return CORE.toast(T('Legacy tool retired. Open Convert (/convert/).','Herramienta retirada. Abrí Convert (/convert/).'));
  if(['insert','dl-jpg'].includes(a))return CORE.toast('Las referencias de imagen están desactivadas en la galería.');
  if(a==='my-plans')return openSitePlans(T('My plans','Mis plantas'));
  if(a==='sheets')return openWeb(T('Sheets','Láminas'));
  if(a==='site-plans')return openSitePlans('');
  if(a==='all-houses')return sitePlansMode?openSitePlans(''):openHouses('Casas',true)
  if(a==='house-references'){if(!houseMode)return openSitePlans('Casas referencias');const raw='Casas referencias';el.querySelector('input[type=search]').value=raw;return searchHouseGallery(raw)}
  if(a==='ref-type'&&window.CAD2D_ARQ_DOCS&&['Detalles','Cotas'].includes(button.dataset.refType)){close();window.CAD2D_ARQ_DOCS.open(button.dataset.refType==='Cotas'?'dim':'detail','');return;}
  if(a==='ref-type'){const kind=button.dataset.refType;if(kind==='Instalaciones sanitarias')return openWeb(T('Bathroom plumbing','Instalaciones sanitarias'));if(strictRoomCategory(kind))return openWeb(T(({Baños:'Bathrooms',Cocinas:'Kitchens',Dormitorios:'Bedrooms','Placard + Vestidor':'Closets & walk-ins'})[kind]||kind,kind));const raw='Referencias '+kind;if(!houseMode)return openHouses(raw);el.querySelector('input[type=search]').value=raw;return searchHouseGallery(raw);}
  if(a==='typology'){const t=ARQ_TYPOLOGIES.find(x=>x[0]===button.dataset.typology);if(!t)return;const raw=(arqTypology(st.q)===t[0]?'Casas':t[1])+(webArea?' de '+webArea+' m²':'');if(!houseMode)return openHouses(raw);el.querySelector('input[type=search]').value=raw;return searchHouseGallery(raw)}
  if(a==='two-storey'){const on=houseMode&&twoStoreyQuery(st.q),raw=on?(sitePlansMode?'':'Casas'):T('2-storey houses','Casas de 2 plantas');el.querySelector('input[type=search]').value=raw;if(sitePlansMode)return searchSitePlans(raw);if(!houseMode)return openHouses(raw);return searchHouseGallery(raw)}
  if(a==='area'&&sitePlansMode){const raw=Number(button.dataset.area)===webArea?'':button.dataset.area+' m²';el.querySelector('input[type=search]').value=raw;return searchSitePlans(raw);}
  if(a==='area'){const typ=ARQ_TYPOLOGIES.find(t=>t[0]===arqTypology(st.q));const n=Number(button.dataset.area);const raw=(typ?typ[1]:'Casas')+(webArea===n?'':' de '+n+' m²');if(!houseMode)return openHouses(raw);el.querySelector('input[type=search]').value=raw;return searchHouseGallery(raw)}
  if(a==='search')return searchWeb(q);
  if(a==='google'||a==='pinterest'){const query=webQuery(q),url=a==='google'?'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(query):'https://www.pinterest.com/search/pins/?q='+encodeURIComponent(query);window.open(url,'_blank','noopener,noreferrer');return;}
  if(a==='file'){const i=document.createElement('input');i.type='file';i.accept='.dxf,.dwg';i.onchange=()=>{if(i.files[0]&&/\.(?:dxf|dwg)$/i.test(i.files[0].name))importReference(i.files[0]).catch(e=>CORE.toast(e.message));else if(i.files[0])CORE.toast('La galería admite únicamente DWG y DXF.');};i.click();return;}
  const item=(a==='insert'||a==='cad')?webItems[Number(button.dataset.index)]:null;
  if(item&&!approvedArchitecturalDrawing(item))return CORE.toast(T('Only approved architectural drawings','Solo dibujos arquitectónicos aprobados'));
  if(a==='cad'&&item?.cadUrl){button.disabled=true;const epoch=webEpoch;try{if(item.roomCad&&window.cadInsertDxfPlan){const ok=await window.cadInsertDxfPlan(item.cadUrl,item.title,{referenceSheet:!!item.sheet,isCurrent:()=>webMode&&epoch===webEpoch,asBlock:false,preservePlanBlocks:true});if(ok)close();}else await importWebUrl(item.cadUrl)}catch(e){CORE.toast(e.message)}finally{button.disabled=false}return;}
  if(item?.tipo&&/^dl-(jpg|dxf|dwg)$/.test(a)){button.disabled=true;try{const kind=a.slice(3);let blob;if(kind==='dxf'){const r=await fetch(item.dxfGz);if(!r.ok)throw Error('DXF no disponible');blob=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).blob();blob=new Blob([blob],{type:'application/dxf'});}else{const r=await fetch(kind==='jpg'?item.url:item.dwg);if(!r.ok)throw Error(kind.toUpperCase()+' no disponible');blob=await r.blob();}const u=URL.createObjectURL(blob),l=document.createElement('a');l.href=u;l.download=item.tipo+'.'+kind;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}catch(e){CORE.toast(e.message)}finally{button.disabled=false}return;}
  if(a==='cad'&&item?.planId){const epoch=webEpoch;button.disabled=true;try{if(!window.CAD2D_INSERT_CATALOGUE_PLAN)throw Error('Importador CAD no disponible');const ok=await window.CAD2D_INSERT_CATALOGUE_PLAN(item.planId,()=>webMode&&epoch===webEpoch);if(ok)close();}catch(e){CORE.toast(e.message)}finally{button.disabled=false}return;}
  if(item)return CORE.toast('Usá Insertar CAD.');
  const url=a==='url'?prompt('URL directa de DWG o DXF / Direct CAD file URL'):null;if(!url)return;if(!/\.(?:dwg|dxf)(?:[?#]|$)/i.test(url))return CORE.toast('La galería admite únicamente DWG y DXF.');
  button.disabled=true;try{await importWebUrl(url,{autoToiletScale:isScaleFloorPlan(item)})}catch(e){CORE.toast(e.message+' · Descargá el archivo desde su fuente e importalo con Archivo.');}finally{button.disabled=false}
 }

 // Read the authoritative site catalogue, including its editorial quality holds.
 let sitePlansPromise=null,sitePlansTime=0,houseGenerate=null;
 function readSitePlans(){
  if(sitePlansPromise&&Date.now()-sitePlansTime<60000)return sitePlansPromise;
  sitePlansTime=Date.now();
  sitePlansPromise=new Promise((resolve,reject)=>{
   const frame=document.createElement('iframe');frame.hidden=true;frame.title='Blackline Plans catalogue';frame.setAttribute('aria-hidden','true');frame.src='/plans/?arqassist-catalogue=1&v=20261213-gallery-r12';
   let timer;const finish=(error,value)=>{clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();if(error)reject(error);else resolve(value);};
   const receive=e=>{if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.type!=='blackline-plans-catalogue-v1'||!Array.isArray(e.data.rows))return;finish(null,e.data);};
   window.addEventListener('message',receive);timer=setTimeout(()=>finish(Error('Plans catalogue timed out')),45000);document.body.append(frame);
  }).catch(e=>{sitePlansPromise=null;throw e;});
  return sitePlansPromise;
 }
 function sitePlanDescriptor(x){
  if(!x||!/^[a-zA-Z0-9_-]{1,110}$/.test(x.id)||typeof x.preview!=='string')return null;
  const local=v=>typeof v==='string'&&/^\/assets\/[a-zA-Z0-9_./-]+$/.test(v)&&!v.includes('..');
  if(!local(x.preview)&&!x.preview.startsWith('data:image/svg+xml;charset=utf-8,'))return null;
  const f=x.files||{},native=/^plan-\d{3}$/.test(x.id)&&x.kind==='native',typology=/^T-[A-Z0-9-]{1,8}-\d{3}[a-z]$/.test(x.id);
  const cad=typology&&local(f.DXF)&&/\.dxf\.gz$/i.test(f.DXF)?f.DXF:!native&&!typology&&!x.g&&local(f.DXF)&&/\.dxf$/i.test(f.DXF)?f.DXF:!native&&!typology&&!x.g&&local(f.DWG)&&/\.dwg$/i.test(f.DWG)?f.DWG:null;
  const planId=native?x.id:null;
  return {siteId:x.id,names:{en:String(x.en||x.name||x.id),es:String(x.name||x.en||x.id)},title:T(x.en||x.name,x.name||x.en)||x.id,category:x.cat,area:Number.isFinite(x.area)?x.area:null,local:true,roomCad:!!cad&&/\.dxf(?:\.gz)?$/i.test(cad),drawingType:'floor-plan',floorPlan:true,planId,cadUrl:cad,siteReference:!planId&&!cad,sitePlan:true,thumb:x.preview,source:'/plans/?sheet='+encodeURIComponent(x.id),license:[x.author,x.license,x.note,!planId&&!cad?T('Reference / open source sheet','Referencia / abrir lámina'):null].filter(Boolean).join(' · '),searchText:[x.id,x.name,x.en,x.author,x.scheme,x.cat,Number.isInteger(x.dorms)?x.dorms+' dormitorios '+x.dorms+' bedrooms':'',Object.keys(f).join(' '),x.searchText].filter(Boolean).join(' '),...(typology?{tipo:x.id,dxfGz:cad,dwg:f.DWG}: {})};
 }
 // Bilingual concept matching; geometry, surface and metadata are never inferred from a picture.
 function sitePlanMatches(x,raw,area){
  const q=ucNorm(String(raw||'').replace(/\d+(?:[.,]\d+)?\s*(?:m(?:ts?)?\s*(?:²|2|\^2)|sqm|square metres|square meters|metros cuadrados)/gi,' ')).replace(/\b(uno|un|one|dos|two|tres|three|cuatro|four|cinco|five|seis|six)(?=\s+(?:dormitorios?|habitaciones?|bedrooms?)\b)/g,w=>({uno:1,un:1,one:1,dos:2,two:2,tres:3,three:3,cuatro:4,four:4,cinco:5,five:5,seis:6,six:6})[w]);
  const h=ucNorm([x.searchText,x.category,x.title].join(' '));
  if(!houseAreaMatch(x,area))return false;
  if(twoStoreyQuery(raw)||twoStoreyQuery(q))return x.category==='house'&&twoStoreyPlan(h);
  if(isPlanGalleryQuery(q))return !/\b(?:casas?|viviendas?|houses?|homes?)\b/.test(q)||x.category==='house';
  if(/\b(?:casas?|viviendas?|houses?|homes?)\b/.test(q)&&x.category!=='house'&&x.category!=='apartment')return false;
  if(/\b(?:cad|dxf|dwg)\b/.test(q)&&!x.planId&&!x.cadUrl)return false;
  const shape= q.match(/\b(?:en|forma de|forma|shaped|shape)\s+([hlut])\b|\b([hlut])\s+shaped\b/);
  if(shape){const letter=shape[1]||shape[2];if(!new RegExp('\\b(?:en|forma de|forma) '+letter+'\\b|\\b'+letter+' (?:shape|shaped)\\b').test(h))return false;}
  const aliases={casa:['house','houses','vivienda','viviendas','villa','casas'],vivienda:['house','houses','casa','casas','viviendas'],house:['casa','casas','vivienda','viviendas','houses'],apartamento:['apartment','departamento','apartamentos','departamentos'],departamento:['apartment','apartamento','departamentos'],bano:['bathroom','bathrooms','banos'],cocina:['kitchen','kitchens','cocinas'],dormitorio:['bedroom','bedrooms','dormitorios'],iglesia:['religious','church','churches','iglesias','catedral'],templo:['temple','temples','templos'],museo:['museum','museums','museos'],escuela:['education','school','schools','escuelas'],hospital:['hospitals','hospitales'],oficina:['office','offices','oficinas'],biblioteca:['library','libraries','bibliotecas'],moderna:['modern','modernas','moderno'],modernas:['modern','moderna','moderno']};
  const words=q.replace(/\b(?:en|forma de|forma|shaped|shape)\s+[hlut]\b|\b[hlut]\s+shaped\b/g,' ').split(/\s+/).filter(w=>w&&!/^(?:plantas?|planos?|plans?|floor|arquitectura|architecture|arquitectonic[oa]s?|architectural|de|del|en|con|y|with|and|la|las|el|los|un|una|the|of|buscar|busca|ver|mostrar|quiero|find|show|todas?|todos?|all|m2|cad|dxf|dwg|referencias?|references?)$/.test(w));
  return words.every(w=>{if(/^\d+$/.test(w))return h.split(' ').includes(w);const singular=({casas:'casa',viviendas:'vivienda',houses:'house',banos:'bano',cocinas:'cocina',dormitorios:'dormitorio',iglesias:'iglesia',templos:'templo',museos:'museo',escuelas:'escuela',hospitales:'hospital',oficinas:'oficina',bibliotecas:'biblioteca',departamentos:'departamento',apartamentos:'apartamento'})[w]||w;return [w,singular,...(aliases[singular]||[])].some(t=>h.includes(t));});
 }
 // Shared site rows are also available in the editable residential library.
 function sharedResidentialPlans(rows,raw,area,editableOnly=false){
  const candidates=rows.map(sitePlanDescriptor).filter(Boolean).filter(x=>['house','apartment'].includes(x.category)&&(!editableOnly||editableGalleryItem(x)));
  const exact=candidates.filter(x=>sitePlanMatches(x,raw,area));
  const unknown=area?candidates.filter(x=>!Number.isFinite(x.area)&&editableGalleryItem(x)&&sitePlanMatches(x,raw,null)):[];
  return exact.concat(unknown);
 }
 function mergeSharedHousePlans(site,local){
  const seen=new Set();return site.concat(local).filter(x=>{
   const keys=[x.siteId,x.planId,x.tipo,x.cadUrl&&String(x.cadUrl).replace(/^https?:\/\/[^/]+/i,'')].filter(Boolean);
   if(keys.some(k=>seen.has(k)))return false;keys.forEach(k=>seen.add(k));return true;
  });
 }
 /* «Mis plantas»: las que la persona convirtió desde una imagen o guardó en este navegador. */
 const myPlansQuery=q=>/^\s*(?:mis plantas|mis planos|my plans)\s*$/i.test(String(q||''));let myPlanRows=[];
 async function myPlans(){for(const x of myPlanRows)try{URL.revokeObjectURL(x.cadUrl.split('#')[0])}catch(e){}myPlanRows=await (window.BL_MIS_PLANTAS?.galeria(T)??Promise.resolve([])).catch(()=>[]);return myPlanRows;}
 function openSitePlans(raw,onGenerate=null){
  houseGenerate=typeof onGenerate==='function'?onGenerate:null;
  houseSlide=0;leaveLiveRefs();stopHouseRefresh();sitePlansMode=true;houseMode=true;webMode=true;classicMode=false;commandGallery=true;selectionEpoch++;
  const bar=document.getElementById('cadArqInstructionBar')?.getBoundingClientRect();compactRect=loadHouseRect(bar);compactRect.w=Math.min(1220,innerWidth-16);webItems=[];st.q=raw;webStatus=T('Loading plans site…','Cargando site de plantas…');open();
  el.querySelector('input[type=search]').value=raw;
  return searchSitePlans(raw);
 }
 async function searchSitePlans(raw){
  stopHouseRefresh();webController?.abort();const epoch=++webEpoch;st.q=raw;webArea=parseArea(raw);searchPage=0;webItems=[];webStatus=T('Loading plans site…','Cargando site de plantas…');paintWeb();
  try{
   const mine=await myPlans();if(epoch!==webEpoch||!sitePlansMode||!houseMode)return;
   if(myPlansQuery(raw)){webItems=mine;webStatus=mine.length?'':T('No saved plans yet. Convert an image at /image-to-cad/ and press “Save to Plans”.','Todavía no guardaste plantas. Pasá una imagen en /jpg-a-dwg/ y tocá «Guardar en Plans».');return paintWeb();}
   const data=await readSitePlans();if(epoch!==webEpoch||!sitePlansMode||!houseMode)return;
   const candidates=data.rows.map(sitePlanDescriptor).filter(Boolean);
   webItems=candidates.filter(x=>sitePlanMatches(x,raw,webArea));
   if(webArea){const rank=(a,b)=>Math.abs(a.area-webArea)-Math.abs(b.area-webArea)||Number(!!(b.planId||b.cadUrl))-Number(!!(a.planId||a.cadUrl));webItems.sort(rank);if(!webItems.length&&houseGenerate){webItems=candidates.filter(x=>sitePlanMatches(x,raw,null)&&Number.isFinite(x.area)&&Math.abs(x.area-webArea)<=Math.max(15,webArea*.2)).sort(rank);}
    webItems=mergeSharedHousePlans(webItems,sharedResidentialPlans(data.rows,raw,webArea,true).filter(x=>!Number.isFinite(x.area)));
   }
   webItems=mine.filter(x=>sitePlanMatches(x,raw,webArea)).concat(webItems);
   // Sin plantas, prueba la misma idea con otras palabras o en el otro idioma.
   if(!webItems.length&&window.BlacklineBucle)for(const r of window.BlacklineBucle.reformular(raw)){const L=candidates.filter(x=>sitePlanMatches(x,r.q,webArea));if(L.length){webItems=L;break;}}
   webStatus=webItems.length?'':T('No matching plans in the site library.','No hay plantas para esta búsqueda en el site.');paintWeb();
   if(data.errors?.length){const label=el.querySelector('.ft span');if(label)label.title=T('Unavailable collections: ','Colecciones no disponibles: ')+data.errors.join(', ');}
  }catch(e){if(epoch===webEpoch){webStatus=T('Plans site unavailable. Retry or open the site.','Site de plantas no disponible. Reintentá o abrí el sitio.');paintWeb();}}
 }
 async function searchHouseGallery(raw){
  if(sitePlansMode)return searchSitePlans(raw);
  if(importedPlanQuery(raw)){houseMode=false;stopHouseRefresh();return searchWeb(raw);}
  if(!isResidentialType(arqTypology(raw))&&!/\b(?:casas?|viviendas?|houses?|homes?)\b/i.test(raw)&&(roomQuery(raw)||strictRoomCategory(raw)))return openWeb(raw);
  stopHouseRefresh();webController?.abort();const epoch=++webEpoch;webArea=parseArea(raw);st.q=raw;searchPage=0;webItems=[];webStatus=T('Loading house library…','Cargando biblioteca de viviendas…');paintWeb();
  try{
   const typ=arqTypology(raw),refCategory=typ?'typology':houseRefCategory(raw),refsOnly=(/referencias|references/i.test(raw)||(!typ&&!!refCategory))&&!webArea;const query=typ?raw:webArea?'Casas de '+webArea+' m²':refCategory?raw:refsOnly?'Casas referencias':'Casas';houseQuery=query;
   const q=String(raw||'').trim();
   const [own,archive,mine,shared]=await Promise.all([refsOnly?Promise.resolve([]):localHousePreviews(query).catch(()=>[]),archivedReferences(query).catch(()=>[]),(typ&&!isResidentialType(typ))||refsOnly?Promise.resolve([]):uploadedHousePreviews(webArea,typ).catch(()=>[]),readSitePlans().then(d=>sharedResidentialPlans(d.rows,raw,webArea,true)).catch(()=>[])]);
   if(epoch!==webEpoch||!houseMode)return;
   webItems=own.concat(archive).filter(x=>(!refsOnly||!!refCategory||(!x.planId&&!x.cadUrl))&&houseAreaMatch(x,webArea)).sort((a,b)=>refsOnly?(a.area??-1)-(b.area??-1):(a.area??Infinity)-(b.area??Infinity));
   if(mine.length)webItems=mine.concat(webItems.filter(x=>!mine.some(k=>k.cadUrl===x.cadUrl)));
   webItems=mergeSharedHousePlans(shared,webItems);
   if(!refsOnly)webItems.sort(houseAreaSort);
   webStatus=webItems.length?'':refCategory?T('No files in this category yet.','Todavía no hay archivos en esta categoría.'):T('No plans for this area yet.','Todavía no hay plantas para esta superficie.');
   paintWeb();
   // No generic external photographs are appended.
  }catch(e){if(epoch===webEpoch&&houseMode){webStatus=T('House library unavailable. Retry.','Biblioteca no disponible. Volvé a buscar.');paintWeb();}}finally{if(epoch===webEpoch&&houseMode)scheduleHouseRefresh();}
 }
 // Plantas guardadas que se pueden dibujar (Axo las pide por el puente de ARQASSIST).
 async function planItems(raw){
  const area=parseArea(raw),[site,own]=await Promise.all([readSitePlans().then(d=>d.rows.map(sitePlanDescriptor).filter(x=>x&&editableGalleryItem(x)&&sitePlanMatches(x,raw,area))).catch(()=>[]),localHousePreviews(raw).catch(()=>[])]);
  return mergeSharedHousePlans(site,own).filter(x=>x.planId||x.cadUrl).sort(area?(a,b)=>Math.abs((a.area??1e6)-area)-Math.abs((b.area??1e6)-area):()=>0).slice(0,60).map(x=>({title:String(x.title||'').slice(0,120),names:x.names||null,area:Number.isFinite(x.area)?x.area:null,thumb:x.thumb,planId:x.planId||null,cadUrl:x.cadUrl?new URL(x.cadUrl,location.origin).href:null}));
 }
 function loadHouseRect(bar){
  const w=Math.min(1220,innerWidth-16),h=Math.min(690,innerHeight-16);
  let saved;try{saved=JSON.parse(localStorage.getItem('cad2d.houseGallery.rect.v2')||'null')}catch(e){}
  if(saved&&['x','y','w','h'].every(k=>Number.isFinite(saved[k])))return {...saved,w:Math.min(innerWidth-16,Math.max(saved.w,Math.min(1100,innerWidth-16)))};
  return {x:Math.max(8,Math.min(innerWidth-w-8,bar?bar.left:40)),y:Math.max(8,Math.min(innerHeight-h-8,bar?bar.bottom+8:80)),w,h};
 }
 function rememberHouseRect(){if(!houseMode||!compactRect)return;try{localStorage.setItem('cad2d.houseGallery.rect.v2',JSON.stringify(compactRect))}catch(e){}}
 function openHouses(term='Casas',editableOnly=false,onGenerate=null){if(!editableOnly)return openSitePlans(term,onGenerate);sitePlansMode=false;leaveLiveRefs();
  webController?.abort();classicMode=false;el?.querySelectorAll('.classic-links').forEach(n=>n.remove());houseMode=true;webMode=true;webItems=[];webStatus='';commandGallery=true;searchPage=0;selectionEpoch++;st.q=term;
  const bar=document.getElementById('cadArqInstructionBar')?.getBoundingClientRect();
  compactRect=loadHouseRect(bar);open();el.querySelector('input[type=search]').value=term;searchHouseGallery(term);
 }
 function openWeb(term){sitePlansMode=false;leaveLiveRefs();stopHouseRefresh();classicMode=false;el?.querySelectorAll('.classic-links').forEach(n=>n.remove());houseMode=false;webMode=true;webItems=[];webStatus='';commandGallery=true;searchPage=0;selectionEpoch++;st.q=term;const bar=document.getElementById('cadArqInstructionBar')?.getBoundingClientRect();compactRect={x:bar?bar.left:40,y:bar?bar.bottom+8:80,w:Math.min(760,innerWidth-16),h:Math.min(690,innerHeight-16)};open();el.querySelector('input[type=search]').value=term;searchWeb(term)}

 window.CAD2D_BLOCK_BROWSER=Object.freeze({planItems,open:openBlockBrowser,openSearch,openWeb,openHouses,openSitePlans,isPlanGalleryQuery,openClassics,openVisual,openRecovered,openOlimpiadas,openImported,roomQuery,showBathroomSheets,typology:arqTypology,close,refresh:paint});
 const EXT=window.CAD2D_EXTENSIONS;
 if(EXT?.commands){
  for(const key of termIndex.keys()){const command=key.toUpperCase();if(!EXT.commands[command])EXT.commands[command]=()=>openSearch(key)}
  for(const k of ['HOUSEGALLERY','GALERIACASAS','VIVIENDAS'])EXT.commands[k]=()=>openHouses();
  for(const k of ['BLOCKBROWSER','BB','GALERIA','GALLERY','EXPLORADORBLOQUES'])EXT.commands[k]=openBlockBrowser;
  for(const k of ['GALERIAVISUAL','BLOQUESVISUALES','VISUALGALLERY','GV'])EXT.commands[k]=openVisual;
  for(const k of ['VISTASRECUPERADAS','VISTASBLOQUES'])EXT.commands[k]=openRecovered;
  for(const k of ['OLIMPIADAS','OLIMPIADAS3','BLOQUESOLIMPIADAS'])EXT.commands[k]=openOlimpiadas;
  for(const k of ['IMPORTEDBLOCKS','BLOQUESIMPORTADOS'])EXT.commands[k]=openImported;
 }
 // Botón grande en la cinta (Inicio y Arquitectura) y en la barra rápida.
 const ico='<rect x="2" y="3" width="6" height="6" rx="1"/><rect x="9" y="3" width="6" height="6" rx="1"/><rect x="16" y="3" width="6" height="6" rx="1"/><rect x="2" y="11" width="6" height="6" rx="1"/><rect x="9" y="11" width="6" height="6" rx="1"/><rect x="16" y="11" width="6" height="6" rx="1"/><path d="M4 21h16"/>';
 try{CORE.ribbon.add('home','BLOCKS+',[{id:'blockBrowser',label:T('Block browser','Explorador'),icon:ico,run:openBlockBrowser}]);CORE.ribbon.add('arq','BLOCKS+',[{id:'blockBrowser',label:T('Block browser','Explorador'),icon:ico,run:openBlockBrowser}]);CORE.ribbon.rebuild()}catch(e){console.warn(e)}
 // Curated preview gallery is an additional view of the same insertion mechanism.
 const qb=document.querySelector('#cadQuickBar [data-qb=blocks]');if(qb){const n=qb.cloneNode(true);n.title=T('Block browser · BB','Explorador de bloques · BB');n.addEventListener('click',e=>{e.stopPropagation();openBlockBrowser()});qb.replaceWith(n)}
 // Cargar detalles constructivos CC0 en la misma galería, sin reemplazar bloques.
 const cc0Script=document.createElement('script');cc0Script.src='assets/cc0-details-loader.js?v=20261123-1';cc0Script.defer=true;document.head.append(cc0Script);
 // Nuevos bloques arquitectónicos CC0: se añaden a la galería existente, sin sobrescribirla.
 for(const asset of ["cc0-bathroom-blocks.js","cc0-door-blocks.js","cc0-kitchen-blocks.js"]){const script=document.createElement('script');script.src='assets/'+asset+'?v=20261123-2';document.head.appendChild(script)}
 // Ventanas CC0 en planta, integradas sin modificar las herramientas existentes.
 const windowsScript=document.createElement('script');windowsScript.src='assets/cc0-window-blocks.js?v=20261123-2';document.head.appendChild(windowsScript);
 // Símbolos de documentación y vegetación CC0, dentro de la biblioteca habitual.
 const symbolsScript=document.createElement('script');symbolsScript.src='assets/cc0-symbol-blocks.js?v=20261123-2';document.head.appendChild(symbolsScript);
})();
