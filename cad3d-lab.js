/* Blackline CAD3D Lab, isolated from the CAD2D drafting engine. Experimental module. */
(function(){
'use strict';
if(window.BlacklineCAD3D)return;
var T=null, root=null, renderer=null, scene=null, camera=null, modelRoot=null, raycaster=null;
var selectedOpeningId=null;
var records=[], selected=[], serial=1, orbit={az:-.85,el:.55,dist:17}, target=null, frame=0, fallbackFrame=0, dragging=null, winDrag=null, observer=null, placing=null, firstPoint=null, cursorPoint=null, underlay=null, underlayGroup=null, restoredWindow=null, fallbackCanvas=null, fallbackCtx=null, cad3dLoading=false, activeCategory='wall', activePreset={wall:'exterior-20',door:'single-swing',window:'fixed',slab:'floor-20',opening:'wall-opening',stair:'stair-concrete',railing:'rail-metal'};
var draftModes={ortho:true,osnap:true,grid:true,dyn:false};
var cad3dStairsBetaEnabled=true;
try{cad3dStairsBetaEnabled=localStorage.getItem('blackline-cad3d-stairs-beta-v1')!=='off';}catch(_e){}
var layers=[{id:'0',name:'0',visible:true,locked:false}],currentLayer='0';
/* Document-only Undo/Redo, isolated from CAD2D. Memory bounded for large models. */
var cad3dHistory={entries:[],index:-1,limit:45,charBudget:24*1024*1024,chars:0,replaying:false,suspended:0};
// Visor gris neutro (estilo de los visores 3D de estudio): fondo, suelo y grilla en grises sin tinte.
var MODEL_BACKGROUND='#444444', MODEL_GRID='#777777', MODEL_GROUND='#5a5a5a';
var CAD3D_ENV_THEMES={
 'gray-medium':{sky:'#444444',ground:'#5a5a5a',grid:'#777777',axis:'#a0a0a0'},
 'gray-dark':{sky:'#292929',ground:'#383838',grid:'#515151',axis:'#858585'},
 'gray-light':{sky:'#c8c8c8',ground:'#e1e1e1',grid:'#a5a5a5',axis:'#747474'},
 'white':{sky:'#f5f5f5',ground:'#ffffff',grid:'#c8c8c8',axis:'#8a8a8a'},
 'sketchup':{sky:'#dce8ef',ground:'#c8cbc8',grid:'#9ca5a1',axis:'#65706b'},
 'revit':{sky:'#f4f5f6',ground:'#ffffff',grid:'#c9ced2',axis:'#7c8790'}
};
function isCad3DWireframe(mode){return mode==='wire2d'||mode==='wire3d';}
function cad3dShowsGrid(){return draftModes.grid&&!isCad3DSketch(renderStyle)&&renderStyle!=='hidden'&&!isCad3DWireframe(renderStyle);}
var environmentSettings=read3DEnvironment(),cloudTexture=null,cloudTextureKey='';
var sunSettings={enabled:false,azimuth:135,elevation:45,onGround:true,onFaces:true},sunLight=null,sunGround=null,sunAmbient=null,sunFill=null;
// BoxGeometry face groups +X,-X,+Y,-Y,+Z,-Z; Blackline uses Z as vertical.
var CAD3D_WALL_FACE_KEYS=['right','left','front','back','top','bottom'];
var CAD3D_MATERIALS=[
 ['brick','Ladrillo rojo','Muros'],['brick-white','Ladrillo blanco','Muros'],
 ['plaster','Revoque blanco','Muros'],['stucco','Revoque fino','Muros'],
 ['concrete','Hormigón visto','Hormigón'],['concrete-form','Hormigón encofrado','Hormigón'],
 ['concrete-polished','Hormigón pulido','Hormigón'],['microcement','Microcemento','Hormigón'],
 ['stone','Piedra natural','Piedra'],['travertine','Travertino','Piedra'],
 ['slate','Pizarra','Piedra'],['marble','Mármol claro','Piedra'],
 ['granite','Granito','Piedra'],['limestone','Caliza','Piedra'],
 ['wood','Madera natural','Maderas'],['wood-oak','Piso roble','Pisos de madera'],
 ['wood-walnut','Piso nogal','Pisos de madera'],['wood-parquet','Parquet espiga','Pisos de madera'],
 ['wood-light','Piso madera clara','Pisos de madera'],['deck','Deck exterior','Pisos de madera'],
 ['bamboo','Bambú','Pisos de madera'],
 ['ceramic','Cerámica','Cerámicos'],['porcelain','Porcelanato','Cerámicos'],
 ['terrazzo','Terrazo','Cerámicos'],['tile-cement','Baldosa calcárea','Cerámicos'],
 ['tile-stone','Laja irregular','Cerámicos'],
 ['grass','Pasto verde','Terreno'],['grass-dry','Pasto seco','Terreno'],
 ['soil','Tierra','Terreno'],['sand','Arena','Terreno'],['gravel','Grava','Terreno'],
 ['asphalt','Asfalto','Terreno'],['white','Color liso','Colores']
];
var CAD3D_SOLID_COLORS={"white":"#ffffff","color-ivory":"#f3eee3","color-cream":"#e7d8bd","color-sand":"#c8b394","color-beige":"#bba78d","color-taupe":"#92877e","color-gray-light":"#d0d3d4","color-gray":"#90979b","color-graphite":"#474f56","color-black":"#232629","color-terracotta":"#b56b50","color-red":"#a63d40","color-ochre":"#c59847","color-yellow":"#e6cd67","color-olive":"#777d52","color-sage":"#9cae92","color-green":"#355b4a","color-blue-light":"#a2c6dc","color-blue":"#416a9a","color-navy":"#263e60","color-pink":"#d5a5aa","color-violet":"#8c779e","color-brown":"#775542"};
CAD3D_MATERIALS.push(...[["color-ivory","Marfil","Colores"],["color-cream","Crema","Colores"],["color-sand","Arena","Colores"],["color-beige","Beige","Colores"],["color-taupe","Topo","Colores"],["color-gray-light","Gris claro","Colores"],["color-gray","Gris medio","Colores"],["color-graphite","Grafito","Colores"],["color-black","Negro","Colores"],["color-terracotta","Terracota","Colores"],["color-red","Rojo","Colores"],["color-ochre","Ocre","Colores"],["color-yellow","Amarillo","Colores"],["color-olive","Oliva","Colores"],["color-sage","Verde salvia","Colores"],["color-green","Verde oscuro","Colores"],["color-blue-light","Celeste","Colores"],["color-blue","Azul","Colores"],["color-navy","Azul marino","Colores"],["color-pink","Rosa","Colores"],["color-violet","Violeta","Colores"],["color-brown","Marrón","Colores"]]);
function cad3dIsSolidColor(id){return Object.prototype.hasOwnProperty.call(CAD3D_SOLID_COLORS,id);}
function cad3dBumpMode(mode){return ['auto','fine','coarse','smooth'].includes(mode)?mode:'auto';}
var cad3dCustomMaterials={},cad3dTextureCanvases={},cad3dTextureCache={},cad3dMaterialCounter=0;
var cad3dMaterialId='brick',cad3dMaterialPaint=false,cad3dLastPaintFace=null;
var cad3dMaterialBrush={scaleX:1,scaleY:1,rotation:0,repeat:true,tint:'#ffffff',mix:0,bump:1,roughness:85,bumpMode:'auto'};
var cad3dMaterialCategory='Todos';
var saved3DCameras=[],camera3DSequence=1;
var viewMode='perspective',activeView='perspective',renderStyle='shaded-edges',perspectiveCamera=null,orthographicCamera=null,gridHelper=null,axesHelper=null;
var viewPresets=[
 ['perspective','Perspectiva libre','perspective',-.85,.55],
 ['iso','Isométrica','ortho',-Math.PI/4,Math.atan(1/Math.sqrt(2))],
 ['axo','Axonométrica','ortho',-Math.PI/3,.45],
 ['top','Planta','ortho',0,Math.PI/2],
 ['bottom','Inferior','ortho',0,-Math.PI/2],
 ['front','Frontal','ortho',-Math.PI/2,0],
 ['back','Posterior','ortho',Math.PI/2,0],
 ['left','Izquierda','ortho',Math.PI,0],
 ['right','Derecha','ortho',0,0],
 ['ne','Axonométrica NE','ortho',Math.PI/4,.56],
 ['nw','Axonométrica NO','ortho',3*Math.PI/4,.56],
 ['se','Axonométrica SE','ortho',-Math.PI/4,.56],
 ['sw','Axonométrica SO','ortho',-3*Math.PI/4,.56],
 ['walk','Peatonal 1,65 m','walk',-Math.PI/2,.02]
];
var icons={
 renderSketch:'<path d="M4 3h11v7M4 3v18h16v-7M7 17l2-6 9-9 4 4-9 9-6 2zM16 4l4 4M9 11l4 4"/>',
 revolve:'<path d="M8 4v16M13 6c8 1 8 11 0 12M17 4l-4 2 4 3M8 8h4v8H8"/>',
 voidextrude:'<path d="M3 8l9-4 9 4v12H3zM9 8v12m6-12v12M9 8l3-2 3 2" stroke-dasharray="3 1"/>',
 slice:'<path d="M3 7l9-4 9 4v13H3zM2 14h20M5 12l14 4"/>',
 extrude:'<path d="M4 19 4 9 12 5 20 9 20 19 12 23zM4 9l8 5 8-5M12 14v9M12 1v5m-3-3 3-3 3 3"/>',
 extrudeface:'<path d="M4 15 12 19 20 15M4 15 12 11 20 15M12 11V3m-4 4 4-4 4 4M4 15v5l8 4 8-4v-5"/>',
 line:'<path d="M4 19 20 5"/><circle cx="4" cy="19" r="2" fill="currentColor" stroke="none"/><circle cx="20" cy="5" r="2" fill="currentColor" stroke="none"/>',
 polyline:'<path d="M3 19 9 8 15 14 21 4"/><circle cx="3" cy="19" r="1.5"/><circle cx="9" cy="8" r="1.5"/><circle cx="15" cy="14" r="1.5"/><circle cx="21" cy="4" r="1.5"/>',
 rectangle:'<rect x="4" y="6" width="16" height="12" rx=".3"/>',
 circle:'<circle cx="12" cy="12" r="8.5"/>',
 arc:'<path d="M4 18A10 10 0 0 1 20 18"/><circle cx="4" cy="18" r="1.2"/><circle cx="20" cy="18" r="1.2"/>',
 cube:'<path d="m12 2 9 5-9 5-9-5 9-5ZM3 7v10l9 5V12M21 7v10l-9 5"/>',
 sphere:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 cylinder:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5"/>',
 cone:'<path d="m12 2-9 17m9-17 9 17"/><ellipse cx="12" cy="19" rx="9" ry="3"/>',
 wall:'<path d="M3 20V7l18-4v13L3 20ZM3 12l18-4"/>',
 door:'<path d="M4 21V3h16v18M8 21V6h8v15M14 13h.1"/>',
 opening:'<path d="M3 21V3h18v18M7 21V7h10v14" stroke-dasharray="3 2"/>',
 window:'<rect x="3" y="3" width="18" height="18"/><path d="M12 3v18M3 12h18"/>',
 slab:'<path d="M2 9 17 4l5 5-15 6-5-6ZM2 9v5l5 6v-5M7 15l15-6v5l-15 6"/>',
 floor:'<path d="M2 9 17 4l5 5-15 6-5-6M2 9v5l5 6v-5M7 15v5l15-6V9M7 20l15-6"/>',
 stair:'<path d="M2 21h20V3h-5v5h-5v5H7v4H2zM7 17l4 3M12 13l4 3M17 8l4 3"/>',
 railing:'<path d="M3 21V9l18-6M3 15l18-6M9 19V7m6 10V5m6 10V3"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.5 1.5m11.2 11.2 1.5 1.5M19.1 4.9l-1.5 1.5M6.4 17.6l-1.5 1.5"/>',
 union:'<rect x="2" y="8" width="12" height="12"/><rect x="10" y="3" width="12" height="12"/>',
 subtract:'<rect x="2" y="7" width="16" height="14"/><path d="M10 3h12v11h-7" stroke-dasharray="3 2"/>',
 intersect:'<rect x="2" y="8" width="14" height="12"/><rect x="9" y="3" width="13" height="12"/><path d="M9 8h7v7H9z" fill="currentColor" fill-opacity=".2"/>',
 export:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
 folder:'<path d="M3 7V4h7l3 3h8v13H3z"/>',
 'folder-open':'<path d="M3 7V4h7l3 3h8v4M3 11h18l-3 10H5z"/>',
 move:'<path d="M12 2v20M2 12h20m-7-7-3-3-3 3m0 14 3 3 3-3M5 9l-3 3 3 3m14 0 3-3-3-3"/>',
 copy:'<rect x="7" y="7" width="14" height="14" rx="2"/><path d="M17 3H5a2 2 0 0 0-2 2v12"/>',
 rotate:'<path d="M4 9a8 8 0 1 1 0 6m0-6V3m0 6h6"/>',
 erase:'<path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7M10 10v7m4-7v7"/>',
 dist:'<path d="M3 16 16 3l5 5L8 21zM8 11l2 2m1-5 2 2m1-5 2 2"/>',
 view:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>'
};
var css=`
#cad3dLab .cad3dCommandRibbon{flex:none;min-width:0;background:#25282b;color:#ededed;border-bottom:1px solid #555}
#cad3dLab .cad3dRibbonTabs{display:flex;align-items:center;gap:3px;padding:4px 7px;overflow-x:auto;white-space:nowrap}
#cad3dLab .cad3dRibbonTabs strong{font:600 11px system-ui;padding:0 8px}
#cad3dLab .cad3dRibbonTabs button{flex:none;border:1px solid transparent;background:transparent;color:inherit;border-radius:4px;padding:5px 9px;font:13px system-ui;cursor:pointer}
#cad3dLab .cad3dRibbonTabs button[aria-pressed=true]{background:#45484c;border-color:#777}
#cad3dLab [data-ribbon-collapse]{margin-left:auto}
#cad3dLab .cad3dRibbonPanel{display:flex;align-items:stretch;gap:3px;padding:3px 8px;overflow-x:auto;scrollbar-width:thin}
#cad3dLab .cad3dRibbonPanel[hidden],#cad3dLab#cad3dLab.cad3dCompactMode .cad3dDockZone>.cad3dDockBar.cad3dUserHiddenBar,#cad3dLab#cad3dLab .cad3dUserHiddenBar{display:none!important}
#cad3dLab .cad3dRibbonPanel button{display:flex;flex:none;flex-direction:column;align-items:center;justify-content:center;min-width:48px;min-height:46px;padding:2px 5px;gap:1px;background:#303337;border:1px solid #62666a;border-radius:5px;color:#f3f3f3;cursor:pointer;font:600 11px system-ui}
#cad3dLab .cad3dRibbonPanel button:hover{background:#484b4e;border-color:#aaa}
#cad3dLab .cad3dRibbonPanel svg{width:18px;height:18px}
#cad3dLab .cad3dRibbonPanel small{font:9px monospace;color:#ccc}
#cad3dLab .cad3dToolbarMenu{position:absolute;z-index:9999;min-width:270px;max-width:calc(100% - 8px);max-height:calc(100% - 8px);overflow:auto;padding:7px;background:#26282b;border:1px solid #868686;border-radius:7px;color:#eee;box-shadow:0 8px 25px #0008;font:14px system-ui}
#cad3dLab .cad3dToolbarMenu[hidden]{display:none!important}
#cad3dLab .cad3dIndependentBar{display:flex;align-items:center;gap:3px;flex:none;max-width:100%;overflow-x:auto;scrollbar-width:thin}
#cad3dLab .cad3dIndependentBar .btn{display:inline-flex;align-items:center;justify-content:center;gap:3px;white-space:nowrap;min-height:28px;padding:4px 6px;font-size:10px}
#cad3dLab .cad3dIndependentBar .btn svg{width:17px;height:17px;flex:none}
#cad3dLab#cad3dLab.cad3dCompactMode .cad3dDockZone:not(.cad3dDockSide)>.cad3dIndependentBar>strong{display:inline!important;font-size:10px;white-space:nowrap}
#cad3dLab#cad3dLab.cad3dCompactMode .cad3dDockZone:not(.cad3dDockSide)>.cad3dIndependentBar>.btn{width:auto!important;max-width:none!important;min-width:30px!important;flex:0 0 auto!important}
#cad3dLab#cad3dLab.cad3dCompactMode .cad3dDockZone:not(.cad3dDockSide)>.cad3dIndependentBar>.btn>span{display:inline!important;font-size:10px;line-height:1.1}
#cad3dLab .cad3dDockSide>.cad3dIndependentBar{overflow:visible}
#cad3dLab .cad3dToolbarMenu strong{display:block;font-size:12px;padding:7px 9px;border-bottom:1px solid #555}
#cad3dLab .cad3dToolbarMenu button{display:flex;width:100%;align-items:center;gap:9px;border:0;background:transparent;color:inherit;text-align:left;padding:8px 9px;border-radius:4px;font:inherit;cursor:pointer}
#cad3dLab .cad3dToolbarMenu button span{width:18px;text-align:center}
#cad3dLab .cad3dToolbarMenu button:hover,#cad3dLab .cad3dToolbarMenu button:focus-visible{background:#484b4e}
#cad3dLab .cad3dToolbarMenu [data-bar-all],#cad3dLab .cad3dToolbarMenu [data-bar-reset]{font-weight:600;border-bottom:1px solid #555}
body:has(.app.bl-light) #cad3dLab :is(.cad3dCommandRibbon,.cad3dToolbarMenu){background:#e6e6e6;color:#222}
body:has(.app.bl-light) #cad3dLab .cad3dRibbonPanel button{background:#f6f6f6;color:#222}
body:has(.app.bl-light) #cad3dLab .cad3dRibbonPanel small{color:#555}
body:has(.app.bl-light) #cad3dLab .cad3dRibbonTabs button[aria-pressed=true]{background:#ccc}
body:has(.app.bl-light) #cad3dLab .cad3dToolbarMenu button:hover{background:#ccc}

/* Dockable/floating CAD3D toolbars. The canvas and commands remain untouched. */
#cad3dLab .cad3dToolbarGrip{display:inline-flex!important;align-items:center;justify-content:center;flex:0 0 22px!important;width:22px!important;min-width:22px!important;max-width:22px!important;height:28px!important;min-height:28px!important;margin:0 3px 0 0!important;padding:0!important;border:1px solid #557080!important;border-radius:5px!important;background:#253b49!important;color:#b8d2df!important;cursor:grab!important;touch-action:none;user-select:none}
#cad3dLab .cad3dToolbarGrip:active{cursor:grabbing!important}
#cad3dLab .cad3dToolbarGrip:focus-visible{outline:2px solid #a2d8ed}
#cad3dLab .cad3dToolbarGrip svg{width:15px!important;height:15px!important;flex:none!important}
#cad3dLab .cad3dBar{gap:4px}
#cad3dLab .cad3dBar.cad3dDockFloating,
#cad3dLab .cad3dProfileTools.cad3dDockFloating,
#cad3dLab .cad3dModelTools.cad3dDockFloating,
#cad3dLab .tools.cad3dDockFloating{
 position:absolute!important;z-index:125!important;left:0;top:0;display:flex!important;
 flex-wrap:nowrap!important;align-items:center!important;gap:5px!important;
 width:max-content!important;max-width:calc(100% - 12px)!important;
 min-height:42px!important;padding:5px 8px!important;margin:0!important;
 overflow-x:auto!important;overflow-y:hidden!important;
 border:1px solid #7ea6ba!important;border-radius:8px!important;
 background:#192c39!important;box-shadow:0 12px 30px #000a!important;
 transform:translate3d(0,0,0);pointer-events:auto;
}
#cad3dLab .cad3dBar.cad3dDockFloating .btn{padding:5px 7px;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;min-height:28px;font-size:11px}
#cad3dLab .cad3dBar.cad3dDockFloating .btn svg{width:16px;height:16px;flex:none}
#cad3dLab .cad3dDockFloating .cad3dToolbarGrip{position:sticky;left:0;z-index:2}
#cad3dLab .cad3dToolbarGrip[data-floating="true"]{background:#34556b!important;color:white!important}

#cad3dLab .block3DMenu{position:relative;flex:none}
#cad3dLab .block3DMenu>summary{list-style:none}
#cad3dLab .block3DMenu>summary::-webkit-details-marker{display:none}
#cad3dLab .block3DPanel{position:absolute;top:calc(100% + 6px);left:0;z-index:90;display:flex;flex-direction:column;gap:9px;width:min(440px,86vw);height:min(600px,68vh);box-sizing:border-box;overflow:hidden;padding:12px;border:1px solid #628294;border-radius:12px;background:#172734;box-shadow:0 9px 27px #000a;color:#e8f4fb}
#cad3dLab .block3DPanel>strong{font-size:13px;letter-spacing:.05em}
#cad3dLab .block3DPanel>small{font-size:11px;color:#acc0cd}
#cad3dLab .block3DPanel .cad3dBlockTabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
#cad3dLab .block3DPanel .cad3dBlockTab{border:1px solid #516b7d;border-radius:7px;padding:7px 3px;background:#2b3c4a;color:#dcebf3;cursor:pointer;font-size:11px;white-space:normal}
#cad3dLab .block3DPanel .cad3dBlockTab[aria-selected="true"]{border-color:#92d9f3;background:#2e5366;color:#fff}
#cad3dLab .block3DPanel .cad3dBlockSearch{box-sizing:border-box;width:100%;height:34px;padding:7px 9px;border:1px solid #576e7f;border-radius:7px;background:#0f202c;color:#f3faff}
#cad3dLab .block3DPanel .cad3dBlockFilters{display:flex;gap:5px;overflow-x:auto;flex:none;padding-bottom:3px}
#cad3dLab .block3DPanel .cad3dBlockFilter{flex:none;cursor:pointer;border:1px solid #425d70;border-radius:14px;background:#263744;color:#d3e0e8;padding:5px 9px;font-size:11px}
#cad3dLab .block3DPanel .cad3dBlockFilter[aria-pressed="true"]{border-color:#a2d9ed;color:#fff;background:#35566a}
#cad3dLab .block3DPanel .cad3dBlockResults{min-height:0;flex:1;overflow-y:auto;overscroll-behavior:contain;padding:3px 5px 5px 0}
#cad3dLab .block3DPanel .cad3dBlockGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#cad3dLab .block3DPanel .cad3dBlockCard{min-width:0;display:flex;flex-direction:column;align-items:stretch;text-align:left;padding:8px;gap:6px;cursor:pointer;border:1px solid #455c6d;border-radius:9px;background:#253542;color:#e6f2fa}
#cad3dLab .block3DPanel .cad3dBlockCard:hover,#cad3dLab .block3DPanel .cad3dBlockCard:focus-visible{border-color:#9cdaee;background:#30485b}
#cad3dLab .block3DPanel .cad3dBlockPreview{display:grid;place-items:center;height:74px;background:#1b2b36;border-radius:6px}
#cad3dLab .block3DPanel .cad3dBlockPreview svg{width:88%;height:63px;stroke:#b5d5e5;fill:#486c80;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
#cad3dLab .block3DPanel .cad3dBlockPreview img{display:block;width:100%;height:100%;object-fit:contain;image-rendering:auto}
#cad3dLab .block3DPanel .cad3dBlockName{font-size:12px;font-weight:600}
#cad3dLab .block3DPanel .cad3dBlockMeta{font-size:10px;color:#abc1ce}
#cad3dLab .block3DPanel .cad3dBlockEmpty{font-size:12px;color:#b6cbd7;line-height:1.5;padding:12px;border:1px dashed #536c7d;border-radius:9px}
#cad3dLab .block3DPanel .cad3dBlockCount{font-size:11px;color:#9db7c8}
#cad3dLab .block3DMenu:not([open]) .block3DPanel{display:none}

/* Native CAD3D view save dialog: preserves scene, camera and user project. */
#cad3dLab .viewSaveMenu{position:relative;display:inline-flex;align-items:center;flex:none}
#cad3dLab .viewSaveMenu>summary{list-style:none;cursor:pointer;white-space:nowrap}
#cad3dLab .viewSaveMenu>summary::-webkit-details-marker{display:none}
#cad3dLab .viewSavePanel{position:absolute;right:0;top:calc(100% + 8px);z-index:100;display:grid;gap:9px;width:min(326px,85vw);padding:14px;border:1px solid #688ba0;border-radius:10px;background:#152330;box-shadow:0 13px 35px #000b;color:#e7f1f6}
#cad3dLab .viewSavePanel label{font-size:11px;color:#bbccda;display:grid;gap:4px}
#cad3dLab .viewSavePanel input,#cad3dLab .viewSavePanel select{box-sizing:border-box;width:100%;min-height:31px;background:#23313d;color:#eff8ff;border:1px solid #566f7e;border-radius:5px;padding:5px 7px}
#cad3dLab .viewSavePanel .saveRow{display:grid;grid-template-columns:1fr 1fr;gap:9px}
#cad3dLab .viewSavePanel output{font-size:11px;color:#afc5d0}
#cad3dLab .viewSavePanel button{min-height:32px;cursor:pointer}

/* Classic drafting / refined CAD3D navigator, isolated from CAD2D. */
#cad3dLab .view.wireframeView{background:#000!important}
#cad3dLab .viewCube{border-radius:19px;border:1px solid #86a9bd;background:linear-gradient(150deg,#344b5b,#203444 42%,#101c28);box-shadow:inset 0 1px 0 #d9f1ff88,inset 0 -2px 7px #08111ca0,0 5px 15px #0007}
#cad3dLab .viewCube:hover{border-color:#bce3f6;box-shadow:0 0 0 2px #8ad5f340,0 7px 20px #0009}
#cad3dLab .cubePlane{stroke:#bed2dc;stroke-width:1.1}
#cad3dLab .cubeFaceLabel{fill:#f7fbff;letter-spacing:.65px}
#cad3dLab .cubeCornerZone{fill:#c7d8e0;stroke:#233744}
#cad3dLab .orbitBall{border:1px solid #91b6c7;background:radial-gradient(circle at 36% 28%,#52778b,#203c4d 57%,#0a1825);box-shadow:inset 0 2px 1px #e4f9ff75,inset 0 -6px 10px #04121a9c,0 6px 18px #0008}
#cad3dLab .orbitBall:hover{border-color:#d0efff;box-shadow:inset 0 1px 0 #ecfbff9a,0 0 0 2px #8ecce93b,0 7px 19px #000a}
#cad3dLab .orbitBall svg{width:66px;height:66px;filter:drop-shadow(0 1px 1px #0007)}
#cad3dLab .orbitBall:focus-visible,#cad3dLab .viewCube:focus-visible{outline:2px solid #c4eeff;outline-offset:3px}
/* CAD3D own basic Draw + Modify ribbons, preserving CAD2D. */
#cad3dLab .cad3dBasicBars{display:flex;align-items:center;gap:8px;flex:none;overflow-x:auto;scrollbar-width:thin;padding:5px 9px;background:#172530;border-bottom:1px solid #4c6576;min-height:42px}
#cad3dLab .cad3dBasicBars .cad3dBar{display:flex;align-items:center;gap:3px;flex:none}
#cad3dLab .cad3dBasicBars .cad3dBar strong{font:700 10px Inter,Arial,sans-serif;color:#b9c8d3;margin:0 5px 0 2px}
#cad3dLab .cad3dBasicBars .btn{padding:5px 7px;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;min-height:28px;font-size:11px}
#cad3dLab .cad3dBasicBars svg{width:16px;height:16px;flex:none}
#cad3dLab .cad3dBasicBars .armed{background:#31536a;outline:1px solid #98d9f1}
#cad3dLab .cad3dHeightProperty{display:grid;gap:4px;padding:9px!important;margin:5px 0 10px;border:1px solid #6594ad;border-radius:8px;background:#263b4a;font-weight:700}
#cad3dLab .cad3dHeightProperty input{min-height:34px;font-size:15px;font-weight:700}
#cad3dLab .cad3dProfileTools{display:flex;align-items:center;flex-wrap:nowrap;gap:6px;min-height:42px;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin}
#cad3dLab .cad3dProfileTools>strong{flex:none;white-space:nowrap}
#cad3dLab .cad3dProfileTools .btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;min-width:auto!important;width:auto!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:5px 10px!important;margin:0!important;white-space:nowrap;font:12px Inter,Arial,sans-serif!important;line-height:1!important}
#cad3dLab .cad3dProfileTools .btn svg{display:block;flex:0 0 18px;width:18px!important;height:18px!important;max-width:18px!important;max-height:18px!important;overflow:visible}
#cad3dLab .cad3dProfileTools .btn span{display:inline;white-space:nowrap;line-height:1;font:inherit}
#cad3dLab .cad3dProfileTools .btn.armed{background:#31536a;outline:1px solid #98d9f1}

.app .tabbar #cad3dOpen {
 align-self:center; justify-content:center; flex:none; min-width:54px; height:24px!important;
 padding:0 15px!important; border:1px solid var(--cad-ui-edge)!important; border-radius:6px!important;
 background:var(--cad-ui-raised)!important; color:var(--cad-ui-text)!important;
 font-size:12px!important; font-weight:700;
}
.app .tabbar #cad3dOpen:hover { filter:brightness(1.14) }
.app .tabbar #cad3dOpen[aria-pressed=true] {
 outline:2px solid var(--bl-accent,#8bc7de)!important; outline-offset:-2px;
}
.app .tabbar #cad3dOpen:focus-visible { outline-offset:-2px }
#cad3dLab {
 position:fixed; left:9vw; top:9vh; width:min(1140px,82vw); height:min(730px,80vh); min-width:490px;
 min-height:350px; overflow:hidden; z-index:9050; background:var(--cad-ui-base); color:var(--cad-ui-text);
 border:1px solid var(--cad-ui-edge); border-radius:12px; box-shadow:0 22px 85px #0009;
 display:flex; flex-direction:column; font:12px Inter,Segoe UI,Arial,sans-serif;
}
#cad3dLab[hidden] { display:none!important }
#cad3dLab * { box-sizing:border-box }
#cad3dLab .head {
 height:36px; flex:0 0 36px; background:var(--cad-ui-toolbar); display:flex; align-items:center;
 gap:9px; padding:0 10px; border-bottom:1px solid var(--cad-ui-edge); cursor:grab;
 touch-action:none; user-select:none;
}
#cad3dLab .head strong { letter-spacing:.5px; white-space:nowrap }
#cad3dLab .head .stretch { flex:1 }
#cad3dLab .head .btn { width:26px; height:26px; padding:0; flex:none }

#cad3dLab .head [data-cad3d-file-menu]{display:inline-flex;align-items:center;justify-content:center}
#cad3dLab .head [data-cad3d-file-menu] svg{width:20px;height:20px}
#cad3dLab .cad3dFileMenu{position:absolute;z-index:100000;width:252px;max-width:calc(100% - 8px);max-height:calc(100% - 8px);overflow:auto;padding:8px;background:#1c2027;color:#f3f5f7;border:1px solid #525c6b;border-radius:11px;box-shadow:0 12px 36px #000b}
#cad3dLab .cad3dFileMenu[hidden]{display:none!important}
#cad3dLab .cad3dFileTitle{font:700 10px/1.5 Inter,Segoe UI,Arial,sans-serif;letter-spacing:1.2px;color:#9eaab9;padding:8px 10px 11px;border-bottom:1px solid #3d4550;margin-bottom:5px}
#cad3dLab .cad3dFileMenu button{width:100%;display:flex;align-items:center;gap:12px;padding:11px 10px;border:0;border-radius:7px;background:transparent;color:inherit;text-align:left;font:500 13px/1.3 Inter,Segoe UI,Arial,sans-serif;cursor:pointer}
#cad3dLab .cad3dFileMenu button:not(:disabled):is(:hover,:focus-visible){background:#374451}
#cad3dLab .cad3dFileMenu button:disabled{opacity:.42;cursor:not-allowed}
#cad3dLab .cad3dFileMenu svg{width:20px;height:20px;flex:none}
#cad3dLab .cad3dFileMenu kbd{margin-left:auto;opacity:.55;font:11px monospace;white-space:nowrap}
#cad3dLab .cad3dFileAuto{display:flex;align-items:center;gap:8px;padding:9px 10px;border-top:1px solid #3d4550;font-size:13px}
#cad3dLab .cad3dFileAuto span{flex:1}
#cad3dLab .cad3dFileAuto select{background:#0f151b;color:#e6eef3;border:1px solid #3b4f5d;border-radius:6px;padding:3px 6px}
body:has(.app.bl-light) #cad3dLab .cad3dFileMenu{background:#f9fafb;color:#1d2d3e;border-color:#aebac7}
body:has(.app.bl-light) #cad3dLab .cad3dFileMenu button:not(:disabled):is(:hover,:focus-visible){background:#dae9f3}

#cad3dLab .head [data-open-local]{display:inline-flex;align-items:center;justify-content:center}
#cad3dLab .head [data-open-local] svg{width:18px;height:18px;flex:none}
#cad3dLab .tools {
 display:flex; align-items:center; gap:5px; padding:5px 7px; min-height:43px;
 background:var(--cad-ui-toolbar); border-bottom:1px solid var(--cad-ui-edge);
 position:relative; z-index:2;
}
#cad3dLab .toolGroup { display:flex; align-items:center; gap:4px; flex:none }
#cad3dLab .toolGroup strong { color:var(--cad-ui-muted); font-size:10px; padding:0 3px }
#cad3dLab .solidTools {
 display:flex; align-items:center; gap:4px; flex:1; min-width:0; overflow-x:auto;
 scrollbar-width:thin; padding:2px;
}
#cad3dLab .tools .btn, #cad3dLab .ioMenu summary {
 display:inline-flex; align-items:center; gap:5px; flex:none; min-height:29px; padding:4px 7px;
 white-space:nowrap; cursor:pointer; font:11px Inter,Segoe UI,Arial,sans-serif;
}
#cad3dLab .tools svg { width:17px; height:17px; flex:none }
#cad3dLab .tools .divider { height:22px; border-left:1px solid var(--cad-ui-edge); margin:0 3px }
#cad3dLab .ioMenu { position:relative; flex:none }
#cad3dLab .ioMenu summary::-webkit-details-marker { display:none }
#cad3dLab .ioMenu summary::after { content:"▾"; color:var(--cad-ui-muted); font-size:10px }
#cad3dLab .ioMenu > div {
 position:absolute; top:calc(100% + 6px); right:0; display:grid; gap:3px;
 width:max-content; padding:5px; background:var(--cad-ui-base);
 border:1px solid var(--cad-ui-edge); border-radius:9px; box-shadow:0 8px 22px #0006;
}
#cad3dLab .ioMenu > div .btn { text-align:left }
#cad3dLab .body { position:relative; flex:1; min-height:0; display:flex }
#cad3dLab .archPalette {
 position:absolute; z-index:2; top:10px; right:10px; width:340px; height:340px;
 max-width:calc(100% - 16px); max-height:calc(100% - 16px); display:flex; flex-direction:column;
 background:#141c24; color:#e1ebf4; border:1px solid #7093a5; border-radius:16px;
 box-shadow:0 12px 35px #0008;
}
#cad3dLab .archPalette[hidden] { display:none }
.app.bl-light #cad3dLab .archPalette { background:var(--cad-ui-base); color:var(--cad-ui-text); border-color:var(--cad-ui-edge) }
#cad3dLab .archTitle {
 display:flex; flex-wrap:wrap; align-items:center; gap:6px; padding:12px 14px;
 border-bottom:1px solid var(--cad-ui-edge); cursor:move; user-select:none; touch-action:none;
}
#cad3dLab .archTitle h2 { flex:0 0 100%; font-size:14px; letter-spacing:.06em; margin:0 0 1px }
#cad3dLab .archSizes { display:flex; flex-wrap:wrap; gap:4px; flex:1 }
#cad3dLab .archTitle .btn { padding:3px 8px; min-height:25px; font-size:11px }
#cad3dLab .archTools { display:flex; flex-wrap:wrap; gap:4px; padding:10px 14px 8px }
#cad3dLab .archTools .btn { padding:3px 8px; font-size:11px; border-radius:12px!important }
#cad3dLab .archTools [aria-pressed=true], #cad3dLab .archLaunch[aria-expanded=true] {
 border-color:var(--bl-accent,#91bfd5)!important; outline:1px solid var(--bl-accent,#91bfd5); outline-offset:-1px;
}
#cad3dLab .catalogItems {
 display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,120px),1fr)); align-content:start;
 gap:8px; padding:0 14px 12px; overflow:auto; flex:1; min-height:0;
}
#cad3dLab .catalogItems .btn {
 display:flex; flex-direction:column; align-items:stretch; gap:5px; min-width:0; padding:8px;
 text-align:left; white-space:normal; font-size:11px;
}
#cad3dLab .catalogItems svg { width:100%; height:54px; margin:1px 0 3px }
#cad3dLab .catalogItems small { color:var(--cad-ui-muted); font-size:10px }
#cad3dLab .tools .armed, #cad3dLab .tools .sketchActive, #cad3dLab .archLaunch.armed {
 outline:2px solid var(--bl-accent,#8bc7de)!important; outline-offset:-2px;
}
#cad3dLab .archGrip { position:absolute; z-index:3; touch-action:none }
#cad3dLab .archGrip.e, #cad3dLab .archGrip.w { top:13px; bottom:13px; width:10px; cursor:ew-resize }
#cad3dLab .archGrip.n, #cad3dLab .archGrip.s { left:13px; right:13px; height:10px; cursor:ns-resize }
#cad3dLab .archGrip.e { right:-5px }
#cad3dLab .archGrip.w { left:-5px }
#cad3dLab .archGrip.n { top:-5px }
#cad3dLab .archGrip.s { bottom:-5px }
#cad3dLab .archGrip.ne, #cad3dLab .archGrip.nw, #cad3dLab .archGrip.se, #cad3dLab .archGrip.sw { width:18px; height:18px }
#cad3dLab .archGrip.ne { right:-5px; top:-5px; cursor:nesw-resize }
#cad3dLab .archGrip.nw { left:-5px; top:-5px; cursor:nwse-resize }
#cad3dLab .archGrip.se { right:-5px; bottom:-5px; cursor:nwse-resize }
#cad3dLab .archGrip.sw { left:-5px; bottom:-5px; cursor:nesw-resize }
#cad3dLab .archGrip.e:hover, #cad3dLab .archGrip.w:hover {
 background:linear-gradient(#9adff3aa,#9adff3aa) center / 2px 60% no-repeat;
}
#cad3dLab .archGrip.n:hover, #cad3dLab .archGrip.s:hover {
 background:linear-gradient(#9adff3aa,#9adff3aa) center / 60% 2px no-repeat;
}
#cad3dLab .archGrip.ne:hover, #cad3dLab .archGrip.nw:hover,
#cad3dLab .archGrip.se:hover, #cad3dLab .archGrip.sw:hover { background:#8bc7de22; border-radius:4px }
#cad3dLab .archGrip.se::after {
 content:""; position:absolute; right:5px; bottom:5px; width:10px; height:10px;
 border-right:1px solid #92afbe; border-bottom:1px solid #92afbe; border-radius:0 0 5px 0;
}
#cad3dLab .view { position:relative; flex:1; min-width:110px; overflow:hidden; background:#202a32 }
#cad3dLab .view canvas { display:block; width:100%; height:100%; touch-action:none; cursor:crosshair }
#cad3dLab .view canvas[data-navigation-drag=true] { cursor:grabbing }
#cad3dLab .view canvas:focus-visible { outline:none }
#cad3dLab .view.placing canvas { cursor:crosshair }
#cad3dLab .cad3dLightGizmos{position:absolute;inset:0;z-index:4;pointer-events:none;overflow:hidden}
#cad3dLab .cad3dLightGizmos[hidden]{display:none}
#cad3dLab .cad3dLightGlyph{position:absolute;transform:translate(-50%,-50%);pointer-events:auto;touch-action:none;cursor:move;background:#192b37e8;color:#ffd16b;border:1px solid currentColor;border-radius:50%;width:26px;height:26px;padding:0;display:grid;place-items:center;font:bold 17px Arial,sans-serif;box-shadow:0 1px 4px #0009}
#cad3dLab .cad3dLightGlyph[data-active=true]{border-width:2px}
#cad3dLab .cad3dLightGlyph[data-off=true]{opacity:.55}
#cad3dLab .cad3dLightGlyph:not([data-axis=free]){width:20px;height:20px;font-size:11px}
#cad3dLab .cad3dLightAxis{position:absolute;height:2px;transform-origin:0 50%;pointer-events:none}
#cad3dLab .styleControl {position:relative;flex:none}
#cad3dLab .stylePanel {position:absolute;right:0;top:calc(100% + 6px);z-index:32;width:360px;max-width:min(90vw,360px);padding:12px;border:1px solid #536779;border-radius:11px;background:#141e28;color:#e8f0f6;box-shadow:0 16px 40px #000b}
#cad3dLab .stylePanel[hidden]{display:none!important}
#cad3dLab .stylePanel header {font-size:12px;font-weight:700;letter-spacing:.06em;margin-bottom:10px}
#cad3dLab .styleGrid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#cad3dLab .styleGrid button {display:flex;align-items:center;gap:9px;text-align:left;min-width:0;padding:7px;background:#202d39;border:1px solid #435667;border-radius:8px;color:#dbe7ef;cursor:pointer}
#cad3dLab .styleGrid button[aria-pressed=true]{border-color:#9ccfe5;box-shadow:inset 0 0 0 1px #9ccfe5;background:#294252}
#cad3dLab .styleGrid button:hover{background:#354758}
#cad3dLab .styleGrid small{display:block;font-size:10px;color:#aabfcb}
#cad3dLab .styleThumb{flex:none;display:block;width:44px;height:38px;border:1px solid #687c8c;border-radius:5px;background:#edf1ed;position:relative;overflow:hidden}
#cad3dLab .styleThumb::before{content:"";position:absolute;left:13px;top:8px;width:20px;height:20px;transform:skewY(-18deg);background:#9baab6;border:1px solid #475a68}
#cad3dLab .styleThumb[data-kind="wire2d"],#cad3dLab .styleThumb[data-kind="wire3d"]{background:#000}
#cad3dLab .styleThumb[data-kind="wire2d"]::before,#cad3dLab .styleThumb[data-kind="wire3d"]::before{background:transparent;border:2px solid #fff;box-shadow:4px -4px 0 -2px #000,4px -4px 0 0 #fff}
#cad3dLab .styleThumb[data-kind="hidden"]::before{background:#f8f8f4;border-color:#29333c}
#cad3dLab .styleThumb[data-kind="shaded"]::before{background:#9aaeb5;border-color:transparent}
#cad3dLab .styleThumb[data-kind="shaded-edges"]::before{background:#9aaeb5;border-color:#27323a}
#cad3dLab .styleThumb[data-kind="realistic"]::before{background:linear-gradient(135deg,#d2b998,#8c7358);border-color:#654a38}
#cad3dLab .styleThumb[data-kind="monochrome"]::before{background:#e2e2e2;border-color:#777}
#cad3dLab .styleThumb[data-kind="xray"]::before{background:#96c6d477;border:1px dashed #547d90}
#cad3dLab .styleThumb[data-kind^="sketch"]{background:#f6f1e8;border-color:#a4a3a0}
#cad3dLab .styleThumb[data-kind^="sketch"]::before{background:#ece8df;border:1.5px solid #404d54;box-shadow:4px 4px 0 #8c949347}
#cad3dLab .styleThumb[data-kind="sketch-pencil"]::before{border-style:dashed}
#cad3dLab .styleThumb[data-kind="sketch-ink"]::before{border:2px solid #242526}
#cad3dLab .styleThumb[data-kind="sketch-marker"]::before{background:#c8d0c7}
#cad3dLab .styleThumb[data-kind="sketch-watercolor"]::before{background:linear-gradient(130deg,#b5c9c3,#ebdfcb)}
#cad3dLab .styleThumb[data-kind="sketch-mono"]::before{background:#d7d7d5}
#cad3dLab .styleThumb[data-kind="sketch-blueprint"]{background:#30506a;border-color:#7798b3}
#cad3dLab .styleThumb[data-kind="sketch-blueprint"]::before{background:#456b82;border-color:#e3f3fa}
#cad3dLab .stylePanel{width:min(520px,90vw);max-height:min(75vh,670px);display:flex;flex-direction:column}
#cad3dLab .stylePanel[hidden]{display:none!important}
#cad3dLab .stylePanel header{display:flex;justify-content:space-between;align-items:center;gap:8px}
#cad3dLab .stylePanel header small{font-size:10px;font-weight:400;color:#9bb3c0;letter-spacing:0}
#cad3dLab .styleGalleryControls{display:flex;align-items:center;gap:10px;margin:8px 0}
#cad3dLab .styleGallerySearch{min-width:0;flex:1;border:1px solid #476075;border-radius:6px;background:#0e1922;color:#edf4f7;padding:9px;font-size:12px}
#cad3dLab .styleGalleryCount{font-size:10px;color:#a7c0cd;white-space:nowrap}
#cad3dLab .styleGalleryScroll{min-height:0;overflow:auto;overscroll-behavior:contain}
#cad3dLab .styleGrid [data-render-style][hidden]{display:none!important}
#cad3dLab .styleGrid button{min-height:58px}
#cad3dLab .styleGalleryNote{display:block;margin-top:8px;color:#96aab7;font-size:10px;line-height:1.5}
#cad3dLab .styleThumb[data-kind="sketch-blue-engraving"],#cad3dLab .styleThumb[data-kind="sketch-comic-teal"]{background:repeating-linear-gradient(135deg,#f6edda 0 3px,#92abbc 3px 4px)}
#cad3dLab .styleThumb[data-kind="sketch-red-ochre"],#cad3dLab .styleThumb[data-kind="sketch-technical-red"]{background:linear-gradient(125deg,#c65e43 0 38%,#f1dcb8 38% 100%)}
#cad3dLab .styleThumb[data-kind="sketch-vintage-print"],#cad3dLab .styleThumb[data-kind="sketch-engraving"]{background:repeating-linear-gradient(145deg,#f5ebd5 0 4px,#b1a895 4px 5px)}
#cad3dLab .styleThumb[data-kind="sketch-sunlit"],#cad3dLab .styleThumb[data-kind="sketch-sunset"]{background:linear-gradient(135deg,#fff9e7 0 48%,#dfc09a 48%)}
#cad3dLab .styleThumb[data-kind="sketch-watercolor-warm"]{background:linear-gradient(130deg,#e2bc99,#faf0d8)}
#cad3dLab .styleThumb[data-kind="sketch-watercolor-cool"]{background:linear-gradient(130deg,#a7cbc6,#f7f6e8)}
@media(max-width:640px){#cad3dLab .stylePanel{width:min(92vw,420px)}#cad3dLab .styleGrid{grid-template-columns:1fr}}
#cad3dLab .sunControl {position:relative;flex:none}
#cad3dLab .sunPanel {position:absolute;top:calc(100% + 6px);right:0;z-index:30;width:220px;padding:12px;display:grid;gap:9px;background:var(--cad-ui-base,#17212a);border:1px solid var(--cad-ui-edge,#526579);border-radius:10px;box-shadow:0 12px 35px #0009;color:var(--cad-ui-text,#e9eef4)}
#cad3dLab .sunPanel[hidden]{display:none!important}
#cad3dLab .sunPanel label{display:grid;gap:3px;font-size:11px}
#cad3dLab .sunPanel input[type=range]{width:100%}
#cad3dLab .sunPanel .sunToggle{display:flex;align-items:center;gap:7px}
#cad3dLab .sunPanel .sunPresetRow{display:flex;gap:5px}
#cad3dLab .sunPanel .sunPresetRow button{flex:1;min-width:0;font-size:10px}
#cad3dLab .tools [data-action] svg,#cad3dLab .sunLaunch svg{stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
#cad3dLab .viewShortcuts{position:absolute;bottom:12px;left:12px;z-index:3;display:flex;gap:5px}
#cad3dLab .viewShortcuts button{background:#15212bcc;color:#e4ecf3;border:1px solid #536779;border-radius:6px;padding:5px 9px;cursor:pointer;font:11px Inter,Arial,sans-serif}
#cad3dLab .viewShortcuts button:hover{background:#304354}
#cad3dLab .dynReadout {position:absolute;z-index:4;pointer-events:none;display:none;padding:5px 8px;border:1px solid #8abed3;border-radius:6px;background:#17242deb;color:#eaf5fa;font:11px ui-monospace,Consolas,monospace;white-space:nowrap;box-shadow:0 3px 12px #0006}
#cad3dLab .dynReadout[data-show="true"] {display:block}
#cad3dLab .solidCheck {font-size:11px;color:var(--cad-ui-muted);margin-top:8px}
#cad3dLab .placementGuide {
 position:absolute; z-index:1; height:0; border-top:1px dashed #f2ca79;
 transform-origin:0 0; pointer-events:none;
}
#cad3dLab .placementGuide::before {
 content:""; position:absolute; top:-4px; left:-3px; width:7px; height:7px;
 border:1px solid #ffe0a0; border-radius:50%; background:#26333d;
}
#cad3dLab .view.sketchView { background:#f0eee6 }

#cad3dLab .viewNav {
 position:absolute;top:11px;left:11px;z-index:6;width:198px;
 display:grid;justify-items:stretch;gap:6px;pointer-events:none;
 font-family:Inter,"Segoe UI",Arial,sans-serif;
}
#cad3dLab .viewNav button,#cad3dLab .viewNav select,#cad3dLab .viewCube{pointer-events:auto}
#cad3dLab .viewNavTop{display:flex;align-items:center;gap:12px;height:104px;pointer-events:none}
#cad3dLab .viewNavTop > *{pointer-events:auto}
#cad3dLab .viewCube{
 width:104px;height:104px;position:relative;flex:none;overflow:hidden;
 border:1px solid #506475;border-radius:17px;cursor:grab;touch-action:none;user-select:none;
 background:radial-gradient(circle at 32% 17%,#344b5e 0%,#1a2a36 56%,#111b25 100%);
 box-shadow:inset 0 1px 0 #b6ccd344,inset 0 -7px 12px #070e1690,0 5px 18px #0009;
 transition:border-color .16s,box-shadow .16s;
}
#cad3dLab .viewCube:hover{border-color:#8ab8cf;box-shadow:inset 0 1px 0 #d6e7f34d,0 6px 20px #000b}
#cad3dLab .viewCube {border-color:#7193a9;box-shadow:inset 0 2px 0 #d4eafa55,inset 0 -8px 14px #050f1ca8,0 5px 16px #0008}
#cad3dLab .cubeFaceLabel {paint-order:stroke fill;stroke:#152535;stroke-width:1.45px;stroke-linejoin:round;letter-spacing:.3px}
#cad3dLab .orbitBall {border-color:#7b9daf;box-shadow:inset 0 2px 0 #d5f0ff66,inset 0 -9px 15px #07101cbb,0 5px 17px #0009}
#cad3dLab .orbitBall:active {background:radial-gradient(circle at 38% 30%,#4d718a,#14293b 62%,#081722)}
#cad3dLab .viewCube[data-dragging=true]{cursor:grabbing}
#cad3dLab .viewCube:focus-visible{outline:2px solid #a8def6;outline-offset:2px}
#cad3dLab .cubeScene{display:block;width:100%;height:100%;overflow:visible}
#cad3dLab .cubePlane{stroke:#90a9b8;stroke-width:1.05;stroke-linejoin:round;fill:var(--cube-tint,#314454)}
#cad3dLab .cubeFaceZone{cursor:pointer}
#cad3dLab .cubeFaceZone:hover .cubePlane,#cad3dLab .cubeFaceZone[aria-pressed=true] .cubePlane{
 fill:#51778d;stroke:#d5eaf2;stroke-width:1.6;
}
#cad3dLab .cubeFaceLabel{
 fill:#f0f6f9;font:700 9px Inter,"Segoe UI",sans-serif;letter-spacing:.5px;
 text-anchor:middle;dominant-baseline:central;paint-order:stroke;
 stroke:#14202a;stroke-width:1.25;pointer-events:none;user-select:none;
}
#cad3dLab .cubeEdgeZone{stroke:transparent;stroke-width:9;stroke-linecap:round;cursor:pointer;pointer-events:stroke}
#cad3dLab .cubeEdgeZone:hover{stroke:#b5ddeb9e}
#cad3dLab .cubeCornerZone{fill:#98afbc;stroke:#142633;stroke-width:1;cursor:pointer}
#cad3dLab .cubeCornerZone:hover{fill:#e8faff;stroke:#80d4f3;stroke-width:2.5}
#cad3dLab .orbitBall{
 width:74px;height:74px;padding:0;flex:none;position:relative;overflow:hidden;
 display:grid;place-items:center;touch-action:none;user-select:none;cursor:grab;
 border:1px solid #628094;border-radius:50%;color:#e5f2f8;
 background:radial-gradient(circle at 32% 22%,#3a5265 0%,#192c3b 57%,#0c1823 100%);
 box-shadow:inset 0 1px 0 #d5edf24c,inset 0 -7px 12px #020b16c2,0 4px 15px #0009;
 transition:border-color .15s,box-shadow .15s;
}
#cad3dLab .orbitBall svg{display:block;width:70px;height:70px;pointer-events:none}
#cad3dLab .orbitBall:hover{border-color:#b0daee;box-shadow:inset 0 1px 0 #e4f8ff83,0 4px 18px #000c}
#cad3dLab .orbitBall[data-dragging=true]{cursor:grabbing}
#cad3dLab .orbitBall[data-drag-mode=pan] svg .orbitCore{fill:#64889d}
#cad3dLab .orbitBall:focus-visible{outline:2px solid #a8def6;outline-offset:2px}
#cad3dLab .view.planRulers .viewNav{top:23px;left:26px}

/* Parametric grip layer: anchored AEC elements and editable solids. */
#cad3dLab .cad3dGripLayer{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden}
#cad3dLab .cad3dGrip{
 position:absolute;transform:translate(-50%,-50%);width:14px;height:14px;min-width:0;
 padding:0;border:1.5px solid #1d3d4c;border-radius:3px;
 pointer-events:auto;cursor:move;touch-action:none;user-select:none;
 background:#8fdaf5;box-shadow:0 1px 5px #000e,inset 0 1px 0 #f9fdffb0;
}
#cad3dLab .cad3dGrip[data-kind^=opening]{border-radius:50%;background:#f1c36f;border-color:#684c21}
#cad3dLab .cad3dGrip[data-kind=move]{width:16px;height:16px;background:#c1a3ed;border-radius:50%}
#cad3dLab .cad3dGrip[data-kind=rotate]{background:#c0e6bd;border-radius:50%;cursor:crosshair}
#cad3dLab .cad3dGrip:hover,#cad3dLab .cad3dGrip:focus-visible,#cad3dLab .cad3dGrip[data-active=true]{
 width:18px;height:18px;outline:2px solid #f7f8fa;outline-offset:1px;
 box-shadow:0 2px 9px #000c,0 0 11px #83d5f7;
}
#cad3dLab .cad3dGripHint{
 position:absolute;z-index:1;max-width:230px;padding:5px 8px;transform:translate(0,-100%);
 color:#fff;font:600 11px Inter,Arial,sans-serif;white-space:nowrap;
 border:1px solid #678ba0;border-radius:6px;background:#162735e8;
 box-shadow:0 4px 14px #000a;pointer-events:none;
}
#cad3dLab .rulerX, #cad3dLab .rulerY {
 position:absolute; z-index:1; overflow:hidden; pointer-events:none;
 background:var(--cad-ui-toolbar); color:var(--cad-ui-muted); font:9px Inter,Arial,sans-serif;
}
#cad3dLab .rulerX { inset:0 0 auto 0; height:16px; border-bottom:1px solid var(--cad-ui-edge) }
#cad3dLab .rulerY { inset:16px auto 0 0; width:20px; border-right:1px solid var(--cad-ui-edge) }
#cad3dLab .rulerX span { position:absolute; bottom:0; height:13px; padding-left:3px; border-left:1px solid var(--cad-ui-edge) }
#cad3dLab .rulerY span { position:absolute; right:0; width:100%; padding-right:2px; border-top:1px solid var(--cad-ui-edge); text-align:right }
#cad3dLab .snapMarker { position:absolute; width:8px; height:8px; transform:translate(-50%,-50%); border:1px solid #f2d07e; z-index:2; pointer-events:none }
#cad3dLab .cad3dViewSelect {
 width:100%; min-width:0; height:26px; padding:1px 4px;
 border:1px solid var(--cad-ui-edge); font:11px Inter,Arial,sans-serif; cursor:pointer;
}
#cad3dLab .cad3dContextMenu{position:absolute;z-index:10000;max-height:calc(100% - 8px);overflow-y:auto;min-width:170px;max-width:250px;padding:5px;border:1px solid #7993a7;border-radius:9px;background:#1d2a35;color:#ebf4fb;box-shadow:0 10px 25px #0009;font:12px Inter,Arial,sans-serif}
#cad3dLab .cad3dContextMenu[hidden]{display:none!important}
#cad3dLab .cad3dContextMenu button{display:block;width:100%;text-align:left;padding:9px;border:0;border-radius:6px;background:transparent;color:inherit;cursor:pointer;font:inherit}
#cad3dLab .cad3dContextMenu button:hover{background:#3b566c}
#cad3dLab .cad3dContextMenu .contextObject{display:block;padding:5px 9px;color:#aac8d8;font-size:10px}
#cad3dLab .side { display:block; width:227px; min-width:0; max-width:54%; flex:0 0 auto; overflow:auto }
#cad3dLab .side p { line-height:1.4; color:var(--cad-ui-muted); font-size:11px }
#cad3dLab .side label { display:flex; align-items:center; justify-content:space-between; gap:4px; margin:7px 0; font-size:11px }
#cad3dLab .side select { max-width:66%; min-width:0 }
#cad3dLab .side input { width:84px; max-width:52%; padding:4px; font:11px Inter,Arial,sans-serif }
#cad3dLab .side .detail { padding:8px 0; margin-top:8px; border-top:1px solid var(--cad-ui-edge) }
#cad3dLab .side .detail button { white-space:normal; font-size:10px }
#cad3dLab .sideGrip { width:6px; flex:0 0 6px; cursor:col-resize; background:var(--cad-ui-toolbar); touch-action:none; position:relative }
#cad3dLab .sideGrip:hover, #cad3dLab .sideGrip:active { background:var(--cad-ui-edge) }
#cad3dLab .sideGrip::after { content:""; position:absolute; top:calc(50% - 17px); left:2px; height:34px; border-left:1px solid var(--cad-ui-muted); opacity:.5 }
#cad3dLab footer {
 min-height:26px; padding:5px 9px; background:var(--cad-ui-toolbar); border-top:1px solid var(--cad-ui-edge);
 color:var(--cad-ui-muted); font-size:11px; overflow-wrap:anywhere;
}
#cad3dLab .draftBar { display:flex; flex-wrap:wrap; align-items:center; gap:5px; padding:5px 7px; background:var(--cad-ui-toolbar); border-top:1px solid var(--cad-ui-edge) }
#cad3dLab .draftBar form { display:flex; flex:1 1 210px; min-width:0; align-items:center; gap:5px }
#cad3dLab .draftBar input { flex:1; min-width:0; padding:5px 7px; border:1px solid var(--cad-ui-edge); font:12px ui-monospace,monospace }
#cad3dLab .draftBar .btn { min-height:24px; padding:3px 6px; font-size:10px }
#cad3dLab .draftBar [aria-pressed=true] { outline:1px solid var(--bl-accent,#8bc7de); outline-offset:-2px }
#cad3dLab .draftBar output { color:var(--cad-ui-muted); min-width:90px; font:10px ui-monospace,monospace }
#cad3dLab .layerPanel select { width:100%; margin-bottom:5px; padding:4px }
#cad3dLab .layerPanel .btn { margin:2px 0; padding:4px 7px; font-size:10px }
#cad3dLab .resizeGrip { position:absolute; right:0; bottom:0; width:18px; height:18px; background:linear-gradient(135deg,transparent 57%,#7b8f9d 58%,#7b8f9d 60%,transparent 61%,transparent 72%,#7b8f9d 73%,#7b8f9d 75%,transparent 76%); opacity:.55; cursor:nwse-resize; touch-action:none; z-index:7 }
#cad3dLab .edgeResizeR { position:absolute; right:0; top:39px; bottom:18px; width:6px; cursor:ew-resize; touch-action:none; z-index:7 }
#cad3dLab .edgeResizeB { position:absolute; bottom:0; left:30px; right:18px; height:6px; cursor:ns-resize; touch-action:none; z-index:7 }
#cad3dLab .edgeResizeR:hover, #cad3dLab .edgeResizeB:hover { background:#6a849a45 }
#cad3dLab .resizeGrip:hover { opacity:1 }
@media(max-width:850px) {
 #cad3dLab .solidTools button span { display:none }
}
@media(max-width:700px) {
 #cad3dLab { left:2vw; top:8vh; width:96vw; height:83vh; min-width:0 }
 #cad3dLab .side > .panel { margin:2px 0!important }
 #cad3dLab .sketchButton span { display:none }
 #cad3dLab .side { width:155px; max-width:34% }
 #cad3dLab .viewNav { width:96px }
}

/* CAD3D toolbar appearance follows the original CAD2D ribbon and floating-tool palette.
   Scoped to toolbars only; viewport, property panels, and commands remain unchanged. */
#cad3dLab .cad3dBasicBars,
#cad3dLab .cad3dProfileTools,
#cad3dLab .cad3dModelTools,
#cad3dLab .tools{
 background:linear-gradient(180deg,#151b20,#101519)!important;
 color:#ccd8dd!important;
 border-bottom:1px solid #33404a!important;
 box-shadow:none!important;
 min-height:36px!important;
 padding:4px 7px!important;
 gap:5px!important;
}
#cad3dLab .cad3dBasicBars .cad3dBar{
 padding-right:8px!important;
 border-right:1px solid #34404a!important;
}
#cad3dLab .cad3dBasicBars .cad3dBar:last-child{border-right:none!important}
#cad3dLab .cad3dBar>strong,
#cad3dLab .cad3dProfileTools>strong,
#cad3dLab .cad3dModelTools>strong{
 color:#91a3ad!important;
 font:700 10px Segoe UI,Arial,sans-serif!important;
 letter-spacing:.45px!important;
 margin:0 7px 0 2px!important;
 white-space:nowrap!important;
}
#cad3dLab .camera3DBar button.cad3dRenderSketchLaunch,
#cad3dLab .cad3dBar button.btn,
#cad3dLab .cad3dProfileTools button.btn,
#cad3dLab .cad3dModelTools button.btn,
#cad3dLab .tools button.btn,
#cad3dLab .tools summary.btn,
#cad3dLab .tools label.btn{
 display:inline-flex!important;
 align-items:center!important;
 justify-content:center!important;
 flex:none!important;
 width:auto!important;
 min-width:29px!important;
 height:29px!important;
 min-height:29px!important;
 max-height:29px!important;
 padding:4px 7px!important;
 margin:0!important;
 gap:5px!important;
 background:#202b32!important;
 border:1px solid #44535e!important;
 border-radius:3px!important;
 color:#d4e0e7!important;
 font:11px Segoe UI,Arial,sans-serif!important;
 line-height:1.1!important;
 white-space:nowrap!important;
 box-shadow:none!important;
 cursor:pointer!important;
}
#cad3dLab .camera3DBar button.cad3dRenderSketchLaunch:hover,
#cad3dLab .cad3dBar button.btn:hover,
#cad3dLab .cad3dProfileTools button.btn:hover,
#cad3dLab .cad3dModelTools button.btn:hover,
#cad3dLab .tools button.btn:hover,
#cad3dLab .tools summary.btn:hover,
#cad3dLab .tools label.btn:hover{
 background:#425563!important;
 border-color:#738996!important;
}
#cad3dLab .cad3dBar button.btn.armed,
#cad3dLab .cad3dProfileTools button.btn.armed,
#cad3dLab .cad3dModelTools button.btn.armed,
#cad3dLab .tools button.btn.armed{
 background:#344c59!important;
 border-color:#91bfce!important;
 color:#f3fbff!important;
 box-shadow:inset 0 -2px 0 #8dcce0!important;
}
#cad3dLab .camera3DBar button.cad3dRenderSketchLaunch svg,
#cad3dLab .cad3dBar button.btn svg,
#cad3dLab .cad3dProfileTools button.btn svg,
#cad3dLab .cad3dModelTools button.btn svg,
#cad3dLab .tools button.btn svg{
 width:17px!important;
 height:17px!important;
 max-width:17px!important;
 max-height:17px!important;
 flex:0 0 17px!important;
}
#cad3dLab .cad3dBar button.btn span,
#cad3dLab .cad3dProfileTools button.btn span{
 font:inherit!important;
 line-height:1.1!important;
}
#cad3dLab .cad3dModelTools label{
 color:#aebdc6!important;
 font:11px Segoe UI,Arial,sans-serif!important;
}
#cad3dLab .cad3dModelTools .cad3dExtrudeHeight{
 height:27px!important;
 width:68px!important;
 padding:3px 6px!important;
 background:#171f25!important;
 color:#e9f0f4!important;
 border:1px solid #44535e!important;
 border-radius:3px!important;
}
#cad3dLab .cad3dToolbarGrip,
#cad3dLab .cad3dToolbarGrip[data-floating="true"]{
 width:19px!important;
 min-width:19px!important;
 max-width:19px!important;
 height:26px!important;
 min-height:26px!important;
 flex:0 0 19px!important;
 background:#303c46!important;
 border:1px solid #52616c!important;
 border-radius:3px!important;
 color:#cbd5dd!important;
 box-shadow:none!important;
}
#cad3dLab .cad3dToolbarGrip:hover,
#cad3dLab .cad3dToolbarGrip[data-floating="true"]:hover{
 background:#425563!important;
 color:#f4fbff!important;
}
#cad3dLab .cad3dBar.cad3dDockFloating,
#cad3dLab .cad3dProfileTools.cad3dDockFloating,
#cad3dLab .cad3dModelTools.cad3dDockFloating,
#cad3dLab .tools.cad3dDockFloating{
 min-height:39px!important;
 padding:5px!important;
 gap:4px!important;
 border:1px solid #697b88!important;
 border-radius:5px!important;
 background:#1d252bf0!important;
 box-shadow:0 7px 22px #0009!important;
 backdrop-filter:blur(7px);
}

/* Same compact icon toolbar language as the CAD2D top bar.
 * Zone docking rather than loose floating absolute coordinates. */
#cad3dLab.cad3dCompactMode .cad3dDockZone{
 display:flex;align-items:center;justify-content:flex-start;flex-wrap:wrap;
 flex:none;gap:3px;padding:3px 7px!important;
 background:#0b1117!important;color:#e8eff4!important;
 border-bottom:1px solid #34424d!important;overflow:visible!important;
 scrollbar-width:thin;box-sizing:border-box;
}
#cad3dLab.cad3dCompactMode .cad3dDockTop{min-height:44px!important}
#cad3dLab.cad3dCompactMode .cad3dDockBottom{
 min-height:0;max-height:120px;padding:0 7px!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockBottom.cad3dDockEmpty:not(.cad3dDockCandidate){display:none!important}
#cad3dLab.cad3dCompactMode .cad3dDockZone>.cad3dDockBar{
 position:relative!important;left:auto!important;top:auto!important;
 width:max-content!important;height:auto!important;max-width:100%!important;
 flex:none!important;display:flex!important;flex-wrap:nowrap!important;
 align-items:center!important;gap:4px!important;padding:3px 5px 3px 3px!important;
 min-height:39px!important;margin:0!important;
 overflow:visible!important;border:0!important;
 border-right:1px solid #34424d!important;border-radius:0!important;
 background:transparent!important;box-shadow:none!important;
 z-index:auto!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockZone>.cad3dDockBar:focus-within{z-index:60!important}
#cad3dLab.cad3dCompactMode .cad3dDockZone>.cad3dDockBar:has(details[open]),
#cad3dLab.cad3dCompactMode .cad3dDockZone>.cad3dDockBar:has([aria-expanded="true"]){z-index:70!important}
#cad3dLab.cad3dCompactMode .cad3dDockBar > strong{display:none!important}
#cad3dLab.cad3dCompactMode .cad3dDockBar > .cad3dToolbarGrip{
 display:grid!important;place-items:center!important;
 width:17px!important;min-width:17px!important;max-width:17px!important;
 height:31px!important;min-height:31px!important;max-height:31px!important;
 flex:0 0 17px!important;padding:0!important;margin:0 3px 0 0!important;
 border:1px solid #475461!important;border-radius:3px!important;
 color:#a2b1be!important;background:#222d37!important;cursor:grab!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockBar > .cad3dToolbarGrip:active{cursor:grabbing!important}
#cad3dLab.cad3dCompactMode .cad3dDockBar > .cad3dToolbarGrip svg{width:12px!important;height:17px!important;flex:none!important}
#cad3dLab.cad3dCompactMode .cad3dBar > button.btn,
#cad3dLab.cad3dCompactMode .cad3dProfileTools > button.btn,
#cad3dLab.cad3dCompactMode .cad3dModelTools > button.btn,
#cad3dLab.cad3dCompactMode .tools > button.btn,
#cad3dLab.cad3dCompactMode .tools > label.btn,
#cad3dLab.cad3dCompactMode .tools > .block3DMenu > summary.btn,
#cad3dLab.cad3dCompactMode .tools > .ioMenu > summary.btn,
#cad3dLab.cad3dCompactMode .tools > .viewSaveMenu > summary.btn,
#cad3dLab.cad3dCompactMode .tools > .sunControl > button.btn,
#cad3dLab.cad3dCompactMode .tools > .styleControl > button.btn{
 display:inline-flex!important;justify-content:center!important;align-items:center!important;
 flex:0 0 36px!important;width:36px!important;min-width:36px!important;max-width:36px!important;
 height:36px!important;min-height:36px!important;max-height:36px!important;
 padding:5px!important;margin:0!important;gap:0!important;
 border:1px solid #25333e!important;border-radius:6px!important;
 background:#030609!important;color:#ebf2f6!important;
 font-size:0!important;line-height:0!important;box-shadow:none!important;
 overflow:hidden!important;white-space:nowrap!important;cursor:pointer!important;
}
#cad3dLab.cad3dCompactMode .cad3dBar > button.btn:hover,
#cad3dLab.cad3dCompactMode .cad3dProfileTools > button.btn:hover,
#cad3dLab.cad3dCompactMode .cad3dModelTools > button.btn:hover,
#cad3dLab.cad3dCompactMode .tools > button.btn:hover,
#cad3dLab.cad3dCompactMode .tools > label.btn:hover,
#cad3dLab.cad3dCompactMode .tools summary.btn:hover{
 background:#192b38!important;border-color:#88b0c6!important;
}
#cad3dLab.cad3dCompactMode .cad3dBar > button.btn.armed,
#cad3dLab.cad3dCompactMode .cad3dProfileTools > button.btn.armed,
#cad3dLab.cad3dCompactMode .cad3dModelTools > button.btn.armed{
 background:#1b4256!important;border-color:#a2d7ee!important;
 box-shadow:inset 0 -2px 0 #8dcce0!important;
}
#cad3dLab.cad3dCompactMode .cad3dBar > button.btn > span,
#cad3dLab.cad3dCompactMode .cad3dProfileTools > button.btn > span,
#cad3dLab.cad3dCompactMode .cad3dModelTools > button.btn > span,
#cad3dLab.cad3dCompactMode .tools > button.btn > span,
#cad3dLab.cad3dCompactMode .tools > label.btn > span,
#cad3dLab.cad3dCompactMode .tools > .sunControl > button.btn > span,
#cad3dLab.cad3dCompactMode .tools > .styleControl > button.btn > span,
#cad3dLab.cad3dCompactMode .tools > .block3DMenu > summary.btn > span,
#cad3dLab.cad3dCompactMode .tools > .ioMenu > summary.btn > span,
#cad3dLab.cad3dCompactMode .tools > .viewSaveMenu > summary.btn > span{display:none!important}
#cad3dLab.cad3dCompactMode .cad3dDockBar .btn > svg,
#cad3dLab.cad3dCompactMode .cad3dDockBar summary.btn > svg{
 width:21px!important;height:21px!important;max-width:21px!important;max-height:21px!important;
 flex:0 0 21px!important;display:block!important;
}
#cad3dLab.cad3dCompactMode .tools .ioMenu > summary::after,
#cad3dLab.cad3dCompactMode .tools .viewSaveMenu > summary::after{display:none!important}
#cad3dLab.cad3dCompactMode .cad3dModelTools >label{
 display:flex!important;align-items:center!important;gap:5px!important;
 font:0 Segoe UI,Arial,sans-serif!important;color:#b7c8d4!important;
 white-space:nowrap!important;margin:0 3px!important;
}
#cad3dLab.cad3dCompactMode .cad3dModelTools >label::before{
 content:"H";font:700 12px Segoe UI,Arial,sans-serif;color:#a9c4d3;
}
#cad3dLab.cad3dCompactMode .cad3dModelTools .cad3dExtrudeHeight{
 width:58px!important;height:30px!important;min-height:30px!important;
 background:#151e25!important;border:1px solid #556671!important;
 border-radius:4px!important;color:#eef5f9!important;
 font:12px Segoe UI,Arial,sans-serif!important;text-align:center!important;
 padding:3px!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockSide{
 position:absolute!important;top:8px!important;bottom:8px!important;
 z-index:28!important;display:flex!important;flex-direction:column!important;
 align-items:stretch!important;justify-content:flex-start!important;
 flex-wrap:nowrap!important;gap:3px!important;
 width:max-content!important;min-width:8px!important;max-width:105px!important;
 height:auto!important;overflow:visible!important;
 padding:3px!important;border:1px solid #32434f!important;border-radius:5px!important;
 background:#0b1117e8!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockLeft{left:4px!important}
#cad3dLab.cad3dCompactMode .cad3dDockRight{right:4px!important}
#cad3dLab.cad3dCompactMode .cad3dDockSide.cad3dDockEmpty:not(.cad3dDockCandidate){
 display:none!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockSide > .cad3dDockBar{
 flex-direction:column!important;align-items:center!important;
 flex-wrap:nowrap!important;width:53px!important;max-width:105px!important;
 min-height:0!important;max-height:100%!important;overflow:visible!important;
 padding:4px!important;border-right:0!important;
 border-bottom:1px solid #34424d!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockSide .cad3dModelTools >label{
 flex-direction:column!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockSide .cad3dModelTools .cad3dExtrudeHeight{width:48px!important}
#cad3dLab.cad3dCompactMode.cad3dDraggingDock .cad3dDockZone{
 outline:1px dashed #4d6f82;outline-offset:-2px;
}
#cad3dLab.cad3dCompactMode.cad3dDraggingDock .cad3dDockSide.cad3dDockEmpty{
 display:flex!important;width:52px!important;min-height:120px!important;
}
#cad3dLab.cad3dCompactMode.cad3dDraggingDock .cad3dDockBottom.cad3dDockEmpty{
 display:flex!important;min-height:40px!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockZone.cad3dDockCandidate{
 outline:2px solid #91c8e5!important;outline-offset:-2px;
 background:#173042!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockPlaceholder{
 flex:0 0 auto;border:1px dashed #91c8e5!important;
 border-radius:5px;background:#26475b70!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockDraggingBar{
 position:absolute!important;z-index:950!important;display:flex!important;
 flex-wrap:nowrap!important;align-items:center!important;gap:3px!important;
 height:45px!important;max-height:45px!important;
 width:max-content!important;max-width:calc(100% - 12px)!important;
 padding:4px!important;margin:0!important;
 background:#17252ff2!important;border:1px solid #8bbcd2!important;
 border-radius:6px!important;box-shadow:0 12px 30px #000a!important;
 pointer-events:none!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockDraggingBar > strong{display:none!important}
#cad3dLab.cad3dCompactMode .cad3dDockLeft .stylePanel,
#cad3dLab.cad3dCompactMode .cad3dDockLeft .sunPanel,
#cad3dLab.cad3dCompactMode .cad3dDockLeft .viewSavePanel,
#cad3dLab.cad3dCompactMode .cad3dDockLeft .ioMenu > div{
 left:calc(100% + 5px)!important;right:auto!important;top:0!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockLeft .block3DPanel{
 left:calc(100% + 5px)!important;right:auto!important;top:0!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockRight .block3DPanel,
#cad3dLab.cad3dCompactMode .cad3dDockRight .stylePanel,
#cad3dLab.cad3dCompactMode .cad3dDockRight .sunPanel,
#cad3dLab.cad3dCompactMode .cad3dDockRight .viewSavePanel{
 right:calc(100% + 5px)!important;left:auto!important;top:0!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockRight .ioMenu > div{
 right:calc(100% + 5px)!important;left:auto!important;top:0!important;
}
`;
css+=`
#cad3dLab .viewCube{background:linear-gradient(145deg,#f9f9f9,#bfc2c6)!important;border-color:#52565a!important;box-shadow:0 3px 10px #0007,inset 0 1px 2px #fff!important}
#cad3dLab .cubePlane{fill:#e5e5e5!important;stroke:#262626!important}
#cad3dLab .cubeFaceLabel{fill:#101010!important;stroke:#fff!important;stroke-width:.7px!important}
#cad3dLab .cubeCornerZone{fill:#f5f5f5!important;stroke:#222!important}
#cad3dLab .cubeFaceZone:hover .cubePlane{fill:#a7a7a7!important}
#cad3dLab .styleLaunch{display:flex;align-items:center;gap:7px}
#cad3dLab .styleColorCube{width:24px;height:24px;display:inline-block;flex:none;transform:rotate(-24deg) skewY(10deg);border:1px solid #222;border-radius:3px;background:conic-gradient(from 45deg,#ed5966 0 25%,#f4c64c 25% 50%,#55b9a3 50% 75%,#6388df 75% 100%);box-shadow:inset 0 0 0 2px #ffffff55,1px 2px 4px #0008}
#cad3dLab .camera3DBar{display:flex;align-items:center;gap:5px;flex-wrap:wrap;background:#18232c;border-bottom:1px solid #3a4b55;padding:5px 12px}
#cad3dLab .camera3DBar select{min-width:140px;max-width:210px;height:27px;background:#edf0f2;color:#1b252b;border-radius:4px}
#cad3dLab .camera3DBar button{padding:5px 9px}
`;
css+="\n#cad3dLab .catalogItems .cad3dCatalogPreview{display:block;width:100%;height:78px;margin:0 auto 2px;filter:drop-shadow(0 3px 3px #0005);overflow:visible}\n#cad3dLab .catalogItems .btn{justify-content:flex-start;min-height:126px}\n#cad3dLab .catalogItems .btn span{font-weight:500;line-height:1.2}\n#cad3dLab .catalogItems .btn:hover .cad3dCatalogPreview{filter:drop-shadow(0 3px 5px #0009) brightness(1.12)}\n";
css+="\n#cad3dLab .sketchButton .cad3dSketchCube{width:25px!important;height:25px!important;display:block!important;flex:0 0 25px;stroke:none!important;fill:none;overflow:visible;filter:drop-shadow(0 1px 2px #0008)}\n#cad3dLab .sketchButton:hover .cad3dSketchCube{filter:drop-shadow(0 0 3px #8de8ff77)}\n";
css+='\n#cad3dLab .sketchButton .cad3dSketchPhoto{width:28px!important;height:28px!important;object-fit:contain;display:block;border-radius:2px;flex:none;filter:drop-shadow(0 1px 2px #0008)}\n';
css+="\n#cad3dLab .tools .styleControl > .styleLaunch{display:none!important}\n#cad3dLab .tools .styleControl{width:0!important;min-width:0!important;flex-basis:0!important;margin:0!important;padding:0!important}\n#cad3dLab .tools .archLaunch svg{width:26px!important;height:26px!important}\n#cad3dLab .sunPanel{position:absolute!important;right:auto!important;bottom:auto!important;top:225px;left:28px;width:274px;max-width:calc(100% - 20px);max-height:calc(100% - 40px);overflow:auto;z-index:90!important;touch-action:auto;box-sizing:border-box}\n#cad3dLab .sunFloatingHeader{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:-12px -12px 6px;padding:9px 12px;background:#223443;border-bottom:1px solid #587081;border-radius:9px 9px 0 0;cursor:grab;user-select:none;touch-action:none;font-size:11px;letter-spacing:.5px}\n#cad3dLab .sunFloatingHeader:active{cursor:grabbing}\n#cad3dLab .sunFloatingClose{font:20px Arial,sans-serif;line-height:1;background:transparent;border:0;color:#e4edf3;cursor:pointer;padding:2px 5px}\n#cad3dLab .styleControl .stylePanel{right:auto;left:-30px;top:calc(100% + 8px)}\n";
css+="\n#cad3dLab > .archPalette{position:absolute!important;right:auto!important;bottom:auto!important;z-index:110;max-width:calc(100% - 16px)!important;max-height:calc(100% - 16px)!important}\n#cad3dLab > .sunPanel{z-index:110;max-width:calc(100% - 16px)!important;max-height:calc(100% - 16px)!important}\n#cad3dLab .archTitle,#cad3dLab .sunFloatingHeader{cursor:grab!important;touch-action:none!important}\n#cad3dLab .archTitle:active,#cad3dLab .sunFloatingHeader:active{cursor:grabbing!important}\n";
css+="\n#cad3dLab .viewCube{background:linear-gradient(140deg,#f9fbfd,#cfdae4)!important;border:2px solid #4f6e82!important;border-radius:19px!important;box-shadow:inset 0 1px 2px #fff,0 4px 11px #0006!important}\n#cad3dLab .viewCube .cubePlane{stroke:#132b39!important;stroke-width:1.8px!important}\n#cad3dLab .viewCube .cubeFaceZone[data-view-preset=\"top\"] .cubePlane{fill:#a6d3ff!important}\n#cad3dLab .viewCube .cubeFaceZone[data-view-preset=\"front\"] .cubePlane{fill:#a3e3a3!important}\n#cad3dLab .viewCube .cubeFaceZone[data-view-preset=\"right\"] .cubePlane{fill:#f4aaa9!important}\n#cad3dLab .viewCube .cubeFaceZone[data-view-preset=\"left\"] .cubePlane{fill:#d7b1f1!important}\n#cad3dLab .viewCube .cubeFaceZone[data-view-preset=\"back\"] .cubePlane{fill:#b9e5d6!important}\n#cad3dLab .viewCube .cubeFaceZone[data-view-preset=\"bottom\"] .cubePlane{fill:#d9dfe8!important}\n#cad3dLab .viewCube .cubeFaceLabel{font-weight:800!important;fill:#111a24!important;stroke:none!important;paint-order:normal!important;letter-spacing:.15px!important;font-size:9.5px!important;pointer-events:none!important}\n#cad3dLab .viewCube .cubeCornerZone{fill:#f5f8fb!important;stroke:#293b46!important;stroke-width:1.2!important}\n#cad3dLab .viewCube .cubeFaceZone:hover .cubePlane{filter:brightness(1.12)}\n#cad3dLab .orbitBall{background:linear-gradient(140deg,#edf5fb,#cbdbe8)!important;border:2px solid #284962!important;border-radius:50%!important;box-shadow:inset 0 1px 2px #fff,0 5px 12px #0007!important}\n#cad3dLab .orbitBall svg{width:100%!important;height:100%!important;filter:none!important}\n";
css+="\n#cad3dLab .cad3dNavToolbar,#cad3dLab .cad3dStyleToolbar,#cad3dLab .cad3dQuickViews{display:flex;align-items:center;flex:none;gap:3px;padding:4px 7px;background:#14212a;border-bottom:1px solid #415767;min-height:41px;white-space:nowrap}\n#cad3dLab .cad3dNavToolbar strong,#cad3dLab .cad3dStyleToolbar strong,#cad3dLab .cad3dQuickViews strong{font:700 9px Inter,Arial,sans-serif;letter-spacing:.9px;color:#b0c3cf;margin:0 5px 0 2px}\n#cad3dLab .cad3dQuickTool{min-width:30px;height:31px;border:1px solid #455968;border-radius:6px;background:#090f15;color:#ecf4f8;display:inline-grid;place-items:center;padding:0 5px;font:700 13px Inter,Arial,sans-serif;cursor:pointer;transition:background .15s,border-color .15s}\n#cad3dLab .cad3dQuickViews .cad3dQuickTool{font-size:10px;min-width:36px}\n#cad3dLab .cad3dQuickTool:hover{background:#2b4352;border-color:#a5cadd}\n#cad3dLab .cad3dQuickTool[aria-pressed=\"true\"]{background:#244e67;border:1px solid #9edff7;box-shadow:inset 0 -2px 0 #9edff7}\n#cad3dLab .viewNav.cad3dBIMNavigator .viewCube{outline:2px solid #8caec9;outline-offset:5px}\n#cad3dLab .viewNav.cad3dBIMNavigator .viewNavTop{position:relative}\n#cad3dLab .viewNav.cad3dBIMNavigator .viewCube:before{content:\"N\";position:absolute;left:45%;top:0;z-index:7;font-weight:800;color:#113957;pointer-events:none}\n#cad3dLab .viewNav.cad3dBIMNavigator .viewCube:after{content:\"O  ·  S  ·  E\";position:absolute;bottom:1px;left:0;right:0;text-align:center;z-index:7;font-size:9px;font-weight:800;color:#14354e;pointer-events:none}\n#cad3dLab.cad3dCompactMode .cad3dDockBar.cad3dNavToolbar,#cad3dLab.cad3dCompactMode .cad3dDockBar.cad3dStyleToolbar,#cad3dLab.cad3dCompactMode .cad3dDockBar.cad3dQuickViews{gap:3px!important;padding:4px 5px!important}\n#cad3dLab.cad3dCompactMode .cad3dDockBar .cad3dQuickTool{min-height:31px;flex:0 0 auto}\n";
css+="\n#cad3dLab .view .cad3dPlanWallOverlay{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;overflow:hidden}\n";
css+="\n#cad3dLab .cad3dStyleToolbar{gap:4px!important;flex:none}\n#cad3dLab .cad3dStyleToolbar .cad3dQuickTool{width:42px!important;min-width:42px!important;max-width:42px!important;height:38px!important;min-height:38px!important;max-height:38px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;padding:2px!important;background:#081018!important;overflow:visible!important;border-radius:6px!important}\n#cad3dLab .cad3dStyleToolbar .cad3dApprovedCubeSvg{display:block!important;width:31px!important;height:31px!important;min-width:31px!important;min-height:31px!important;flex:none!important;overflow:visible}\n#cad3dLab .cad3dStyleToolbar .cad3dQuickTool[aria-pressed=\"true\"]{background:#24445a!important;border:2px solid #76cefb!important;box-shadow:0 0 0 1px #76cefb55,inset 0 -2px 0 #a9e8ff!important}\n#cad3dLab .cad3dStyleToolbar .cad3dQuickTool:hover{background:#253b4e!important}\n";
css+="\n/* The six style cubes and the seventh Materials cube complement the full gallery. */\n#cad3dLab .tools .styleControl{display:flex!important;position:relative!important;width:auto!important;min-width:36px!important;flex:0 0 auto!important;flex-basis:auto!important;margin:0!important;padding:0!important}\n#cad3dLab .tools .styleControl > .styleLaunch{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:36px!important;width:36px!important;height:36px!important;padding:3px!important}\n#cad3dLab .tools .styleControl > .styleLaunch .styleColorCube{display:block!important;width:24px!important;height:24px!important;flex:none!important}\n#cad3dLab > .stylePanel{position:absolute!important;top:185px;left:12px;right:auto!important;z-index:140!important;max-width:calc(100% - 16px)!important;max-height:calc(100% - 52px)!important;overflow:auto}\n#cad3dLab > .stylePanel[hidden]{display:none!important}\n";
css+="\n/* Dockable, narrow and resizeable Visual Styles palette. */\n#cad3dLab > .stylePanel{box-sizing:border-box;min-width:220px;min-height:145px;resize:both;overflow:auto!important}\n#cad3dLab > .stylePanel header{cursor:move;user-select:none;touch-action:none;flex-wrap:wrap}\n#cad3dLab .cad3dStylePaletteActions{display:inline-flex;align-items:center;gap:3px;margin-left:auto}\n#cad3dLab .cad3dStylePaletteActions button{background:#253747;color:#dbeaf4;border:1px solid #4e687d;border-radius:4px;cursor:pointer;min-width:24px;height:24px;font-size:14px;padding:0 4px}\n#cad3dLab > .stylePanel.cad3dStyleDocked{position:absolute!important;top:8px!important;bottom:8px!important;height:auto!important;width:270px;max-height:none!important;max-width:min(46%,460px)!important;resize:horizontal;z-index:140!important}\n#cad3dLab > .stylePanel.cad3dStyleDockLeft{left:8px!important;right:auto!important}\n#cad3dLab > .stylePanel.cad3dStyleDockRight{right:8px!important;left:auto!important;direction:rtl}\n#cad3dLab > .stylePanel.cad3dStyleDockRight > *{direction:ltr}\n#cad3dLab > .stylePanel.cad3dStyleCompact{width:245px;max-width:calc(100% - 16px)}\n#cad3dLab > .stylePanel.cad3dStyleCompact .styleGrid{grid-template-columns:1fr!important}\n#cad3dLab > .stylePanel.cad3dStyleCompact .styleGrid button{min-height:40px;padding:4px 6px}\n#cad3dLab > .stylePanel.cad3dStyleCompact .styleThumb{width:30px;height:30px;flex:none}\n#cad3dLab > .stylePanel.cad3dStyleCompact header small{display:none}\n#cad3dLab > .stylePanel.cad3dStyleDocked.cad3dStyleCompact{width:245px}\n";
css+="\n#cad3dLab > .viewSavePanel{position:absolute!important;left:36px;top:180px;right:auto!important;bottom:auto!important;z-index:145!important;box-sizing:border-box;max-width:calc(100% - 16px)!important;max-height:calc(100% - 32px)!important;overflow:auto}\n#cad3dLab > .viewSavePanel[hidden]{display:none!important}\n#cad3dLab .viewSaveHeader{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:-14px -14px 5px;padding:10px 14px;border-bottom:1px solid #587081;background:#223443;border-radius:10px 10px 0 0;cursor:grab;user-select:none;touch-action:none;font:700 11px Inter,Arial,sans-serif;letter-spacing:.4px}\n#cad3dLab .viewSaveHeader:active{cursor:grabbing}\n#cad3dLab .viewSaveClose{background:none!important;border:0!important;color:#e7f1f6!important;min-height:22px!important;padding:0 5px!important;font-size:20px!important;cursor:pointer}\n";
css+="\n#cad3dLab > .cad3dSketchCapturePanel{position:absolute;z-index:160;left:45px;top:110px;width:min(760px,calc(100% - 40px));max-height:calc(100% - 35px);overflow:auto;box-sizing:border-box;background:#142431;color:#eaf4fa;border:1px solid #81acc1;border-radius:11px;padding:12px;box-shadow:0 18px 45px #000b}\n#cad3dLab > .cad3dSketchCapturePanel[hidden]{display:none!important}\n#cad3dLab .cad3dSketchCaptureHead{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:-12px -12px 10px;padding:10px 12px;background:#25394a;border-bottom:1px solid #6b91a4;cursor:grab;user-select:none;touch-action:none}\n#cad3dLab .cad3dSketchCaptureHead:active{cursor:grabbing}\n#cad3dLab .cad3dSketchClose{font-size:20px;color:#eaf4fa;background:none;border:0;cursor:pointer}\n#cad3dLab .cad3dSketchCaptureControls{display:flex;align-items:end;gap:9px;flex-wrap:wrap;margin-bottom:9px}\n#cad3dLab .cad3dSketchCaptureControls label{font:11px Inter,Arial,sans-serif;display:grid;gap:4px;flex:1;min-width:140px}\n#cad3dLab .cad3dSketchCaptureControls select,#cad3dLab .cad3dSketchCaptureControls input{width:100%;box-sizing:border-box;background:#213343;color:white;border:1px solid #617e8e;border-radius:5px;padding:6px}\n#cad3dLab .cad3dSketchCapturePreview{display:block;width:100%;height:auto;max-height:52vh;object-fit:contain;background:#faf7f0;border:1px solid #40566b}\n#cad3dLab .cad3dSketchCapturePanel small{font:10px Inter,Arial,sans-serif;color:#b3c8d5}\n";
css+="\n#cad3dLab .cad3dNavToolbar [data-nav-tool=select]{font-size:22px!important;min-width:39px!important;font-weight:700!important}\n#cad3dLab .view:not(.cad3dPanning):not(.placing) canvas{cursor:default}\n";
css+="\n#cad3dLab .cad3dSketchCaptureControls{max-height:182px;overflow:auto;align-items:center!important;gap:8px!important;padding-right:4px}\n#cad3dLab .cad3dSketchCaptureControls label{min-width:130px!important;max-width:210px!important;flex:1 1 150px!important}\n#cad3dLab .cad3dSketchCaptureControls label.cad3dSketchCheck{display:flex!important;align-items:center!important;gap:5px!important;min-width:105px!important;flex:0 1 auto!important;white-space:nowrap}\n#cad3dLab .cad3dSketchCaptureControls label.cad3dSketchCheck input{width:auto!important}\n";
css+="\n#cad3dLab .view.cad3dPanning canvas{cursor:grab!important;touch-action:none!important}\n#cad3dLab .view.cad3dPanning canvas:active{cursor:grabbing!important}\n";
css+="\n/* The multicolour Croquis cube already opens Styles: hide its redundant black twin. */\n#cad3dLab .tools .styleControl,#cad3dLab .tools .styleControl > .styleLaunch{display:none!important;width:0!important;min-width:0!important;margin:0!important;padding:0!important}\n#cad3dLab .cad3dMarquee{position:absolute;z-index:28;pointer-events:none;box-sizing:border-box;border:1px solid #45a5ff;background:rgba(53,147,240,.21)}\n#cad3dLab .cad3dMarquee.crossing{border:1px dashed #45d780;background:rgba(52,190,103,.25)}\n#cad3dLab .cad3dMarquee[hidden]{display:none!important}\n";
css+="\n#cad3dLab .view .cad3dDraftPreview{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:12;overflow:hidden}\n#cad3dLab .view .cad3dDraftPreview[hidden]{display:none!important}\n";
css+="\n#cad3dLab .cad3dEnvironment{min-width:0;margin:8px 0;padding:10px;border:1px solid #638297;border-radius:8px;background:#1d303e;display:grid;gap:9px}\n#cad3dLab .cad3dEnvironment legend{color:#bce1f4;font:700 11px Inter,Arial,sans-serif;padding:0 5px}\n#cad3dLab .cad3dEnvironment .envRow{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#e5edf2;font-size:12px}\n#cad3dLab .cad3dEnvironment input[type=color]{width:60px;height:30px;padding:2px;border:1px solid #7899a8;border-radius:5px;background:#0c1c27;cursor:pointer}\n#cad3dLab .cad3dEnvironment select{min-height:30px;width:126px;background:#172733;border:1px solid #667f90;color:#edf5f8;border-radius:5px}\n#cad3dLab .cad3dEnvironment .envSwitch{justify-content:flex-start}\n#cad3dLab .cad3dEnvironment small{font-size:10px;color:#a5bbca;line-height:1.3}\n#cad3dLab .cad3dThemeQuick{display:inline-flex;align-items:center;gap:5px;margin-left:8px;padding-left:8px;border-left:1px solid #526472;color:#b9c8d3;font:700 9px Inter,Arial,sans-serif;white-space:nowrap}\n#cad3dLab .cad3dThemeQuick select{height:30px;max-width:150px;background:#09131b;color:#edf5f8;border:1px solid #617789;border-radius:5px;padding:3px 6px;font:11px Inter,Arial,sans-serif}\n#cad3dLab .cad3dQuickViews{overflow-x:auto;min-width:0;scrollbar-width:thin}\n";
css+="\n#cad3dLab .cad3dMaterialsPanel{position:absolute;z-index:150;left:55px;top:160px;width:min(370px,calc(100% - 20px));max-height:calc(100% - 32px);overflow-y:auto;padding:12px;box-sizing:border-box;background:#142733;color:#eaf4fc;border:1px solid #789db2;border-radius:10px;box-shadow:0 16px 34px #0009;font:12px Inter,Arial,sans-serif}\n#cad3dLab .cad3dMaterialsPanel[hidden]{display:none!important}\n#cad3dLab .cad3dMaterialsHeader{margin:-12px -12px 12px;padding:10px 12px;display:flex;align-items:center;justify-content:space-between;border-radius:10px 10px 0 0;background:#263f50;cursor:grab;touch-action:none;user-select:none}\n#cad3dLab .cad3dMaterialsHeader button{background:none;border:0;color:white;font-size:20px;cursor:pointer}\n#cad3dLab .cad3dMaterialsGrid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}\n#cad3dLab .cad3dMaterialCard{display:grid;gap:5px;padding:6px;background:#253744;border:1px solid #536e80;border-radius:8px;color:white;text-align:left;font-size:11px;cursor:pointer}\n#cad3dLab .cad3dMaterialCard canvas{width:100%;height:60px;object-fit:cover;border-radius:4px}\n#cad3dLab .cad3dMaterialCard[aria-pressed=true]{border:2px solid #8bd9f5;background:#315567}\n#cad3dLab .cad3dMaterialsControls{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:9px 0}\n#cad3dLab .cad3dMaterialsControls label{display:flex;align-items:center;gap:4px}\n#cad3dLab .cad3dMaterialsControls input[type=number]{width:56px;padding:5px;background:#203747;border:1px solid #56788d;border-radius:4px;color:white}\n#cad3dLab .cad3dMaterialsPanel small{display:block;color:#acc3d1;line-height:1.4;margin-top:7px}\n#cad3dLab .view.cad3dMaterialPaint canvas{cursor:crosshair!important}\n";
css+="\n#cad3dLab > .cad3dMaterialsPanel{\n  resize:both!important;overflow:auto!important;\n  width:min(370px,calc(100% - 24px));height:min(670px,calc(100% - 80px));\n  min-width:275px;min-height:240px;\n  max-width:calc(100% - 16px);max-height:calc(100% - 16px);\n  scrollbar-color:#8c9eaa #253744;\n}\n#cad3dLab .cad3dMaterialSizes{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:0 0 10px}\n#cad3dLab .cad3dMaterialSizes button{font:11px Inter,Arial,sans-serif;min-height:27px;padding:4px 7px;background:#274355;color:#eaf3f9;border:1px solid #6b91a6;border-radius:5px;cursor:pointer}\n#cad3dLab .cad3dMaterialSizes button:hover{background:#38647d}\n#cad3dLab .cad3dMaterialResizeTip{font-size:10px;color:#abc3d2;margin-left:auto}\n#cad3dLab .cad3dMaterialsPanel .cad3dMaterialStatus{display:block;min-height:26px;padding:6px 0;font-size:11px;color:#cde7f5}\n";
css+="\n#cad3dLab .cad3dMaterialCategory{display:flex;align-items:center;gap:8px;font-size:11px;margin:0 0 9px}\n#cad3dLab .cad3dMaterialCategory select{flex:1;min-width:0;background:#243b4a;color:#f2f7fa;border:1px solid #728fa0;border-radius:5px;padding:6px}\n#cad3dLab .cad3dMaterialEditor{border:1px solid #5b7c91;border-radius:8px;padding:9px;margin:7px 0 11px;background:#1e3443}\n#cad3dLab .cad3dMaterialEditor summary{font:700 12px Inter,Arial,sans-serif;color:#d7edfc;cursor:pointer;user-select:none}\n#cad3dLab .cad3dMaterialEditorBody{display:grid;gap:8px;margin-top:10px}\n#cad3dLab .cad3dMaterialEditorBody label{display:flex;gap:8px;align-items:center;justify-content:space-between;font-size:11px}\n#cad3dLab .cad3dMaterialEditorBody label input[type=text]{min-width:0;flex:1}\n#cad3dLab .cad3dMaterialEditorBody input[type=text],#cad3dLab .cad3dMaterialEditorBody input[type=number]{background:#102835;color:#f6fbfe;border:1px solid #69869a;border-radius:4px;padding:6px}\n#cad3dLab .cad3dMaterialEditorBody input[type=color]{width:60px;height:29px;min-width:60px;border-radius:5px;border:1px solid #678ca2;background:#152736;padding:2px}\n#cad3dLab .cad3dMaterialEditorBody input[type=range]{width:145px;max-width:50%;accent-color:#74bfe8}\n#cad3dLab .cad3dMaterialEditorBody output{width:45px;font-variant-numeric:tabular-nums;color:#d1ebf9}\n#cad3dLab .cad3dMaterialEditorBody button{min-height:34px;background:#225976;border:1px solid #87c7e6;border-radius:6px;color:#fff;cursor:pointer;font-weight:700}\n#cad3dLab .cad3dMaterialGroupTitle{font:700 11px Inter,Arial,sans-serif;color:#a5c3d5;margin:4px 0}\n";
css+="\n#cad3dLab .cad3dMaterialLivePreview{display:block;width:100%;height:77px;border:1px solid #7398ac;border-radius:5px;background:#ddd}\n#cad3dLab .cad3dMaterialEditorBody .cad3dMatSave{background:#314c5f;border-color:#6f9bb5;font-weight:500}\n";
css+="\n#cad3dLab .cad3dStairsBeta{display:flex;align-items:center;gap:7px;padding:7px 12px;font:11px Inter,Arial,sans-serif;color:#d4e9f6;background:#21394a;border-bottom:1px solid #577589;cursor:pointer}\n#cad3dLab .cad3dStairsBeta input{accent-color:#6bb8e6}\n#cad3dLab .archTools button[hidden]{display:none!important}\n#cad3dLab .cad3dStairStats{margin:9px 0;padding:8px;border:1px solid #4e748a;border-radius:6px;font-size:11px;color:#c7dbe6;background:#1a3342}\n";
css+="\n#cad3dLab .cad3dHistoryButton{font-family:Arial,sans-serif!important;font-size:21px!important;line-height:1!important;font-weight:600!important;min-width:35px!important}\n#cad3dLab .cad3dHistoryButton:disabled{opacity:.35!important;cursor:not-allowed!important;background:#14212c!important}\n#cad3dLab .cad3dHistoryButton:not(:disabled){color:#e3f6ff!important;border-color:#66899c!important}\n";
css+="\n#cad3dLab .cad3dDraftPreview .cad3dPlateDimension{fill:#07587f;font:700 12px Inter,Arial,sans-serif;paint-order:stroke;stroke:#fff;stroke-width:4px;stroke-linejoin:round}\n#cad3dLab .wireframeView .cad3dPlateDimension{fill:#e4f8ff;stroke:#000}\n";
css+=`
/* A docked hidden palette must not remain visible through the stronger sidebar display rule. */
#cad3dLab .side.sidebar>.cad3dMaterialsPanel.cad3dMaterialsDocked[hidden]{display:none!important}
#cad3dLab .cad3dLayerList{display:flex;flex-direction:column;gap:3px;max-height:210px;overflow:auto;margin-top:7px}
#cad3dLab .cad3dLayerRow{display:grid;grid-template-columns:25px 25px 30px minmax(0,1fr);align-items:center;gap:4px;padding:3px;border:1px solid #455665;border-radius:5px}
#cad3dLab .cad3dLayerCurrent{border-color:#83b9d8;background:#2b4353}
#cad3dLab .cad3dLayerRow button{font-size:12px;padding:3px;border:0;background:transparent;color:inherit;cursor:pointer}
#cad3dLab .cad3dLayerRow input[type=color]{width:27px;height:24px;padding:0;border:0;background:transparent}
#cad3dLab .cad3dLayerRow .cad3dLayerName{text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#cad3dLab .draftBar .draftCoordinates{order:-1;margin-right:auto;white-space:nowrap}
/* Materials dock directly under Layers; sidebar scroll contains its own content. */
#cad3dLab .side.sidebar>.cad3dMaterialsPanel.cad3dMaterialsDocked{
 position:relative!important;top:auto!important;left:auto!important;right:auto!important;bottom:auto!important;
 flex:0 0 auto!important;z-index:auto!important;box-sizing:border-box!important;
 display:block!important;width:calc(100% - 8px)!important;min-width:0!important;
 max-width:calc(100% - 8px)!important;height:410px!important;min-height:180px!important;
 max-height:min(68vh,690px)!important;margin:4px!important;padding:8px!important;
 resize:vertical!important;overflow:auto!important;border-radius:9px!important;
 box-shadow:0 2px 7px #0007!important;
}
#cad3dLab .side.sidebar>.cad3dMaterialsPanel.cad3dMaterialsDocked>.cad3dMaterialsHeader{
 display:flex!important;align-items:center!important;gap:5px!important;
 flex-wrap:wrap!important;margin:-8px -8px 10px!important;padding:7px 8px!important;
}
#cad3dLab .side.sidebar>.cad3dMaterialsPanel.cad3dMaterialsDocked>.cad3dMaterialsHeader strong{
 flex:1 1 120px!important;min-width:0!important;font-size:11px!important;
}
#cad3dLab .cad3dMaterialsHeader [data-mat-dock]{
 margin-left:auto;border:1px solid #536a77!important;border-radius:5px!important;
 background:#25333c!important;padding:2px 6px!important;font-size:15px!important;
}
#cad3dLab .side.sidebar>.cad3dMaterialsPanel.cad3dMaterialsDocked .cad3dMaterialsGrid{
 grid-template-columns:repeat(2,minmax(0,1fr))!important;
}
#cad3dLab .cad3dSectionPanel .cad3dSectionTools{display:flex;flex-direction:column;gap:8px;padding:9px!important}
#cad3dLab .cad3dSectionTools label{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font:11px Inter,Arial,sans-serif}
#cad3dLab .cad3dSectionTools input[type=range]{width:100%}
#cad3dLab .cad3dSectionTools select,#cad3dLab .cad3dSectionTools input[type=number]{max-width:100%;min-width:0;background:#1d2933;color:#eaf5fc;border:1px solid #536879;border-radius:5px;padding:5px}
#cad3dLab .cad3dSectionTools button{font-size:11px}
#cad3dLab .cad3dLightTools{display:flex;flex-direction:column;gap:7px;padding:8px!important}
#cad3dLab .cad3dLightTools [data-light-edit]{display:grid;gap:6px}
#cad3dLab .cad3dLightTools label{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:11px}
#cad3dLab .cad3dLightTools input[type=number],#cad3dLab .cad3dLightTools input[type=text],#cad3dLab .cad3dLightTools select{min-width:0;max-width:100%;background:#25333d;color:#eaf4fc;border:1px solid #536a77;border-radius:5px;padding:4px}
#cad3dLab .cad3dLightTools input[type=number]{width:85px}
/* Palette surfaces share the exact CAD2D theme tokens, including light/custom themes. */
#cad3dLab .archPalette,#cad3dLab .sunPanel,#cad3dLab .cad3dMaterialsPanel,#cad3dLab .viewSavePanel,#cad3dLab .cad3dDetachedPanel{
 background:var(--cad-ui-base,#141519)!important;color:var(--cad-ui-text,#f0f2f5)!important;
 border:1px solid var(--cad-ui-edge,#353a43)!important;border-radius:8px!important;
 box-shadow:0 15px 40px #0009!important}
#cad3dLab .archTitle,#cad3dLab .sunFloatingHeader,#cad3dLab .cad3dMaterialsHeader,#cad3dLab .viewSaveHeader,#cad3dLab .cad3dDetachedPanel>.panel-title{
 background:var(--cad-ui-raised,#1d2026)!important;color:var(--cad-ui-text,#f0f2f5)!important;
 border-bottom:1px solid var(--cad-ui-edge,#353a43)!important;border-radius:7px 7px 0 0!important}
#cad3dLab>.archPalette{resize:both!important;overflow:hidden!important;min-width:240px;min-height:220px}
#cad3dLab>.sunPanel{resize:both!important;overflow:auto!important;width:274px;height:360px;min-width:230px;min-height:220px;max-width:calc(100% - 16px)!important;max-height:calc(100% - 16px)!important}
#cad3dLab>.viewSavePanel{resize:both!important;overflow:auto!important;min-width:250px;min-height:250px;max-width:calc(100% - 16px)!important;max-height:calc(100% - 16px)!important}
#cad3dLab .cad3dMaterialCard,#cad3dLab .cad3dMaterialEditor,#cad3dLab .cad3dStairsBeta,#cad3dLab .cad3dStairStats{
 background:var(--cad-ui-raised,#1d2026)!important;color:var(--cad-ui-text,#f0f2f5)!important;
 border-color:var(--cad-ui-edge,#353a43)!important}
#cad3dLab .cad3dMaterialSizes button,#cad3dLab .cad3dMaterialEditorBody button{
 background:var(--cad-ui-toolbar,#15171b)!important;color:var(--cad-ui-text,#f0f2f5)!important;
 border-color:var(--cad-ui-edge,#353a43)!important}
#cad3dLab .cad3dMaterialCategory select,#cad3dLab .cad3dMaterialEditorBody input[type=text],
#cad3dLab .cad3dMaterialEditorBody input[type=number],#cad3dLab .viewSavePanel input,#cad3dLab .viewSavePanel select{
 background:var(--cad-ui-input,#191b21)!important;color:var(--cad-ui-text,#f0f2f5)!important;
 border-color:var(--cad-ui-edge,#353a43)!important}
#cad3dLab .side>.panel{
 background:var(--cad-ui-base,#141519)!important;color:var(--cad-ui-text,#f0f2f5)!important;
 border:1px solid var(--cad-ui-edge,#353a43)!important}
#cad3dLab .side>.panel>.panel-title{
 background:var(--cad-ui-raised,#1d2026)!important;color:var(--cad-ui-text,#f0f2f5)!important;
 border-color:var(--cad-ui-edge,#353a43)!important;display:flex;align-items:center}
#cad3dLab .cad3dDetachedPanel{
 position:absolute!important;z-index:150;display:flex;flex-direction:column;min-width:235px;
 min-height:145px;max-width:calc(100% - 16px);max-height:calc(100% - 16px);
 resize:both;overflow:auto;margin:0!important;padding:0!important}
#cad3dLab .cad3dDetachedPanel>.panel-title{
 display:flex;align-items:center;gap:6px;flex:none;cursor:grab;touch-action:none;user-select:none}
#cad3dLab .cad3dDetachedPanel>.panel-content{min-height:0;overflow:auto;flex:1}
#cad3dLab .cad3dDetachedPanel label{display:flex;align-items:center;justify-content:space-between;gap:4px;margin:7px 0;font-size:11px}
#cad3dLab .cad3dDetachedPanel select{max-width:66%;min-width:0}
#cad3dLab .cad3dDetachedPanel input{width:84px;max-width:52%;padding:4px;font:11px Inter,Arial,sans-serif}
#cad3dLab .cad3dDetachedPanel .detail{padding:8px 0;margin-top:8px;border-top:1px solid var(--cad-ui-edge)}
#cad3dLab .cad3dPaletteDockButton{
 margin-left:auto;border:1px solid var(--cad-ui-edge);border-radius:4px;
 background:var(--cad-ui-toolbar);color:var(--cad-ui-text);
 cursor:pointer;font-size:12px;min-width:24px;min-height:22px}
`;
css+=`
/* CAD3D Undo/Redo reuse the CAD2D header icons. */
#cad3dLab .cad3dHistoryButton{
 display:inline-flex!important;align-items:center!important;justify-content:center!important;
 flex:0 0 36px!important;width:36px!important;min-width:36px!important;
 height:34px!important;min-height:34px!important;padding:4px!important;
 color:var(--cad-ui-text,#f0f2f5)!important}
#cad3dLab .cad3dHistoryButton svg{
 display:block!important;visibility:visible!important;opacity:1!important;
 width:20px!important;height:20px!important;flex:none!important;
 fill:none!important;stroke:currentColor!important;stroke-width:2!important}
#cad3dLab .cad3dHistoryButton:disabled{
 opacity:.62!important;cursor:not-allowed!important;
 color:var(--cad-ui-muted,#a6aeb9)!important;
 background:var(--cad-ui-toolbar,#15171b)!important}
#cad3dLab .cad3dHistoryButton:not(:disabled){
 opacity:1!important;color:var(--cad-ui-text,#f0f2f5)!important}
`;
css+=`
/* Reference-accurate dark metal 'Variantes de interacción (Botón Girar)' palette.
   Keep its six-circle layout, labels, colors, strokes, proportions and gradients. */
#cad3dLab>.cad3dGiroPalette{
 position:absolute;left:38px;top:135px;z-index:176;
 width:min(805px,calc(100% - 24px));min-width:min(520px,calc(100% - 24px));
 height:auto;max-height:calc(100% - 16px);box-sizing:border-box;
 resize:both;overflow:auto;isolation:isolate;
 border:2px solid #3d515e;border-radius:18px;
 background:linear-gradient(145deg,#101f29 0%,#0c151c 58%,#101a22 100%);
 box-shadow:0 10px 30px #000b,inset 0 1px 0 #687b86;
 padding:0 17px 12px;color:#fff;
 font:14px Arial,Helvetica,sans-serif;
}
#cad3dLab>.cad3dGiroPalette[hidden]{display:none!important}
#cad3dLab .cad3dGiroHead{
 display:flex;align-items:center;gap:8px;
 padding:13px 12px 7px;min-height:53px;
 color:#fff;cursor:grab;touch-action:none;user-select:none;
}
#cad3dLab .cad3dGiroHead:active{cursor:grabbing}
#cad3dLab .cad3dGiroHead strong{
 font:bold 20px/1.2 Arial,Helvetica,sans-serif;
 letter-spacing:-.35px;text-shadow:1px 2px 3px #000;
}
#cad3dLab .cad3dGiroHeadControls{display:flex;gap:5px;margin-left:auto}
#cad3dLab .cad3dGiroHeadControls button{
 display:grid;place-items:center;width:25px;height:25px;padding:0;
 background:#182732;border:1px solid #536a77;border-radius:5px;
 color:#e7edf0;cursor:pointer;font:18px Arial,sans-serif;
}
#cad3dLab .cad3dGiroHeadControls button:hover{background:#324653}
#cad3dLab .cad3dGiroHeadControls button[aria-pressed=true]{background:#3d5462;color:#fff}
#cad3dLab .cad3dGiroChoices{
 display:grid;grid-template-columns:repeat(6,minmax(0,1fr));
 gap:5px;align-items:start;text-align:center;padding:7px 0 9px;
}
#cad3dLab .cad3dGiroChoice{
 min-width:0;border:0!important;outline:0;
 box-shadow:none!important;background:transparent!important;
 color:#f6f7f8!important;display:flex;flex-direction:column;
 align-items:center;gap:8px;cursor:pointer;padding:0 1px;
 font:700 15px/1.2 Arial,Helvetica,sans-serif;
 text-shadow:1px 2px 2px #000c;
}
#cad3dLab .cad3dGiroChoice small{display:block;font:700 13px/1.1 Arial,Helvetica,sans-serif}
#cad3dLab .cad3dGiroDisk{
 flex:none;width:87px;height:87px;box-sizing:border-box;
 display:grid;place-items:center;border-radius:50%;
 border:3px solid #6f8794;
 background:radial-gradient(circle at 42% 36%,#172730 0%,#0a141d 58%,#070d11 100%);
 box-shadow:inset 0 0 0 3px #23343e,inset 0 0 0 5px #0c151c,
 0 3px 0 #030709,0 -1px 0 #becbd1,0 5px 8px #000c;
}
#cad3dLab .cad3dGiroDisk svg{
 display:block;width:54px;height:54px;fill:none;
 stroke:#f4f5f5;stroke-width:2.7;stroke-linecap:round;stroke-linejoin:round;
 filter:drop-shadow(1px 1px 2px #000b);
}
#cad3dLab .cad3dGiroChoice:hover .cad3dGiroDisk,
#cad3dLab .cad3dGiroChoice[aria-pressed=true] .cad3dGiroDisk{
 border-color:#d8e3e9;box-shadow:inset 0 0 0 3px #2e4857,
 inset 0 0 0 5px #101b22,0 0 0 2px #7192a4,0 4px 8px #000d}
#cad3dLab .cad3dGiroChoice:focus-visible .cad3dGiroDisk{outline:3px solid #b2e0f5;outline-offset:4px}
#cad3dLab .cad3dGiroZoomStrip{
 border-top:1px solid #30414b;display:flex;align-items:center;justify-content:center;
 gap:13px;min-height:42px;padding-top:9px;color:#d9e1e5;font:13px Arial,sans-serif;
}
#cad3dLab .cad3dGiroZoomStrip strong{font-weight:700}
#cad3dLab .cad3dGiroZoomStrip button{
 width:41px;height:37px;flex:none;border:2px solid #728994;
 border-radius:10px;color:#f4f5f5;
 background:linear-gradient(#24343f,#0c151d);cursor:pointer;
 box-shadow:inset 0 1px 0 #a4b2bb,0 3px 5px #0008;
 font:700 22px Arial,sans-serif;touch-action:none;user-select:none;
}
#cad3dLab .cad3dGiroZoomStrip button:active,
#cad3dLab .cad3dGiroZoomStrip button[data-held=true]{background:#445b68}
#cad3dLab .cad3dGiroZoomStrip button:focus-visible{outline:2px solid #c8eafd}
#cad3dLab>.cad3dGiroPalette.cad3dGiroDocked{
 left:auto!important;right:12px!important;top:122px!important;
 max-width:calc(100% - 24px);resize:both;
}
#cad3dLab [data-giro-open][aria-expanded=true]{outline:1px solid #c0e4f5!important}
@media(max-width:800px){
 #cad3dLab .cad3dGiroChoices{overflow-x:auto;grid-template-columns:repeat(6,108px)}
 #cad3dLab .cad3dGiroHead strong{font-size:16px}
 #cad3dLab .cad3dGiroZoomStrip{flex-wrap:wrap}
}
`;
css+=`
/* Compacto según las paletas 2D: misma fila de ocho acciones y menor altura.
   La geometría, los seis iconos originales y sus funciones se mantienen. */
#cad3dLab>.cad3dGiroPalette{
 width:min(432px,calc(100% - 16px));
 min-width:min(525px,calc(100% - 22px))!important;
 max-width:min(820px,calc(100% - 22px))!important;
 height:165px;min-height:48px;
 padding:0 9px 6px!important;
 border-radius:9px!important;border-width:1px!important;
 overflow:auto!important;
}
#cad3dLab .cad3dGiroHead{
 min-height:35px!important;padding:7px 6px 2px!important;
 gap:4px!important;
}
#cad3dLab .cad3dGiroHead strong{
 font:bold 14px/1.2 Arial,Helvetica,sans-serif!important;
 letter-spacing:0!important;
}
#cad3dLab .cad3dGiroHeadControls button{
 width:22px!important;height:22px!important;
 font-size:15px!important;border-radius:4px!important;
}
#cad3dLab .cad3dGiroChoices{
 grid-template-columns:repeat(8,minmax(0,1fr))!important;
 gap:3px!important;padding:3px 0 1px!important;
 overflow-x:auto;
}
#cad3dLab .cad3dGiroChoice{
 gap:5px!important;
 padding:1px 0!important;
 font:700 11px/1.12 Arial,Helvetica,sans-serif!important;
 text-shadow:0 1px 2px #0008;
}
#cad3dLab .cad3dGiroChoice small{
 font:700 10px/1.05 Arial,Helvetica,sans-serif!important;
}
#cad3dLab .cad3dGiroDisk{
 width:57px!important;height:57px!important;
 border-width:2px!important;
 box-shadow:inset 0 0 0 2px #23343e,inset 0 0 0 4px #0c151c,
 0 2px 0 #030709,0 -1px 0 #becbd1,0 3px 6px #000b!important;
}
#cad3dLab .cad3dGiroDisk svg{
 width:37px!important;height:37px!important;
 stroke-width:2.7!important;
}
#cad3dLab .cad3dGiroChoice.cad3dGiroStep .cad3dGiroDisk{
 width:49px!important;height:49px!important;
}
#cad3dLab .cad3dGiroChoice.cad3dGiroStep .cad3dGiroDisk svg{
 width:29px!important;height:29px!important;
}
#cad3dLab .cad3dGiroChoice.cad3dGiroStep[data-held=true] .cad3dGiroDisk{
 border-color:#c0e1f3!important;background:#3c5262!important;
}
#cad3dLab .cad3dGiroZoomStrip{display:none!important}
#cad3dLab>.cad3dGiroPalette.cad3dGiroDocked{
 top:116px!important;right:8px!important;left:auto!important;
 max-width:min(820px,calc(100% - 22px))!important;
}
#cad3dLab>.cad3dGiroPalette.cad3dGiroCollapsed{
 width:min(330px,calc(100% - 22px))!important;
 min-width:min(270px,calc(100% - 22px))!important;
 height:39px!important;resize:none!important;
 overflow:hidden!important;padding-bottom:0!important;
}
#cad3dLab .cad3dGiroCollapsed .cad3dGiroChoices{display:none!important}
#cad3dLab .cad3dGiroLaunch[aria-expanded=true]{
 background:#34566d!important;border-color:#a2d5eb!important;
 color:#fff!important;
}
#cad3dLab .cad3dGiroLaunch[aria-expanded=false]{opacity:.85}
@media(max-width:790px){
 #cad3dLab .cad3dGiroChoices{
  grid-template-columns:repeat(8,72px)!important;
  overflow-x:auto!important;
 }
}
`;
css+=`
#cad3dLab.cad3dCompactMode .tools > button.btn.archLaunch{
 display:inline-flex!important;align-items:center!important;justify-content:center!important;
 flex:0 0 130px!important;width:130px!important;min-width:130px!important;max-width:130px!important;
 gap:5px!important;font-size:11px!important;line-height:1.1!important;padding:4px 6px!important;
 white-space:nowrap!important;
}
#cad3dLab.cad3dCompactMode .tools > button.btn.archLaunch > span{
 display:inline!important;font:700 10px/1.1 Arial,sans-serif!important;color:#f0f4f7!important;
}
#cad3dLab.cad3dCompactMode .tools > button.btn.archLaunch[aria-expanded=true]{
 background:#23495f!important;border-color:#88c4df!important;
}
`;
css+=`
#cad3dLab.cad3dCompactMode .tools > .block3DMenu > summary.btn{width:130px!important;min-width:130px!important;max-width:130px!important;gap:5px!important;font-size:11px!important;line-height:1.1!important;padding:4px 6px!important}
#cad3dLab.cad3dCompactMode .tools > .block3DMenu > summary.btn > span{display:inline!important;font:700 10px/1.1 Arial,sans-serif!important}
#cad3dLab.cad3dCompactMode .tools > .block3DMenu[open] > summary.btn{background:#23495f!important;border-color:#88c4df!important}
#cad3dLab.cad3dCompactMode .tools > button.btn.archLaunch{flex:0 0 36px!important;width:36px!important;min-width:36px!important;max-width:36px!important}
#cad3dLab.cad3dCompactMode .tools > button.btn.archLaunch > span{display:none!important}
#cad3dLab > .block3DPanel{position:absolute;top:55px;left:8px;width:min(560px,calc(100% - 16px));height:min(580px,calc(100% - 16px));min-width:min(280px,calc(100% - 16px));min-height:210px;max-width:calc(100% - 16px);max-height:calc(100% - 16px);resize:both;z-index:92;right:auto}
#cad3dLab > .block3DPanel[hidden]{display:none!important}
#cad3dLab .cad3dObjectTitle{display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:move;touch-action:none;flex:none}
#cad3dLab .cad3dObjectTitle strong{font-size:13px}
#cad3dLab .block3DPanel .cad3dBlockGrid{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}
#cad3dLab .block3DPanel .cad3dBlockPreview{height:125px;min-height:125px;background:#f1eee7}
#cad3dLab .block3DPanel .cad3dBlockFilters{flex-wrap:wrap;overflow-x:visible;max-height:120px;overflow-y:auto}
#cad3dLab .block3DPanel .cad3dBlockGrid{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}
#cad3dLab .block3DPanel .cad3dBlockPreview img{width:100%;height:100%;object-fit:contain}
#cad3dLab .block3DPanel .cad3dBlockTabs{grid-template-columns:repeat(2,minmax(0,1fr))}
#cad3dLab .side.sidebar.cad3dArchDockCandidate{
 background:rgba(74,134,166,.12)!important;
 box-shadow:inset 0 0 0 3px #90c7e5!important;
 transition:background .12s,box-shadow .12s;
}
#cad3dLab .side.sidebar>.archPalette.cad3dArchDocked{
 position:relative!important;z-index:auto!important;top:auto!important;left:auto!important;
 right:auto!important;bottom:auto!important;
 box-sizing:border-box!important;width:calc(100% - 8px)!important;max-width:calc(100% - 8px)!important;
 min-width:0!important;height:350px;min-height:210px;max-height:70vh!important;
 margin:4px!important;border-radius:9px!important;resize:vertical!important;
 overflow:hidden!important;flex:0 0 auto!important;box-shadow:0 2px 7px #0007!important;
}
#cad3dLab .side.sidebar>.archPalette.cad3dArchDocked .archTitle{
 padding:7px 8px!important;gap:4px!important;
}
#cad3dLab .side.sidebar>.archPalette.cad3dArchDocked .archTitle h2{
 font-size:11px!important;letter-spacing:.025em!important;
}
#cad3dLab .side.sidebar>.archPalette.cad3dArchDocked .archSizes{gap:3px!important}
#cad3dLab .side.sidebar>.archPalette.cad3dArchDocked .archTitle .btn{
 min-height:22px!important;padding:2px 4px!important;font-size:10px!important;
}
#cad3dLab .side.sidebar>.archPalette.cad3dArchDocked .archTools{
 padding:5px!important;gap:3px!important;
}
#cad3dLab .side.sidebar>.archPalette.cad3dArchDocked .catalogItems{
 padding:4px!important;gap:5px!important;
 grid-template-columns:repeat(auto-fill,minmax(min(100%,95px),1fr))!important;
}
#cad3dLab .side.sidebar>.archPalette.cad3dArchDocked .catalogItems svg{height:48px!important}
#cad3dLab .side.sidebar>.archPalette.cad3dArchDocked .archGrip{display:none!important}
#cad3dLab .archTitle [data-arch-dock]{
 font-size:10px!important;white-space:nowrap!important;
 border:1px solid var(--cad-ui-edge,#53616b)!important;
}
#cad3dLab .archTitle [data-arch-dock][aria-pressed=true]{
 background:var(--cad-ui-raised,#343b42)!important;border-color:#88bfd9!important;
}
`;
css+=`
/* CAD2D-sized navigation strip: eight original pictograms, one line, no caption row.
   The original SVG icons, actions, drag/anchor and hold-to-move remain unchanged. */
#cad3dLab>.cad3dGiroPalette{
 display:flex!important;flex-direction:row!important;align-items:center!important;
 gap:3px!important;
 box-sizing:border-box!important;
 width:min(432px,calc(100% - 16px));
 min-width:min(388px,calc(100% - 16px))!important;
 max-width:min(640px,calc(100% - 16px))!important;
 height:60px;min-height:58px!important;max-height:96px!important;
 padding:3px 7px!important;border-radius:24px!important;
 border:2px solid #717f87!important;overflow:hidden!important;
 background:linear-gradient(170deg,#252a30,#13171c)!important;
 resize:both!important;
}
#cad3dLab .cad3dGiroHead{
 flex:0 0 74px!important;width:74px!important;min-width:74px!important;
 min-height:38px!important;height:38px!important;
 padding:1px 1px!important;display:flex!important;align-items:center!important;
 justify-content:flex-start!important;gap:2px!important;border:0!important;
}
#cad3dLab .cad3dGiroHead::before{
 content:'⠿';display:inline-block;flex:0 0 13px;color:#abb5bb;
 font:700 18px/1 Arial,sans-serif;text-align:center;
}
#cad3dLab .cad3dGiroHead strong{display:none!important}
#cad3dLab .cad3dGiroHeadControls{
 display:flex!important;gap:1px!important;margin-left:0!important;
}
#cad3dLab .cad3dGiroHeadControls button{
 flex:0 0 17px!important;min-width:17px!important;width:17px!important;
 height:21px!important;min-height:21px!important;
 padding:0!important;border-radius:4px!important;
 font:14px/1 Arial,sans-serif!important;
}
#cad3dLab .cad3dGiroChoices{
 flex:1 1 auto!important;min-width:0!important;
 display:grid!important;grid-template-columns:repeat(8,minmax(0,1fr))!important;
 gap:2px!important;align-items:center!important;
 margin:0!important;padding:0!important;overflow:hidden!important;
}
#cad3dLab .cad3dGiroChoice{
 min-width:0!important;width:100%!important;height:42px!important;
 gap:0!important;margin:0!important;padding:0!important;
 display:flex!important;align-items:center!important;justify-content:center!important;
}
#cad3dLab .cad3dGiroChoice > span:not(.cad3dGiroDisk){display:none!important}
#cad3dLab .cad3dGiroDisk,
#cad3dLab .cad3dGiroChoice.cad3dGiroStep .cad3dGiroDisk{
 width:35px!important;height:35px!important;
 border:2px solid #6f8794!important;
 box-shadow:inset 0 0 0 2px #23343e,inset 0 0 0 3px #0c151c,
 0 1px 0 #030709,0 -1px 0 #becbd1,0 2px 4px #0009!important;
}
#cad3dLab .cad3dGiroDisk svg,
#cad3dLab .cad3dGiroChoice.cad3dGiroStep .cad3dGiroDisk svg{
 width:23px!important;height:23px!important;
}
#cad3dLab .cad3dGiroChoice.cad3dGiroStep[data-held=true] .cad3dGiroDisk{
 border-color:#c0e1f3!important;background:#3c5262!important;
}
#cad3dLab>.cad3dGiroPalette.cad3dGiroCollapsed{
 width:min(86px,calc(100% - 16px))!important;
 min-width:min(86px,calc(100% - 16px))!important;
 max-width:min(86px,calc(100% - 16px))!important;
 height:46px!important;min-height:46px!important;max-height:46px!important;
 resize:none!important;padding:2px 4px!important;
}
#cad3dLab>.cad3dGiroPalette.cad3dGiroCollapsed .cad3dGiroChoices{display:none!important}
#cad3dLab>.cad3dGiroPalette.cad3dGiroDocked{
 max-width:min(640px,calc(100% - 16px))!important;
}
`;
css+=`
/* Copied from cad-quickbar.js (CAD2D): same oval bar, 34px ghost buttons,
   21px thin outline icons, separator, graphite palette and hover behavior. */
#cad3dLab>.cad3dGiroPalette{
 display:flex!important;align-items:center!important;flex-direction:row!important;
 gap:2px!important;padding:5px 8px 5px 4px!important;
 width:min(392px,calc(100% - 16px));
 min-width:min(376px,calc(100% - 16px))!important;
 max-width:min(640px,calc(100% - 16px))!important;
 height:46px;min-height:46px!important;max-height:78px!important;
 border-radius:999px!important;background:#202326!important;
 border:1.5px solid #7c838a!important;
 box-shadow:0 8px 22px #0008!important;
 box-sizing:border-box!important;resize:both!important;
 overflow:hidden!important;user-select:none;touch-action:auto;
}
#cad3dLab .cad3dGiroHead{
 flex:0 0 66px!important;width:66px!important;min-width:66px!important;
 padding:0!important;margin:0!important;min-height:34px!important;height:34px!important;
 border:0!important;background:transparent!important;
 align-items:center!important;gap:2px!important;
}
#cad3dLab .cad3dGiroHead::before{
 content:'⠿'!important;
 flex:0 0 22px!important;
 width:22px!important;color:#c9d0d6!important;
 font:15px/34px Arial,sans-serif!important;
 text-align:center!important;letter-spacing:-2px!important;
}
#cad3dLab .cad3dGiroHeadControls{
 display:flex!important;align-items:center!important;gap:0!important;margin-left:0!important;
}
#cad3dLab .cad3dGiroHeadControls button{
 flex:0 0 15px!important;min-width:15px!important;width:15px!important;
 min-height:24px!important;height:24px!important;padding:0!important;
 display:grid!important;place-items:center!important;
 background:transparent!important;border:0!important;box-shadow:none!important;
 color:#c9d0d6!important;font:14px/1 Arial,sans-serif!important;
 cursor:pointer!important;
}
#cad3dLab .cad3dGiroHeadControls button:hover{background:#3a4046!important;color:#f2f5f7!important}
#cad3dLab .cad3dGiroChoices{
 flex:1 1 auto!important;min-width:0!important;display:flex!important;
 flex-wrap:nowrap!important;align-items:center!important;justify-content:space-around!important;
 gap:2px!important;margin:0!important;padding:0!important;overflow:hidden!important;
}
#cad3dLab .cad3dGiroChoice{
 flex:0 0 34px!important;min-width:34px!important;max-width:34px!important;
 width:34px!important;min-height:34px!important;height:34px!important;
 display:grid!important;place-items:center!important;
 margin:0!important;padding:0!important;gap:0!important;
 border:0!important;border-radius:50%!important;
 background:transparent!important;box-shadow:none!important;
 color:#f2f5f7!important;cursor:pointer!important;
}
#cad3dLab .cad3dGiroChoice:hover,
#cad3dLab .cad3dGiroChoice[aria-pressed=true]{background:#3a4046!important}
#cad3dLab .cad3dGiroChoice:focus-visible,
#cad3dLab .cad3dGiroHeadControls button:focus-visible{outline:2px solid #9adff3!important}
#cad3dLab .cad3dGiroChoice .cad3dGiroDisk,
#cad3dLab .cad3dGiroChoice.cad3dGiroStep .cad3dGiroDisk,
#cad3dLab .cad3dGiroChoice:hover .cad3dGiroDisk,
#cad3dLab .cad3dGiroChoice[aria-pressed=true] .cad3dGiroDisk{
 width:34px!important;height:34px!important;
 border:0!important;border-radius:50%!important;
 background:transparent!important;box-shadow:none!important;
 display:grid!important;place-items:center!important;
}
#cad3dLab .cad3dGiroChoice .cad3dGiroDisk svg,
#cad3dLab .cad3dGiroChoice.cad3dGiroStep .cad3dGiroDisk svg{
 width:21px!important;height:21px!important;
 fill:none!important;stroke:currentColor!important;stroke-width:1.8!important;
 stroke-linecap:round!important;stroke-linejoin:round!important;
 filter:none!important;
}
#cad3dLab .cad3dGiroSep{
 flex:0 0 1px!important;width:1px!important;height:22px!important;
 background:#4e555c!important;margin:0 4px!important;align-self:center!important;
}
#cad3dLab>.cad3dGiroPalette.cad3dGiroCollapsed{
 width:76px!important;min-width:76px!important;max-width:76px!important;
 height:46px!important;min-height:46px!important;max-height:46px!important;
 resize:none!important;
}
#cad3dLab>.cad3dGiroPalette.cad3dGiroDocked{
 max-width:min(640px,calc(100% - 16px))!important;
}
.app.bl-light #cad3dLab>.cad3dGiroPalette{
 background:#ffffff!important;border-color:#9aa6ae!important;
}
.app.bl-light #cad3dLab .cad3dGiroChoice,
.app.bl-light #cad3dLab .cad3dGiroHeadControls button{color:#18232b!important}
.app.bl-light #cad3dLab .cad3dGiroChoice:hover,
.app.bl-light #cad3dLab .cad3dGiroHeadControls button:hover{background:#e6edf2!important}
`;
css+=`
/* Sun / Entorno uses the SAME Layers sidebar docking surface as Parametric Gallery. */
#cad3dLab .side.sidebar>.sunPanel.cad3dSunDocked{
 position:relative!important;top:auto!important;left:auto!important;right:auto!important;
 bottom:auto!important;z-index:auto!important;
 box-sizing:border-box!important;display:grid!important;flex:0 0 auto!important;
 width:calc(100% - 8px)!important;min-width:0!important;max-width:calc(100% - 8px)!important;
 height:360px;min-height:180px;max-height:min(70vh,630px)!important;
 margin:4px!important;padding:8px!important;gap:7px!important;
 resize:vertical!important;overflow:auto!important;
 border-radius:9px!important;box-shadow:0 2px 7px #0007!important;
}
#cad3dLab .side.sidebar>.sunPanel.cad3dSunDocked>.sunFloatingHeader{
 display:flex!important;align-items:center!important;
 margin:-8px -8px 0!important;padding:7px 8px!important;gap:4px!important;
 min-width:0!important;flex-wrap:wrap!important;
 border-radius:8px 8px 0 0!important;
}
#cad3dLab .side.sidebar>.sunPanel.cad3dSunDocked>.sunFloatingHeader strong{
 font-size:11px!important;line-height:1.3!important;white-space:nowrap!important;
}
#cad3dLab .sunFloatingHeader .sunDockButton{
 display:inline-flex;align-items:center;justify-content:center;
 flex:0 0 auto;min-width:25px;min-height:23px;
 margin-left:auto;padding:2px 5px;
 background:var(--cad-ui-raised,#252b31);color:var(--cad-ui-text,#e4edf3);
 border:1px solid var(--cad-ui-edge,#53616b);border-radius:5px;
 cursor:pointer;font:11px/1 Arial,sans-serif;
}
#cad3dLab .sunFloatingHeader .sunDockButton[aria-pressed=true]{
 border-color:#88bfd9;background:#344a55;
}
#cad3dLab .side.sidebar>.sunPanel.cad3dSunDocked .sunPresetRow{
 display:flex!important;flex-wrap:wrap!important;gap:4px!important;
}
#cad3dLab .side.sidebar>.sunPanel.cad3dSunDocked .sunPresetRow button{
 min-width:56px!important;flex:1 1 58px!important;padding:5px 2px!important;
}
#cad3dLab .side.sidebar>.sunPanel.cad3dSunDocked input[type=range]{
 width:100%!important;min-width:0!important;
}
`;
css+=`
/* CAD2D QuickBar parity v3: compact floating strip, not a floating dialog.
   Exactly eight 28-30px action targets with 19px monochrome SVGs. */
#cad3dLab>.cad3dGiroPalette{
 box-sizing:border-box!important;display:flex!important;flex-direction:row!important;align-items:center!important;
 gap:2px!important;padding:3px 5px!important;
 width:min(334px,calc(100% - 16px));
 min-width:min(318px,calc(100% - 16px))!important;
 max-width:min(560px,calc(100% - 16px))!important;
 height:42px;min-height:42px!important;max-height:54px!important;
 border-radius:999px!important;border:1.5px solid #7c838a!important;
 background:#202326!important;box-shadow:0 8px 22px #0008!important;
 overflow:hidden!important;resize:both!important;
}
#cad3dLab .cad3dGiroHead{
 flex:0 0 58px!important;width:58px!important;min-width:58px!important;
 height:31px!important;min-height:31px!important;
 gap:0!important;padding:0!important;margin:0!important;
 background:transparent!important;border:none!important;
}
#cad3dLab .cad3dGiroHead::before{
 flex:0 0 16px!important;width:16px!important;
 color:#c9d0d6!important;font:14px/31px Arial,sans-serif!important;
}
#cad3dLab .cad3dGiroHeadControls{gap:0!important}
#cad3dLab .cad3dGiroHeadControls button{
 flex:0 0 14px!important;min-width:14px!important;width:14px!important;
 height:20px!important;min-height:20px!important;font:12px/1 Arial,sans-serif!important;
 border:0!important;padding:0!important;
}
#cad3dLab .cad3dGiroChoices{
 flex:1 1 auto!important;min-width:0!important;display:flex!important;
 justify-content:space-between!important;gap:0!important;
 padding:0!important;margin:0!important;overflow:hidden!important;
}
#cad3dLab .cad3dGiroChoice{
 flex:0 0 29px!important;width:29px!important;min-width:29px!important;
 max-width:29px!important;height:30px!important;min-height:30px!important;
 padding:0!important;display:grid!important;place-items:center!important;
 border-radius:50%!important;background:transparent!important;
}
#cad3dLab .cad3dGiroChoice .cad3dGiroDisk,
#cad3dLab .cad3dGiroChoice.cad3dGiroStep .cad3dGiroDisk{
 width:29px!important;height:29px!important;min-width:29px!important;min-height:29px!important;
 border:0!important;border-radius:50%!important;background:transparent!important;
 box-shadow:none!important;
}
#cad3dLab .cad3dGiroChoice .cad3dGiroDisk svg,
#cad3dLab .cad3dGiroChoice.cad3dGiroStep .cad3dGiroDisk svg{
 width:19px!important;height:19px!important;stroke-width:1.8!important;
 stroke:currentColor!important;fill:none!important;filter:none!important;
}
#cad3dLab .cad3dGiroSep{
 flex:0 0 1px!important;width:1px!important;
 height:20px!important;margin:0 3px!important;background:#4e555c!important;
}
#cad3dLab>.cad3dGiroPalette.cad3dGiroCollapsed{
 width:68px!important;min-width:68px!important;max-width:68px!important;
 height:42px!important;min-height:42px!important;max-height:42px!important;
 padding:3px!important;resize:none!important;
}
#cad3dLab>.cad3dGiroPalette.cad3dGiroDocked{
 max-width:min(560px,calc(100% - 16px))!important;
}
`;
css+=`
#cad3dLab .side.sidebar>.sunPanel.cad3dSunDocked[hidden]{
 display:none!important;
}
#cad3dLab .side.sidebar>.sunPanel.cad3dSunDocked .sunFloatingHeader,
#cad3dLab .side.sidebar>.sunPanel.cad3dSunDocked .sunFloatingHeader strong{
 color:var(--cad-ui-text,#e8eef3)!important;
}
`;
/* Light mode overrides are applied after the native 3D toolbar styles. */
css+=`
body:has(.app.bl-light) #cad3dLab#cad3dLab {
 --cad-ui-base:#d5dbe0;--cad-ui-raised:#c0c9d1;--cad-ui-toolbar:#cbd2d8;--cad-ui-text:#202c35;--cad-ui-muted:#40515e;--cad-ui-edge:#aeb8c1;--cad-ui-input:#e0e4e7;
}
body:has(.app.bl-light) #cad3dLab#cad3dLab :is(.head,.cad3dDockZone,.cad3dBasicBars,.cad3dNavToolbar,.cad3dStyleToolbar,.cad3dQuickViews,.camera3DBar,.cad3dModelTools,.cad3dProfileTools,.tools,.cad3dBar,.cad3dDockFloating) {
 background:#cbd2d8!important;background-image:none!important;color:#202c35!important;border-color:#aeb8c1!important;
}
body:has(.app.bl-light) #cad3dLab#cad3dLab .cad3dDockZone>.cad3dDockBar {background:transparent!important;border-right-color:#aeb8c1!important}
body:has(.app.bl-light) #cad3dLab#cad3dLab :is(.cad3dQuickTool,.cad3dToolbarGrip,.cad3dDockBar .btn,.camera3DBar .btn) {
 background:#dce1e5!important;color:#202c35!important;border-color:#aeb8c1!important;
}
body:has(.app.bl-light) #cad3dLab#cad3dLab :is(.cad3dQuickTool,.cad3dDockBar .btn):is(.armed,.active,[aria-pressed=true],[aria-expanded=true]) {background:#bfd4e7!important;color:#174c79!important;border-color:#739dc0!important}
body:has(.app.bl-light) #cad3dLab#cad3dLab :is(.cad3dDockZone,.camera3DBar,.cad3dModelTools) :is(strong,label) {color:#40515e!important}
body:has(.app.bl-light) #cad3dLab#cad3dLab :is(.cad3dExtrudeHeight,.camera3DList) {background:#e0e4e7!important;color:#202c35!important;border-color:#aeb8c1!important}
body:has(.app.bl-light) #cad3dLab#cad3dLab .archLaunch span {color:#202c35!important}
body:has(.app.bl-light) #cad3dLab#cad3dLab .archLaunch svg [stroke="#e9f2f7"] {stroke:#263b49!important}
body:has(.app.bl-light) #cad3dLab#cad3dLab .archLaunch svg [fill="#e9f2f7"] {fill:#263b49!important}
`;
/* Materials editor stays inside the palette at every width; vertical scrolling only. */
css+=`
#cad3dLab .cad3dMaterialsPanel {overflow-x:hidden!important;overflow-y:auto!important;}
#cad3dLab .cad3dMaterialsPanel :is(.cad3dMaterialEditor,.cad3dMaterialEditorBody,.cad3dMaterialLivePreview,.cad3dMaterialsGrid,.cad3dMaterialCard,.cad3dMaterialCategory,.cad3dMaterialsControls) {min-width:0!important;max-width:100%!important;box-sizing:border-box!important;}
#cad3dLab .cad3dMaterialEditor {width:100%;overflow-wrap:anywhere;}
#cad3dLab .cad3dMaterialEditorBody {grid-template-columns:minmax(0,1fr)!important;}
#cad3dLab .cad3dMaterialEditorBody>* {min-width:0;max-width:100%;}
#cad3dLab .cad3dMaterialLivePreview {width:100%!important;height:77px!important;object-fit:cover;}
#cad3dLab .cad3dMaterialEditorBody label {flex-wrap:wrap!important;gap:5px!important;min-width:0;}
#cad3dLab .cad3dMaterialEditorBody input[type=text] {flex:1 1 90px!important;width:0;min-width:0!important;max-width:100%!important;}
#cad3dLab .cad3dMaterialEditorBody input[type=range] {flex:1 1 65px!important;width:0;min-width:0!important;max-width:100%!important;}
#cad3dLab .cad3dMaterialEditorBody output {flex:0 0 auto;width:auto;white-space:nowrap;}
#cad3dLab .cad3dMaterialEditorBody button {white-space:normal!important;overflow-wrap:anywhere;}
#cad3dLab .cad3dMaterialsGrid {grid-template-columns:repeat(2,minmax(0,1fr))!important;}
#cad3dLab .cad3dMaterialCard canvas {min-width:0!important;max-width:100%!important;width:100%!important;}
`;
/* Keep the docked material title and its detach/close actions accessible. */
css+=`
#cad3dLab .body {min-height:0;}
#cad3dLab .side.sidebar {min-height:0;overflow-y:auto;overflow-x:hidden;}
#cad3dLab .side.sidebar>.cad3dMaterialsPanel.cad3dMaterialsDocked {
 height:min(410px,calc(100% - 8px))!important;min-height:min(180px,calc(100% - 8px))!important;max-height:calc(100% - 8px)!important;
}
#cad3dLab .side.sidebar>.cad3dMaterialsPanel.cad3dMaterialsDocked>.cad3dMaterialsHeader {
 position:sticky!important;top:-8px!important;z-index:3!important;display:grid!important;grid-template-columns:minmax(0,1fr) auto auto!important;gap:4px!important;align-items:center!important;
}
#cad3dLab .side.sidebar>.cad3dMaterialsPanel.cad3dMaterialsDocked>.cad3dMaterialsHeader strong {min-width:0!important;white-space:normal!important;overflow-wrap:anywhere!important;line-height:1.25;}
#cad3dLab .side.sidebar>.cad3dMaterialsPanel.cad3dMaterialsDocked>.cad3dMaterialsHeader button {margin:0!important;min-width:24px!important;flex:none!important;padding:2px 4px!important;}
#cad3dLab .head {flex-shrink:0;touch-action:none;}
`;
/* CAD3D inline material color selector; no browser-native popover. */
css+=`
#cad3dLab .cad3dMaterialColorField {display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center;min-width:0;}
#cad3dLab .cad3dMaterialColorField [data-mat-color-toggle] {display:flex;align-items:center;gap:6px;min-height:29px;padding:4px 6px;background:var(--cad-ui-raised);color:var(--cad-ui-text);border-color:var(--cad-ui-edge);font-size:11px;}
#cad3dLab .cad3dMaterialColorField [data-mat-color-swatch] {display:inline-block;width:26px;height:18px;border:1px solid #8995a0;border-radius:3px;}
#cad3dLab .cad3dMaterialColorPicker {grid-column:1/-1;min-width:0;display:grid;gap:7px;padding:7px;border:1px solid var(--cad-ui-edge);border-radius:6px;background:var(--cad-ui-base);color:var(--cad-ui-text);}
#cad3dLab .cad3dMaterialColorPicker[hidden] {display:none!important;}
#cad3dLab .cad3dMaterialActions {position:sticky;bottom:0;z-index:2;display:grid;gap:5px;padding:6px 0;background:var(--cad-ui-base,#1e3443);}
#cad3dLab .cad3dMaterialActions [data-mat-create] {width:100%;min-height:36px!important;background:#226b58!important;color:#fff!important;border:1px solid #78b9a6!important;font-weight:700!important;}
#cad3dLab .cad3dMaterialActions [data-mat-save][hidden] {display:none!important;}
#cad3dLab .cad3dMaterialTile {display:grid;gap:4px;min-width:0;align-content:start;}
#cad3dLab .cad3dMaterialTile .cad3dMaterialCard {width:100%;box-sizing:border-box;}
#cad3dLab .cad3dMaterialTile [data-mat-edit] {width:100%;min-height:29px;border:1px solid #789db2;border-radius:5px;background:var(--cad-ui-raised,#263f50);color:var(--cad-ui-text,#eaf4fc);cursor:pointer;font-size:11px;font-weight:600;}
#cad3dLab .cad3dMaterialActions [data-mat-editor-status] {white-space:normal;width:100%;overflow-wrap:anywhere;}
#cad3dLab .cad3dMaterialColorPicker [data-mat-color-draft] {height:32px;border:1px solid #8995a0;border-radius:4px;}
#cad3dLab .cad3dMaterialColorPicker .cad3dRgbRow {display:grid!important;grid-template-columns:14px minmax(0,1fr) 40px;gap:5px;align-items:center;margin:0;}
#cad3dLab .cad3dMaterialColorPicker .cad3dRgbRow input {width:100%!important;max-width:100%!important;min-width:0!important;}
#cad3dLab .cad3dMaterialColorPicker .cad3dRgbRow output {width:auto;text-align:right;color:inherit;}
#cad3dLab .cad3dMaterialColorPicker .cad3dColorActions {display:flex;gap:6px;flex-wrap:wrap;}
#cad3dLab .cad3dMaterialColorPicker input[data-mat-hex] {width:100%!important;max-width:100%!important;min-width:0!important;}
`;

/* Dense top dock: fit complete tool groups in two rows on desktop, without clipping popovers.
   Side/bottom docks keep their previous dimensions and narrow windows may wrap naturally. */
css+=`
#cad3dLab.cad3dCompactMode .cad3dDockTop{gap:2px!important;padding:3px 5px!important;align-content:flex-start}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dDockBar{
 gap:2px!important;padding:2px 4px 2px 2px!important;min-height:34px!important;
}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dDockBar>.cad3dToolbarGrip{
 width:14px!important;min-width:14px!important;max-width:14px!important;flex:0 0 14px!important;
 height:28px!important;min-height:28px!important;max-height:28px!important;margin:0 1px 0 0!important
}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dDockBar>:is(button.btn,label.btn):not(.cad3dToolbarGrip),
#cad3dLab.cad3dCompactMode .cad3dDockTop>.tools>:is(.styleControl,.sunControl,.ioMenu,.viewSaveMenu)>:is(button.btn,summary.btn){
 width:30px!important;min-width:30px!important;max-width:30px!important;flex:0 0 30px!important;
 height:30px!important;min-height:30px!important;max-height:30px!important;padding:3px!important
}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dDockBar>:is(button.btn,label.btn)>svg,
#cad3dLab.cad3dCompactMode .cad3dDockTop>.tools>:is(.styleControl,.sunControl,.ioMenu,.viewSaveMenu,.block3DMenu)>:is(button.btn,summary.btn)>svg{
 width:19px!important;height:19px!important;max-width:19px!important;max-height:19px!important;flex:0 0 19px!important
}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dDockBar.tools :is(.styleControl,.sunControl){min-width:30px!important}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.tools .block3DMenu>summary.btn{
 width:96px!important;min-width:96px!important;max-width:96px!important;height:30px!important;min-height:30px!important;max-height:30px!important;padding:2px 4px!important;gap:3px!important
}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.tools .block3DMenu>summary.btn>span{font-size:9px!important}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dStyleToolbar>.cad3dQuickTool{
 width:32px!important;min-width:32px!important;max-width:32px!important;height:30px!important;min-height:30px!important;max-height:30px!important
}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dStyleToolbar .cad3dApprovedCubeSvg{
 width:25px!important;height:25px!important;min-width:25px!important;min-height:25px!important
}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dQuickViews>.cad3dQuickTool{
 min-width:30px!important;height:30px!important;min-height:30px!important;padding:0 4px!important;font-size:10px!important
}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dNavToolbar>.cad3dQuickTool{height:30px!important;min-height:30px!important}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dModelTools>label{margin:0 1px!important;gap:3px!important}
#cad3dLab.cad3dCompactMode .cad3dDockTop>.cad3dModelTools .cad3dExtrudeHeight{width:46px!important}
`;

var cssNode=document.createElement('style');cssNode.id='cad3dLabCSS';cssNode.textContent=css;document.head.appendChild(cssNode);
function escapeHtml(a){return String(a).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function finite(a,f){var n=Number(a);return Number.isFinite(n)?n:f;}
function clamp(a,min,max){return Math.max(min,Math.min(max,a));}
function text(s){if(root)root.querySelector('.cad3dStatus').textContent=s;}
function ico(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||icons.cube)+'</svg>';}
function tool(id,name,shape,title){
 var icon=id==='sketch'?'<img class="cad3dSketchPhoto" src="data:image/webp;base64,UklGRvAFAABXRUJQVlA4IOQFAABQGgCdASpIAEgAPlUijkSjoiGaOgcYOAVEswBA3Kc/ofOVrb+V4K4/ELL8171/zH+cB6Qv9z6VXU9bzHXrGNPbf9peYEtdxV6+H408YByf+df5vjR0u8zL/v+Yn6U/7H+M+AT+R/2f/kqSutnpL9+s9f/9edrl0X+zOv7lxO2eBw+lymjJu5sU8MBcxF8t+UZ+vk5s/9SOuK6HzL3VxCaaU1tcZLjEjpqxAaX3VeYuq2G+2JARxTqJX+v1BxNZA2qHXd+/3NrU3Q/xSBeAaMJ/tTXG08fnLk3QsYAA/v7NjHFYdUetSE6Ec/yrnwHjX4C97yIkIJcqnxzM/SAE2gWl5xt/OP/AOU5/iAzGoP/Med3ChghPrmekeF3ECvjnEMRo/Ah5PaGLti3NjwaX+La7SqSD/CfKVui2ig2lGuU6SVCwJ6W0FaVa9E9ibsTL1ChBOGLyDHpSWq1SGy2lHXkguluN2Toy2Nie/TIFmrtzNO2Af8xRuk6D01gWVpUFWGG1JFCXZODhPZRaEd5dnvukebKxp3uzkguu44oMCF+V9XV4S/QIYhjnKLeMiZFswHuQaAO6akLbg4DrfL443SLGpZqPpD/waJIdDFlhSpP42328ccqmnwagCHOcvcbTwXzXNs1Gv/HqqewwsWujJja8EUH9vpSle/f/9rdvhdu+MrvY8YfR+0hNcsMIoKabMdlqMC1lvEKOSN0H18K9Edpz1HhHZgnpxCp5nj3i9OXbQmWnJr+//p+5TXlP5/YX5/40RKj03/qxY8J9HEmw8m//H2hTMikvTNciUPHydd09S0S4IycYjXS37hEcwrbohKN3TSTKXJP+lFUMN86++iC8WNDYKhllTTHT6HWIht3p8Bb9v2fflVdmeh3i5Tvd/3q6w63/3FFDCrTPeZGEdkws6FG+tjf9Bj70UCKwG9tn/33xAJi4l02xXhnyX6J2ixI8bcmg1OpRFH8VtaSMqdD56jX8oE9QSOlyoxN1Ww1qEurFQ32sbH3FOw+mEC0d3m3QJbSKxwc42Mo/fmOFGbJAsXLKEV7oKErbfRQJaKDtlHQgyQppIrpUjKAtJntZbMintc2BRC3+TQ8/eCU8ZdC01hYPv+ZtOco/CO06WUykNnMkYn0JxkuTDADll1EIUweswlfBtZawde8e1WJz/8n7p/zoq8b6R34MSfnd6mMwRxhnd+P3TVDQvrFOrSembsqSEhQTuaphUfASE6ACsh+Qp+/kd7uGVg4Dfw71zcCymaWFzbajXRdL1OyCnPedJ93ai9I3MebBQeAt8Jxmo6F2XLFVnm0QhGrmB2wN3/GXJiAdUxN8oT/Y6+vtxBoSXurZ9LaHMDt3+XkLL3dKMKIivcjhzHs0EJ4QLsFM9Ewqv4NgP6LaLiElV1v4/jjWK5o9lXdXO5HexKYYOO4JkTf2crodyDOIC/zQ3dub/F/28cqoiGDgFRYdQp/76hA+O1ThVE2c72SK2J3G1CHvJVhzyqvLtcB7Y5ZTD4BOKqb7w3YL/JKh4LnB4BsrcSYgumFf/zvceTfsPYcq4m8JYcmn84nP9xYqN0ftSNZUb8VhzacCLkMFVYbbav1jsbOOaZN7OcU5m/CYv4XclAS0Hmb8lY7n5Wqv4RobwgtQXLOnIrUPBczx5sfNqB/AD3N6jTo4ggDFmT5tT/zTfs0sFeRude4CKKjmBOnlOEGR22uIBFLEVAB3DF7UrD0ZZ2e+x7x9qBXteLpxNw7ixUAdufM8XmOkb7a1fwE2qB7lFKyqrLzsFyn7RLt49nIHLikoBvdd5m08pzfbtPg6HFcXG7+rPNf4Z53/utd19h5GpAq2L9OMLo7iG42hiA2jh+RIXFldmbNb3JHSG+Er+F6aUAC7zfKrPnM+DuGUBG0DQ+gGGjD5EZW/+5mzopeqqzhlQLnmTabIi05ohnnbgZG7LKubv7+kBKo9B4SCtaZ9RQq6yVIOqZcdCYf3TXqOHpfqGbqO41ut5cVBbARcfUpTkMi42AAAAA==" alt="" aria-hidden="true">':ico(shape||id);
 return '<button type="button" class="btn'+(id==='sketch'?' sketchButton':'')+'" data-action="'+id+'" title="'+(title||name)+'" aria-label="'+name+'">'+icon+'<span>'+name+'</span></button>';
}

/* Independent, original architectural style definitions. No third-party assets. */
const ARCH_STYLES={
 wall:[
  {id:'exterior-20',name:'Exterior 20 cm',d:.20,h:2.80},
  {id:'partition-10',name:'Partition 10 cm',d:.10,h:2.70},
  {id:'masonry-30',name:'Masonry 30 cm',d:.30,h:3.00},
  {id:'light-15',name:'Light wall 15 cm',d:.15,h:2.60}
 ],
 door:[
  {id:'single-swing',name:'Single swing',w:.90,h:2.10,sill:0},
  {id:'double-swing',name:'Double swing',w:1.60,h:2.10,sill:0},
  {id:'sliding-door',name:'Sliding',w:1.80,h:2.10,sill:0},
  {id:'open-door',name:'Empty opening',w:1.00,h:2.10,sill:0},
  {id:'single-left-80',name:'Single hinged · 80 cm',w:.80,h:2.10,sill:0},
  {id:'single-right-100',name:'Single hinged · 100 cm',w:1.00,h:2.10,sill:0},
  {id:'interior-70',name:'Interior · 70 cm',w:.70,h:2.05,sill:0},
  {id:'double-wide',name:'Double hinged · 180 cm',w:1.80,h:2.20,sill:0},
  {id:'sliding-pocket',name:'Pocket sliding · 90 cm',w:.90,h:2.10,sill:0},
  {id:'sliding-double',name:'Double sliding · 240 cm',w:2.40,h:2.20,sill:0},
  {id:'pivot-door',name:'Pivot entrance · 120 cm',w:1.20,h:2.40,sill:0},
  {id:'french-door',name:'French glazed · 160 cm',w:1.60,h:2.20,sill:0},
  {id:'garage-door',name:'Garage sectional · 260 cm',w:2.60,h:2.40,sill:0},
  {id:'service-door',name:'Service · 80 cm',w:.80,h:2.00,sill:0},
  {id:'terrace-door',name:'Terrace sliding · 300 cm',w:3.00,h:2.40,sill:0},
  {id:'triple-sliding-door',name:'Triple sliding · 360 cm',w:3.60,h:2.40,sill:0},
  {id:'triple-fold-door',name:'Triple folding · 270 cm',w:2.70,h:2.20,sill:0},
  {id:'classic-panel-door',name:'Classic raised-panel door · 90 cm',w:.90,h:2.20,sill:0},
  {id:'neoclassical-double-door',name:'Neoclassical double glazed · 180 cm',w:1.80,h:2.40,sill:0},
  {id:'french-12-pane-door',name:'French door · 12-pane glazing',w:1.60,h:2.20,sill:0},
  {id:'victorian-glazed-door',name:'Victorian glazed entrance',w:1.10,h:2.30,sill:0},
  {id:'gothic-tracery-door',name:'Gothic tracery entrance',w:1.20,h:2.50,sill:0},
  {id:'colonial-six-pane-door',name:'Colonial six-panel entrance',w:.95,h:2.20,sill:0},
  {id:'modern-steel-glass-door',name:'Modern steel glazed door',w:1.10,h:2.30,sill:0},
  {id:'art-deco-door',name:'Art Deco geometric door',w:1.00,h:2.25,sill:0},
  {id:'barn-sliding-door',name:'Barn sliding door',w:1.10,h:2.20,sill:0},
  {id:'arched-style-entrance',name:'Arched-style entrance · decorative glazing',w:1.20,h:2.50,sill:0},
  {id:'four-sliding-glazed-door',name:'Corrediza vidriada 4 hojas / 4-panel sliding · 400 cm',w:4,h:2.40,sill:0},
  {id:'six-sliding-glazed-door',name:'Corrediza vidriada 6 hojas / 6-panel sliding · 600 cm',w:6,h:2.60,sill:0},
  {id:'single-glazed-door',name:'Puerta vidriada / glazed single · 100 cm',w:1,h:2.20,sill:0},
  {id:'double-glazed-door',name:'Doble vidriada / glazed double · 180 cm',w:1.80,h:2.30,sill:0},
  {id:'pivot-glazed-door',name:'Pivotante vidriada / glazed pivot · 140 cm',w:1.40,h:2.40,sill:0},
  {id:'four-fixed-glazed-door',name:'Paño fijo vidriado / fixed glazed screen · 400 cm',w:4,h:2.40,sill:0},
  {"id":"bl-carp-swing-oak-panel","name":"Roble · tablero clásico / oak panel","w":0.9,"h":2.1,"sill":0},
  {"id":"bl-carp-swing-walnut-panel","name":"Nogal · 3 tableros / walnut panel","w":0.95,"h":2.2,"sill":0},
  {"id":"bl-carp-swing-white-panel","name":"Laqueada blanca / white panel","w":0.8,"h":2.1,"sill":0},
  {"id":"bl-carp-swing-black-fluted","name":"Negra ranurada / black fluted","w":0.95,"h":2.25,"sill":0},
  {"id":"bl-carp-pivot-oak-fluted","name":"Pivotante roble ranurado / fluted pivot","w":1.3,"h":2.4,"sill":0},
  {"id":"bl-carp-pivot-black-glazed-grid","name":"Pivotante acero negro y vidrio / steel glass","w":1.4,"h":2.5,"sill":0},
  {"id":"bl-carp-double-walnut-panel","name":"Doble nogal / double walnut","w":1.7,"h":2.25,"sill":0},
  {"id":"bl-carp-double-white-glazed-grid","name":"Doble blanca vidriada / white glazed","w":1.6,"h":2.2,"sill":0},
  {"id":"bl-carp-sliding-oak-panel","name":"Corrediza roble / oak sliding","w":1.1,"h":2.2,"sill":0},
  {"id":"bl-carp-double-sliding-black-glazed-grid","name":"Corrediza negra vidriada / black sliding","w":2.4,"h":2.4,"sill":0},
  {"id":"bl-carp-four-sliding-bronze-glazed","name":"Corrediza bronce 4 hojas / bronze sliding","w":3.6,"h":2.4,"sill":0},
  {"id":"bl-carp-triple-fold-white-glazed","name":"Plegable blanca 3 hojas / folding glass","w":2.7,"h":2.3,"sill":0},
  {"id":"bl-carp2-swing-teak-slat","name":"Teca · listones horizontales / teak slats","w":1,"h":2.25,"sill":0},
  {"id":"bl-carp2-swing-white-shaker","name":"Blanca · bastidor Shaker / shaker","w":0.85,"h":2.1,"sill":0},
  {"id":"bl-carp2-swing-black-louver","name":"Negra · relieve de lamas / louver relief","w":0.9,"h":2.15,"sill":0},
  {"id":"bl-carp2-double-walnut-shaker","name":"Doble nogal · bastidor clásico / walnut shaker","w":1.8,"h":2.3,"sill":0},
  {"id":"bl-carp2-pivot-bronze-glazed-grid","name":"Pivotante bronce y vidrio reticulado / bronze pivot","w":1.5,"h":2.5,"sill":0},
  {"id":"bl-carp2-single-black-glazed-grid","name":"Acero negro y vidrio · retícula / black steel","w":0.95,"h":2.2,"sill":0},
  {"id":"bl-carp2-triple-sliding-white-glazed-grid","name":"Corrediza 3 hojas · blanca reticulada / white sliding","w":3,"h":2.4,"sill":0},
  {"id":"bl-carp2-double-sliding-teak-slat","name":"Corrediza doble teca · listones / teak sliding","w":2.2,"h":2.3,"sill":0},
 ],
 window:[
  {id:'fixed',name:'Fixed glazing',w:1.20,h:1.20,sill:.90},
  {id:'double-window',name:'Two-leaf',w:1.60,h:1.20,sill:.90},
  {id:'sliding-window',name:'Sliding',w:1.60,h:1.20,sill:.85},
  {id:'casement',name:'Casement',w:.90,h:1.30,sill:.90},
  {id:'fixed-narrow',name:'Fixed narrow · 60 cm',w:.60,h:1.40,sill:.80},
  {id:'fixed-wide',name:'Picture fixed · 240 cm',w:2.40,h:1.50,sill:.70},
  {id:'sliding-small',name:'Sliding · 120 cm',w:1.20,h:1.00,sill:1.00},
  {id:'sliding-large',name:'Sliding · 240 cm',w:2.40,h:1.50,sill:.70},
  {id:'double-casement',name:'Double casement · 140 cm',w:1.40,h:1.30,sill:.90},
  {id:'awning',name:'Awning · 100 cm',w:1.00,h:.80,sill:1.30},
  {id:'hopper',name:'Hopper · 80 cm',w:.80,h:.60,sill:1.50},
  {id:'clerestory',name:'Clerestory · 200 cm',w:2.00,h:.55,sill:2.05},
  {id:'floor-to-ceiling',name:'Full-height glazing · 180 cm',w:1.80,h:2.40,sill:0},
  {id:'corner-fixed',name:'Tall fixed · 100 cm',w:1.00,h:2.20,sill:.15},
  {id:'bathroom',name:'Bathroom · 60 cm',w:.60,h:.60,sill:1.70},
  {id:'ribbon-window',name:'Ribbon · 300 cm',w:3.00,h:.70,sill:1.40},
  {id:'triple-sliding-window',name:'Three-leaf sliding · 300 cm',w:3.00,h:1.40,sill:.85},
  {id:'triple-casement',name:'Three-leaf casement · 270 cm',w:2.70,h:1.40,sill:.85},
  {id:'tilt-turn-window',name:'Tilt and turn · 100 cm',w:1.00,h:1.30,sill:.90},
  {id:'georgian-six-pane',name:'Georgian · six-pane sash',w:1.10,h:1.50,sill:.75},
  {id:'georgian-twelve-pane',name:'Georgian · twelve-pane sash',w:1.20,h:1.70,sill:.72},
  {id:'neoclassical-french-window',name:'Neoclassical · French mullions',w:1.50,h:1.80,sill:.55},
  {id:'victorian-bay-style',name:'Victorian · subdivided glazing',w:1.80,h:1.60,sill:.75},
  {id:'gothic-lancet-tracery',name:'Gothic lancet · pointed tracery',w:1.00,h:2.10,sill:.45},
  {id:'gothic-twin-lancet',name:'Gothic twin lancet · tracery',w:1.80,h:2.20,sill:.40},
  {id:'gothic-rose-tracery',name:'Gothic rose-inspired glazing',w:1.80,h:1.80,sill:.75},
  {id:'renaissance-cross-window',name:'Renaissance · cross mullion',w:1.40,h:1.75,sill:.70},
  {id:'colonial-nine-pane',name:'Colonial · nine-pane glazing',w:1.20,h:1.40,sill:.85},
  {id:'tudor-leaded-diamond',name:'Tudor · diamond leaded glass',w:1.10,h:1.50,sill:.85},
  {id:'art-deco-geometric',name:'Art Deco · geometric glazing',w:1.30,h:1.60,sill:.85},
  {id:'industrial-steel-grid',name:'Industrial steel · 4 × 4 grid',w:2.00,h:1.70,sill:.65},
  {id:'japanese-shoji-grid',name:'Japanese grid · 4 × 5',w:1.80,h:1.70,sill:.50},
  {id:'modern-ribbon-grid',name:'Contemporary horizontal mullions',w:2.60,h:.90,sill:1.15},
  {id:'mediterranean-arched-style',name:'Mediterranean · decorative arch tracery',w:1.20,h:1.65,sill:.85},
  {id:'four-sliding-window',name:'Corrediza 4 hojas / 4-panel sliding · 320 cm',w:3.20,h:1.50,sill:.90},
  {id:'six-sliding-window',name:'Corrediza 6 hojas / 6-panel sliding · 480 cm',w:4.80,h:1.60,sill:.80},
  {id:'four-fixed-window',name:'Paño fijo 4 módulos / 4-panel fixed · 400 cm',w:4,h:2.40,sill:0},
  {id:'six-fixed-window',name:'Paño fijo 6 módulos / 6-panel fixed · 600 cm',w:6,h:2.60,sill:0},
  {id:'double-awning-window',name:'Proyectante doble / double awning · 160 cm',w:1.60,h:.75,sill:1.40},
  {id:'double-tilt-turn-window',name:'Oscilobatiente doble / double tilt-turn · 160 cm',w:1.60,h:1.40,sill:.85},
  {"id":"bl-carp-fixed-black-grid","name":"Fija acero negro / black grid","w":1.2,"h":1.5,"sill":0.8},
  {"id":"bl-carp-fixed-oak-grid","name":"Fija roble reticulada / oak grid","w":1.4,"h":1.5,"sill":0.75},
  {"id":"bl-carp-fixed-bronze","name":"Fija bronce panorámica / bronze picture","w":2.8,"h":1.6,"sill":0.65},
  {"id":"bl-carp-casement-white","name":"Abatible blanca / white casement","w":0.8,"h":1.2,"sill":0.95},
  {"id":"bl-carp-double-casement-oak-grid","name":"Doble abatible roble / oak casement","w":1.5,"h":1.4,"sill":0.85},
  {"id":"bl-carp-triple-casement-black-grid","name":"Triple acero negro / black casement","w":2.4,"h":1.5,"sill":0.8},
  {"id":"bl-carp-sliding-bronze","name":"Corrediza bronce / bronze sliding","w":1.8,"h":1.3,"sill":0.9},
  {"id":"bl-carp-double-sliding-white","name":"Corrediza blanca 2 hojas / white sliding","w":2,"h":1.4,"sill":0.85},
  {"id":"bl-carp-four-sliding-black-grid","name":"Corrediza negra 4 hojas / black sliding","w":3.2,"h":1.5,"sill":0.8},
  {"id":"bl-carp-double-awning-black","name":"Doble proyectante negra / black awning","w":1.6,"h":0.7,"sill":1.5},
  {"id":"bl-carp-hopper-white","name":"Banderola blanca / white hopper","w":0.75,"h":0.5,"sill":1.8},
  {"id":"bl-carp-double-tilt-turn-bronze","name":"Oscilobatiente doble bronce / bronze tilt-turn","w":1.6,"h":1.4,"sill":0.85},
  {"id":"bl-curved-round-fixed-black","name":"Circular fija · acero negro Ø 80 cm","w":0.8,"h":0.8,"sill":1.4},
  {"id":"bl-curved-round-fixed-white","name":"Circular fija · blanca Ø 120 cm","w":1.2,"h":1.2,"sill":1.1},
  {"id":"bl-curved-round-fixed-bronze","name":"Circular fija · bronce Ø 150 cm","w":1.5,"h":1.5,"sill":0.85},
  {"id":"bl-curved-oval-fixed-black","name":"Oval horizontal · acero negro 160 × 90","w":1.6,"h":0.9,"sill":1.2},
  {"id":"bl-curved-oval-fixed-white","name":"Oval vertical · blanca 85 × 150","w":0.85,"h":1.5,"sill":0.8},
  {"id":"bl-curved-oval-fixed-bronze","name":"Oval horizontal · bronce 200 × 110","w":2,"h":1.1,"sill":1},
 ],
 slab:[
  {id:'floor-20',name:'Concrete 20 cm',h:.20,pitch:0,slabKind:'floor'},
  {id:'thin-12',name:'Thin 12 cm',h:.12,pitch:0,slabKind:'floor'},
  {id:'roof-flat',name:'Flat roof',h:.18,pitch:0,slabKind:'roof'},
  {id:'roof-pitch',name:'Pitched roof',h:.18,pitch:12,slabKind:'roof'}
 ],
 stair:[
  {id:'stair-concrete',name:'Escalera recta · hormigón',w:4.16,d:1.1,h:2.80,stepCount:16,rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-wood',name:'Escalera recta · madera',w:3.78,d:.95,h:2.70,stepCount:15,rails:'left',railStyle:'wood',railHeight:.90},
  {id:'stair-wide',name:'Escalera ancha · acceso',w:4.50,d:1.60,h:3.00,stepCount:17,rails:'both',railStyle:'glass',railHeight:1.00},
  {id:'stair-l',name:'Escalera en L · descanso',w:4.16,d:1.10,h:2.80,stepCount:16,stairLayout:'l',stairBuild:'waist',rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-u',name:'Escalera en U · descanso',w:4.16,d:1.10,h:2.80,stepCount:16,stairLayout:'u',stairBuild:'waist',landingDepth:1.10,stairGap:.12,rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-t',name:'Escalera imperial en T · bifurcada',w:5.10,d:1.50,h:3.00,stepCount:18,stairLayout:'t',stairBuild:'waist',rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-landing',name:'Escalera recta · descanso intermedio',w:4.16,d:1.10,h:2.80,stepCount:16,stairLayout:'landing',stairBuild:'waist',landingDepth:1.20,rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-spiral',name:'Escalera caracol · eje central',w:4.16,d:.90,h:2.80,stepCount:16,stairLayout:'spiral',stairBuild:'open',innerRadius:.10,turnAngle:360,rails:'left',railStyle:'metal',railHeight:.95},
  {id:'stair-curved',name:'Escalera curva · 90°',w:4.16,d:1.10,h:2.80,stepCount:16,stairLayout:'curved',stairBuild:'open',innerRadius:1.20,turnAngle:90,rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-semicircle',name:'Escalera semicircular · 180°',w:4.16,d:1.10,h:2.80,stepCount:16,stairLayout:'curved',stairBuild:'open',innerRadius:.85,turnAngle:180,rails:'both',railStyle:'metal',railHeight:.95},
  {id:'stair-open-steel',name:'Escalera abierta · doble zanca',w:4.2,d:1.05,h:2.85,stepCount:16,stairBuild:'open',rails:'both',railStyle:'cable',railHeight:1},
  {id:'stair-waist-glass',name:'Escalera de losa inclinada · vidrio',w:4.5,d:1.2,h:3,stepCount:17,stairBuild:'waist',rails:'both',railStyle:'glass',railHeight:1},
  {id:'stair-wood-open',name:'Escalera madera · huellas abiertas',w:4,d:1,h:2.7,stepCount:15,stairBuild:'open',rails:'both',railStyle:'picket',railHeight:.95},
  {id:'stair-spiral-clockwise',name:'Escalera caracol · giro horario',w:4.2,d:.95,h:2.8,stepCount:16,stairLayout:'spiral',stairBuild:'open',innerRadius:.15,turnAngle:360,clockwise:true,rails:'left',railStyle:'picket',railHeight:.95}
 ],
 railing:[
  {id:'rail-metal',name:'Baranda metálica recta',w:3,d:.06,h:1.00,railStyle:'metal',postSpacing:1,railRise:0},
  {id:'rail-wood',name:'Pasamanos de madera',w:3,d:.07,h:.95,railStyle:'wood',postSpacing:.9,railRise:0},
  {id:'rail-glass',name:'Baranda con vidrio',w:3,d:.07,h:1.05,railStyle:'glass',postSpacing:1.20,railRise:0},
  {id:'rail-cable',name:'Baranda · cables horizontales',w:3,d:.05,h:1.05,railStyle:'cable',postSpacing:1.2,railRise:0},
  {id:'rail-picket',name:'Baranda · barrotes verticales',w:3,d:.06,h:1.05,railStyle:'picket',postSpacing:1.1,railRise:0},
  {id:'rail-slope',name:'Baranda inclinada · escalera',w:3,d:.06,h:1,railStyle:'metal',postSpacing:.9,railRise:1.8},
  {id:'rail-glass-slope',name:'Baranda de vidrio · inclinada',w:3,d:.07,h:1.05,railStyle:'glass',postSpacing:1,railRise:1.5}
 ],
 opening:[
  {id:'wall-opening',name:'Standard doorway · 90 × 210 cm',host:'wall',w:.90,h:2.10,sill:0},
  {id:'wide-opening',name:'Wide passage · 180 × 210 cm',host:'wall',w:1.80,h:2.10,sill:0},
  {id:'double-passage',name:'Double-width passage · 240 × 220 cm',host:'wall',w:2.40,h:2.20,sill:0},
  {id:'full-height-opening',name:'Full-height passage · 120 × 240 cm',host:'wall',w:1.20,h:2.40,sill:0},
  {id:'window-void',name:'Window void · 120 × 120 cm',host:'wall',w:1.20,h:1.20,sill:.90},
  {id:'panoramic-void',name:'Panoramic void · 240 × 150 cm',host:'wall',w:2.40,h:1.50,sill:.70},
  {id:'ventilation-void',name:'High ventilation void · 60 × 40 cm',host:'wall',w:.60,h:.40,sill:2.00},
  {id:'slab-opening',name:'Slab opening · 100 × 100 cm',host:'slab',w:1,d:1},
  {id:'stairwell-opening',name:'Stairwell · 200 × 400 cm',host:'slab',w:2,d:4},
  {id:'service-shaft',name:'Service shaft · 60 × 60 cm',host:'slab',w:.60,d:.60},
  {id:'neoclassical-passage',name:'Neoclassical passage · 180 × 250 cm',host:'wall',w:1.80,h:2.50,sill:0},
  {id:'gothic-passage',name:'Gothic-style passage · 140 × 270 cm',host:'wall',w:1.40,h:2.70,sill:0},
  {id:'arcade-bay',name:'Arcade bay · 240 × 280 cm',host:'wall',w:2.40,h:2.80,sill:0},
  {id:'circular-style-void',name:'Round-style opening · rectangular host void',host:'wall',w:1.20,h:1.20,sill:1.00}
 ]
};

/* Independent parametric leaf specification; dimensions and void remain hosted by a wall.
   Original implementation; no third-party source code. */
function cad3DOpeningDefaults(kind,styleId){
 var id=String(styleId||'').toLowerCase(),triple=/triple|three|3-leaf/.test(id),
  double=/double|two-leaf|french|terrace/.test(id),leaves=/six|6-leaf/.test(id)&&!/pane/.test(id)?6:/four|4-leaf/.test(id)?4:triple?3:double?2:1;
 if(kind==='door'){
  return {operation:/fixed/.test(id)?'fixed':/garage/.test(id)?'sectional':/sliding|pocket/.test(id)?'sliding':
   /fold/.test(id)?'folding':/pivot/.test(id)?'pivot':'hinged',
   leaves:leaves,hinge:/right/.test(id)?'right':'left',swing:'in',openAngle:0,openPercent:0};
 }
 return {operation:/sliding/.test(id)?'sliding':/awning/.test(id)?'awning':
  /hopper/.test(id)?'hopper':/tilt-turn/.test(id)?'tilt-turn':
  /casement|two-leaf|double-window/.test(id)?'casement':'fixed',
  leaves:leaves,hinge:'left',swing:'out',openAngle:0,openPercent:0};
}
function cad3DOpeningConfig(o){
 var d=cad3DOpeningDefaults(o.kind,o.styleId);
 if(o.kind==='window'&&/^bl-curved-(?:round|oval)-/.test(o.styleId||''))return d;
 var permitted=o.kind==='door'?['fixed','hinged','sliding','folding','pivot','sectional']:
  ['fixed','casement','sliding','awning','hopper','tilt-turn'];
 var op=permitted.includes(o.operation)?o.operation:d.operation;
 return {operation:op,leaves:clamp(Math.round(Number(o.leaves)||d.leaves),1,6),
  hinge:['left','right'].includes(o.hinge)?o.hinge:d.hinge,
  swing:['in','out'].includes(o.swing)?o.swing:d.swing,
  openAngle:clamp(Number(o.openAngle)||0,0,120),
  openPercent:clamp(Number(o.openPercent)||0,0,100)};
}
/* Leaf transformation is resolved relative to the frame hinge, never to the model origin. */
function cad3DLeafMotion(config,i,count,x0,x1,z,h){
 var hinged=config.operation==='hinged'||config.operation==='casement'||
  config.operation==='pivot'||config.operation==='folding';
 var sliding=config.operation==='sliding',sectional=config.operation==='sectional';
 var right=(config.hinge==='right');
 if(count>1&&hinged&&config.operation!=='pivot')right=(i%2===0)?right:!right;
 var hingeX=config.operation==='pivot'?(x0+x1)/2+(right?-.16:.16)*(x1-x0):
  right?x1:x0;
 var sign=(right?-1:1)*(config.swing==='out'?-1:1);
 var m={axis:'z',angle:0,pivotX:hingeX,pivotY:0,pivotZ:z,
  shiftX:0,shiftY:0,shiftZ:0};
 if(hinged)m.angle=sign*config.openAngle*Math.PI/180;
 else if(['awning','hopper','tilt-turn'].includes(config.operation)){
  m.axis='x';m.pivotX=(x0+x1)/2;m.pivotZ=config.operation==='awning'?z+h:z;
  m.angle=(config.operation==='awning'?-1:1)*
   (config.swing==='out'?1:-1)*config.openAngle*Math.PI/180;
 }else if(sliding){
  // Stack leaves onto adjacent tracks, rather than swapping panels at 100%.
  var group=count>=4?Math.ceil(count/2):count,first=count>=4&&i>=group?group:0;
  var last=first?count-1:group-1,stack=count>=4?(first?last:0):(right?last:0);
  m.shiftX=(count===1?(right?1:-1):stack-i)*config.openPercent/100*(x1-x0);
  m.shiftY=(i-first-(last-first)/2)*.055;
 }else if(sectional){
  m.shiftZ=config.openPercent/100*h;
  m.shiftY=-config.openPercent/100*.08;
 }
 return m;
}

/* Component presets remain parametric and independent once inserted. */
function cad3dRestoreSavedStairs(){
 try{
  var saved=JSON.parse(localStorage.getItem('blackline-cad3d-stair-components-v1')||'[]');
  if(!Array.isArray(saved))return;
  saved.slice(0,40).forEach(function(item){
   if(!item||!['stair','railing'].includes(item.kind)||!item.spec)return;
   var p=item.spec;
   if(typeof p.name!=='string'||typeof p.id!=='string'||!/^user-arch-[a-z0-9-]+$/.test(p.id)||ARCH_STYLES[item.kind].some(function(v){return v.id===p.id;}))return;
   var spec={id:p.id,name:p.name.slice(0,80),
    w:clamp(finite(p.w,3),.20,100),d:clamp(finite(p.d,1),.05,10),h:clamp(finite(p.h,1),.30,20),
    railStyle:['metal','wood','glass','cable','picket'].includes(p.railStyle)?p.railStyle:'metal',
    postSpacing:clamp(finite(p.postSpacing,1),.35,3)};
   if(item.kind==='stair')Object.assign(spec,{stepCount:clamp(Math.round(finite(p.stepCount,16)),3,48),
    rails:['none','left','right','both'].includes(p.rails)?p.rails:'both',
    railHeight:clamp(finite(p.railHeight,.95),.60,1.35),stairBuild:cad3dStairConstruction(p),stairLayout:cad3dStairLayout(p),innerRadius:clamp(finite(p.innerRadius,cad3dStairLayout(p)==='spiral'?.10:1),.06,20),turnAngle:clamp(finite(p.turnAngle,cad3dStairLayout(p)==='spiral'?360:90),30,720),clockwise:!!p.clockwise,landingDepth:clamp(finite(p.landingDepth,p.d),p.d,Math.max(p.d,5)),stairGap:clamp(finite(p.stairGap,.12),0,2),treadThickness:clamp(finite(p.treadThickness,.05),.015,.30),waistThickness:clamp(finite(p.waistThickness,.18),.08,.40)});
   else spec.railRise=clamp(finite(p.railRise,0),-10,10);
   cad3dRailCopyParts(spec,p);ARCH_STYLES[item.kind].push(spec);
  });
 }catch(_e){}
}
function cad3dSaveStairPreset(r){
 var requested=window.prompt('Nombre del componente 3D',r.type==='stair'?'Mi escalera':'Mi baranda');
 if(requested==null)return;
 var name=requested.trim().slice(0,80);if(!name)return text('El componente necesita un nombre');
 try{
  var previous=JSON.parse(localStorage.getItem('blackline-cad3d-stair-components-v1')||'[]');
  if(!Array.isArray(previous))previous=[];
  if(previous.length>=40)return text('Límite: 40 componentes personalizados');
  var id='user-arch-'+Date.now().toString(36)+'-'+(previous.length+1).toString(36);
  var spec={id:id,name:name,w:r.w,d:r.d,h:r.h,railStyle:r.railStyle,postSpacing:r.postSpacing};
  if(r.type==='stair')Object.assign(spec,{stepCount:r.stepCount,rails:r.rails,railHeight:r.railHeight,stairBuild:cad3dStairConstruction(r),stairLayout:cad3dStairLayout(r),innerRadius:r.innerRadius,turnAngle:r.turnAngle,clockwise:r.clockwise,landingDepth:r.landingDepth,stairGap:r.stairGap,treadThickness:r.treadThickness,waistThickness:r.waistThickness});
  else spec.railRise=r.railRise;
  cad3dRailCopyParts(spec,r);previous.push({kind:r.type,spec:spec});
  localStorage.setItem('blackline-cad3d-stair-components-v1',JSON.stringify(previous));
  ARCH_STYLES[r.type].push(spec);
  if(root)renderArchPalette();
  text('Componente «'+name+'» guardado para reutilizar en la galería de este navegador');
 }catch(e){text('No se pudo guardar el componente: '+String(e.message||e));}
}
cad3dRestoreSavedStairs();
function archStyle(kind,id){
 return (ARCH_STYLES[kind]||[]).find(function(st){return st.id===id;})||(ARCH_STYLES[kind]||[])[0]||null;
}

var importSequence=0;
var archLabels={wall:'Walls',door:'Doors',window:'Windows',slab:'Slabs / roofs',opening:'Openings',stair:'Escaleras',railing:'Barandas'};
function styleDimensions(kind,st){
 if(kind==='wall')return Math.round(st.d*100)+' cm · '+st.h.toFixed(2)+' m alto';
 if(kind==='slab')return Math.round(st.h*100)+' cm'+(st.pitch?' · '+st.pitch+'°':'');
 if(kind==='stair')return st.stepCount+' peldaños · '+st.d.toFixed(2)+' m ancho · '+st.h.toFixed(2)+' m alto';
 if(kind==='railing')return st.w.toFixed(2)+' m largo · '+st.h.toFixed(2)+' m alto';
 return st.w.toFixed(2)+' × '+(st.d||st.h).toFixed(2)+' m';
}


function cad3dDoorVoidThumbnail(kind,st){
 var id=String(st.id||'').toLowerCase(),isDoor=kind==='door',sill=Number(st.sill)||0;
 var n=/triple|three/.test(id)?3:/double|french/.test(id)?2:1;
 var slide=/sliding|pocket|barn|terrace/.test(id),fold=/fold/.test(id),garage=/garage/.test(id);
 var bare=/open-door/.test(id),glazed=/glass|glaz|french|terrace|steel|victorian/.test(id);
 var slab=kind==='opening'&&st.host==='slab',width=kind==='opening'&&Number(st.w)>1.4?84:70;
 if(isDoor&&n>1)width=92;
 var x=(160-width)/2,y=15,top=y-4,bottom=90;
 var p=function(d,fill,stroke,sw){return '<path d="'+d+'" fill="'+(fill||'none')+'" stroke="'+(stroke||'#e2ecf3')+'" stroke-width="'+(sw||1.4)+'" stroke-linejoin="round" stroke-linecap="round"/>';};
 var r=function(x,y,w,h,fill,stroke,sw){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';};
 var body='';
 if(slab){
  body=p('M19 47 109 27 143 44 52 66Z','#9eb0bf','#f0f5f8',2)+
   p('M52 66v12l91-19V44','#546c7f','#d6e5ed',1.4)+
   p('M67 46 105 38 119 45 81 53Z','#111e29','#f6fbff',2)+
   p('M81 53v10l38-8V45','#263d4e','#b7d0de',1.3);
 }else{
  // Side piers and lintel surround a true dark opening. Doorways have NO bottom frame.
  var left=x-12,right=x+width+12;
  body=p('M'+left+' '+top+'H'+right+'V'+bottom+'h-12V'+y+'H'+x+'v'+(bottom-y)+'h-12Z','#8499a9','#eaf2f7',1.9);
  body+=p('M'+left+' '+top+'l7 -6h'+(width+24)+'l-7 6Z','#bdcad4','#ecf4f8',1.3);
  body+=p('M'+right+' '+top+'l7 -6v'+(bottom-top)+'l-7 6Z','#577082','#c9dbe5',1.2);
  body+=r(x,y,width,bottom-y,'#14212c','#d5e4ed',1.4);
  if(sill>0){
   // Only window openings have a lower wall/spandrel.
   body+=r(x,74,width,16,'#8fa3b1','#dce9f0',1.2);
  }
 }
 if(isDoor&&!bare){
  var lx=x+3,ly=y+3,lh=bottom-y-4,lw=width-6;
  if(slide||garage){
   var panelW=lw/n;
   for(var j=0;j<n;j++){
    var dx=lx+j*panelW+(j===0?7:-2);
    body+=r(Math.round(dx),ly,Math.round(panelW-4),lh,glazed?'#4e7188':'#9fb0bd','#eaf4fa',1.9);
    if(glazed)body+=r(Math.round(dx+4),ly+5,Math.max(3,Math.round(panelW-12)),lh-12,'#284a61','#b7d2df',1.1);
    if(garage)for(var k=1;k<5;k++)body+=p('M'+dx+' '+(ly+k*lh/5)+'h'+(panelW-4),'none','#dce5eb',1);
   }
   body+=p('M68 80h23m-5-4 5 4-5 4','none','#f0fcff',1.8);
  }else{
   var count=fold?3:n,space=lw/count;
   for(var i=0;i<count;i++){
    var pivot=lx+(i+0.5)*space;
    var direction=i%2===0?-1:1,depth=Math.min(22,Math.max(13,space*.46));
    var far=pivot+direction*depth;
    var edgeY=ly+10;
    body+=p('M'+pivot+' '+ly+'L'+far+' '+edgeY+'V'+(ly+lh-6)+'L'+pivot+' '+(ly+lh)+'Z',
      glazed?'#547d96':'#aebec9','#f1f7fc',2);
    body+=p('M'+pivot+' '+(ly+12)+'L'+far+' '+(edgeY+9)+'M'+pivot+' '+(ly+lh-13)+'L'+far+' '+(ly+lh-19),'none','#e8eff4',1.2);
    if(glazed)body+=p('M'+(pivot+direction*3)+' '+(ly+15)+'L'+(far-direction*3)+' '+(edgeY+12)+'V'+(ly+lh-21)+'L'+(pivot+direction*3)+' '+(ly+lh-16)+'Z','#2d5369','#b9d8e7',.9);
   }
   if(!fold)body+=p('M'+(x+7)+' '+(bottom-11)+'Q'+(x+width/2)+' '+(bottom-29)+' '+(x+width-7)+' '+(bottom-11),'none','#b9e2f5',1.2);
  }
 }
 return '<svg class="cad3dCatalogPreview" viewBox="0 0 160 108" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Vista arquitectónica de '+escapeHtml(st.name)+'">'+
 '<ellipse cx="80" cy="101" rx="51" ry="4" fill="#000" opacity=".14"/>'+body+'</svg>';
}

function cad3dCatalogPreview(kind,st){
 if(kind==='window'&&/^bl-curved-(?:round|oval)-/.test(st.id||'')){
  var f= /black/.test(st.id)?'#273139':/bronze/.test(st.id)?'#947555':'#e1e2df',scale=Math.min(130/st.w,84/st.h),rx=st.w*scale/2,ry=st.h*scale/2;
  return '<svg class="cad3dCatalogPreview" viewBox="0 0 160 108" role="img" aria-label="'+escapeHtml(st.name)+'"><ellipse cx="80" cy="54" rx="'+rx+'" ry="'+ry+'" fill="'+f+'" stroke="#4e565a"/><ellipse cx="80" cy="54" rx="'+Math.max(1,rx-4)+'" ry="'+Math.max(1,ry-4)+'" fill="#7399ad" stroke="#c3d8df"/><path d="M'+(80-rx*.55)+' '+(54+ry*.2)+'l'+rx*.55+' '+(-ry*.7)+'" stroke="#dcebf0" stroke-width="2" opacity=".65"/></svg>';
 }
 if((kind==='door'||kind==='window')&&/^bl-carp(?:2)?-/.test(String(st.id))){
  var parts=[],scale=Math.min(124/st.w,84/st.h),left=80-st.w*scale/2,top=10+(84-st.h*scale)/2;
  architectureParts({type:'wall',w:st.w+.4,d:.18,h:st.h+.4,openings:[{id:1,kind:kind,styleId:st.id,offset:0,w:st.w,h:st.h,sill:0}]},function(w,d,h,x,y,z,c,slope,id){if(id===1)parts.push({w:w,h:h,x:x,z:z,c:c,y:y});});
  // Draw glass before front trim, preserving panel relief and glazing bars in the miniature.
  parts.sort(function(a,b){return b.y-a.y;});
  var body=parts.map(function(p){var c='#'+p.c.toString(16).padStart(6,'0');return '<rect x="'+(left+(p.x+st.w/2-p.w/2)*scale).toFixed(2)+'" y="'+(top+(st.h-p.z-p.h)*scale).toFixed(2)+'" width="'+(p.w*scale).toFixed(2)+'" height="'+(p.h*scale).toFixed(2)+'" fill="'+c+'" stroke="#48535a" stroke-width=".25"/>';}).join('');
  return '<svg class="cad3dCatalogPreview" viewBox="0 0 160 108" role="img" aria-label="'+escapeHtml(st.name)+'">'+body+'</svg>';
 }
 if(kind==='stair'||kind==='railing'){
  var step=kind==='stair',body='';
  if(step&&cad3dStairLayout(st)!=='straight'){
   var paths=[],points=[],layout=cad3dStairLayout(st);
   function poly(p,fill){paths.push({p:p,fill:fill});points.push(...p);}
   if(cad3dStairRadial(st)){
    var radial=cad3dRadialStairPlan(st);for(var i=0;i<radial.n;i++)poly(cad3dRadialStepPoly(radial,i),i%2?'#94a9b8':'#c9d6df');
   }else{
    var plan=cad3dStairLayoutPlan(st),land=plan.landing;
    poly([[land.x-land.w/2,land.y-land.d/2],[land.x+land.w/2,land.y-land.d/2],[land.x+land.w/2,land.y+land.d/2],[land.x-land.w/2,land.y+land.d/2]],'#819aab');
    plan.flights.forEach(function(f){var a=f.rot*Math.PI/180,c=Math.cos(a),s=Math.sin(a),w=st.d,g=f.w/f.n;
     function at(x,y){return [f.x+x*c-y*s,f.y+x*s+y*c];}
     for(var j=0;j<f.n;j++){var x=-f.w/2+j*g;poly([at(x,-w/2),at(x+g,-w/2),at(x+g,w/2),at(x,w/2)],j%2?'#94a9b8':'#c9d6df');}
    });
   }
   var minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0])),minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1]));
   var scale=Math.min(136/Math.max(.01,maxX-minX),84/Math.max(.01,maxY-minY)),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
   body=paths.map(function(item){return '<polygon points="'+item.p.map(p=>(80+(p[0]-cx)*scale).toFixed(2)+','+(54-(p[1]-cy)*scale).toFixed(2)).join(' ')+'" fill="'+item.fill+'" stroke="#e5f0f6" stroke-width="0.7"/>';}).join('');
   return '<svg class="cad3dCatalogPreview" viewBox="0 0 160 108" role="img" aria-label="'+escapeHtml(st.name)+'">'+body+'</svg>';
  }
  if(step){
   for(var k=0;k<6;k++){
    var x=23+k*16,y=89-k*9;
    body+='<path d="M'+x+' '+y+'h20v-9h-20z" fill="'+(k%2?'#94a9b8':'#c9d6df')+'" stroke="#e5f0f6" stroke-width="1.5"/>';
   }
  }
  body+='<path d="M20 38L137 25M20 38v57m117-70v60M73 32v58" stroke="'+(step?'#d8e9f3':'#86aec6')+'" stroke-width="4" fill="none"/>';
  return '<svg class="cad3dCatalogPreview" viewBox="0 0 160 108" role="img" aria-label="'+escapeHtml(st.name)+'">'+body+'</svg>';
 }
 if(kind==='door'||kind==='opening')return cad3dDoorVoidThumbnail(kind,st);
 var desc=(String(st.id||'')+' '+String(st.name||'')).toLowerCase();
 var has=function(k){return desc.includes(k);};
 var door=kind==='door',windowed=kind==='window';
 var n=has('triple')||has('three')?3:(has('double')||has('two')||has('french')||has('twin')?2:1);
 if(has('industrial')||has('shoji')||has('ribbon'))n=Math.max(3,n);
 var sliding=has('slid')||has('pocket')||has('barn'),fold=has('fold');
 var grid=has('georgian')||has('pane')||has('colonial')||has('shoji')||has('grid')||has('industrial')||has('mullion')||has('tudor')||has('victorian')||has('renaissance');
 var arch=has('gothic')||has('arched')||has('mediterranean');
 var glazing=windowed||(door&&(has('glass')||has('glaz')||has('french')||has('terrace')||has('modern steel')||has('victorian')));
 var opaque=door&&!glazing;
 var W=kind==='wall'?112:kind==='slab'?108:Math.max(45,Math.min(112,76*(Number(st.w)||1.2)/Math.max(.85,Number(st.h)||1.2)));
 var H=kind==='wall'?62:kind==='slab'?42:Math.max(42,Math.min(77,90*(Number(st.h)||1.2)/Math.max(1.2,Number(st.w)||1.2)));
 var x=(160-W)/2-5,y=(108-H)/2+4,off=8;
 var esc=function(v){return Math.round(v*10)/10;};
 var rect=function(x,y,w,h,fill,stroke,sw){return '<rect x="'+esc(x)+'" y="'+esc(y)+'" width="'+esc(Math.max(0,w))+'" height="'+esc(Math.max(0,h))+'" fill="'+fill+'" stroke="'+(stroke||'none')+'" stroke-width="'+(sw||0)+'"/>';};
 var path=function(d,stroke,sw,fill){return '<path d="'+d+'" stroke="'+(stroke||'#dbe8ef')+'" stroke-width="'+(sw||1.6)+'" fill="'+(fill||'none')+'" stroke-linecap="round" stroke-linejoin="round"/>';};
 var body='';
 if(kind==='wall'){
  body=path('M24 45 121 30 139 42 43 58Z','#e4edf3',2,'#aab9c6')+
   path('M43 58V88L139 72V42M24 45V75L43 88','#e4edf3',2,'#5e7180')+
   path('M24 75 121 59 139 72','#9aafbd',1.4);
  if(has('masonry'))body+=path('M50 58v13m27-17v13m28-17v13M45 72l88-15','#d8e2e9',.9);
 }else if(kind==='slab'){
  body=path('M20 51 120 34 142 48 42 67Z','#f1f4f7',2,'#aebcc8')+
   path('M42 67v15l100-19V48M20 51v15l22 16','#e4eef4',2,'#5b6e7f');
 }else if(kind==='opening'){
  body=path('M30 20H126V90H30Z','#e4ecf3',5)+rect(39,29,78,52,'#111d28','#b6c8d3',2);
 }else{
  // Extruded three-quarter-view frame: light front, darker inset and a visible right-hand side.
  body=path('M'+esc(x+W)+' '+esc(y)+'l'+off+' -5v'+esc(H)+'l-'+off+' 5Z','#d7e1ea',1,'#708496');
  body+=path('M'+esc(x)+' '+esc(y)+'l'+off+' -5h'+esc(W)+'l-'+off+' 5Z','#d9e5ed',1,'#dce8ef');
  body+=rect(x,y,W,H,'#dae6ee','#f3f6f8',2.2);
  body+=rect(x+5,y+5,W-10,H-10,glazing?'#324b60':opaque?'#778897':'#111b23','#91a9b9',1.3);
  var inset=6,usable=W-inset*2,leafW=usable/n;
  for(var i=0;i<n;i++){
   var lx=x+inset+i*leafW,ly=y+inset,lw=leafW,lh=H-inset*2;
   if(i)body+=path('M'+esc(lx)+' '+esc(ly)+'v'+esc(lh),'#e4ecf1',2.4);
   if(glazing){
    body+=rect(lx+2,ly+2,lw-4,lh-4,'#36566b','#9fb7c5',1);
    body+=path('M'+esc(lx+5)+' '+esc(ly+lh*.42)+'l'+esc(Math.max(5,lw*.38))+' -'+esc(Math.max(8,lh*.3)),'#95b8ce',1.6);
   }else if(opaque){
    body+=rect(lx+4,ly+4,lw-8,lh*.39,'#80909e','#aebec8',1);
    body+=rect(lx+4,ly+lh*.52,lw-8,lh*.36,'#6b7f8f','#aebec8',1);
   }
   if(grid){
    var rows=has('twelve')||has('12')||has('shoji')?4:has('six')||has('9')?3:has('industrial')?4:2;
    for(var r=1;r<rows;r++)body+=path('M'+esc(lx+2)+' '+esc(ly+lh*r/rows)+'h'+esc(lw-4),'#d6e4ed',1.2);
    if(has('diamond')||has('tudor'))body+=path('M'+esc(lx+3)+' '+esc(ly+lh*.5)+'l'+esc(lw*.4)+' -'+esc(lh*.4)+' '+esc(lw*.4)+' '+esc(lh*.4)+' -'+esc(lw*.4)+' '+esc(lh*.4)+'Z','#dbe6ec',1);
   }
   if(!sliding&&!has('fixed')&&!has('picture')&&!has('clerestory')&&!has('opening')&&!has('ribbon')&&!has('garage')){
    var hx=lx+(i%2===0?lw-5:5),hy=ly+lh*.56;
    body+=path('M'+esc(hx)+' '+esc(hy-4)+'v8','#fafcff',2.4);
   }
  }
  if(arch)body+=path('M'+esc(x+3)+' '+esc(y+15)+'Q'+esc(x+W/2)+' '+esc(y-11)+' '+esc(x+W-3)+' '+esc(y+15),'#eaf1f6',2.1);
  if(has('garage'))for(var gr=1;gr<5;gr++)body+=path('M'+esc(x+5)+' '+esc(y+H*gr/5)+'h'+esc(W-10),'#c2d1dc',1.5);
  if(sliding)body+=path('M'+esc(x+W*.34)+' '+esc(y+H*.83)+'h'+esc(W*.34)+'m-5-4 5 4-5 4','#eaf9ff',1.8);
  if(fold)body+=path('M'+esc(x+W*.15)+' '+esc(y+H*.83)+'l'+esc(W*.15)+' -10 '+esc(W*.15)+' 10','#eaf9ff',1.8);
  if(has('awning')||has('hopper')||has('casement')||has('swing'))body+=path('M'+esc(x+W*.35)+' '+esc(y+H*.65)+'q'+esc(W*.16)+' -9 '+esc(W*.3)+' -3','#ecf6fd',1.4);
  if(has('pivot'))body+=path('M'+esc(x+W*.75)+' '+esc(y+H*.2)+'v'+esc(H*.6),'#f8fbff',1.7);
 }
 return '<svg class="cad3dCatalogPreview" viewBox="0 0 160 108" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Vista 3D de '+escapeHtml(st.name)+'">'+
 '<ellipse cx="82" cy="98" rx="53" ry="5" fill="#000" opacity=".14"/>'+body+'</svg>';
}

function renderArchPalette(){
 var palette=root.querySelector('.archPalette');
 if(!cad3dStairsBetaEnabled&&['stair','railing'].includes(activeCategory))activeCategory='wall';
 var betaToggle=palette.querySelector('[data-stairs-beta]');
 if(betaToggle)betaToggle.checked=cad3dStairsBetaEnabled;
 palette.querySelectorAll('[data-arch-tool]').forEach(function(button){
  button.hidden=!cad3dStairsBetaEnabled&&['stair','railing'].includes(button.dataset.archTool);
  button.setAttribute('aria-pressed',String(button.dataset.archTool===activeCategory));
 });
 palette.querySelector('.catalogItems').innerHTML=ARCH_STYLES[activeCategory].map(function(st){
  return '<button type="button" class="btn" data-style="'+st.id+'">'+cad3dCatalogPreview(activeCategory,st)+
   '<span>'+st.name+'</span><small>'+styleDimensions(activeCategory,st)+'</small></button>';
 }).join('');
}
function cad3dPaletteRemember(name,panel){
 if((name==='architecture'&&panel.classList.contains('cad3dArchDocked'))||
    (name==='sun'&&panel.classList.contains('cad3dSunDocked'))||
    (name==='materials'&&panel.classList.contains('cad3dMaterialsDocked')))return;
 try{localStorage.setItem('blackline-cad3d-floating-'+name+'-v1',JSON.stringify({
  left:parseFloat(panel.style.left),top:parseFloat(panel.style.top),
  width:panel.offsetWidth,height:panel.offsetHeight
 }));}catch(_e){}
}
function cad3dPaletteRestore(name,panel){
 try{
  var d=JSON.parse(localStorage.getItem('blackline-cad3d-floating-'+name+'-v1')||'null');
  if(!d||!Number.isFinite(d.left)||!Number.isFinite(d.top))return false;
  if(Number.isFinite(d.width)&&Number.isFinite(d.height)){
   panel.style.width=Math.min(d.width,root.clientWidth-16)+'px';
   panel.style.height=Math.min(d.height,root.clientHeight-16)+'px';
  }
  panel.style.left=d.left+'px';panel.style.top=d.top+'px';
  panel.dataset.userPositioned='true';
  return true;
 }catch(_e){return false;}
}
function cad3dPaletteConstrain(panel){
 if(!panel||panel.hidden)return;
 var w=Math.min(panel.offsetWidth,root.clientWidth-16),h=Math.min(panel.offsetHeight,root.clientHeight-16);
 if(panel.offsetWidth>w)panel.style.width=w+'px';
 if(panel.offsetHeight>h)panel.style.height=h+'px';
 var x=Number.parseFloat(panel.style.left),y=Number.parseFloat(panel.style.top);
 if(!Number.isFinite(x))x=12;
 if(!Number.isFinite(y))y=44;
 panel.style.left=clamp(x,8,Math.max(8,root.clientWidth-w-8))+'px';
 panel.style.top=clamp(y,8,Math.max(8,root.clientHeight-h-8))+'px';
}

/* Persist free-resize dimensions, and allow the two docked Properties palettes to float. */
function cad3dWatchPaletteResize(name,panel){
 if(!panel||typeof ResizeObserver==='undefined')return;
 var last='';
 new ResizeObserver(function(){
  if(panel.hidden||!panel.isConnected||
    (name==='architecture'&&panel.classList.contains('cad3dArchDocked'))||
    (name==='sun'&&panel.classList.contains('cad3dSunDocked')))return;
  var current=panel.offsetWidth+'x'+panel.offsetHeight;
  if(current===last)return;last=current;
  cad3dPaletteRemember(name,panel);
 }).observe(panel);
}
function cad3dBindSidebarPalettes(){
 var side=root?.querySelector('.side.sidebar');if(!side)return;
 Array.from(side.querySelectorAll(':scope > .panel')).forEach(function(panel,i){
  var name=i===0?'layers':'properties',header=panel.querySelector('.panel-title');
  if(!header)return;
  var anchor=document.createComment('Original '+name+' location');side.insertBefore(anchor,panel);
  var button=document.createElement('button');button.type='button';
  button.className='cad3dPaletteDockButton';header.appendChild(button);
  var floating=false,drag=null;
  function setFloating(next){
   floating=next;
   if(next){
    root.appendChild(panel);panel.classList.add('cad3dDetachedPanel');
    if(!cad3dPaletteRestore(name,panel)){
     panel.style.left=Math.max(8,root.clientWidth-345)+'px';
     panel.style.top=(i===0?85:250)+'px';
     panel.style.width=Math.min(300,root.clientWidth-24)+'px';
     panel.style.height=Math.min(360,root.clientHeight-24)+'px';
    }
    cad3dPaletteConstrain(panel);cad3dBringPaletteFront(panel);
    button.textContent='↩';button.title='Volver a acoplar';
   }else{
    side.insertBefore(panel,anchor);panel.classList.remove('cad3dDetachedPanel');
    panel.style.left='';panel.style.top='';panel.style.width='';
    panel.style.height='';panel.style.zIndex='';
    button.textContent='↗';button.title='Desacoplar y cambiar tamaño';
   }
   button.setAttribute('aria-pressed',String(floating));
   try{localStorage.setItem('blackline-cad3d-detached-'+name+'-v1',floating?'yes':'no');}catch(_e){}
  }
  button.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();setFloating(!floating);});
  header.addEventListener('pointerdown',function(e){
   if(!floating||e.button!==0||e.target.closest('button,input,select'))return;
   var r=panel.getBoundingClientRect();drag={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top};
   header.setPointerCapture(e.pointerId);cad3dBringPaletteFront(panel);
   e.preventDefault();e.stopPropagation();
  });
  header.addEventListener('pointermove',function(e){
   if(!floating||!drag||drag.id!==e.pointerId)return;
   var r=root.getBoundingClientRect();
   panel.style.left=clamp(e.clientX-r.left-drag.dx,8,Math.max(8,root.clientWidth-panel.offsetWidth-8))+'px';
   panel.style.top=clamp(e.clientY-r.top-drag.dy,8,Math.max(8,root.clientHeight-panel.offsetHeight-8))+'px';
  });
  function finish(e){
   if(!drag||drag.id!==e.pointerId)return;
   var id=drag.id;drag=null;cad3dPaletteRemember(name,panel);
   try{if(header.hasPointerCapture(id))header.releasePointerCapture(id);}catch(_e){}
  }
  header.addEventListener('pointerup',finish);
  header.addEventListener('pointercancel',finish);
  header.addEventListener('lostpointercapture',finish);
  cad3dWatchPaletteResize(name,panel);
  var restoreFloating=false;
  try{restoreFloating=localStorage.getItem('blackline-cad3d-detached-'+name+'-v1')==='yes';}catch(_e){}
  setFloating(restoreFloating);
 });
}

function cad3dBringPaletteFront(panel){
 root.querySelectorAll('.archPalette,.sunPanel,.viewSavePanel,.cad3dMaterialsPanel,.cad3dDetachedPanel,.cad3dGiroPalette').forEach(function(el){el.style.zIndex=el===panel?'165':'110';});
}

/* One original Gallery DOM node moves into the Layers sidebar or floats.
   Dragging within 34px of the sidebar snaps it into the same column. */
var cad3dArchDockStorageKey='blackline-cad3d-architecture-docked-v1';
function cad3dArchDockNear(clientX,clientY){
 var side=root?.querySelector('.side.sidebar');
 if(!side)return false;
 var b=side.getBoundingClientRect();
 return clientX>=b.left-34&&clientX<=b.right+22&&
  clientY>=b.top-18&&clientY<=b.bottom+18;
}
function cad3dMaterialsDockNear(clientX,clientY,panel){
 var side=root?.querySelector('.side.sidebar');
 if(!side)return false;
 var box=side.getBoundingClientRect();
 var pointer=clientX>=box.left-75&&clientX<=box.right+22&&clientY>=box.top-20&&clientY<=box.bottom+20;
 if(pointer)return true;
 if(!panel)return false;
 var p=panel.getBoundingClientRect();
 // Snap before the user must push the entire large floating palette inside the sidebar.
 return p.right>=box.left-28&&p.left<=box.left+90&&
  p.bottom>=box.top+15&&p.top<=box.bottom-15;
}
function cad3dArchDockCandidate(value){
 root?.querySelector('.side.sidebar')?.classList.toggle('cad3dArchDockCandidate',!!value);
}
function cad3dArchSetDocked(want,options){
 var palette=root?.querySelector('.archPalette'),side=root?.querySelector('.side.sidebar');
 if(!palette||!side)return false;
 var docked=palette.classList.contains('cad3dArchDocked');
 options=options||{};
 if(!!want===docked)return docked;
 if(want){
  if(!palette.hidden)cad3dPaletteRemember('architecture',palette);
  palette.classList.add('cad3dArchDocked');
  var layers=Array.from(side.querySelectorAll(':scope > .panel')).find(function(p){
   return /^layers$/i.test(p.querySelector('.panel-title')?.textContent.trim()||'');
  });
  // Real stacking beside Layers: preserves Layers and Properties.
  side.insertBefore(palette,layers?layers.nextSibling:side.firstChild);
  palette.style.left='';palette.style.top='';palette.style.right='';palette.style.bottom='';
  palette.style.width='';palette.style.height='';
  palette.dataset.userPositioned='false';
 }else{
  palette.classList.remove('cad3dArchDocked');
  root.appendChild(palette);
  var restored=cad3dPaletteRestore('architecture',palette);
  if(!restored){
   palette.style.width=Math.min(340,root.clientWidth-20)+'px';
   palette.style.height=Math.min(340,root.clientHeight-50)+'px';
  }
  if(options.rect){
   var host=root.getBoundingClientRect();
   palette.style.left=clamp(options.rect.left-host.left,8,Math.max(8,root.clientWidth-palette.offsetWidth-8))+'px';
   palette.style.top=clamp(options.rect.top-host.top,8,Math.max(8,root.clientHeight-palette.offsetHeight-8))+'px';
  }
  palette.dataset.userPositioned='true';
  cad3dPaletteConstrain(palette);
  cad3dBringPaletteFront(palette);
 }
 var button=palette.querySelector('[data-arch-dock]');
 if(button){
  button.textContent=want?'↗ Desacoplar':'⇥ Acoplar';
  button.title=want?'Separar la galería de Layers':'Acoplar la galería junto a Layers';
  button.setAttribute('aria-pressed',String(!!want));
 }
 cad3dArchDockCandidate(false);
 try{localStorage.setItem(cad3dArchDockStorageKey,want?'yes':'no');}catch(_e){}
 return !!want;
}
function cad3dArchRestoreDocking(){
 var docked=false;
 try{docked=localStorage.getItem(cad3dArchDockStorageKey)==='yes';}catch(_e){}
 if(docked)cad3dArchSetDocked(true);
}

function showArchPalette(show){
 var palette=root.querySelector('.archPalette'),launcher=root.querySelector('.archLaunch');
 palette.hidden=!show;launcher.setAttribute('aria-expanded',String(show));
 if(show){
  renderArchPalette();
  if(!palette.classList.contains('cad3dArchDocked')){
   if(!palette.style.width)sizeArchPalette('small');
   else fitArchPalette();
   cad3dBringPaletteFront(palette);
  }else palette.scrollIntoView({block:'nearest'});
  palette.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
 }else if(palette.contains(document.activeElement))launcher.focus({preventScroll:true});
}
function fitArchPalette(){
 var palette=root.querySelector('.archPalette');
 if(palette.hidden||palette.classList.contains('cad3dArchDocked')||!palette.style.width)return;
 cad3dPaletteConstrain(palette);
}
function sizeArchPalette(size){
 var palette=root.querySelector('.archPalette');
 if(palette.classList.contains('cad3dArchDocked')){
  palette.style.height=({small:290,medium:410,large:Math.min(580,root.clientHeight-110)}[size]||290)+'px';
  return;
 }
 var sizes={small:[340,340],medium:[root.clientWidth*.55,root.clientHeight*.72],large:[root.clientWidth-24,root.clientHeight-55]};
 var d=sizes[size]||sizes.small;
 var w=clamp(d[0],Math.min(240,root.clientWidth-16),root.clientWidth-16);
 var h=clamp(d[1],Math.min(220,root.clientHeight-16),root.clientHeight-16);
 var wasPlaced=palette.dataset.userPositioned==='true';
 var left=wasPlaced?parseFloat(palette.style.left):root.clientWidth-w-22;
 var top=wasPlaced?parseFloat(palette.style.top):Math.min(210,Math.max(44,root.clientHeight-h-12));
 Object.assign(palette.style,{width:w+'px',height:h+'px',left:Math.max(8,left)+'px',top:Math.max(8,top)+'px'});
 cad3dPaletteConstrain(palette);cad3dPaletteRemember('architecture',palette);
}

function beginArchGesture(e){
 var palette=e.currentTarget,grip=e.target.closest('[data-arch-grip]'),
  header=e.target.closest('.archTitle');
 if(e.button!==0||(!grip&&(!header||e.target.closest('button,input,select'))))return;
 if(grip&&palette.classList.contains('cad3dArchDocked'))return;
 var resizeDirection=grip?.dataset.archGrip||'';
 var b=palette.getBoundingClientRect(),host=root.getBoundingClientRect();
 var startX=e.clientX,startY=e.clientY,id=e.pointerId;
 var startLeft=b.left-host.left,startTop=b.top-host.top;
 var startRight=startLeft+b.width,startBottom=startTop+b.height;
 var minW=Math.min(240,root.clientWidth-16),minH=Math.min(220,root.clientHeight-16);
 var started=false,fromDock=palette.classList.contains('cad3dArchDocked');
 e.preventDefault();e.stopPropagation();
 cad3dBringPaletteFront(palette);
 function move(ev){
  if(ev.pointerId!==id)return;
  var dx=ev.clientX-startX,dy=ev.clientY-startY;
  if(!started){
   if(Math.hypot(dx,dy)<4)return;
   started=true;
   if(fromDock){
    // Detach without re-creating content or losing pointer events.
    cad3dArchSetDocked(false,{rect:b});
    startLeft=clamp(startLeft,8,Math.max(8,root.clientWidth-palette.offsetWidth-8));
    startTop=clamp(startTop,8,Math.max(8,root.clientHeight-palette.offsetHeight-8));
   }
  }
  palette.dataset.userPositioned='true';
  if(!resizeDirection){
   palette.style.left=clamp(startLeft+dx,8,Math.max(8,root.clientWidth-palette.offsetWidth-8))+'px';
   palette.style.top=clamp(startTop+dy,8,Math.max(8,root.clientHeight-palette.offsetHeight-8))+'px';
   cad3dArchDockCandidate(cad3dArchDockNear(ev.clientX,ev.clientY));
  }else{
   var l=resizeDirection.includes('w')?clamp(startLeft+dx,8,startRight-minW):startLeft;
   var t=resizeDirection.includes('n')?clamp(startTop+dy,8,startBottom-minH):startTop;
   var right=resizeDirection.includes('e')?clamp(startRight+dx,l+minW,root.clientWidth-8):startRight;
   var bottom=resizeDirection.includes('s')?clamp(startBottom+dy,t+minH,root.clientHeight-8):startBottom;
   Object.assign(palette.style,{left:l+'px',top:t+'px',width:Math.max(minW,right-l)+'px',height:Math.max(minH,bottom-t)+'px'});
  }
 }
 function finish(ev,canDock){
  if(ev.pointerId!==id)return;
  window.removeEventListener('pointermove',move,true);
  window.removeEventListener('pointerup',done,true);
  window.removeEventListener('pointercancel',cancel,true);
  window.removeEventListener('blur',blur,true);
  if(canDock&&started&&!resizeDirection&&cad3dArchDockNear(ev.clientX,ev.clientY)){
   cad3dArchSetDocked(true);
  }else if(!palette.classList.contains('cad3dArchDocked')){
   cad3dPaletteConstrain(palette);
   cad3dPaletteRemember('architecture',palette);
  }
  cad3dArchDockCandidate(false);
 }
 function done(ev){finish(ev,true);}
 function cancel(ev){finish(ev,false);}
 function blur(){finish({pointerId:id},false);}
 window.addEventListener('pointermove',move,true);
 window.addEventListener('pointerup',done,true);
 window.addEventListener('pointercancel',cancel,true);
 window.addEventListener('blur',blur,true);
}

function clickArchPalette(e){
 if(e.target.closest('[data-stairs-beta]')){
  cad3dStairsBetaEnabled=e.target.checked;
  try{localStorage.setItem('blackline-cad3d-stairs-beta-v1',cad3dStairsBetaEnabled?'on':'off');}catch(_e){}
  if(!cad3dStairsBetaEnabled&&['stair','railing'].includes(placing))setPlacement(null);
  renderArchPalette();
  text(cad3dStairsBetaEnabled?'Escaleras y barandas paramétricas activadas':'Creación de escaleras y barandas desactivada · los modelos existentes permanecen');
  return;
 }
 if(e.target.closest('[data-arch-close]')){showArchPalette(false);return;}
 if(e.target.closest('[data-arch-dock]')){
  cad3dArchSetDocked(!e.currentTarget.classList.contains('cad3dArchDocked'));return;
 }
 var size=e.target.closest('[data-arch-size]');
 if(size){sizeArchPalette(size.dataset.archSize);return;}
 var category=e.target.closest('[data-arch-tool]');
 if(category){activeCategory=category.dataset.archTool;renderArchPalette();return;}
 var card=e.target.closest('[data-style]');
 if(!card)return;
 action(activeCategory,card.dataset.style);
 if(placing===activeCategory){
  showArchPalette(false);
  root.querySelector('.view canvas')?.focus({preventScroll:true});
 }
}

function launch(){
 if(document.getElementById('cad3dOpen'))return;
 var bar=document.querySelector('#tabs.tabbar')||document.querySelector('.tabbar');
 if(!bar)return;
 var b=document.createElement('button');b.type='button';b.className='tab cad3d-launch';b.id='cad3dOpen';b.textContent='3D';b.setAttribute('aria-pressed','false');b.title='Abrir CAD3D';
 var toolStatus=bar.querySelector('#blToolStatus');bar.insertBefore(b,toolStatus||null);
 b.addEventListener('click',open);
}

var CAD3D_COMPONENTS={
 chair:{name:'Silla 1',group:'Muebles',w:.55,d:.55,h:.95,parts:[
 [0,0,.43,.53,.53,.09,0xa0805e],[0,.23,.45,.53,.07,.50,0xa0805e],
 [-.21,-.20,0,.06,.06,.43,0x454f54],[.21,-.20,0,.06,.06,.43,0x454f54],
 [-.21,.20,0,.06,.06,.43,0x454f54],[.21,.20,0,.06,.06,.43,0x454f54]]},
 table:{name:'Mesa 1',group:'Muebles',w:1.6,d:.9,h:.76,parts:[
 [0,0,.7,1.6,.9,.06,0xad8c69],[-.68,-.32,0,.08,.08,.7,0x4e575c],
 [.68,-.32,0,.08,.08,.7,0x4e575c],[-.68,.32,0,.08,.08,.7,0x4e575c],
 [.68,.32,0,.08,.08,.7,0x4e575c]]},
 sofa:{name:'Sofá 1',group:'Muebles',w:2.1,d:.9,h:.9,parts:[
 [0,0,.17,2.1,.9,.33,0x8c9ba3],[0,.34,.47,2.1,.19,.43,0x627887],
 [-.97,0,.35,.16,.87,.43,0x627887],[.97,0,.35,.16,.87,.43,0x627887],
 [-.47,-.10,.52,.92,.54,.11,0xa8b5ba],[.47,-.10,.52,.92,.54,.11,0xa8b5ba]]},
 bed:{name:'Cama 1',group:'Muebles',w:2,d:2.1,h:1.04,parts:[
 [0,0,.15,2,2.1,.30,0x796655],[0,-.03,.44,1.93,1.93,.22,0xd3d5ce],
 [0,.99,.24,2,.12,.8,0x796655],[-.44,.65,.67,.8,.38,.13,0xf1eee8],[.44,.65,.67,.8,.38,.13,0xf1eee8]]},
 shelf:{name:'Estante 1',group:'Muebles',w:1.5,d:.38,h:2.1,parts:[
 [-.72,0,0,.06,.38,2.1,0x7b6956],[.72,0,0,.06,.38,2.1,0x7b6956],
 [0,0,0,1.5,.38,.07,0x7b6956],[0,0,.52,1.5,.38,.07,0x7b6956],
 [0,0,1.05,1.5,.38,.07,0x7b6956],[0,0,1.58,1.5,.38,.07,0x7b6956],
 [0,0,2.03,1.5,.38,.07,0x7b6956]]},
 desk:{name:'Escritorio 1',group:'Muebles',w:1.5,d:.75,h:.76,parts:[
 [0,0,.70,1.5,.75,.06,0xa78967],[-.66,0,0,.07,.65,.70,0x47535a],
 [.66,0,0,.07,.65,.70,0x47535a],[.36,.30,.56,.48,.15,.14,0x8d7862]]},
 planter:{name:'Maceta 1',group:'Exterior',w:.7,d:.7,h:1.35,parts:[
 [0,0,0,.62,.62,.55,0xb07c5b],[0,0,.55,.08,.08,.78,0x598261],
 [-.18,0,.83,.42,.32,.45,0x57845f],[.2,0,.88,.41,.36,.46,0x4d8057],
 [0,.13,1.02,.45,.39,.33,0x67936a]]},
 bollard:{name:'Bolardo 1',group:'Exterior',w:.28,d:.28,h:.88,parts:[
 [0,0,0,.2,.2,.83,0x515c63],[0,0,.81,.28,.28,.07,0xd1d5d4]]}
};

/* CAD3D_LIBRARY_PLUS_V1: lightweight native metric assets, no external downloads. */
(function(){
 const C=CAD3D_COMPONENTS;
 function b(x,y,z,w,d,h,c){return [x,y,z,w,d,h,c];}
 const wood=0x987456,steel=0x505d64,white=0xe5e4df,green=0x63885c,glass=0x8ca9bb,dark=0x30373e;
 function legs(w,d,h){return [-1,1].flatMap(x=>[-1,1].map(y=>b(x*(w/2-.06),y*(d/2-.06),0,.07,.07,h,steel)));}
 function table(w,d,h){return [b(0,0,h-.07,w,d,.07,wood),...legs(w,d,h-.07)];}
 function chair(w,d){return [b(0,0,.42,w,d,.1,wood),b(0,d/2-.06,.44,w,.1,.45,green),...legs(w,d,.42)];}
 function sofa(w,d){return [b(0,0,.16,w,d,.32,glass),b(0,d/2-.07,.42,w,.15,.45,green),b(-w/2+.1,0,.32,.2,d,.42,green),b(w/2-.1,0,.32,.2,d,.42,green)];}
 function cabinet(w,d,h){return [b(0,0,0,w,d,h,wood),b(0,-d/2-.016,.1,w-.08,.03,h-.2,white)];}
 function car(w,d,h,color){return [b(0,0,.24,w,d,.42,color),b(0,.06,.63,w*.65,d*.7,h-.63,color),b(0,-d*.34,.5,w*.55,.03,.35,glass),...[-1,1].flatMap(x=>[-1,1].map(y=>b(x*(w/2-.22),y*(d/2-.12),.08,.27,.2,.32,dark)))];}
 function tree(h,w){return [b(0,0,0,.2,.2,h*.58,wood),b(0,0,h*.40,w,w,h*.35,green),b(-w*.22,0,h*.6,w*.7,w*.7,h*.28,0x476c4b),b(w*.20,0,h*.65,w*.65,w*.65,h*.25,0x7c9769)];}
 const A=[
 ['chair2','Silla 2','Muebles',.56,.56,.95,chair(.56,.56)],
 ['chair3','Silla 3','Muebles',.65,.62,.95,chair(.65,.62)],
 ['armchair1','Sillón 1','Muebles',1,.95,.9,sofa(1,.95)],
 ['armchair2','Sillón 2','Muebles',1.1,.95,.9,sofa(1.1,.95)],
 ['sofa2','Sofá 2','Muebles',2.5,.95,.9,sofa(2.5,.95)],
 ['sofa3','Sofá 3','Muebles',3.1,1,.9,sofa(3.1,1)],
 ['table2','Mesa 2','Muebles',1.8,.9,.78,table(1.8,.9,.78)],
 ['table3','Mesa 3','Muebles',2.4,1,.78,table(2.4,1,.78)],
 ['coffee1','Mesa baja 1','Muebles',1.2,.65,.45,table(1.2,.65,.45)],
 ['stool1','Banqueta 1','Muebles',.45,.45,.77,table(.45,.45,.77)],
 ['desk2','Escritorio 2','Muebles',1.7,.8,.76,table(1.7,.8,.76)],
 ['wardrobe1','Placard 1','Muebles',2.4,.65,2.5,cabinet(2.4,.65,2.5)],
 ['wardrobe2','Placard 2','Muebles',3,.65,2.5,cabinet(3,.65,2.5)],
 ['kitchen1','Cocina 1','Cocinas',2.4,.65,.94,[...cabinet(2.4,.65,.9),b(0,0,.9,2.45,.7,.04,dark)]],
 ['kitchen2','Cocina 2','Cocinas',3,.65,.94,[...cabinet(3,.65,.9),b(0,0,.9,3.05,.7,.04,white)]],
 ['island1','Isla 1','Cocinas',2.1,1,.94,[b(0,0,0,1.95,.84,.9,white),b(0,0,.9,2.1,1,.04,wood)]],
 ['fridge1','Heladera 1','Cocinas',.75,.7,1.9,[b(0,0,0,.75,.7,1.9,white),b(0,-.36,1.1,.07,.03,.42,steel)]],
 ['basin1','Lavatorio 1','Baños',.7,.55,.88,[b(0,0,0,.7,.55,.88,white),b(0,0,.86,.55,.4,.02,glass)]],
 ['basin2','Lavatorio 2','Baños',1.1,.55,.88,[b(0,0,0,1.1,.55,.88,white),b(0,0,.86,.95,.4,.02,glass)]],
 ['toilet1','Inodoro 1','Baños',.42,.7,.78,[b(0,.22,0,.42,.2,.78,white),b(0,-.12,.12,.4,.55,.37,white)]],
 ['bath1','Bañera 1','Baños',1.75,.8,.6,[b(0,0,0,1.75,.8,.6,white),b(0,0,.57,1.55,.58,.02,glass)]],
 ['car1','Auto 1','Vehículos',4.2,1.8,1.5,car(4.2,1.8,1.5,0x8096a4)],
 ['car2','Auto 2','Vehículos',4.7,1.9,1.55,car(4.7,1.9,1.55,0x526a7f)],
 ['suv1','SUV 1','Vehículos',4.85,2,1.8,car(4.85,2,1.8,0x91958f)],
 ['van1','Camioneta 1','Vehículos',5.1,2,2.15,car(5.1,2,2.15,white)],
 ['truck1','Camión 1','Vehículos',7.5,2.5,3,[...car(3,2.4,2.8,steel),b(2,0,.45,4.25,2.4,2.3,white)]],
 ['tree1','Árbol 1','Vegetación',2.6,2.6,5.5,tree(5.5,2.6)],
 ['tree2','Árbol 2','Vegetación',3.4,3.4,7.5,tree(7.5,3.4)],
 ['tree3','Árbol 3','Vegetación',4,4,9,tree(9,4)],
 ['shrub1','Arbusto 1','Vegetación',1.2,1.2,1.3,tree(1.3,1.2)],
 ['shrub2','Arbusto 2','Vegetación',1.8,1.8,1.8,tree(1.8,1.8)],
 ['bench1','Banco 1','Exterior',1.8,.55,.9,chair(1.8,.55)],
 ['lamp1','Farola 1','Exterior',.4,.4,3.5,[b(0,0,0,.1,.1,3.2,dark),b(0,0,3.2,.4,.4,.3,white)]],
 ['pergola1','Pérgola 1','Exterior',4,3,2.8,[...[-1.85,1.85].flatMap(x=>[-1.35,1.35].map(y=>b(x,y,0,.13,.13,2.7,wood))),...[-1.2,-.6,0,.6,1.2].map(y=>b(0,y,2.7,4,.1,.1,wood))]]
 ];
 A.push(
 ['bedSingle','Cama individual','Dormitorios',1,2.05,.92,[b(0,0,.08,1,2.05,.26,wood),b(0,-.04,.34,.96,1.9,.2,white),b(0,.96,.14,1,.12,.78,wood),b(0,.62,.54,.74,.36,.12,white)]],
 ['nightstand','Mesa de luz','Dormitorios',.5,.42,.56,[...cabinet(.5,.42,.52),b(0,-.23,.27,.18,.04,.03,steel),b(0,0,.52,.5,.42,.04,wood)]],
 ['dresser','Cómoda','Dormitorios',1.2,.5,.9,[...cabinet(1.2,.5,.9),... [.23,.46,.69].map(z=>b(0,-.28,z,.55,.05,.035,steel))]],
 ['tvConsole','Rack de TV','Living',1.8,.42,.48,[b(0,0,.06,1.8,.42,.42,wood),b(-.45,-.23,.14,.84,.035,.25,white),b(.45,-.23,.14,.84,.035,.25,white)]],
 ['television','Televisor 55 pulgadas','Living',1.24,.27,.8,[b(0,0,.07,1.24,.065,.73,dark),b(0,-.036,.09,1.18,.015,.66,glass),b(0,0,0,.6,.27,.07,steel)]],
 ['washingMachine','Lavarropas','Electrodomésticos',.6,.65,.85,[b(0,0,0,.6,.65,.85,white),b(0,-.34,.19,.4,.025,.4,glass),b(.17,-.34,.7,.16,.025,.08,dark)]],
 ['oven','Horno eléctrico','Electrodomésticos',.6,.56,.6,[b(0,0,0,.6,.56,.6,steel),b(0,-.29,.06,.55,.035,.39,dark),b(0,-.32,.43,.46,.045,.035,white)]],
 ['cooktop','Anafe cuatro hornallas','Electrodomésticos',.6,.52,.06,[b(0,0,0,.6,.52,.04,dark),...[-.14,.14].flatMap(x=>[-.12,.12].map(y=>b(x,y,.04,.17,.17,.02,steel)))]],
 ['shower','Ducha con mampara','Baños',.9,.9,2.05,[b(0,0,0,.9,.9,.08,white),b(-.43,0,.08,.035,.9,1.97,glass),b(0,.43,.08,.9,.035,1.97,glass),b(.31,.31,.9,.04,.04,1.02,steel)]],
 ['floorLamp','Lámpara de pie','Iluminación',.48,.48,1.65,[b(0,0,0,.34,.34,.04,dark),b(0,0,.04,.045,.045,1.32,steel),b(0,0,1.36,.48,.48,.29,white)]],
 ['pendantLamp','Lámpara colgante','Iluminación',.55,.55,.65,[b(0,0,0,.55,.55,.23,white),b(0,0,.23,.025,.025,.38,steel),b(0,0,.61,.12,.12,.04,dark)]],
 ['outdoorLounge','Reposera exterior','Exterior',.72,1.95,.66,[b(0,-.26,.18,.72,1.33,.16,white),b(0,.66,.18,.72,.63,.48,white),...legs(.72,1.72,.18)]]
 );
 A.forEach(a=>C[a[0]]={name:a[1],group:a[2],w:a[3],d:a[4],h:a[5],parts:a[6]});
 [['tree',3.2,6],['tree',4,8],['tree',2.5,4.5],['palm',3.8,7],['palm',3,5.5],['bush',2.1,1.6],['bush',2.8,2],['person',.6,1.75],['person',.55,1.65],['person',.6,1.82]].forEach((a,i)=>{
  C['cutout'+(i+1)]={name:(a[0]==='person'?'Persona':a[0]==='palm'?'Palmera':a[0]==='bush'?'Arbusto':'Árbol')+' 2.5D '+(i+1),group:a[0]==='person'?'2.5D Personas':'2.5D Vegetación',w:a[1],d:.05,h:a[2],parts:[],cutout:a[0],mount:a[0]==='person'?'face':'cross',legacy:true};
 });
 /* Biblioteca Blackline 2.5D: original ink-and-wash drawings (cad3d-entourage.js). */
 if(window.BlacklineEntourage)window.BlacklineEntourage.LIBRARY.forEach(function(e){
  C[e.id]={name:e.name,group:e.group,w:e.w,d:.05,h:e.h,parts:[],cutout:e.kind,mount:e.mount,entourage:true,detail:e.detail===true};
 });
})();

/* CAD3D_DETAIL_FURNITURE_V1 — original metric furniture. Legacy IDs remain
   loadable but are hidden from the catalogue when a detailed successor exists. */
(function(){
 var C=CAD3D_COMPONENTS, oak=0xa9825d, walnut=0x70523e, cream=0xe8e1d5, linen=0xc2b6a2, charcoal=0x3f4546, sage=0x7b8b80, brass=0xb69a68;
 function p(x,y,z,w,d,h,c,r){return [x,y,z,w,d,h,c,r||0];}
 function feet(w,d,h,c){return [-1,1].flatMap(x=>[-1,1].map(y=>p(x*(w/2-.09),y*(d/2-.09),0,.065,.065,h,c,.012)));}
 function add(id,name,group,w,d,h,parts,old){C[id]={name,group,w,d,h,parts,detail:true};if(old&&C[old])C[old].superseded=true;}
 function bed(id,name,w,d,h,c,old){
  var head=.13, top=.52, mw=w-.08, md=d-.20, my=-.04, parts=feet(w,d,.12,charcoal);
  parts.push(p(0,0,.12,w,d,.22,c,.035),p(0,my,.34,mw,md,.19,cream,.045),
   p(0,d/2-head/2,.14,w,head,h-.14,c,.045),
   p(0,d/2-head-.028,.48,w-.12,.06,h-.52,linen,.027),
   p(0,-d*.17,top,mw-.025,d*.59,.065,sage,.025),
   p(0,-d*.43,top+.043,mw-.025,d*.085,.035,linen,.014));
  var count=w>1.2?2:1;
  for(var i=0;i<count;i++)parts.push(p((i-(count-1)/2)*mw/count,d*.29,top+.005,mw/count-.095,.37,.13,cream,.058));
  add(id,name,'Dormitorios',w,d,h,parts,old);
 }
 function chest(id,name,w,d,h,n,c,old){
  var base=.10, t=.038, gap=.008, fh=(h-base-t*2-gap*(n+1))/n, parts=feet(w,d,base,charcoal);
  parts.push(p(0,.025,base,w,d-.11,h-base-t,c,.012),p(0,0,h-t,w,d,t,c,.012));
  for(var i=0;i<n;i++){var z=base+t+gap+i*(fh+gap);
   parts.push(p(0,-d/2+.024,z,w-.045,.024,fh,linen,.006),
   p(0,-d/2+.009,z+fh*.58,w*.33,.018,.021,brass,.008));}
  add(id,name,'Dormitorios',w,d,h,parts,old);
 }
 function wardrobe(id,name,w,d,h,n,c,old){
  var parts=[p(0,0,0,w-.10,d-.06,.07,charcoal,.005),p(0,.018,.07,w,d-.06,h-.07,c,.012)];
  for(var i=0;i<n;i++){var x=(i-(n-1)/2)*w/n, dw=w/n-.013;parts.push(p(x,-d/2+.018,.085,dw,.036,h-.11,cream,.009),p(x+dw*.35,-d/2+.008,h*.40,.025,.016,.40,brass,.007));}
  add(id,name,'Dormitorios',w,d,h,parts,old);
 }
 function sofa(id,name,w,d,h,c,n,old){
  var parts=feet(w,d,.12,charcoal), arm=.16, iw=w-2*arm, seatZ=.35, seatD=d-.23;
  parts.push(p(0,0,.12,w,d,.25,c,.055),p(0,d/2-.10,.33,w,.20,h-.33,c,.065));
  [-1,1].forEach(x=>parts.push(p(x*(w/2-arm/2),-.025,.29,arm,d-.05,.40,c,.065)));
  for(var i=0;i<n;i++){var x=(i-(n-1)/2)*iw/n;parts.push(p(x,-.08,seatZ,iw/n-.018,seatD,.14,c,.055),
   p(x,d/2-.185,.49,iw/n-.023,.16,h-.51,c,.065));}
  add(id,name,'Muebles',w,d,h,parts,old);
 }
 bed('detail-bed-single','Cama individual · lino y roble',1,2.05,.92,oak,'bedSingle');
 bed('detail-bed-double','Cama doble · cabecero tapizado',2,2.1,1.04,walnut,'bed');
 bed('detail-bed-queen','Cama queen · roble natural',1.65,2.1,1.02,oak);
 chest('detail-nightstand','Mesa de luz · dos cajones',.5,.42,.56,2,oak,'nightstand');
 chest('detail-dresser','Cómoda · cuatro cajones',1.2,.5,.9,4,walnut,'dresser');
 chest('detail-nightstand-wide','Mesa de luz · tres cajones',.60,.45,.62,3,walnut);
 wardrobe('detail-wardrobe','Placard · cuatro puertas',2.4,.65,2.5,4,oak,'wardrobe1');
 wardrobe('detail-wardrobe-wide','Placard · cinco puertas',3,.65,2.5,5,walnut,'wardrobe2');
 sofa('detail-sofa-two','Sofá de dos plazas · tapizado',2.1,.9,.9,linen,2,'sofa');
 sofa('detail-sofa-three','Sofá de tres plazas · tela verde',2.5,.95,.9,sage,3,'sofa2');
 sofa('detail-sofa-wide','Sofá de cuatro plazas · lino',3.1,1,.9,linen,4,'sofa3');
 sofa('detail-armchair','Sillón individual · tapizado',1,.95,.9,sage,1,'armchair1');
 sofa('detail-armchair-wide','Sillón lounge · lino',1.1,.95,.9,linen,1,'armchair2');
})();

/* Lightweight independent native furnishings for CAD2D conversion. */
Object.assign(CAD3D_COMPONENTS,{
 'bim-bidet':{name:'Bidet',group:'Baños',w:.38,d:.58,h:.42,parts:[[0,.05,0,.23,.34,.35,0xe5e4df],[0,0,.32,.38,.58,.10,0xe5e4df],[0,-.02,.405,.24,.34,.015,0xadc1c9],[0,.22,.42,.035,.035,.08,0x505d64]]},
 'bim-sink':{name:'Kitchen sink',group:'Cocinas',w:.8,d:.6,h:.9,parts:[[0,0,0,.8,.6,.86,0xb5a28c],[0,0,.86,.8,.6,.04,0x777f83],[0,0,.896,.55,.40,.005,0xadc1c9],[0,.24,.9,.035,.035,.18,0x505d64]]},
 'bim-range':{name:'Range',group:'Cocinas',w:.6,d:.62,h:.9,parts:[[0,0,0,.6,.62,.87,0xd5d7d6],[0,0,.87,.6,.62,.03,0x30373e],[0,-.32,.17,.48,.02,.45,0x454f54],...[-.14,.14].flatMap(x=>[-.14,.14].map(y=>[x,y,.9,.17,.17,.02,0x505d64]))]},
 'bim-table6':{name:'Dining set for six',group:'Muebles',w:1.8,d:1.9,h:.95,parts:[[0,0,.71,1.5,.85,.05,0xad8c69],...[-.62,.62].flatMap(x=>[-.32,.32].map(y=>[x,y,0,.07,.07,.71,0x505d64])),...[-.52,0,.52].flatMap(x=>[-.69,.69].flatMap(y=>[[x,y,.43,.43,.43,.07,0x987456],[x,y+Math.sign(y)*.19,.43,.43,.05,.52,0x987456],...[-.16,.16].flatMap(dx=>[-.16,.16].map(dy=>[x+dx,y+dy,0,.04,.04,.43,0x505d64]))]))]},
 'bim-table4':{name:'Dining set for four',group:'Muebles',w:1.5,d:1.8,h:.95,parts:[[0,0,.71,1.25,.8,.05,0xad8c69],...[-.48,.48].flatMap(x=>[-.30,.30].map(y=>[x,y,0,.07,.07,.71,0x505d64])),...[-.3,.3].flatMap(x=>[-.65,.65].flatMap(y=>[[x,y,.43,.43,.43,.07,0x987456],[x,y+Math.sign(y)*.19,.43,.43,.05,.52,0x987456],...[-.16,.16].flatMap(dx=>[-.16,.16].map(dy=>[x+dx,y+dy,0,.04,.04,.43,0x505d64]))]))]}
});

function cad3dDetailedPartGeometry(p,sx,sy,sz){
 var w=p[3]*sx,d=p[4]*sy,h=p[5]*sz;
 var radius=Math.min(p[7]||0,p[3]*.48,p[4]*.48,p[5]*.48);
 if(!radius)return boxGeom(w,d,h);
 // Rounded cuboid, sampled near the edges; each part remains actual mesh geometry.
 var a=[p[3]/2,p[4]/2,p[5]/2],g=new T.BoxGeometry(p[3],p[4],p[5],8,8,8),pos=g.attributes.position,n=g.attributes.normal;
 function remap(v,half){var i=Math.max(0,Math.min(8,Math.round((v/half+1)*4))),j=i-4;
  if(j===0)return 0;if(Math.abs(j)===1)return Math.sign(j)*(half-radius);
  return Math.sign(j)*(half-radius+radius*(Math.abs(j)-1)/3);}
 for(var i=0;i<pos.count;i++){
  var v=[remap(pos.getX(i),a[0]),remap(pos.getY(i),a[1]),remap(pos.getZ(i),a[2])],
   inner=v.map((q,k)=>Math.max(-a[k]+radius,Math.min(a[k]-radius,q))),
   delta=v.map((q,k)=>q-inner[k]),len=Math.hypot(...delta)||1;
  var normal=delta.map(q=>q/len),out=inner.map((q,k)=>q+normal[k]*radius);
  pos.setXYZ(i,out[0]*sx,out[1]*sy,(out[2]+a[2])*sz);
  var nn=[normal[0]/sx,normal[1]/sy,normal[2]/sz],nl=Math.hypot(...nn)||1;
  n.setXYZ(i,nn[0]/nl,nn[1]/nl,nn[2]/nl);
 }
 pos.needsUpdate=true;n.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();return g;
}
function cad3dDetailedPreview(c,spec){
 var polys=[],minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 function iso(x,y,z){return [(x+y)*.84,(x-y)*.40-z*.98,x-y+z*.8163265];}
 spec.parts.forEach(function(p){
  var g=cad3dDetailedPartGeometry(p,1,1,1),pos=g.attributes.position,idx=g.index;
  var points=Array.from({length:pos.count},(_,i)=>iso(pos.getX(i)+p[0],pos.getY(i)+p[1],pos.getZ(i)+p[2]));
  for(var i=0;i<(idx?idx.count:pos.count);i+=3){
   var ids=[0,1,2].map(j=>idx?idx.getX(i+j):i+j),pts=ids.map(j=>points[j]),a=pts[0],b=pts[1],e=pts[2];
   var area=(b[0]-a[0])*(e[1]-a[1])-(b[1]-a[1])*(e[0]-a[0]);
   if(area>=-1e-10)continue;
   var n=g.attributes.normal, nx=ids.reduce((v,j)=>v+n.getX(j),0),ny=ids.reduce((v,j)=>v+n.getY(j),0),nz=ids.reduce((v,j)=>v+n.getZ(j),0),nl=Math.hypot(nx,ny,nz)||1;
   var light=.67+.30*Math.max(0,(nx*.38-ny*.50+nz*.78)/nl);
   pts.forEach(q=>{minX=Math.min(minX,q[0]);maxX=Math.max(maxX,q[0]);minY=Math.min(minY,q[1]);maxY=Math.max(maxY,q[1]);});
   polys.push({pts,depth:(a[2]+b[2]+e[2])/3,color:p[6],light});
  }
  g.dispose();
 });
 if(!polys.length||maxX<=minX||maxY<=minY)return;
 var scale=Math.min(246/(maxX-minX),128/(maxY-minY)),dx=140-(minX+maxX)*scale/2,dy=74-(minY+maxY)*scale/2;
 c.save();var shadow=c.createRadialGradient(140,139,3,140,139,94);shadow.addColorStop(0,'rgba(45,36,25,.17)');shadow.addColorStop(1,'rgba(45,36,25,0)');c.translate(140,139);c.scale(1,.13);c.translate(-140,-139);c.fillStyle=shadow;c.fillRect(40,39,200,200);c.restore();
 polys.sort((a,b)=>a.depth-b.depth);
 polys.forEach(function(f){
  var rgb=[f.color>>16&255,f.color>>8&255,f.color&255].map(v=>Math.round(v*f.light));
  c.fillStyle=c.strokeStyle='rgb('+rgb.join(',')+')';c.lineWidth=.65;
  c.beginPath();f.pts.forEach((q,i)=>{if(i)c.lineTo(dx+q[0]*scale,dy+q[1]*scale);else c.moveTo(dx+q[0]*scale,dy+q[1]*scale);});c.closePath();c.fill();c.stroke();
 });
}

var cad3dEntourageCache={};
function cad3dCutoutCanvas(kind,id){
 if(window.BlacklineEntourage&&window.BlacklineEntourage.spec(id)){
  if(!cad3dEntourageCache[id])cad3dEntourageCache[id]=window.BlacklineEntourage.draw(id,1024);
  if(cad3dEntourageCache[id])return cad3dEntourageCache[id];
 }
 var canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;var ctx=canvas.getContext('2d');
 function ellipse(x,y,w,h,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();}
 function line(x,y,X,Y,width,color){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();}
 if(kind==='person'){
  line(105,310,93,488,24,'#363f44');line(151,310,161,488,24,'#363f44');
  line(128,180,128,317,54,'#667e89');line(109,200,65,321,18,'#667e89');line(147,200,183,314,18,'#667e89');
  ellipse(128,112,35,45,'#c79c79');ellipse(128,83,38,22,'#51463f');
 }else{
  var bush=kind==='bush',palm=kind==='palm',top=bush?320:130;
  if(!bush)line(128,492,128,top+45,palm?17:28,'#80644d');
  for(var i=0;i<12;i++){var a=i*2.399,rad=bush?74:palm?92:64;
   ellipse(128+Math.cos(a)*rad,top+45+Math.sin(a)*rad*.75,palm?60:48,palm?15:49,['#426e4e','#648757','#829968','#527b55'][i%4]);}
 }
 return canvas;
}
var cad3dCutoutTextureCache={};
function cad3dCutoutTexture(kind,id){
 if(cad3dCutoutTextureCache[id])return cad3dCutoutTextureCache[id];
 var tex=new T.CanvasTexture(cad3dCutoutCanvas(kind,id));tex.colorSpace=T.SRGBColorSpace;
 tex.anisotropy=Math.min(8,renderer?.capabilities?.getMaxAnisotropy?.()||1);
 cad3dCutoutTextureCache[id]=tex;return tex;
}


var cad3dPhotoTextures=new Map();
function cad3dPhotoTexture(image){
 if(cad3dPhotoTextures.has(image))return cad3dPhotoTextures.get(image);
 var tex=new T.TextureLoader().load(image);tex.colorSpace=T.SRGBColorSpace;cad3dPhotoTextures.set(image,tex);return tex;
}
// Keep textures used by the current scene; free deleted or hidden photographs after rebuild.
function cad3dPrunePhotoTextures(visible){
 var keep=new Set(visible.filter(r=>r.type==='block3d'&&r.cutoutSpec).map(r=>r.cutoutSpec.image));
 cad3dPhotoTextures.forEach(function(tex,image){if(!keep.has(image)){tex.dispose();cad3dPhotoTextures.delete(image);}});
}
var activeCAD3DBlock='chair',cad3dRemoteCatalogue=null,cad3dRemoteEpoch=0,cad3dRemotePending=false;
var CAD3D_LIBRARY_ROOT=new URL('assets/3d-object-library/v1/',document.baseURI);
function cad3dSafeLibraryFile(name,ext){return typeof name==='string'&&/^[a-z0-9-]+\.[a-z0-9]+$/i.test(name)&&name.toLowerCase().endsWith('.'+ext);}
async function cad3dLoadRemoteCatalogue(){
 if(cad3dRemoteCatalogue)return cad3dRemoteCatalogue;
 cad3dRemoteCatalogue=(async()=>{
  var response=await fetch(new URL('catalog.json',CAD3D_LIBRARY_ROOT),{cache:'no-cache'});
  if(!response.ok)throw Error('HTTP '+response.status);
  var data=await response.json();if(data.version!==1||!Array.isArray(data.items))throw Error('Catálogo 3D inválido');
  data.items.slice(0,10000).forEach(function(v){
   if(!v||!/^cloud-[a-z0-9-]{1,80}$/.test(v.id)||!cad3dSafeLibraryFile(v.model,'json')||!['svg','png','webp','jpg'].some(ext=>cad3dSafeLibraryFile(v.thumb,ext))||![v.w,v.d,v.h].every(n=>Number.isFinite(n)&&n>=.001&&n<=1000))return;
   var quality=cad3dGalleryQualityFromManifest(v);
   CAD3D_COMPONENTS[v.id]={name:String(v.name||v.id).slice(0,100),group:String(v.group||'Objetos').slice(0,60),w:v.w,d:v.d,h:v.h,parts:[],remote:true,model:v.model,thumb:v.thumb,quality:quality,detail:typeof v.replaces==='string'&&/^detail-[a-z0-9-]+$/.test(v.replaces),reviewSource:v.source,reviewAuthor:v.author,reviewLicense:v.license, ...(v.kind==='2.5d'?{cutout:'photo',mount:v.mount==='cross'?'cross':'face'}:{})};
   if(/^detail-[a-z0-9-]+$/.test(v.replaces||'')&&CAD3D_COMPONENTS[v.replaces]?.detail)CAD3D_COMPONENTS[v.replaces].superseded=true;
  });
  return true;
 })().catch(err=>{cad3dRemoteCatalogue=null;return false});
 return cad3dRemoteCatalogue;
}
function cad3dValidateRemoteParts(data){
 if(!data||data.version!==2||![data.w,data.d,data.h].every(n=>Number.isFinite(n)&&n>=.001&&n<=1000)||!Array.isArray(data.parts)||!data.parts.length||data.parts.length>100)throw Error('Modelo detallado inválido');
 var parts=data.parts.map(p=>{if(!Array.isArray(p)||p.length!==8||!p.every(Number.isFinite)||!p.slice(3,6).every(n=>n>0)||!Number.isInteger(p[6])||p[6]<0||p[6]>0xffffff||p[7]<0||p[7]>Math.min(...p.slice(3,6)))throw Error('Pieza 3D inválida');if(Math.abs(p[0])+p[3]/2>data.w/2+.001||Math.abs(p[1])+p[4]/2>data.d/2+.001||p[2]<0||p[2]+p[5]>data.h+.001)throw Error('Pieza fuera de dimensiones');return p.slice();});
 return {version:2,w:data.w,d:data.d,h:data.h,parts,detail:true,name:String(data.name||'Modelo 3D').slice(0,100)};
}
function cad3dValidatePhotoCutout(data){
 if(!data||data.version!==3||![data.w,data.d,data.h].every(n=>Number.isFinite(n)&&n>=.001&&n<=1000)||!['face','cross'].includes(data.mount)||typeof data.image!=='string'||data.image.length>4000000||!/^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data.image))throw Error('Recorte fotográfico inválido');
 return {version:3,w:data.w,d:data.d,h:data.h,mount:data.mount,cutout:'photo',image:data.image,name:String(data.name||'Recorte fotográfico').slice(0,100)};
}
async function cad3dFetchRemoteModel(spec){
 var res=await fetch(new URL(spec.model,CAD3D_LIBRARY_ROOT),{cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error('Modelo no disponible · HTTP '+res.status);
 if(Number(res.headers.get('content-length'))>18000000)throw Error('Modelo mayor a 18 MB');
 var raw=await res.text();if(raw.length>18000000)throw Error('Modelo mayor a 18 MB');
 var data=JSON.parse(raw),p=data.meshVertices;
 if(data.version===3){var cutout=cad3dValidatePhotoCutout(data);if(spec.cutout!=='photo'||cutout.mount!==spec.mount||['w','d','h'].some(k=>Math.abs(cutout[k]-spec[k])>.001))throw Error('Dimensiones de recorte inconsistentes');return {cutout};}
 if(spec.cutout)throw Error('Expected photographic cutout model');
 if(data.version===2){var detail=cad3dValidateRemoteParts(data);if(['w','d','h'].some(k=>Math.abs(detail[k]-spec[k])>.001))throw Error('Dimensiones de catálogo inconsistentes');return {detail};}
 if(data.version!==1||!Array.isArray(p)||!p.length||p.length%9||p.length>1080000||!p.every(v=>Number.isFinite(v)&&Math.abs(v)<=1.00001))throw Error('Geometría 3D inválida');
 return {meshVertices:p,materialColor:/^#[0-9a-f]{6}$/i.test(data.materialColor||'')?data.materialColor:'#b6bdc0'};
}
var cad3dBlockView='3d',cad3dBlockCategory='all',cad3dShowProvisional=false,cad3dGalleryPage=0;
// A realism label requires a human review and a documented redistributable source.
function cad3dGalleryQualityFromManifest(v){
 var q=v.quality,date=v.review?.date||'',parsed=new Date(date);
 var approved=v.review?.approved===true&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===date&&typeof v.review.reviewer==='string'&&v.review.reviewer.trim().length>0;
 var source=false;
 if(v.source==='Blackline original')source=v.license==='Blackline original';
 else if(typeof v.source==='string'){try{var u=new URL(v.source);source=u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password&&v.license!=='Blackline original';}catch(e){}}
 var author=typeof v.author==='string'&&v.author.trim().length>0;
 var license=['CC0-1.0','CC-BY-4.0','Blackline original','Public Domain'].includes(v.license);
 return approved&&source&&author&&license&&['realistic','semirealistic'].includes(q)?q:'provisional';
}
function cad3dGalleryQuality(spec){return spec.quality==='realistic'?'Realista · revisado':spec.quality==='semirealistic'?'Semirrealista · revisado':spec.detail?'Detallado · pendiente de revisión':'Provisional · no realista';}
function cad3dGalleryVisible(spec){return !spec.superseded&&!(spec.legacy&&window.BlacklineEntourage)&&(cad3dShowProvisional||spec.detail||['realistic','semirealistic'].includes(spec.quality));}
function cad3dBlockKind(spec){return spec.cutout?'2.5d':'3d';}
// Cap live gallery cards and local thumbnail generation per page, independent of catalogue size.
function cad3dGalleryPageSlice(ids,page){
 var size=48,total=ids.length,pages=Math.max(1,Math.ceil(total/size));
 var index=Math.max(0,Math.min(pages-1,Number.isFinite(page)?Math.floor(page):0));
 return {ids:ids.slice(index*size,(index+1)*size),index,pages,total};
}
function cad3dGalleryRank(spec){return spec.quality==='realistic'?0:spec.quality==='semirealistic'?1:spec.detail?2:3;}
var cad3dPreviewCache={};
function cad3dBlockPreview(spec,id){
 // Preview is derived from the actual block definition, not a category icon.
 if(spec.remote)return '<img alt="" loading="lazy" decoding="async" draggable="false" src="'+escapeHtml(new URL(spec.thumb,CAD3D_LIBRARY_ROOT).href)+'">';
 if(cad3dPreviewCache[id])return cad3dPreviewCache[id];
 var canvas=document.createElement('canvas');canvas.width=280;canvas.height=160;
 var c=canvas.getContext('2d');c.clearRect(0,0,280,160);
 if(spec.cutout){
  var source=cad3dCutoutCanvas(spec.cutout,id);
  var ratio=Math.max(.18,Math.min(1.35,spec.w/spec.h));
  var h=144,w=Math.min(226,Math.max(28,h*ratio));
  c.drawImage(source,140-w/2,8,w,h);
 }else if(spec.detail&&T){
  cad3dDetailedPreview(c,spec);
 }else{
  var parts=spec.parts||[], polys=[], minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  var iso=function(x,y,z){return {x:(x-y)*.84,y:(x+y)*.40-z*.98};};
  parts.forEach(function(p){
   var x=p[0],y=p[1],z=p[2],w=p[3],d=p[4],h=p[5];
   var verts=[[x-w/2,y-d/2,z],[x+w/2,y-d/2,z],[x+w/2,y+d/2,z],[x-w/2,y+d/2,z],
    [x-w/2,y-d/2,z+h],[x+w/2,y-d/2,z+h],[x+w/2,y+d/2,z+h],[x-w/2,y+d/2,z+h]].map(function(v){return iso(v[0],v[1],v[2]);});
   var faces=[[3,2,6,7],[1,2,6,5],[4,5,6,7]];
   faces.forEach(function(face,i){
    var pts=face.map(function(n){return verts[n];});
    pts.forEach(function(pt){minX=Math.min(minX,pt.x);maxX=Math.max(maxX,pt.x);minY=Math.min(minY,pt.y);maxY=Math.max(maxY,pt.y);});
    polys.push({pts:pts,depth:x+y+z+i*.001,shade:[.77,.65,1][i],color:p[6]});
   });
  });
  if(isFinite(minX)&&maxX>minX&&maxY>minY){
   var scale=Math.min(250/(maxX-minX),134/(maxY-minY)),dx=140-(minX+maxX)*scale/2,dy=79-(minY+maxY)*scale/2;
   polys.sort(function(a,b){return a.depth-b.depth;});
   polys.forEach(function(face){
    var col=face.color||0x8c9ba3,red=(col>>16)&255,green=(col>>8)&255,blue=col&255;
    c.fillStyle='rgb('+Math.round(red*face.shade)+','+Math.round(green*face.shade)+','+Math.round(blue*face.shade)+')';
    c.strokeStyle='rgba(19,32,42,.55)';c.lineWidth=1;
    c.beginPath();face.pts.forEach(function(v,i){var px=dx+v.x*scale,py=dy+v.y*scale;if(i)c.lineTo(px,py);else c.moveTo(px,py);});
    c.closePath();c.fill();c.stroke();
   });
  }
 }
 var img='<img alt="" loading="lazy" draggable="false" src="'+canvas.toDataURL('image/png')+'">';
 if(!spec.detail||T)cad3dPreviewCache[id]=img;return img;
}
function cad3dBlockCatalogItems(){
 var ids=Object.keys(CAD3D_COMPONENTS).filter(function(id){
  var spec=CAD3D_COMPONENTS[id];
  if(!cad3dGalleryVisible(spec))return false; // legacy assets remain loadable; no silent deletion
  return cad3dBlockKind(spec)===cad3dBlockView&&
    (cad3dBlockCategory==='all'||spec.group===cad3dBlockCategory);
 });
 var norm=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
 var search=norm(root.querySelector('.cad3dBlockSearch').value).trim();
 var synonyms={sofa:'sofa couch living',silla:'chair seat',mesa:'table',cama:'bed',sillon:'armchair chair',inodoro:'toilet wc',lavatorio:'sink basin',auto:'car vehicle',arbol:'tree plant',heladera:'fridge refrigerator',escritorio:'desk office',banera:'bath bathtub',lampara:'lamp light',televisor:'tv television'};
 ids=ids.filter(function(id){var d=CAD3D_COMPONENTS[id],label=norm(d.name+' '+d.group+' '+id);var words=Object.keys(synonyms).filter(k=>label.includes(k)).map(k=>synonyms[k]).join(' ');return search.split(/\s+/).every(w=>(label+' '+words).includes(w));});
 ids.sort(function(a,b){return cad3dGalleryRank(CAD3D_COMPONENTS[a])-cad3dGalleryRank(CAD3D_COMPONENTS[b])||CAD3D_COMPONENTS[a].name.localeCompare(CAD3D_COMPONENTS[b].name)||a.localeCompare(b);});
 var page=cad3dGalleryPageSlice(ids,cad3dGalleryPage);cad3dGalleryPage=page.index;
 var holder=root.querySelector('.cad3dBlockResults'),pager=root.querySelector('.cad3dGalleryPager');
 pager.hidden=page.pages<=1;
 pager.querySelector('[data-gallery-page="prev"]').disabled=page.index===0;
 pager.querySelector('[data-gallery-page="next"]').disabled=page.index>=page.pages-1;
 pager.querySelector('[data-gallery-page-label]').textContent=(page.index+1)+' / '+page.pages;
 root.querySelector('.cad3dBlockCount').textContent=page.total+' components · '+(page.total?(page.index*48+1)+'–'+Math.min(page.total,(page.index+1)*48):'0');
 if(!ids.length){holder.innerHTML='<div class="cad3dBlockEmpty">'+(cad3dBlockView==='photo'?'': 'Sin componentes revisados o detallados para estos filtros. Activá los provisionales si necesitás un bloque básico.')+'</div>';return;}
 holder.innerHTML='<div class="cad3dBlockGrid">'+page.ids.map(function(id){
  var spec=CAD3D_COMPONENTS[id];
  return '<button type="button" class="cad3dBlockCard" data-3d-block="'+id+'" title="Insertar '+escapeHtml(spec.name)+'">'+
    '<span class="cad3dBlockPreview">'+cad3dBlockPreview(spec,id)+'</span>'+
    '<span class="cad3dBlockName">'+escapeHtml(spec.name)+'</span>'+
    '<span class="cad3dBlockMeta">'+escapeHtml(spec.group)+' · '+(spec.cutout?'2.5D':'3D')+' · '+[spec.w,spec.d,spec.h].map(n=>Number(n.toFixed(2))).join(' × ')+' m</span><span class="cad3dBlockMeta">'+escapeHtml(cad3dGalleryQuality(spec))+'</span>'+(['realistic','semirealistic'].includes(spec.quality)?'<span class="cad3dBlockMeta">'+escapeHtml(spec.reviewAuthor+' · '+spec.reviewLicense)+'</span>':'')+'</button>';
 }).join('')+'</div>';
}
function cad3dRefreshBlockCatalog(){
 if(!root)return;
 var panel=root.querySelector('.block3DPanel');if(!panel)return;
 panel.querySelectorAll('[data-block-kind]').forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.blockKind===cad3dBlockView));});
 var groups=[...new Set(Object.keys(CAD3D_COMPONENTS).filter(id=>cad3dGalleryVisible(CAD3D_COMPONENTS[id])&&cad3dBlockKind(CAD3D_COMPONENTS[id])===cad3dBlockView).map(id=>CAD3D_COMPONENTS[id].group))];
 if(cad3dBlockCategory!=='all'&&!groups.includes(cad3dBlockCategory))cad3dBlockCategory='all';
 panel.querySelector('.cad3dBlockFilters').innerHTML=[['all','Todas']].concat(groups.map(g=>[g,g.replace(/^2.5D /,'')])).map(function(g){
  return '<button type="button" class="cad3dBlockFilter" data-block-category="'+escapeHtml(g[0])+'" aria-pressed="'+String(g[0]===cad3dBlockCategory)+'">'+escapeHtml(g[1])+'</button>';
 }).join('');
 var count=Object.keys(CAD3D_COMPONENTS).filter(id=>cad3dGalleryVisible(CAD3D_COMPONENTS[id])&&cad3dBlockKind(CAD3D_COMPONENTS[id])===cad3dBlockView).length;
 var empty=panel.querySelector('.cad3dBlockEmptyNotice');
 empty.hidden=cad3dBlockView!=='photo';
 panel.querySelector('.cad3dBlockResults').hidden=cad3dBlockView==='photo';
 panel.querySelector('.cad3dBlockFilters').hidden=cad3dBlockView==='photo';
 panel.querySelector('.cad3dBlockSearch').hidden=cad3dBlockView==='photo';
 panel.querySelector('.cad3dBlockCount').textContent=cad3dBlockView==='photo'?
 'Fotografías reales: sin elementos cargados':
 count+' componentes disponibles · clic para insertar';
 if(cad3dBlockView!=='photo')cad3dBlockCatalogItems();
}
function cad3DBlockCatalog(){
 return '<details class="block3DMenu"><summary class="btn" aria-label="Galería 3D de objetos" title="Galería 3D · Mobiliario, sanitarios, vehículos, vegetación y objetos">'+ico('cube')+'<span>GALLERY 3D</span></summary><div class="block3DPanel">'+
 '<header class="cad3dObjectTitle"><strong>GALLERY 3D · OBJETOS</strong><button type="button" class="btn" data-object-gallery-close aria-label="Cerrar galería">×</button></header><small>Elegí un objeto y hacé clic en el modelo para colocarlo.</small>'+
 '<div class="cad3dBlockTabs" role="tablist" aria-label="Tipo de componente">'+
 '<button type="button" class="cad3dBlockTab" role="tab" data-block-kind="3d" aria-selected="true">3D Models</button>'+
 '<button type="button" class="cad3dBlockTab" role="tab" data-block-kind="2.5d" aria-selected="false">2.5D Cutouts</button>'+
 '</div>'+
 '<input class="cad3dBlockSearch" type="search" placeholder="Search components..." aria-label="Buscar componentes">'+
 '<label class="cad3dBlockMeta"><input type="checkbox" data-gallery-provisional> Mostrar componentes provisionales (esquemáticos / no revisados)</label>'+
 '<div class="cad3dBlockFilters" role="group" aria-label="Categorías"></div>'+
 '<div class="cad3dBlockResults"></div><div class="cad3dGalleryPager" hidden><button type="button" class="btn" data-gallery-page="prev" aria-label="Previous page">‹</button> <small data-gallery-page-label aria-live="polite"></small> <button type="button" class="btn" data-gallery-page="next" aria-label="Next page">›</button></div>'+
 '<div class="cad3dBlockEmpty cad3dBlockEmptyNotice" hidden>Los recortes fotográficos son imágenes PNG/WebP con transparencia. Todavía no hay fotografías reales incorporadas en esta biblioteca; los recortes esquemáticos están en la pestaña 2.5D.</div>'+
 '<small class="cad3dBlockCount" aria-live="polite"></small></div></details>';
}

/* CAD3D_OBJ_IMPORT_V1 — local Wavefront OBJ triangle import (SketchUp: export 3D Model as OBJ).
   No remote uploading; imported geometry is stored in the document records. */

/* CAD3D_MESH_FORMATS_V2 — local mesh imports; no external upload or server dependency. */
function cad3dImportTriangles(vertices,faces,fileName){
 if(!faces.length||faces.length>120000)throw Error('No hay triángulos válidos o el modelo supera 120.000 caras');
 var min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],triangles=[];
 faces.forEach(function(face){
  if(face.length<3||face.some(function(i){return !Number.isInteger(i)||i<0||i>=vertices.length;}))return;
  for(var j=1;j<face.length-1;j++)triangles.push(face[0],face[j],face[j+1]);
 });
 if(!triangles.length||triangles.length>360000)throw Error('Malla inválida o demasiado grande');
 triangles.forEach(function(idx){var v=vertices[idx];for(var k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}});
 if(!min.every(Number.isFinite)||!max.every(Number.isFinite))throw Error('La malla contiene coordenadas inválidas');
 var size=max.map(function(v,k){return Math.max(.001,v-min[k]);});
 var coords=[];
 triangles.forEach(function(i){var v=vertices[i];for(var j=0;j<3;j++)coords.push((v[j]-(j===2?min[j]:(min[j]+max[j])/2))/size[j]);});
 var rec=newRecord('imported3d');
 Object.assign(rec,{name:fileName.replace(/\.[^.]+$/,''),meshVertices:coords,x:0,y:0,z:0,w:size[0],d:size[1],h:size[2]});
 records.push(rec);selected=[rec.id];redraw();renderProps();
 text(fileName+' importado · '+(triangles.length/3)+' triángulos · geometría editable por escala/posición');
}
/* BIM class from an object name: our own exports (Muro_12, Puerta_12_3…) and common names from other programs. */
function cad3dBimClassFromName(name){
 const n=String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const rules=[['door',/^puerta|door/],['window',/^ventana|window|glazing/],['wall',/^muro|wall|pared|tabique/],['roof',/^techo|roof|cubierta/],['stair',/^escalera|stair/],['railing',/^baranda|rail|pasamano|guardrail/],
  ['column',/^columna|column|pilar/],['beam',/^viga|beam/],['slab',/^losa|^piso|slab|floor/],['plant',/^vegetacion|tree|plant|arbol|shrub|bush/],['furniture',/^mobiliario|furniture|chair|silla|table|mesa|sofa|bed|cama|desk|cabinet|mueble/]];
 for(const [k,re] of rules)if(re.test(n))return k;
 return null;
}
/* Several named objects from one file → one editable record each, at its real position, with its colour and BIM class. */
function cad3dImportObjects(objects,fileName){
 objects=objects.filter(o=>o.faces.length);
 const total=objects.reduce((t,o)=>t+o.faces.reduce((u,f)=>u+Math.max(0,f.length-2),0),0);
 if(!objects.length||total>120000)throw Error('No hay triángulos válidos o el modelo supera 120.000 caras');
 if(objects.length>600)throw Error('El archivo tiene más de 600 objetos: agrupalos antes de importar');
 const added=[];cad3dHistoryStart();
 for(const o of objects){
  const tris=[];for(const f of o.faces){if(f.length<3||f.some(i=>!Number.isInteger(i)||i<0||i>=o.vertices.length))continue;for(let j=1;j<f.length-1;j++)tris.push(f[0],f[j],f[j+1]);}
  if(!tris.length)continue;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const i of tris){const v=o.vertices[i];for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}
  if(!min.every(Number.isFinite)||!max.every(Number.isFinite))throw Error('La malla contiene coordenadas inválidas');
  const size=max.map((v,k)=>Math.max(.001,v-min[k])),c=[(min[0]+max[0])/2,(min[1]+max[1])/2,min[2]],coords=[];
  for(const i of tris){const v=o.vertices[i];for(let j=0;j<3;j++)coords.push((v[j]-c[j])/size[j]);}
  const rec=newRecord('imported3d'),cls=cad3dBimClassFromName(o.name);
  Object.assign(rec,{name:String(o.name||fileName.replace(/\.[^.]+$/,'')).slice(0,80),meshVertices:coords,x:c[0],y:c[1],z:c[2],w:size[0],d:size[1],h:size[2],rot:0});
  if(Number.isInteger(o.color))rec.materialColor=o.color;if(cls)rec.ifcClass=cls;
  if(o.props){if(o.props.ifcClass)rec.ifcClass=o.props.ifcClass;else if(o.props.ifcClass===null)delete rec.ifcClass;if(o.props.ifcGuid)rec.ifcGuid=o.props.ifcGuid;if(o.props.ifcSourceClass)rec.ifcSourceClass=o.props.ifcSourceClass;}
  records.push(rec);added.push(rec.id);
 }
 selected=added;redraw();renderProps();cad3dHistoryCapture?.();
 text(fileName+' importado · '+added.length+' objetos · '+total+' triángulos · posiciones y colores conservados');
}
/* Any IFC (IFC2X3 / IFC4 from any BIM program): web-ifc (MPL-2.0, local WASM) builds the
   geometry; each element becomes an editable object with its IFC class, name, GlobalId and colour. */
let cad3dWebIfcPromise=null;
function cad3dLoadWebIfc(){
 if(window.WebIFC)return Promise.resolve(window.WebIFC);
 if(!cad3dWebIfcPromise)cad3dWebIfcPromise=new Promise((ok,fail)=>{const sc=document.createElement('script');sc.src=new URL('assets/vendor/web-ifc/web-ifc-api-iife.js?v=0.0.66',document.baseURI).href;sc.onload=()=>window.WebIFC?ok(window.WebIFC):fail(Error('web-ifc no disponible'));sc.onerror=()=>{cad3dWebIfcPromise=null;fail(Error('No se pudo cargar el lector IFC'));};document.head.append(sc);});
 return cad3dWebIfcPromise;
}
const CAD3D_IFC_CLASS={IFCWALL:'wall',IFCWALLSTANDARDCASE:'wall',IFCCURTAINWALL:'wall',IFCDOOR:'door',IFCWINDOW:'window',IFCSLAB:'slab',IFCCOVERING:'slab',IFCROOF:'roof',IFCSTAIR:'stair',IFCSTAIRFLIGHT:'stair',IFCRAMP:'stair',IFCRAILING:'railing',
 IFCCOLUMN:'column',IFCBEAM:'beam',IFCMEMBER:'beam',IFCFOOTING:'footing',IFCFURNISHINGELEMENT:'furniture',IFCFURNITURE:'furniture',IFCGEOGRAPHICELEMENT:'plant'};
async function cad3dImportIFCWeb(buffer,fileName){
 text('Leyendo IFC '+fileName+'…');
 const W=await cad3dLoadWebIfc(),api=new W.IfcAPI();
 api.SetWasmPath(new URL('assets/vendor/web-ifc/',document.baseURI).href,true);await api.Init();
 const id=api.OpenModel(new Uint8Array(buffer));
 try{
  const schema=api.GetModelSchema?.(id)||'IFC',objects=[],skipped=new Map();let tris=0;
  api.StreamAllMeshes(id,m=>{
   const type=String(api.GetNameFromTypeCode(api.GetLineType(id,m.expressID))||'').toUpperCase();
   if(type==='IFCSPACE'||type==='IFCOPENINGELEMENT'||type==='IFCSITE')return;
   let line=null;try{line=api.GetLine(id,m.expressID);}catch(e){}
   const label=line?.Name?.value||line?.LongName?.value||type.replace(/^IFC/,''),guid=line?.GlobalId?.value,byColor=new Map();
   for(let i=0;i<m.geometries.size();i++){
    const pg=m.geometries.get(i),g=api.GetGeometry(id,pg.geometryExpressID),v=api.GetVertexArray(g.GetVertexData(),g.GetVertexDataSize()),ix=api.GetIndexArray(g.GetIndexData(),g.GetIndexDataSize()),T=pg.flatTransformation;
    const col=pg.color,key=[col.x,col.y,col.z,col.w].map(c=>Math.round(c*255)).join(',');
    let o=byColor.get(key);if(!o){o={name:label,vertices:[],faces:[],color:(Math.round(col.x*255)<<16)|(Math.round(col.y*255)<<8)|Math.round(col.z*255),props:{ifcClass:CAD3D_IFC_CLASS[type]||null,ifcGuid:guid,ifcSourceClass:type}};byColor.set(key,o);}
    const base=o.vertices.length;
    for(let j=0;j<v.length;j+=6){const x=v[j],y=v[j+1],z=v[j+2],X=T[0]*x+T[4]*y+T[8]*z+T[12],Y=T[1]*x+T[5]*y+T[9]*z+T[13],Z=T[2]*x+T[6]*y+T[10]*z+T[14];o.vertices.push([X,-Z,Y]);}
    for(let j=0;j+2<ix.length;j+=3){o.faces.push([base+ix[j],base+ix[j+1],base+ix[j+2]]);if(++tris>120000)throw Error('El IFC supera 120.000 triángulos: aislá un sector o nivel antes de importar');}
    g.delete?.();
   }
   for(const o of byColor.values())objects.push(o);
   if(!byColor.size)skipped.set(type,(skipped.get(type)||0)+1);
  });
  if(!objects.length)throw Error('El IFC no tiene geometría visible');
  // Each element keeps its GlobalId only once (first colour part) so re-export does not duplicate identifiers.
  const seen=new Set();for(const o of objects){if(o.props.ifcGuid&&seen.has(o.props.ifcGuid))delete o.props.ifcGuid;else if(o.props.ifcGuid)seen.add(o.props.ifcGuid);}
  cad3dImportObjects(objects,fileName);
  const counts={};objects.forEach(o=>{const k=o.props.ifcSourceClass.replace(/^IFC/,'');counts[k]=(counts[k]||0)+1;});
  text(fileName+' ('+schema+') importado · '+Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(e=>e[1]+' '+e[0]).join(' · ')+' · '+tris+' triángulos');
 }finally{api.CloseModel(id);}
}
/* Static 3D Studio binary meshes; local import, no external dependencies. */
function cad3dParse3DS(buffer,name){
 var dv=new DataView(buffer),objects=[],mats={},total=0,nverts=0;
 function chunk(at,end){
  if(at+6>end)throw Error('Cabecera 3DS incompleta');
  var id=dv.getUint16(at,true),length=dv.getUint32(at+2,true);
  if(length<6||length>end-at)throw Error('Bloque 3DS inválido o truncado');
  return {id:id,start:at+6,end:at+length};
 }
 function children(start,end,visit){for(var at=start;at<end;){var c=chunk(at,end);visit(c);at=c.end;}}
 function cstr(at,end){var s='';while(at<end&&dv.getUint8(at)!==0)s+=String.fromCharCode(dv.getUint8(at++));if(at>=end)throw Error('Nombre 3DS truncado');return {s:s,next:at+1};}
 function colour(c){var out=null;children(c.start,c.end,function(k){if((k.id===0x0011||k.id===0x0012)&&k.start+3<=k.end)out=(dv.getUint8(k.start)<<16)|(dv.getUint8(k.start+1)<<8)|dv.getUint8(k.start+2);else if((k.id===0x0010||k.id===0x0013)&&k.start+12<=k.end&&out==null)out=(Math.round(dv.getFloat32(k.start,true)*255)<<16)|(Math.round(dv.getFloat32(k.start+4,true)*255)<<8)|Math.round(dv.getFloat32(k.start+8,true)*255);});return out;}
 function mesh(c,objName){
  var points=null,indices=null,groups=[];
  children(c.start,c.end,function(part){
   var at=part.start;if(part.id!==0x4110&&part.id!==0x4120)return;
   if(at+2>part.end)throw Error('Malla 3DS incompleta');
   var n=dv.getUint16(at,true);at+=2;
   if(part.id===0x4110){
    if(at+n*12>part.end||nverts+n>400000)throw Error('Vértices 3DS inválidos o excesivos');nverts+=n;
    points=[];for(var i=0;i<n;i++,at+=12){var v=[dv.getFloat32(at,true),dv.getFloat32(at+4,true),dv.getFloat32(at+8,true)];if(!v.every(Number.isFinite))throw Error('Coordenadas 3DS inválidas');points.push(v);}
   }else{
    if(at+n*8>part.end||total+n>120000)throw Error('Caras 3DS inválidas o excesivas');total+=n;
    indices=[];for(var i=0;i<n;i++,at+=8)indices.push([dv.getUint16(at,true),dv.getUint16(at+2,true),dv.getUint16(at+4,true)]);
    if(at<part.end)children(at,part.end,function(g){if(g.id!==0x4130)return;var nm=cstr(g.start,g.end),k=dv.getUint16(nm.next,true),list=[];for(var j=0;j<k&&nm.next+2+j*2+2<=g.end;j++)list.push(dv.getUint16(nm.next+2+j*2,true));groups.push({mat:nm.s,faces:list});});
   }
  });
  if(!points||!indices||!indices.length)return;
  if(indices.some(f=>f.some(i=>i>=points.length)))throw Error('Índice de cara 3DS inválido');
  if(!groups.length)groups=[{mat:null,faces:indices.map((_,i)=>i)}];
  groups.forEach(function(g){var faces=g.faces.filter(i=>i<indices.length).map(i=>indices[i]);if(faces.length)objects.push({name:objName,vertices:points,faces:faces,color:g.mat!=null&&mats[g.mat]!=null?mats[g.mat]:null});});
 }
 var main=chunk(0,dv.byteLength);if(main.id!==0x4d4d)throw Error('Cabecera 3DS inválida');
 children(main.start,main.end,function(c){
  if(c.id!==0x3d3d)return;
  children(c.start,c.end,function(o){
   if(o.id===0xAFFF){var mname=null,col=null;children(o.start,o.end,function(m){if(m.id===0xA000)mname=cstr(m.start,m.end).s;if(m.id===0xA020)col=colour(m);});if(mname!=null)mats[mname]=col;return;}
   if(o.id!==0x4000)return;
   var nm=cstr(o.start,o.end);
   children(nm.next,o.end,function(m){if(m.id===0x4100)mesh(m,nm.s);});
  });
 });
 if(!objects.length)throw Error('El archivo 3DS no contiene mallas estáticas válidas');
 // Static Z-up vertex positions; keyframe transforms and textures are not part of this import.
 if(objects.length===1)return cad3dImportTriangles(objects[0].vertices,objects[0].faces,name);
 cad3dImportObjects(objects,name);
}
/* COLLADA (.dae from common 3D programs): geometries, nested nodes / instance_node, transforms,
   material colours, unit and up axis. */
function cad3dParseDAE(textContent,name){
 const doc=new DOMParser().parseFromString(textContent,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('DAE: XML inválido');
 const byId=new Map();doc.querySelectorAll('[id]').forEach(e=>byId.set(e.getAttribute('id'),e));
 const ref=u=>byId.get(String(u||'').replace(/^#/,''));
 const meter=Number(doc.querySelector('asset > unit')?.getAttribute('meter'))||1,up=(doc.querySelector('asset > up_axis')?.textContent||'Y_UP').trim();
 const nums=t=>String(t||'').trim().split(/\s+/).filter(Boolean).map(Number);
 const mul=(A,B)=>{const C=new Array(16).fill(0);for(let r=0;r<4;r++)for(let c=0;c<4;c++)for(let k=0;k<4;k++)C[r*4+c]+=A[r*4+k]*B[k*4+c];return C;};
 const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 function nodeMatrix(n){let M=I;for(const t of n.children){const v=nums(t.textContent);let X=null;
  if(t.localName==='matrix'&&v.length===16)X=v;
  else if(t.localName==='translate'&&v.length===3)X=[1,0,0,v[0],0,1,0,v[1],0,0,1,v[2],0,0,0,1];
  else if(t.localName==='scale'&&v.length===3)X=[v[0],0,0,0,0,v[1],0,0,0,0,v[2],0,0,0,0,1];
  else if(t.localName==='rotate'&&v.length===4){const l=Math.hypot(v[0],v[1],v[2])||1,[x,y,z]=[v[0]/l,v[1]/l,v[2]/l],a=v[3]*Math.PI/180,c=Math.cos(a),s=Math.sin(a),k=1-c;X=[c+x*x*k,x*y*k-z*s,x*z*k+y*s,0,y*x*k+z*s,c+y*y*k,y*z*k-x*s,0,z*x*k-y*s,z*y*k+x*s,c+z*z*k,0,0,0,0,1];}
  if(X)M=mul(M,X);}return M;}
 function effectColor(matId){const m=ref(matId);const fx=ref(m?.querySelector('instance_effect')?.getAttribute('url'));const c=fx?.querySelector('diffuse color');if(!c)return null;const v=nums(c.textContent);return v.length>=3?(Math.round(v[0]*255)<<16)|(Math.round(v[1]*255)<<8)|Math.round(v[2]*255):null;}
 const objects=[];let total=0;
 function emit(geom,M,nodeName,binds){
  const mesh=geom?.querySelector(':scope > mesh');if(!mesh)return;
  const vtx=mesh.querySelector(':scope > vertices'),posSrc=ref(vtx?.querySelector('input[semantic="POSITION"]')?.getAttribute('source'));
  const arr=nums(posSrc?.querySelector('float_array')?.textContent),stride=Number(posSrc?.querySelector('accessor')?.getAttribute('stride'))||3;
  const pts=[];for(let i=0;i+2<arr.length;i+=stride){const x=arr[i],y=arr[i+1],z=arr[i+2];let X=M[0]*x+M[1]*y+M[2]*z+M[3],Y=M[4]*x+M[5]*y+M[6]*z+M[7],Z=M[8]*x+M[9]*y+M[10]*z+M[11];X*=meter;Y*=meter;Z*=meter;pts.push(up==='Y_UP'?[X,-Z,Y]:up==='X_UP'?[Y,Z,X]:[X,Y,Z]);}
  mesh.querySelectorAll(':scope > triangles, :scope > polylist, :scope > polygons').forEach(prim=>{
   const inputs=[...prim.querySelectorAll(':scope > input')],off=Number(inputs.find(i=>i.getAttribute('semantic')==='VERTEX')?.getAttribute('offset')||0),sz=Math.max(1,...inputs.map(i=>Number(i.getAttribute('offset')||0)+1));
   const faces=[],counts=prim.localName==='polylist'?nums(prim.querySelector('vcount')?.textContent):null;
   const ps=prim.localName==='polygons'?[...prim.querySelectorAll(':scope > p')].map(p=>nums(p.textContent)):[nums(prim.querySelector(':scope > p')?.textContent)];
   for(const p of ps){
    if(prim.localName==='triangles'){for(let i=0;i+3*sz-1<p.length;i+=3*sz)faces.push([p[i+off],p[i+sz+off],p[i+2*sz+off]]);}
    else if(counts){let at=0;for(const n of counts){const f=[];for(let k=0;k<n;k++)f.push(p[(at+k)*sz+off]);at+=n;faces.push(f);}}
    else{const f=[];for(let i=off;i<p.length;i+=sz)f.push(p[i]);faces.push(f);}
   }
   total+=faces.reduce((t,f)=>t+Math.max(0,f.length-2),0);if(total>120000)throw Error('DAE supera 120.000 triángulos');
   const sym=prim.getAttribute('material'),target=binds.get(sym)||sym;
   objects.push({name:nodeName||geom.getAttribute('name')||'Objeto',vertices:pts,faces,color:effectColor(target)});
  });
 }
 function walk(n,P,depth){
  if(depth>64)return;const M=mul(P,nodeMatrix(n)),nm=n.getAttribute('name')||n.getAttribute('id');
  for(const ig of n.querySelectorAll(':scope > instance_geometry')){const binds=new Map();ig.querySelectorAll('instance_material').forEach(im=>binds.set(im.getAttribute('symbol'),im.getAttribute('target')));emit(ref(ig.getAttribute('url')),M,nm,binds);}
  for(const inst of n.querySelectorAll(':scope > instance_node')){const t=ref(inst.getAttribute('url'));if(t)walk(t,M,depth+1);}
  for(const c of n.querySelectorAll(':scope > node'))walk(c,M,depth+1);
 }
 const scene=ref(doc.querySelector('scene > instance_visual_scene')?.getAttribute('url'))||doc.querySelector('visual_scene');
 if(!scene)throw Error('DAE sin escena visual');
 scene.querySelectorAll(':scope > node').forEach(n=>walk(n,I,0));
 if(!objects.length)throw Error('DAE sin geometría');
 if(objects.length===1)return cad3dImportTriangles(objects[0].vertices,objects[0].faces,name);
 cad3dImportObjects(objects,name);
}
/* DXF 3D (3DFACE, polyface mesh): one object per layer and colour, file units → metres. */
function cad3dParseDXF3D(textContent,name){
 const L=textContent.split(/\r?\n/),pairs=[];for(let i=0;i+1<L.length;i+=2)pairs.push([parseInt(L[i].trim(),10),L[i+1].replace(/\s+$/,'')]);
 const unitsCode={1:.0254,2:.3048,4:.001,5:.01,6:1};let scale=1;
 for(let i=0;i<pairs.length;i++)if(pairs[i][0]===9&&pairs[i][1]==='$INSUNITS'&&pairs[i+1])scale=unitsCode[parseInt(pairs[i+1][1],10)]||1;
 const ACI={1:0xff0000,2:0xffff00,3:0x00ff00,4:0x00ffff,5:0x0000ff,6:0xff00ff,7:0xb4b4b4,8:0x808080,9:0xc0c0c0,30:0xff7f00,42:0x996633,96:0x339933,250:0x333333,251:0x505050,252:0x696969,253:0x828282,254:0xbebebe};
 const groups=new Map();let total=0,i=pairs.findIndex(p=>p[0]===2&&p[1]==='ENTITIES');if(i<0)throw Error('DXF sin sección ENTITIES');
 const read=start=>{const e={};let j=start+1;for(;j<pairs.length&&pairs[j][0]!==0;j++){const [c,v]=pairs[j];if(e[c]===undefined)e[c]=v;}return {e,next:j};};
 const group=e=>{const layer=e[8]||'0',col=e[420]!=null?parseInt(e[420],10):ACI[parseInt(e[62],10)]??null,k=layer+'|'+col;if(!groups.has(k))groups.set(k,{name:layer,vertices:[],faces:[],color:col});return groups.get(k);};
 const P=(e,a,b,c)=>[+e[a]*scale,+e[b]*scale,+(e[c]??0)*scale];
 for(i=i+1;i<pairs.length;){
  if(pairs[i][0]!==0){i++;continue;}const t=pairs[i][1];if(t==='ENDSEC')break;
  const {e,next}=read(i);
  if(t==='3DFACE'){const g=group(e),pts=[P(e,10,20,30),P(e,11,21,31),P(e,12,22,32),P(e,13,23,33)];if(pts.flat().every(Number.isFinite)){const b=g.vertices.length;g.vertices.push(...pts);const same=pts[2].every((v,k)=>Math.abs(v-pts[3][k])<1e-12);g.faces.push(same?[b,b+1,b+2]:[b,b+1,b+2,b+3]);total+=same?1:2;}i=next;}
  else if(t==='POLYLINE'&&(parseInt(e[70]||0,10)&64)){
   const g=group(e),verts=[],faces=[];let j=next;
   while(j<pairs.length&&!(pairs[j][0]===0&&pairs[j][1]==='SEQEND')){if(pairs[j][0]===0&&pairs[j][1]==='VERTEX'){const r=read(j),f=parseInt(r.e[70]||0,10);if(f&128&&!(f&64)){const ix=[71,72,73,74].map(c=>Math.abs(parseInt(r.e[c]||0,10))).filter(v=>v>0).map(v=>v-1);if(ix.length>=3)faces.push(ix);}else verts.push(P(r.e,10,20,30));j=r.next;}else j++;}
   const b=g.vertices.length;g.vertices.push(...verts);for(const f of faces){if(f.every(v=>v<verts.length)){g.faces.push(f.map(v=>v+b));total+=f.length-2;}}
   i=j+1;
  }else i=next;
  if(total>120000)throw Error('DXF supera 120.000 triángulos');
 }
 const objects=[...groups.values()].filter(g=>g.faces.length);
 if(!objects.length)throw Error('El DXF no contiene caras 3D ni mallas (3DFACE / polyface). Para planos 2D usá «Importar DWG / DXF».');
 if(objects.length===1)return cad3dImportTriangles(objects[0].vertices,objects[0].faces,name);
 cad3dImportObjects(objects,name);
}
/* FBX 7 binary and ASCII: geometry, model hierarchy with Lcl transforms,
   material diffuse colours, up axis and unit scale. Compressed arrays use the browser's deflate stream. */
async function cad3dParseFBX(buffer,name){
 const u8=new Uint8Array(buffer),head=new TextDecoder().decode(u8.subarray(0,20));let root;
 const inflate=async bytes=>new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
 if(head.startsWith('Kaydara FBX Binary')){
  const dv=new DataView(buffer),version=dv.getUint32(23,true),big=version>=7500,hl=big?25:13;
  async function prop(at){const t=String.fromCharCode(u8[at]);at++;
   const arr=async(size,read)=>{const n=dv.getUint32(at,true),encd=dv.getUint32(at+4,true),len=dv.getUint32(at+8,true);at+=12;if(n>3e6)throw Error('FBX: matriz demasiado grande');let d=new DataView(buffer,at,len);if(encd===1)d=new DataView(await inflate(u8.subarray(at,at+len)));at+=len;const o=new Array(n);for(let i=0;i<n;i++)o[i]=read(d,i*size);return o;};
   switch(t){case 'Y':return [dv.getInt16(at,true),at+2];case 'C':return [!!u8[at],at+1];case 'I':return [dv.getInt32(at,true),at+4];case 'F':return [dv.getFloat32(at,true),at+4];case 'D':return [dv.getFloat64(at,true),at+8];case 'L':return [Number(dv.getBigInt64(at,true)),at+8];
    case 'f':{const v=await arr(4,(d,o)=>d.getFloat32(o,true));return [v,at];}case 'd':{const v=await arr(8,(d,o)=>d.getFloat64(o,true));return [v,at];}case 'i':{const v=await arr(4,(d,o)=>d.getInt32(o,true));return [v,at];}case 'l':{const v=await arr(8,(d,o)=>Number(d.getBigInt64(o,true)));return [v,at];}case 'b':{const v=await arr(1,(d,o)=>d.getUint8(o));return [v,at];}
    case 'S':case 'R':{const n=dv.getUint32(at,true);at+=4;const v=t==='S'?new TextDecoder().decode(u8.subarray(at,at+n)):u8.subarray(at,at+n);return [v,at+n];}
    default:throw Error('FBX: propiedad desconocida '+t);}}
  async function node(at,depth){
   if(depth>64)throw Error('FBX demasiado anidado');
   const end=big?Number(dv.getBigUint64(at,true)):dv.getUint32(at,true),np=big?Number(dv.getBigUint64(at+8,true)):dv.getUint32(at+4,true),nl=u8[at+(big?24:12)];
   if(end===0)return [null,at+hl];
   const nm=new TextDecoder().decode(u8.subarray(at+hl,at+hl+nl));let p=at+hl+nl;const props=[];
   for(let i=0;i<np;i++){const [v,n]=await prop(p);props.push(v);p=n;}
   const kids=[];while(p<end){const [k,n]=await node(p,depth+1);p=n;if(!k)break;kids.push(k);}
   return [{name:nm,props,kids},end];
  }
  root={name:'',props:[],kids:[]};let at=27;
  while(at+hl<=u8.length){const [k,n]=await node(at,0);at=n;if(!k)break;root.kids.push(k);}
 }else{
  const tok=new TextDecoder().decode(u8).replace(/;[^\n]*/g,'');if(!/Objects:/.test(tok))throw Error('FBX: formato no reconocido');
  let i=0;
  const ws=()=>{while(i<tok.length&&/[\s,]/.test(tok[i]))i++;};
  function scalar(){ws();if(tok[i]==='"'){const j=tok.indexOf('"',i+1);const v=tok.slice(i+1,j);i=j+1;return v;}let j=i;while(j<tok.length&&!/[\s,{}]/.test(tok[j]))j++;const raw=tok.slice(i,j);i=j;if(raw[0]==='*')return {count:+raw.slice(1)};const n=Number(raw);return raw===''?undefined:Number.isNaN(n)?raw:n;}
  function nodes(depth){
   if(depth>64)throw Error('FBX demasiado anidado');const list=[];
   for(;;){ws();if(i>=tok.length)return list;if(tok[i]==='}'){i++;return list;}
    const m=/^([A-Za-z0-9_]+):/.exec(tok.slice(i,i+80));if(!m){i++;continue;}i+=m[0].length;
    const n={name:m[1],props:[],kids:[]};
    for(;;){let k=i;while(k<tok.length&&/[ \t,]/.test(tok[k]))k++;if(tok[k]==='\n'||tok[k]==='\r'||k>=tok.length){i=k;break;}
     if(tok[k]==='{'){i=k+1;n.kids=nodes(depth+1);break;}
     i=k;const v=scalar();if(v===undefined)break;
     if(typeof v==='object'){ws();if(tok[i]==='{'){i++;const inner=nodes(depth+1),a=inner.find(q=>q.name==='a');n.props.push(a?a.props:[]);}continue;}
     n.props.push(v);}
    list.push(n);}
  }
  root={name:'',props:[],kids:nodes(0)};
 }
 const find=(n,nm)=>n?.kids.find(k=>k.name===nm),all=(n,nm)=>(n?.kids||[]).filter(k=>k.name===nm);
 const arrOf=v=>Array.isArray(v)?v.flat():null;
 const objs=find(root,'Objects');if(!objs)throw Error('FBX sin Objects');
 const gs=find(find(root,'GlobalSettings'),'Properties70'),gp=k=>gs?.kids.find(p=>p.props[0]===k)?.props.slice(-1)[0];
 const up=gp('UpAxis')??1,unit=(gp('UnitScaleFactor')??1)/100;
 const clean=s=>String(s||'').split('\u0000')[0].replace(/^(Model|Geometry|Material)::/,'');
 const geoms=new Map(),models=new Map(),mats=new Map();
 for(const k of objs.kids){const id=k.props[0];
  if(k.name==='Geometry'){const v=arrOf(find(k,'Vertices')?.props[0]),pi=arrOf(find(k,'PolygonVertexIndex')?.props[0]);if(v&&pi)geoms.set(id,{v,pi});}
  else if(k.name==='Model'){const P=find(k,'Properties70'),g=nm=>{const r=P?.kids.find(p=>p.props[0]===nm);return r?r.props.slice(-3).map(Number):null;};models.set(id,{name:clean(k.props[1]),T:g('Lcl Translation')||[0,0,0],R:g('Lcl Rotation')||[0,0,0],S:g('Lcl Scaling')||[1,1,1],GT:g('GeometricTranslation')||[0,0,0],parent:0,geoms:[],mats:[]});}
  else if(k.name==='Material'){const P=find(k,'Properties70'),r=P?.kids.find(p=>p.props[0]==='DiffuseColor'||p.props[0]==='Diffuse');const c=r?r.props.slice(-3).map(Number):null;mats.set(id,c&&c.every(Number.isFinite)?(Math.round(c[0]*255)<<16)|(Math.round(c[1]*255)<<8)|Math.round(c[2]*255):null);}
 }
 for(const c of all(find(root,'Connections'),'C')){const [type,child,parent]=c.props;if(type!=='OO')continue;
  if(geoms.has(child)&&models.has(parent))models.get(parent).geoms.push(child);else if(mats.has(child)&&models.has(parent))models.get(parent).mats.push(child);else if(models.has(child)&&models.has(parent))models.get(child).parent=parent;}
 const rad=Math.PI/180,mul=(A,B)=>{const C=new Array(16).fill(0);for(let r=0;r<4;r++)for(let c=0;c<4;c++)for(let k=0;k<4;k++)C[r*4+c]+=A[r*4+k]*B[k*4+c];return C;};
 const local=m=>{const [x,y,z]=m.R.map(a=>a*rad),cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
  const Rx=[1,0,0,0,0,cx,-sx,0,0,sx,cx,0,0,0,0,1],Ry=[cy,0,sy,0,0,1,0,0,-sy,0,cy,0,0,0,0,1],Rz=[cz,-sz,0,0,sz,cz,0,0,0,0,1,0,0,0,0,1];
  return mul([1,0,0,m.T[0],0,1,0,m.T[1],0,0,1,m.T[2],0,0,0,1],mul(mul(Rz,mul(Ry,Rx)),[m.S[0],0,0,0,0,m.S[1],0,0,0,0,m.S[2],0,0,0,0,1]));};
 const world=(id,d=0)=>{const m=models.get(id);if(!m||d>64)return [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];return m.parent&&models.has(m.parent)?mul(world(m.parent,d+1),local(m)):local(m);};
 const objects=[];let total=0;
 for(const [id,m] of models){
  if(!m.geoms.length)continue;const W=world(id);
  for(const gid of m.geoms){const g=geoms.get(gid),pts=[];
   for(let i=0;i+2<g.v.length;i+=3){const x=g.v[i]+m.GT[0],y=g.v[i+1]+m.GT[1],z=g.v[i+2]+m.GT[2];const X=(W[0]*x+W[1]*y+W[2]*z+W[3])*unit,Y=(W[4]*x+W[5]*y+W[6]*z+W[7])*unit,Z=(W[8]*x+W[9]*y+W[10]*z+W[11])*unit;pts.push(up===2?[X,Y,Z]:[X,-Z,Y]);}
   const faces=[];let f=[];for(const ix of g.pi){if(ix<0){f.push(-ix-1);faces.push(f);total+=Math.max(0,f.length-2);f=[];}else f.push(ix);}
   if(total>120000)throw Error('FBX supera 120.000 triángulos');
   objects.push({name:m.name,vertices:pts,faces,color:m.mats.length?mats.get(m.mats[0]):null});}
 }
 if(!objects.length)throw Error('FBX sin mallas');
 if(objects.length===1)return cad3dImportTriangles(objects[0].vertices,objects[0].faces,name);
 cad3dImportObjects(objects,name);
}
function cad3dParseSTL(buffer,name,unit){
 // STL stores no standard unit metadata. Never infer scale from model dimensions.
 var scale={mm:0.001,cm:0.01,m:1,in:0.0254,ft:0.3048}[unit];
 if(!Number.isFinite(scale))throw Error('STL: select source units before importing');
 var view=new DataView(buffer),binary=buffer.byteLength>=84&&84+view.getUint32(80,true)*50===buffer.byteLength;
 var verts=[],faces=[];
 if(binary){
  var count=view.getUint32(80,true);if(count>120000)throw Error('STL demasiado grande');
  for(var i=0;i<count;i++){var at=84+i*50+12,start=verts.length;
   for(var j=0;j<3;j++)verts.push([view.getFloat32(at+j*12,true),view.getFloat32(at+j*12+4,true),view.getFloat32(at+j*12+8,true)]);
   faces.push([start,start+1,start+2]);
  }
 }else{
  var txt=new TextDecoder().decode(buffer),re=/vertex\s+([+-]?[\d.eE+-]+)\s+([+-]?[\d.eE+-]+)\s+([+-]?[\d.eE+-]+)/ig,m;
  while((m=re.exec(txt))!==null&&verts.length<=360000){verts.push([+m[1],+m[2],+m[3]]);if(verts.length%3===0)faces.push([verts.length-3,verts.length-2,verts.length-1]);}
 }
 if(!verts.length||verts.length%3!==0||verts.length>360000||verts.some(v=>!v.every(Number.isFinite)))throw Error('STL: invalid or oversized triangle coordinates');
 cad3dImportTriangles(verts.map(v=>v.map(x=>x*scale)),faces,name);
}
function cad3dParseOFF(textContent,name){
 var lines=textContent.split(/\r?\n/).map(s=>s.replace(/#.*/,'').trim()).filter(Boolean);
 var first=lines.shift();if(first!=='OFF'&&!first.startsWith('OFF '))throw Error('Cabecera OFF inválida');
 var counts=(first==='OFF'?lines.shift():first.slice(3)).trim().split(/\s+/).map(Number);
 var nv=counts[0],nf=counts[1];if(!nv||!nf||nv>400000||nf>120000)throw Error('Cantidad de elementos OFF inválida');
 var verts=lines.splice(0,nv).map(l=>l.split(/\s+/).slice(0,3).map(Number));
 var faces=lines.slice(0,nf).map(l=>{var v=l.split(/\s+/).map(Number);return v.slice(1,1+v[0]);});
 cad3dImportTriangles(verts,faces,name);
}
/* PLY ASCII and binary (both byte orders), bounded and property-aware. */
function cad3dParsePLY(buffer,name){
 var bytes=new Uint8Array(buffer),limit=Math.min(bytes.length,65536),headerEnd=-1,header='';
 for(var i=0;i<limit;i++)if(bytes[i]===10){
  var lineEnd=i>0&&bytes[i-1]===13?i-1:i;
  var start=i-1;while(start>=0&&bytes[start]!==10)start--;
  if(new TextDecoder().decode(bytes.subarray(start+1,lineEnd)).trim()==='end_header'){headerEnd=i+1;break;}
 }
 if(headerEnd<0)throw Error('Cabecera PLY inválida');
 header=new TextDecoder().decode(bytes.subarray(0,headerEnd));
 var lines=header.trim().split(/\r?\n/),format='',elements=[],current=null;
 if(lines.shift().trim()!=='ply')throw Error('Cabecera PLY inválida');
 var types={char:['getInt8',1],int8:['getInt8',1],uchar:['getUint8',1],uint8:['getUint8',1],short:['getInt16',2],int16:['getInt16',2],ushort:['getUint16',2],uint16:['getUint16',2],int:['getInt32',4],int32:['getInt32',4],uint:['getUint32',4],uint32:['getUint32',4],float:['getFloat32',4],float32:['getFloat32',4],double:['getFloat64',8],float64:['getFloat64',8]};
 for(var line of lines){
  var p=line.trim().split(/\s+/);
  if(p[0]==='format'){if(p[2]!=='1.0')throw Error('Versión PLY no admitida');format=p[1];}
  if(p[0]==='element'){var count=Number(p[2]);if(!Number.isSafeInteger(count)||count<0||count>400000||elements.length>=32)throw Error('Cantidad PLY inválida');current={name:p[1],count:count,props:[]};elements.push(current);}
  if(p[0]==='property'){if(!current||current.props.length>=64)throw Error('Propiedades PLY inválidas');var list=p[1]==='list',type=list?p[3]:p[1],countType=list?p[2]:null;if(!types[type]||list&&(!types[countType]||/Float/.test(types[countType][0])))throw Error('Tipo PLY inválido');current.props.push({name:list?p[4]:p[2],type:type,countType:countType});}
 }
 if(!['ascii','binary_little_endian','binary_big_endian'].includes(format))throw Error('Formato PLY inválido');
 var ve=elements.filter(e=>e.name==='vertex'),fe=elements.filter(e=>e.name==='face');
 if(ve.length!==1||fe.length!==1||!ve[0].count||!fe[0].count||fe[0].count>120000)throw Error('PLY sin malla válida');
 if(!['x','y','z'].every(k=>ve[0].props.some(p=>p.name===k&&!p.countType))||!fe[0].props.some(p=>['vertex_indices','vertex_index'].includes(p.name)&&p.countType))throw Error('PLY sin coordenadas o índices');
 var ascii=format==='ascii',tokens=ascii?new TextDecoder().decode(bytes.subarray(headerEnd)).trim().split(/\s+/):null,at=ascii?0:headerEnd,dv=new DataView(buffer),little=format==='binary_little_endian';
 function read(type){var spec=types[type],v;if(ascii){if(at>=tokens.length)throw Error('PLY truncado');v=Number(tokens[at++]);}else{if(at+spec[1]>dv.byteLength)throw Error('PLY truncado');v=dv[spec[0]](at,little);at+=spec[1];}if(!Number.isFinite(v))throw Error('Valor PLY inválido');return v;}
 var verts=[],faces=[],totalTriangles=0;
 for(var e of elements)for(var j=0;j<e.count;j++){
  var vertex=[NaN,NaN,NaN],face=null;
  for(var prop of e.props){
   if(prop.countType){var n=read(prop.countType);if(!Number.isInteger(n)||n<0||n>4096)throw Error('Lista PLY inválida');var keep=e.name==='face'&&['vertex_indices','vertex_index'].includes(prop.name);if(keep)face=[];for(var k=0;k<n;k++){var v=read(prop.type);if(keep)face.push(v);}}
   else{var v=read(prop.type),idx=['x','y','z'].indexOf(prop.name);if(e.name==='vertex'&&idx>=0)vertex[idx]=v;}
  }
  if(e.name==='vertex'){if(!vertex.every(Number.isFinite))throw Error('Vértice PLY inválido');verts.push(vertex);}
  if(e.name==='face'){if(!face||face.length<3||face.some(v=>!Number.isInteger(v)||v<0||v>=ve[0].count))throw Error('Cara PLY inválida');totalTriangles+=face.length-2;if(totalTriangles>120000)throw Error('PLY supera 120.000 triángulos');faces.push(face);}
 }
 cad3dImportTriangles(verts,faces,name);
}
function cad3dParseGLTFDocument(json,buffers,name){
 if(!json.meshes||!json.accessors||!json.bufferViews)throw Error('GLTF sin mallas');
 function access(index,kind){
  var a=json.accessors[index];if(!a||a.bufferView==null||a.sparse)throw Error('Accessor GLTF no compatible');var v=json.bufferViews[a.bufferView];if(!v)throw Error('BufferView GLTF inválida');
  var bytes=buffers[v.buffer],count={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],size={5121:1,5123:2,5125:4,5126:4}[a.componentType];
  if(!bytes||!count||!size)throw Error('Tipo GLTF no compatible');
  if(kind==='position'&&(a.type!=='VEC3'||a.componentType!==5126))throw Error('GLTF POSITION no compatible');
  if(kind==='index'&&(a.type!=='SCALAR'||![5121,5123,5125].includes(a.componentType)))throw Error('GLTF índices no compatibles');
  var base=v.byteOffset??0,relative=a.byteOffset??0,stride=v.byteStride??count*size,length=v.byteLength;
  if(![base,relative,stride,length,a.count].every(Number.isSafeInteger)||base<0||relative<0||length<0||a.count<1||a.count>(kind==='position'?400000:360000)||stride<count*size||stride%size||relative%size||base%size||base+length>bytes.byteLength||relative+(a.count-1)*stride+count*size>length)throw Error('GLTF límites de acceso inválidos');
  var dv=new DataView(bytes),start=base+relative,out=[];
  for(var i=0;i<a.count;i++){var row=[];for(var j=0;j<count;j++){var o=start+i*stride+j*size;if(o+size>dv.byteLength)throw Error('Datos GLTF incompletos');
   row.push(a.componentType===5126?dv.getFloat32(o,true):a.componentType===5125?dv.getUint32(o,true):a.componentType===5123?dv.getUint16(o,true):dv.getUint8(o));}out.push(row);}
  return out;
 }
 const objects=[];let total=0,nverts=0;
 const mul=(A,B)=>{const C=new Array(16).fill(0);for(let r=0;r<4;r++)for(let c=0;c<4;c++)for(let k=0;k<4;k++)C[c*4+r]+=A[k*4+r]*B[c*4+k];return C;};
 const trs=n=>{if(Array.isArray(n.matrix)&&n.matrix.length===16)return n.matrix.slice();const t=n.translation||[0,0,0],q=n.rotation||[0,0,0,1],sc=n.scale||[1,1,1],[x,y,z,w]=q;
  return [(1-2*(y*y+z*z))*sc[0],2*(x*y+z*w)*sc[0],2*(x*z-y*w)*sc[0],0,2*(x*y-z*w)*sc[1],(1-2*(x*x+z*z))*sc[1],2*(y*z+x*w)*sc[1],0,2*(x*z+y*w)*sc[2],2*(y*z-x*w)*sc[2],(1-2*(x*x+y*y))*sc[2],0,t[0],t[1],t[2],1];};
 function addMeshObject(meshIndex,M,nodeName){
  const mesh=json.meshes[meshIndex];if(!mesh)return;
  (mesh.primitives||[]).forEach(function(prim,pi){
   if(prim.mode!=null&&prim.mode!==4)return;
   if(prim.attributes?.POSITION==null)return;
   var position=access(prim.attributes.POSITION,'position'),indices=prim.indices==null?position.map((v,i)=>[i]):access(prim.indices,'index');
   if(position.some(v=>!v.every(Number.isFinite))||indices.length%3||indices.some(v=>!Number.isInteger(v[0])||v[0]<0||v[0]>=position.length))throw Error('GLTF geometría o índices inválidos');
   nverts+=position.length;if(nverts>400000)throw Error('Modelo GLTF demasiado grande');
   // node transform, then glTF Y-up → CAD3D Z-up
   const verts=position.map(v=>{const x=M[0]*v[0]+M[4]*v[1]+M[8]*v[2]+M[12],y=M[1]*v[0]+M[5]*v[1]+M[9]*v[2]+M[13],z=M[2]*v[0]+M[6]*v[1]+M[10]*v[2]+M[14];return [x,-z,y];});
   const faces=[];for(var i=0;i+2<indices.length;i+=3){if(++total>120000)throw Error('GLTF demasiado grande');faces.push([indices[i][0],indices[i+1][0],indices[i+2][0]]);}
   const f=json.materials?.[prim.material]?.pbrMetallicRoughness?.baseColorFactor,color=Array.isArray(f)?(Math.round(f[0]*255)<<16)|(Math.round(f[1]*255)<<8)|Math.round(f[2]*255):null;
   objects.push({name:(nodeName||mesh.name||('Objeto '+(objects.length+1)))+(mesh.primitives.length>1&&pi?'_'+pi:''),vertices:verts,faces,color});
  });
 }
 const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],seen=new Set();
 function walk(ix,P,depth){if(depth>64||seen.has(ix))return;seen.add(ix);const n=json.nodes?.[ix];if(!n)return;const M=mul(P,trs(n));if(n.mesh!=null)addMeshObject(n.mesh,M,n.name);(n.children||[]).forEach(c=>walk(c,M,depth+1));}
 const roots=json.scenes?.[json.scene??0]?.nodes;
 if(Array.isArray(roots)&&json.nodes)roots.forEach(r=>walk(r,I,0));else json.meshes.forEach((m,i)=>addMeshObject(i,I,null));
 if(!objects.length)throw Error('GLTF sin geometría');
 if(objects.length>1&&objects.length<=600)return cad3dImportObjects(objects,name);
 cad3dImportTriangles(objects[0].vertices,objects[0].faces,name);
}
/* STEP / IGES / BREP are triangulated locally by a dedicated, on-demand WASM worker. */
async function cad3dImportOCCT(file,ext){
 var format=['step','stp'].includes(ext)?'step':['iges','igs'].includes(ext)?'iges':'brep';
 var scale=1;
 if(format==='brep'){
  var unit=window.prompt('Unidades del archivo BREP (mm, cm, m, in, ft). BREP no define unidades.','mm');
  if(unit===null){text('Importación BREP cancelada');return;}
  scale={mm:.001,cm:.01,m:1,in:.0254,ft:.3048}[unit.trim().toLowerCase()];
  if(!scale)throw Error('Unidad BREP no admitida');
 }
 text('Importando '+format.toUpperCase()+' localmente · Open CASCADE WASM…');
 var buffer=await file.arrayBuffer();
 var mesh=await new Promise(function(resolve,reject){
  var worker=new Worker(new URL('assets/cad3d-occt-worker.js',document.baseURI)),timer;
  function finish(error,data){clearTimeout(timer);worker.terminate();if(error)reject(Error(error));else resolve(data);}
  timer=setTimeout(function(){finish('Tiempo límite de importación CAD superado');},120000);
  worker.onmessage=function(e){finish(e.data.error,e.data);};
  worker.onerror=function(e){finish(e.message||'No se pudo cargar el motor Open CASCADE');};
  worker.onmessageerror=function(){finish('Respuesta del motor CAD inválida');};
  try{worker.postMessage({format:format,buffer:buffer,brepScale:scale},[buffer]);}catch(err){finish(err.message);}
 });
 var pos=mesh.positions,idx=mesh.indices,vertices=[],faces=[];
 if(!(pos instanceof Float64Array)||!(idx instanceof Uint32Array)||pos.length%3||idx.length%3||pos.length>1200000||idx.length>360000)throw Error('Respuesta CAD inválida');
 for(var i=0;i<pos.length;i+=3)vertices.push([pos[i],pos[i+1],pos[i+2]]);
 for(var i=0;i<idx.length;i+=3)faces.push([idx[i],idx[i+1],idx[i+2]]);
 cad3dImportTriangles(vertices,faces,file.name);
}
/* Read a constrained IFC4 tessellation subset, including external files; not general IFC.
 * Reject unsupported geometry/placements before changing the current drawing. */
function cad3dDecodeIFC(source){
 if(typeof source!=='string'||source.length>18000000)throw Error('IFC import: invalid file or size limit');
 const header=/^\s*(?:\uFEFF)?ISO-10303-21\s*;\s*HEADER\s*;([\s\S]*?)\bENDSEC\s*;/i.exec(source);
 if(!header||!/(?:^|;)\s*FILE_SCHEMA\s*\(\s*\(\s*'IFC4'\s*\)\s*\)\s*;/i.test(header[1]))throw Error('IFC import: only Blackline IFC4 and compatible IFC4 tessellation files are supported');
 source=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const section=/^DATA\s*;\s*/m.exec(source),start=section?section.index+section[0].length:-1,end=source.lastIndexOf('\nENDSEC;');
 if(start<0||end<=start||!source.trim().endsWith('END-ISO-10303-21;'))throw Error('IFC import: invalid DATA section');
 const records=new Map(),data=source.slice(start,end);
 // STEP entities may span multiple lines or share one line. Split only outside strings.
 let begin=0,quoted=false;
 for(let i=0;i<data.length;i++){
  const c=data[i];
  if(c==="'"){if(quoted&&data[i+1]==="'"){i++;continue;}quoted=!quoted;}
  if(c!==';'||quoted)continue;
  const m=/^#(\d+)\s*=\s*([A-Z0-9]+)\s*\(([\s\S]*)\)\s*;$/.exec(data.slice(begin,i+1).trim());
  if(!m||records.has(m[1])||records.size>=30000)throw Error('IFC import: invalid entity');
  records.set(m[1],{type:m[2],args:m[3]});begin=i+1;
 }
 if(quoted||data.slice(begin).trim())throw Error('IFC import: invalid entity');
 function split(s){
  const out=[];let quoted=false,depth=0,start=0;
  for(let i=0;i<s.length;i++){const c=s[i];if(c==="'"){if(quoted&&s[i+1]==="'"){i++;continue;}quoted=!quoted;}else if(!quoted){if(c==='(')depth++;else if(c===')')depth--;else if(c===','&&depth===0){out.push(s.slice(start,i).trim());start=i+1;}if(depth<0)throw Error('IFC import: invalid list');}}
  if(quoted||depth!==0)throw Error('IFC import: invalid arguments');out.push(s.slice(start).trim());return out;
 }
 function ref(v,type){if(!/^#\d+$/.test(v))throw Error('IFC import: invalid reference');const r=records.get(v.slice(1));if(!r||r.type!==type)throw Error('IFC import: unsupported '+type);return split(r.args);}
 function list(v){if(!v?.startsWith('(')||!v.endsWith(')'))throw Error('IFC import: invalid aggregate');return split(v.slice(1,-1));}
 function label(v){if(!v?.startsWith("'")||!v.endsWith("'"))return '';return v.slice(1,-1).replace(/''/g,"'").replace(/\\X([24])\\([0-9A-F]+)\\X0\\/g,(_,k,h)=>{const n=Number.parseInt(h,16);return h.length===(k==='2'?4:8)&&n<=0x10ffff?String.fromCodePoint(n):'�';}).slice(0,120);}
 function value(s){if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?$/i.test(s))throw Error('IFC import: invalid number');const n=Number(s);if(!Number.isFinite(n)||Math.abs(n)>1000000)throw Error('IFC import: coordinate out of range');return n;}
 const units=[...records.values()].filter(r=>r.type==='IFCSIUNIT'&&r.args.includes('.LENGTHUNIT.'));
 const prefixes={'$':1,'.MILLI.':.001,'.CENTI.':.01};
 const u=units.length===1?split(units[0].args):[];
 if(u.length!==4||u[0]!=='*'||u[1]!=='.LENGTHUNIT.'||u[3]!=='.METRE.'||!Object.prototype.hasOwnProperty.call(prefixes,u[2]))throw Error('IFC import: only metre, centimetre and millimetre SI units supported');
 const factor=prefixes[u[2]],metric=s=>{const n=value(s)*factor;if(!Number.isFinite(n))throw Error('IFC import: invalid metric coordinate');return n;};
 function point(v){const p=list(ref(v,'IFCCARTESIANPOINT')[0]).map(metric);if(p.length!==3)throw Error('IFC import: only 3D points supported');return p;}
 // Compose orthonormal IFC local frames in world coordinates.
 const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function normalize(v){const n=Math.hypot(...v);if(v.length!==3||!Number.isFinite(n)||n<1e-12)throw Error('IFC import: invalid placement direction');return v.map(x=>x/n);}
 function direction(v){return normalize(list(ref(v,'IFCDIRECTION')[0]).map(value));}
 const identity={origin:[0,0,0],basis:[[1,0,0],[0,1,0],[0,0,1]]};
 const rotate=(frame,p)=>frame.basis[0].map((_,i)=>frame.basis.reduce((s,v,j)=>s+v[i]*p[j],0));
 function transform(frame,p){const q=rotate(frame,p).map((n,i)=>n+frame.origin[i]);if(q.some(n=>!Number.isFinite(n)||Math.abs(n)>1000000))throw Error('IFC import: placement out of range');return q;}
 function axis(v){const a=ref(v,'IFCAXIS2PLACEMENT3D');if(a.length!==3)throw Error('IFC import: invalid placement axis');
  const z=a[1]==='$'?[0,0,1]:direction(a[1]);
  const guide=a[2]==='$'?(Math.abs(z[0])>1-1e-12?[0,1,0]:[1,0,0]):direction(a[2]);
  const projection=dot(guide,z),x=normalize(guide.map((n,i)=>n-projection*z[i])),y=normalize(cross(z,x));
  return {origin:point(a[0]),basis:[x,y,z]};
 }
 const placements=new Map();
 function placement(v,seen=new Set()){
  if(placements.has(v))return placements.get(v);
  if(seen.has(v)||seen.size>=64)throw Error('IFC import: cyclic or deep placement');
  seen.add(v);const p=ref(v,'IFCLOCALPLACEMENT');if(p.length!==2)throw Error('IFC import: invalid placement');
  const local=axis(p[1]),parent=p[0]==='$'?identity:placement(p[0],seen);
  const result={origin:transform(parent,local.origin),basis:local.basis.map(v=>rotate(parent,v))};
  placements.set(v,result);return result;
 }
 // Nonidentity world contexts still require separate georeferencing support.
 for(const r of records.values())if(r.type==='IFCGEOMETRICREPRESENTATIONCONTEXT'){
  const a=split(r.args);if(a.length!==6)throw Error('IFC import: invalid world context');
  const f=axis(a[4]);if(f.origin.some(n=>n!==0)||f.basis.some((v,i)=>v.some((n,j)=>n!==identity.basis[i][j])))throw Error('IFC import: nonidentity world context unsupported');
 }
 const types={IFCWALL:'Wall',IFCSLAB:'Slab',IFCROOF:'Roof',IFCSTAIR:'Stair',IFCRAILING:'Railing',IFCCOLUMN:'Column',IFCBEAM:'Beam',IFCFOOTING:'Footing',IFCDOOR:'Door',IFCWINDOW:'Window',IFCBUILDINGELEMENTPROXY:'Other'};
 const assigned=new Map();for(const r of records.values()){if(r.type!=='IFCRELCONTAINEDINSPATIALSTRUCTURE')continue;const a=split(r.args),st=ref(a[5],'IFCBUILDINGSTOREY');if(st[5]!=='$')placement(st[5]);const level=st[9]==='$'?null:{name:label(st[2]),elevation:metric(st[9])};for(const id of list(a[4])){if(assigned.has(id))throw Error('IFC import: duplicate storey assignment');assigned.set(id,level);}}
 // Preserve simple named IFC material associations as metadata, not as a render texture.
 const materials=new Map();
 for(const r of records.values()){
  if(r.type!=='IFCRELASSOCIATESMATERIAL')continue;
  const a=split(r.args),material=records.get((a[5]||'').slice(1));
  if(!material||material.type!=='IFCMATERIAL')continue; // layered and other associations remain unsupported
  const name=label(split(material.args)[0]);if(!name)continue;
  for(const id of list(a[4])){
   if(materials.has(id)&&materials.get(id)!==name)throw Error('IFC import: conflicting simple materials');
   materials.set(id,name);
  }
 }
 // Preserve the original Blackline property set independently of editable CAD fields.
 const nativeProps=new Map(),allowedProps=new Set(['NativeType','NativeId','Style','Layer']);
 for(const r of records.values()){
  if(r.type!=='IFCRELDEFINESBYPROPERTIES')continue;
  const a=split(r.args),pset=records.get((a[5]||'').slice(1));
  if(!pset||pset.type!=='IFCPROPERTYSET')continue;
  const p=split(pset.args);if(label(p[2])!=='Blackline_Native')continue;
  const values={};
  for(const id of list(p[4])){
   const entry=ref(id,'IFCPROPERTYSINGLEVALUE'),name=label(entry[0]),v=/^IFCLABEL\(([\s\S]*)\)$/.exec(entry[2]||'');
   if(!allowedProps.has(name)||!v)continue;
   values[name]=label(v[1]);
  }
  for(const id of list(a[4])){
   const prior=nativeProps.get(id)||{};
   for(const name of Object.keys(values))if(Object.prototype.hasOwnProperty.call(prior,name)&&prior[name]!==values[name])throw Error('IFC import: conflicting native properties');
   nativeProps.set(id,{...prior,...values});
  }
 }
 const items=[],usedShapes=new Set(),usedMeshes=new Set();let total=0;
 for(const [id,r] of records){
  if(!Object.prototype.hasOwnProperty.call(types,r.type))continue;
  const a=split(r.args),opening=r.type==='IFCDOOR'||r.type==='IFCWINDOW';if(a.length!==(opening?13:9))throw Error('IFC import: invalid product');const frame=a[5]==='$'?identity:placement(a[5]);
  if(usedShapes.has(a[6]))throw Error('IFC import: shared product representation unsupported');usedShapes.add(a[6]);const shape=ref(a[6],'IFCPRODUCTDEFINITIONSHAPE'),reps=list(shape[2]);if(reps.length!==1)throw Error('IFC import: multiple representations unsupported');
  const rep=ref(reps[0],'IFCSHAPEREPRESENTATION'),meshes=list(rep[3]);if(rep[2]!=="'Tessellation'"||meshes.length!==1)throw Error('IFC import: only single triangulated representation supported');
  if(usedMeshes.has(meshes[0]))throw Error('IFC import: shared mesh unsupported');usedMeshes.add(meshes[0]);const m=ref(meshes[0],'IFCTRIANGULATEDFACESET');if(m.length!==5||m[1]!=='$'||m[4]!=='$')throw Error('IFC import: indexed normal maps unsupported');
  const coords=list(ref(m[0],'IFCCARTESIANPOINTLIST3D')[0]);if(coords.length>360000)throw Error('IFC import: too many vertices');
  const vertices=coords.map(v=>{const p=list(v).map(metric);if(p.length!==3)throw Error('IFC import: invalid point');return transform(frame,p);});
  const faces=list(m[3]);total+=faces.length;if(total>120000||items.length>=1000)throw Error('IFC import: geometry limit exceeded');
  const triangles=faces.map(v=>{const inds=list(v).map(value);if(inds.length!==3||inds.some(n=>!Number.isInteger(n)||n<1||n>vertices.length))throw Error('IFC import: invalid triangle index');return inds.map(n=>vertices[n-1]);});
  items.push({name:label(a[2]),ifcClass:types[r.type],ifcGuid:label(a[0]),sourceId:id,level:assigned.get('#'+id)||null,...(materials.has('#'+id)?{material:materials.get('#'+id)}:{}),...(nativeProps.has('#'+id)?{nativeProps:nativeProps.get('#'+id)}:{}),triangles});
 }
 const allMeshes=[...records.values()].filter(r=>r.type==='IFCTRIANGULATEDFACESET').length;
 const allShapes=[...records.values()].filter(r=>r.type==='IFCPRODUCTDEFINITIONSHAPE').length;
 if(!items.length||allMeshes!==items.length||allShapes!==usedShapes.size)throw Error('IFC import: unsupported or unassigned geometry');
 return items;
}
function cad3dImportIFC(source){
 const items=cad3dDecodeIFC(source);
 if(records.length+items.length>1000)throw Error('IFC import: model limit exceeded');
 const planned=items.map(item=>{
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const t of item.triangles)for(const p of t)for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k]);}
  const size=max.map((v,k)=>Math.max(.001,v-min[k])),origin=[(min[0]+max[0])/2,(min[1]+max[1])/2,min[2]];
  if(size.some(v=>!Number.isFinite(v)||v>1000))throw Error('IFC import: unsupported object dimensions');
  const meshVertices=item.triangles.flatMap(t=>t.flatMap(p=>p.map((v,k)=>(v-origin[k])/size[k])));
  return {name:item.name||item.ifcClass,ifcClass:item.ifcClass,ifcGuid:item.ifcGuid,...(item.material?{ifcMaterial:item.material}:{}),...(item.nativeProps?{ifcNativeProps:item.nativeProps}:{}),...(item.level?{bimLevel:cad3dBimLevelValue(item.level.name,item.level.elevation)}:{}),x:origin[0],y:origin[1],z:origin[2],w:size[0],d:size[1],h:size[2],meshVertices};
 });
 cad3dHistoryStart();const added=planned.map(p=>Object.assign(newRecord('imported3d'),p));records.push(...added);selected=added.map(r=>r.id);redraw();renderProps();text('IFC4 · '+added.length+' objects · compatible tessellation subset; not parametric');
}
async function cad3dImportMeshFile(file){
 var name=file.name,ext=name.split('.').pop().toLowerCase();
 if(file.size>18000000)throw Error('Archivo mayor a 18 MB');
 if(ext==='max')throw Error('MAX es un formato de escena propietario. Exportá desde la aplicación de origen a 3DS, OBJ o GLB. MAX y 3DS son formatos distintos.');
 if(ext==='ifc'){
  const buf=await file.arrayBuffer(),head=new TextDecoder().decode(buf.slice(0,4096));
  // Own tessellated exchange keeps native properties; every other IFC goes through web-ifc.
  if(/Experimental tessellated exchange/.test(head))return cad3dImportIFC(new TextDecoder().decode(buf));
  return cad3dImportIFCWeb(buf,name);
 }
 if(ext==='rvt')throw Error('RVT: native import not supported. Export STEP, OBJ or GLB for geometry only.');
 if(['step','stp','iges','igs','brep','brp'].includes(ext))return cad3dImportOCCT(file,ext);
 if(ext==='obj')return cad3dImportOBJ(await file.text(),name);
 if(ext==='3ds')return cad3dParse3DS(await file.arrayBuffer(),name);
 if(ext==='dae')return cad3dParseDAE(await file.text(),name);
 if(ext==='dxf')return cad3dParseDXF3D(await file.text(),name);
 if(ext==='fbx')return cad3dParseFBX(await file.arrayBuffer(),name);
 if(ext==='stl'){
  var unit=window.prompt('STL source units / Unidades del archivo STL: mm, cm, m, in, ft','mm');
  if(unit===null){text('STL import cancelled');return;}
  return cad3dParseSTL(await file.arrayBuffer(),name,unit.trim().toLowerCase());
 }
 if(ext==='off')return cad3dParseOFF(await file.text(),name);
 if(ext==='ply')return cad3dParsePLY(await file.arrayBuffer(),name);
 if(ext==='glb'){
  var data=await file.arrayBuffer(),dv=new DataView(data),offset=12,json=null,bin=null;
  if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2)throw Error('GLB inválido o versión no admitida');
  while(offset+8<=data.byteLength){
   var len=dv.getUint32(offset,true),kind=dv.getUint32(offset+4,true);offset+=8;
   if(offset+len>data.byteLength)throw Error('GLB truncado');
   var chunk=data.slice(offset,offset+len);if(kind===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(chunk));if(kind===0x004e4942)bin=chunk;offset+=len;
  }
  if(!json||!bin)throw Error('GLB sin geometría integrada');
  return cad3dParseGLTFDocument(json,[bin],name);
 }
 if(ext==='gltf'){
  var j=JSON.parse(await file.text());
  if((j.buffers||[]).some(b=>!b.uri||!b.uri.startsWith('data:')))throw Error('GLTF externo: exportar como GLB para incluir sus archivos');
  var buffers=(j.buffers||[]).map(function(b){var uri=b.uri.split(','),str=atob(uri[1]),buf=new Uint8Array(str.length);for(var i=0;i<str.length;i++)buf[i]=str.charCodeAt(i);return buf.buffer;});
  return cad3dParseGLTFDocument(j,buffers,name);
 }
 throw Error('Formato no admitido directamente. Para MAX o SKP exportá FBX, DAE, 3DS, GLB u OBJ desde el programa de origen; para RVT exportá IFC.');
}

function cad3dImportOBJ(content,fileName){
 var verts=[],count=0,current={name:'',mtl:''},groups=new Map(),order=[];
 function group(){var k=current.name+'\u0000'+current.mtl;if(!groups.has(k)){groups.set(k,{name:current.name,mtl:current.mtl,faces:[]});order.push(k);}return groups.get(k);}
 content.replace(/\\\r?\n/g,' ').split(/\r?\n/).forEach(function(raw){
  var line=raw.replace(/#.*/,'').trim(),tokens=line.split(/\s+/);
  if(tokens[0]==='v'){
   var v=tokens.slice(1,4).map(Number);
   if(v.length!==3||!v.every(Number.isFinite))throw Error('Vértice OBJ inválido');
   if(verts.length>=400000)throw Error('OBJ supera 400.000 vértices');verts.push(v);
  }else if(tokens[0]==='o'||tokens[0]==='g'){current.name=tokens.slice(1).join(' ').slice(0,80)||current.name;}
  else if(tokens[0]==='usemtl'){current.mtl=tokens.slice(1).join(' ').slice(0,80);}
  else if(tokens[0]==='f'){
   var indices=tokens.slice(1).map(function(token){
    var str=token.split('/')[0];if(!/^-?\d+$/.test(str))return NaN;
    var n=Number(str);return n<0?verts.length+n:n-1;
   });
   if(indices.length<3||indices.some(i=>!Number.isInteger(i)||i<0||i>=verts.length))throw Error('Cara OBJ inválida');
   count+=indices.length-2;if(count>120000)throw Error('OBJ supera el límite de 120.000 triángulos');
   group().faces.push(indices);
  }
 });
 var list=order.map(k=>groups.get(k)).filter(g=>g.faces.length);
 if(list.length>1&&list.length<=600){
  // Colour from CAD2D3D material names (mat_R_G_B[_tNN]); other programs keep the default colour.
  cad3dImportObjects(list.map(function(g){var m=/^mat_(\d{1,3})_(\d{1,3})_(\d{1,3})/.exec(g.mtl);return {name:g.name||g.mtl,vertices:verts,faces:g.faces,color:m?(m[1]<<16)|(m[2]<<8)|(+m[3]):null};}),fileName);
  return;
 }
 cad3dImportTriangles(verts,list.flatMap(g=>g.faces),fileName);
}
/* Imported geometry is immutable. Equal-size copies share GPU buffers, but keep
   independent mesh transforms, materials, selection and document records. */
var cad3dImportedGeometryCache=new WeakMap();
function cad3dAcquireImportedGeometry(r){
 var points=r.meshVertices,key=[r.w,r.d,r.h].join('|');
 var sizes=cad3dImportedGeometryCache.get(points);
 if(!sizes){sizes=new Map();cad3dImportedGeometryCache.set(points,sizes);}
 var entry=sizes.get(key);
 if(!entry){
  var positions=new Float32Array(points.length);
  for(var i=0;i<points.length;i+=3){positions[i]=points[i]*r.w;positions[i+1]=points[i+1]*r.d;positions[i+2]=points[i+2]*r.h;}
  var g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));g.computeVertexNormals();
  entry={geometry:g,refs:0,sizes:sizes,key:key};sizes.set(key,entry);
 }
 entry.refs++;return entry;
}
function cad3dReleaseImportedGeometry(entry){
 if(!entry||entry.refs<=0)return;
 if(--entry.refs===0){entry.sizes.delete(entry.key);entry.geometry.dispose();}
}
function cad3dCloneRecord(r){
 if(r.type!=='imported3d'||!Array.isArray(r.meshVertices))return JSON.parse(JSON.stringify(r));
 var data=Object.assign({},r);delete data.meshVertices;
 var copy=JSON.parse(JSON.stringify(data));copy.meshVertices=r.meshVertices;return copy;
}
function cad3dBuildImportedMesh(r,group){
 if(!r.meshVertices||!r.meshVertices.length)return;
 var entry=cad3dAcquireImportedGeometry(r);
 try{var mesh=addMesh(entry.geometry,r.materialColor||0xb6bdc0,r.id,group);mesh.userData.cad3dSharedGeometry=entry;}
 catch(err){cad3dReleaseImportedGeometry(entry);throw err;}
}

function buildCAD3DBlock(record,group){
 var def=record.cutoutSpec||record.detailSpec||CAD3D_COMPONENTS[record.blockId];if(!def)return;
 var sx=record.w/def.w,sy=record.d/def.d,sz=record.h/def.h;
 if(def.cutout){
  /* 2.5D block: a cut-out drawing on crossed vertical planes (vegetation) or on a
     single plane that always faces the camera (people), SketchUp-style. */
  var face=(record.cutoutMount||def.mount)==='face';
  (face?[0]:[0,Math.PI/2]).forEach(function(angle){
   var material=new T.MeshBasicMaterial({map:record.cutoutSpec?cad3dPhotoTexture(record.cutoutSpec.image):cad3dCutoutTexture(def.cutout,record.blockId),transparent:true,alphaTest:record.cutoutSpec?.25:.45,depthWrite:true,side:T.DoubleSide});
   var plane=new T.PlaneGeometry(record.w,record.h);plane.rotateX(Math.PI/2);
   var mesh=new T.Mesh(plane,material);
   mesh.rotation.z=angle;mesh.position.z=record.h/2;mesh.userData.owner=record.id;mesh.userData.cadCutout=true;
   if(face){
    mesh.userData.cadFaceCamera=true;
    mesh.onBeforeRender=function(_r,_s,cam){
     var parent=mesh.parent;if(!parent)return;
     var wp=new T.Vector3();mesh.getWorldPosition(wp);
     var cp=new T.Vector3();cam.getWorldPosition(cp);
     var parentRot=0;for(var p=parent;p;p=p.parent)parentRot+=p.rotation?.z||0;
     var target=Math.atan2(cp.y-wp.y,cp.x-wp.x)-Math.PI/2;
     if(cam.isOrthographicCamera){var d=new T.Vector3();cam.getWorldDirection(d);target=Math.atan2(-d.y,-d.x)-Math.PI/2;}
     mesh.rotation.z=target-parentRot;mesh.updateMatrixWorld(true);
     mesh.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse,mesh.matrixWorld);
     mesh.normalMatrix.getNormalMatrix(mesh.modelViewMatrix);
    };
   }
   mesh.castShadow=true;group.add(mesh);
  });return;
 }
 def.parts.forEach(function(p){
  var w=p[3]*sx,d=p[4]*sy,h=p[5]*sz,g=def.detail?cad3dDetailedPartGeometry(p,sx,sy,sz):boxGeom(w,d,h);
  addMesh(g,p[6],record.id,group,p[0]*sx,p[1]*sy,p[2]*sz);
 });
}

/* CAD3D_PROFILE_DRAW_V1: native 2D profiles drawn on the XY workplane. */
var cad3dDraftProfile=[];
var cad3dRoundRectRadius=.20;
function cad3dCurvedRectangle(kind,a,b,radius){
 var x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),y0=Math.min(a.y,b.y),y1=Math.max(a.y,b.y),w=x1-x0,d=y1-y0;
 if(w<.01||d<.01)return null;
 if(kind==='ellipse'){var cx=(x0+x1)/2,cy=(y0+y1)/2;return Array.from({length:96},(_,i)=>{var t=i*Math.PI/48;return [cx+w/2*Math.cos(t),cy+d/2*Math.sin(t)];});}
 var rad=clamp(finite(radius,.2),.001,Math.min(w,d)/2),pts=[];
 [[x1-rad,y1-rad,0],[x0+rad,y1-rad,90],[x0+rad,y0+rad,180],[x1-rad,y0+rad,270]].forEach(function(c){for(var j=0;j<=16;j++){var t=(c[2]+90*j/16)*Math.PI/180,p=[c[0]+rad*Math.cos(t),c[1]+rad*Math.sin(t)];if(!pts.length||Math.hypot(p[0]-pts[pts.length-1][0],p[1]-pts[pts.length-1][1])>1e-7)pts.push(p);}});
 if(pts.length>3&&Math.hypot(pts[0][0]-pts[pts.length-1][0],pts[0][1]-pts[pts.length-1][1])<1e-7)pts.pop();return pts;
}
function cad3dIsRectangle(kind){return ['rectangle','ellipse','roundrect','slab','floor'].includes(kind);}
function cad3dRectangleCorners(a,b){
 return [[a.x,a.y],[b.x,a.y],[b.x,b.y],[a.x,b.y]];
}
function cad3dProfileRecord(points,closed,label){
 if(!Array.isArray(points)||points.length<2)return;
 var minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0]));
 var minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1]));
 var cx=(minX+maxX)/2,cy=(minY+maxY)/2;
 var rec=newRecord('profile2d');
 Object.assign(rec,{x:cx,y:cy,z:0,w:Math.max(.01,maxX-minX),d:Math.max(.01,maxY-minY),h:0,
  profilePoints:points.map(p=>[p[0]-cx,p[1]-cy]),profileClosed:!!closed,name:label,extrudedHeight:0});
 records.push(rec);selected=[rec.id];selectedOpeningId=null;redraw();renderProps();
 return rec;
}
function cad3dFinishPolyline(){
 if(!['polyline','line'].includes(placing))return false;
 if(cad3dDraftProfile.length>=2){
  // A polyline is open by default; clicking near its first point closes it.
  cad3dProfileRecord(cad3dDraftProfile,!!cad3dDraftProfile.closed,placing==='line'?'Line':'Polyline');
 }
 cad3dDraftProfile=[];setPlacement(null);text('Dibujo 2D finalizado · perfiles cerrados pueden extrudarse');return true;
}
function cad3dPointOnCircle(center,r,angle){return [center.x+r*Math.cos(angle),center.y+r*Math.sin(angle)];}
function cad3dThreePointArc(a,b,c){
 var x1=a[0],y1=a[1],x2=b[0],y2=b[1],x3=c[0],y3=c[1];
 var den=2*(x1*(y2-y3)+x2*(y3-y1)+x3*(y1-y2));
 if(Math.abs(den)<1e-8)return null;
 var ux=((x1*x1+y1*y1)*(y2-y3)+(x2*x2+y2*y2)*(y3-y1)+(x3*x3+y3*y3)*(y1-y2))/den;
 var uy=((x1*x1+y1*y1)*(x3-x2)+(x2*x2+y2*y2)*(x1-x3)+(x3*x3+y3*y3)*(x2-x1))/den;
 var center={x:ux,y:uy},r=Math.hypot(x1-ux,y1-uy);
 var start=Math.atan2(y1-uy,x1-ux),mid=Math.atan2(y2-uy,x2-ux),end=Math.atan2(y3-uy,x3-ux);
 var tau=Math.PI*2,positive=(x)=>(x%tau+tau)%tau;
 var sweep=positive(end-start),middle=positive(mid-start);
 if(middle>sweep)sweep-=tau;
 var points=[];
 for(var i=0;i<=48;i++)points.push(cad3dPointOnCircle(center,r,start+sweep*i/48));
 return points;
}

function cad3dUpdateDraftPreview(point){
 if(!root)return;
 var view=root.querySelector('.view');
 if(!view)return;
 var overlay=view.querySelector('.cad3dDraftPreview');
 if(!overlay){
  overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');
  overlay.classList.add('cad3dDraftPreview');
  overlay.setAttribute('aria-hidden','true');
  view.appendChild(overlay);
 }
 var kind=placing,rectangular=cad3dIsRectangle(kind);
 var points=rectangular&&firstPoint?[[firstPoint.x,firstPoint.y]]:cad3dDraftProfile;
 if(!['line','polyline','rectangle','ellipse','roundrect','circle','arc','slab','floor'].includes(kind)||!points.length){
  overlay.replaceChildren();overlay.style.display='none';return;
 }
 var w=view.clientWidth,h=view.clientHeight;
 if(!w||!h)return;
 overlay.style.display='block';
 overlay.setAttribute('viewBox','0 0 '+w+' '+h);
 var projected=function(p){return pointOnScreen({x:p[0],y:p[1],z:0},view);};
 var pts=points.slice();
 if(point&&Number.isFinite(point.x)&&Number.isFinite(point.y))pts.push([point.x,point.y]);
 if(pts.length<2){
  var anchor=projected(pts[0]);
  overlay.innerHTML='<circle cx="'+anchor.x+'" cy="'+anchor.y+'" r="3.3" fill="#ffcd64"/>';return;
 }
 var shape=pts;
 if(rectangular){
  shape=(kind==='ellipse'||kind==='roundrect')?cad3dCurvedRectangle(kind,firstPoint,point,cad3dRoundRectRadius):cad3dRectangleCorners(firstPoint,point);
  if(!shape)shape=cad3dRectangleCorners(firstPoint,point);
 }else if(kind==='circle'){
  var a=pts[0],b=pts[pts.length-1],r=Math.hypot(a[0]-b[0],a[1]-b[1]);
  shape=Array.from({length:65},(_,i)=>[a[0]+r*Math.cos(i*Math.PI/32),a[1]+r*Math.sin(i*Math.PI/32)]);
 }else if(kind==='arc'&&pts.length===3){
  shape=cad3dThreePointArc(pts[0],pts[1],pts[2])||pts;
 }
 var path=shape.map(function(p,i){var q=projected(p);return (i?'L':'M')+q.x.toFixed(2)+','+q.y.toFixed(2);}).join(' ');
 var dimensionLabels='';
 if(rectangular){
  path+=' Z';
  var corners=cad3dRectangleCorners(firstPoint,point),p0=projected(corners[0]),p1=projected(corners[1]),p2=projected(corners[2]);
  var width=Math.abs(point.x-firstPoint.x),depth=Math.abs(point.y-firstPoint.y);
  dimensionLabels='<text class="cad3dPlateDimension" x="'+((p0.x+p1.x)/2).toFixed(1)+'" y="'+((p0.y+p1.y)/2-10).toFixed(1)+'" text-anchor="middle">'+width.toFixed(2)+' m</text>'+
   '<text class="cad3dPlateDimension" x="'+((p1.x+p2.x)/2+10).toFixed(1)+'" y="'+((p1.y+p2.y)/2).toFixed(1)+'">'+depth.toFixed(2)+' m</text>';
 }
 overlay.innerHTML='<path d="'+path+'" fill="none" stroke="#72ddff" stroke-width="2.2" stroke-linejoin="round" stroke-dasharray="7 4"/>'+
  pts.map(function(p){var q=projected(p);return '<circle cx="'+q.x+'" cy="'+q.y+'" r="3.3" fill="#ffcd64" stroke="#23445d" stroke-width="1.3"/>';}).join('')+dimensionLabels;
}

function cad3dDrawProfilePoint(pt){
 var kind=placing,p=[pt.x,pt.y];
 if(kind==='line'||kind==='polyline'){
  if(cad3dDraftProfile.length&&Math.hypot(p[0]-cad3dDraftProfile[0][0],p[1]-cad3dDraftProfile[0][1])<Math.max(.015,worldPerPixel(root.querySelector('.view'))*10)&&kind==='polyline'&&cad3dDraftProfile.length>=3){
   var closePoints=cad3dDraftProfile.slice();cad3dProfileRecord(closePoints,true,'Closed polyline');
   cad3dDraftProfile=[];setPlacement(null);text('Polilínea cerrada · seleccioná Extrude para crear un sólido');return;
  }
  if(kind==='line'&&cad3dDraftProfile.length){
   if(Math.hypot(p[0]-cad3dDraftProfile[0][0],p[1]-cad3dDraftProfile[0][1])<1e-6)return;
   cad3dProfileRecord([cad3dDraftProfile[0],p],false,'Line');
   cad3dDraftProfile=[p];cad3dUpdateDraftPreview();text('Línea creada · siguiente punto / Enter finaliza');return;
  }
  if(cad3dDraftProfile.length&&Math.hypot(p[0]-cad3dDraftProfile[cad3dDraftProfile.length-1][0],p[1]-cad3dDraftProfile[cad3dDraftProfile.length-1][1])<1e-6)return;
  cad3dDraftProfile.push(p);cad3dUpdateDraftPreview();text(kind==='polyline'?'Polilínea: siguiente vértice · clic cerca del inicio para cerrar · Enter termina':'Línea: siguiente punto · Enter termina');return;
 }
 if(!cad3dDraftProfile.length){cad3dDraftProfile=[p];cad3dUpdateDraftPreview();text(kind==='arc'?'Arco: indicá punto intermedio y final':'Indicá el segundo punto');return;}
 if(kind==='arc'&&cad3dDraftProfile.length===1){cad3dDraftProfile.push(p);cad3dUpdateDraftPreview();text('Arco: indicá punto final');return;}
 var start=cad3dDraftProfile[0],points,closed=true;
 if(kind==='circle'){
  var radius=Math.hypot(p[0]-start[0],p[1]-start[1]);if(radius<.01)return;
  points=Array.from({length:96},(_,i)=>[start[0]+radius*Math.cos(i*Math.PI/48),start[1]+radius*Math.sin(i*Math.PI/48)]);
 }else if(kind==='arc'){
  points=cad3dThreePointArc(start,cad3dDraftProfile[1],p);closed=false;
  if(!points){text('Los tres puntos del arco no pueden ser colineales');return;}
 }
 if(points)cad3dProfileRecord(points,closed,kind);
 cad3dDraftProfile=[];setPlacement(null);text(kind+' creado'+(closed?' · listo para Extrude':''));
}
function cad3dBuildProfile(r,group){
 var pts=r.profilePoints||[];if(pts.length<2)return;
 var vertices=pts.map(p=>new T.Vector3(p[0],p[1],0));
 if(r.profileClosed)vertices.push(vertices[0].clone());
 var outline=new T.Line(new T.BufferGeometry().setFromPoints(vertices),
  new T.LineBasicMaterial({color:0x82c6df,depthTest:false,depthWrite:false}));
 outline.renderOrder=9;
 outline.userData.owner=r.id;outline.userData.cadProfileOutline=true;group.add(outline);
 if(r.profileClosed&&pts.length>=3){
  var shape2d=new T.Shape();shape2d.moveTo(pts[0][0],pts[0][1]);pts.slice(1).forEach(p=>shape2d.lineTo(p[0],p[1]));shape2d.closePath();
  // Transparent selectable surface: a rectangle is selectable by its interior, not only 1px edges.
  var hitFace=new T.Mesh(new T.ShapeGeometry(shape2d),
   new T.MeshBasicMaterial({color:0x78c7e8,transparent:true,opacity:.018,depthWrite:false,side:T.DoubleSide}));
  hitFace.position.z=.001;hitFace.userData.owner=r.id;hitFace.userData.cadProfileFace=true;
  hitFace.renderOrder=3;group.add(hitFace);
 }
 var handles=new T.Points(new T.BufferGeometry().setFromPoints(vertices.slice(0,r.profileClosed?-1:undefined)),
  new T.PointsMaterial({color:0xffce68,size:7,sizeAttenuation:false,depthTest:false,depthWrite:false}));
 handles.userData.cadProfileHandles=true;handles.visible=false;handles.renderOrder=8;group.add(handles);
 if(r.profileClosed&&r.extrudedHeight>0&&pts.length>=3){
  var shape=new T.Shape();shape.moveTo(pts[0][0],pts[0][1]);
  pts.slice(1).forEach(p=>shape.lineTo(p[0],p[1]));shape.closePath();
  var geom=new T.ExtrudeGeometry(shape,{depth:r.extrudedHeight,steps:1,bevelEnabled:false,curveSegments:24});
  addMesh(geom,0x9ea9b4,r.id,group);
 }
}


/* CAD3D_TOOLBARS_DOCKABLE_V1
 * Each group can float above the viewport; a double-click restores its original slot.
 * Positions persist in this browser without touching drawings or keyboard shortcuts.
 */
var cad3dToolbarLayout=null,cad3dToolbarMenu=null;
function cad3dEnableMovableToolbars(){
 // Docking model: the four zones own the real toolbar nodes. No loose floating bars
 // are left behind on pointer release. Track dragging on window so reparenting does
 // not discard pointer capture (the root cause of the old one-move-only behavior).
 const descriptors=[
  ['draw','.cad3dBasicBars .cad3dBar[aria-label="Draw"]'],
  ['model3d','.cad3dModelTools'],
  ['navigation','.cad3dNavToolbar'],
  ['options','.tools'],
  ['styles','.cad3dStyleToolbar'],
  ['quickviews','.cad3dQuickViews'],
  ['modify','.cad3dBasicBars .cad3dBar[aria-label="Modify"]'],
  ...CAD3D_INDEPENDENT_BARS.map(([id])=>[id,cad3dIndependentSelector(id)])
 ];
 const independentIds=new Set(CAD3D_INDEPENDENT_BARS.map(g=>g[0]));
 const defaultZone=id=>independentIds.has(id)?'bottom':'top';
 const key='blackline-cad3d-dock-layout-v2';
 const top=root.querySelector('.cad3dBasicBars');
 const body=root.querySelector('.body');
 const bottom=document.createElement('div');
 bottom.className='cad3dDockZone cad3dDockBottom';
 bottom.dataset.dockZone='bottom';
 bottom.setAttribute('aria-label','Barras inferiores CAD3D');
 root.querySelector('.draftBar').before(bottom);
 const left=document.createElement('div'),right=document.createElement('div');
 left.className='cad3dDockZone cad3dDockSide cad3dDockLeft';left.dataset.dockZone='left';
 right.className='cad3dDockZone cad3dDockSide cad3dDockRight';right.dataset.dockZone='right';
 left.setAttribute('aria-label','Barras izquierda CAD3D');
 right.setAttribute('aria-label','Barras derecha CAD3D');
 body.append(left,right);
 top.classList.add('cad3dDockZone','cad3dDockTop');top.dataset.dockZone='top';
 const zones={top,bottom,left,right},states=[],byId=new Map();
 root.classList.add('cad3dCompactMode');
 for(const [id,selector] of descriptors){
  const el=root.querySelector(selector);if(!el)continue;
  const grip=document.createElement('button');grip.type='button';
  grip.className='cad3dToolbarGrip';grip.dataset.cad3dToolbar=id;
  grip.title='Arrastrar y acoplar arriba, abajo o a los lados. Doble clic: volver arriba.';
  grip.setAttribute('aria-label','Mover barra '+id);
  grip.innerHTML='<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="3" r="1"/><circle cx="11" cy="3" r="1"/><circle cx="5" cy="8" r="1"/><circle cx="11" cy="8" r="1"/><circle cx="5" cy="13" r="1"/><circle cx="11" cy="13" r="1"/></svg>';
  el.prepend(grip);el.classList.add('cad3dDockBar');top.appendChild(el);
  const state={id,el,grip};states.push(state);byId.set(id,state);
 }
 const refresh=()=>{
  for(const zone of Object.values(zones)){
   const count=zone.querySelectorAll(':scope > .cad3dDockBar:not(.cad3dUserHiddenBar)').length;
   zone.classList.toggle('cad3dDockEmpty',count===0);
  }
 };
 const persist=()=>{
  const layout={};
  for(const [zoneName,zone] of Object.entries(zones)){
   [...zone.children].filter(el=>el.classList.contains('cad3dDockBar')).forEach((el,index)=>{
    const st=states.find(x=>x.el===el);if(st)layout[st.id]={zone:zoneName,index};
   });
  }
  try{localStorage.setItem(key,JSON.stringify(layout));}catch(_e){}
  refresh();
 };
 let saved={};
 try{const v=JSON.parse(localStorage.getItem(key)||'{}');if(v&&typeof v==='object')saved=v;}catch(_e){}
 // One-time rebalance of top-docked groups; retain explicitly chosen side/bottom docks.
 try{if(localStorage.getItem('blackline-cad3d-two-row-v1')!=='1'){
  states.forEach((st,i)=>{if(!saved[st.id]||saved[st.id].zone==='top')saved[st.id]={zone:saved[st.id]?.zone||defaultZone(st.id),index:i};});
  localStorage.setItem(key,JSON.stringify(saved));localStorage.setItem('blackline-cad3d-two-row-v1','1');
 }}catch(_e){}
 const order=[...states].sort((a,b)=>{
  const pa=saved[a.id],pb=saved[b.id];
  return (Number(pa?.index)||0)-(Number(pb?.index)||0);
 });
 // Restore only explicitly known zones. Older version's detached coordinates
 // are deliberately ignored to avoid restoring the faulty loose layout.
 for(const st of order){
  const pref=saved[st.id],zone=zones[pref?.zone]||zones[defaultZone(st.id)];
  zone.appendChild(st.el);
 }
 refresh();
 const placeBefore=(zone,px,py,exclude)=>{
  const vertical=zone.classList.contains('cad3dDockSide');
  const items=[...zone.children].filter(el=>el!==exclude&&el.classList.contains('cad3dDockBar'));
  return items.find(el=>{
   const b=el.getBoundingClientRect();
   return vertical?py<(b.top+b.bottom)/2:px<(b.left+b.right)/2;
  })||null;
 };
 const zoneFor=(px,py)=>{
  const t=top.getBoundingClientRect(),bt=bottom.getBoundingClientRect(),bd=body.getBoundingClientRect();
  if(py<t.bottom+35)return top;
  if(py>bt.top-35)return bottom;
  if(px<bd.left+80)return left;
  if(px>bd.right-80)return right;
  // Release in canvas interior? Snap to nearest dock; never abandon a loose bar.
  const distances=[
   [Math.abs(py-t.bottom),top],
   [Math.abs(py-bt.top),bottom],
   [Math.abs(px-bd.left),left],
   [Math.abs(px-bd.right),right]
  ];
  distances.sort((a,b)=>a[0]-b[0]);return distances[0][1];
 };
 let drag=null;
 function cleanup(){
  window.removeEventListener('pointermove',onMove,true);
  window.removeEventListener('pointerup',onUp,true);
  window.removeEventListener('pointercancel',onCancel,true);
  window.removeEventListener('keydown',onEscape,true);
  root.classList.remove('cad3dDraggingDock');
  Object.values(zones).forEach(z=>z.classList.remove('cad3dDockCandidate'));
 }
 function finish(cancelled){
  if(!drag)return;
  const d=drag;drag=null;cleanup();
  if(d.active){
   d.el.classList.remove('cad3dDockDraggingBar');
   d.el.style.left='';d.el.style.top='';d.el.style.width='';
   const zone=cancelled?d.originZone:(d.placeholder.parentNode||d.originZone);
   const next=d.placeholder.parentNode===zone?d.placeholder:null;
   if(next)zone.insertBefore(d.el,next);
   else zone.insertBefore(d.el,zone.children[d.originIndex]||null);
   d.placeholder.remove();
   persist();
  }
 }
 function onMove(e){
  if(!drag||e.pointerId!==drag.pointer)return;
  const d=drag,dx=e.clientX-d.startX,dy=e.clientY-d.startY;
  if(!d.active){
   if(Math.hypot(dx,dy)<5)return;
   d.active=true;
   d.placeholder=document.createElement('div');
   d.placeholder.className='cad3dDockPlaceholder';
   d.placeholder.style.width=d.rect.width+'px';
   d.placeholder.style.height=d.rect.height+'px';
   d.el.before(d.placeholder);
   d.el.classList.add('cad3dDockDraggingBar');
   d.el.style.width=d.rect.width+'px';
   root.appendChild(d.el);
   root.classList.add('cad3dDraggingDock');
  }
  d.el.style.left=Math.round(d.rect.left-d.rootRect.left+dx)+'px';
  d.el.style.top=Math.round(d.rect.top-d.rootRect.top+dy)+'px';
  const zone=zoneFor(e.clientX,e.clientY);
  Object.values(zones).forEach(z=>z.classList.toggle('cad3dDockCandidate',z===zone));
  const before=placeBefore(zone,e.clientX,e.clientY,d.el);
  zone.insertBefore(d.placeholder,before);
  d.placeholder.style.width=zone.classList.contains('cad3dDockSide')?'43px':Math.min(d.rect.width,260)+'px';
  d.placeholder.style.height=zone.classList.contains('cad3dDockSide')?'44px':'36px';
  e.preventDefault();
 }
 function onUp(e){if(drag&&e.pointerId===drag.pointer)finish(false);}
 function onCancel(e){if(drag&&e.pointerId===drag.pointer)finish(true);}
 function onEscape(e){if(drag&&e.key==='Escape'){e.preventDefault();finish(true);}}
 for(const st of states){
  st.grip.addEventListener('pointerdown',e=>{
   if(e.button!==0||drag)return;
   e.preventDefault();e.stopPropagation();
   const el=st.el,zone=el.parentNode,rect=el.getBoundingClientRect();
   const rootRect=root.getBoundingClientRect();
   drag={el,originZone:zone,originIndex:[...zone.children].indexOf(el),
    startX:e.clientX,startY:e.clientY,pointer:e.pointerId,rect,rootRect,
    active:false,placeholder:null};
   window.addEventListener('pointermove',onMove,true);
   window.addEventListener('pointerup',onUp,true);
   window.addEventListener('pointercancel',onCancel,true);
   window.addEventListener('keydown',onEscape,true);
  });
  st.grip.addEventListener('dblclick',e=>{
   e.preventDefault();e.stopPropagation();if(drag)finish(true);
   top.appendChild(st.el);persist();
  });
 }
 root.addEventListener('click',e=>{if(e.target.closest('.cad3dToolbarGrip'))e.stopPropagation();},true);
 return {reset(){for(const st of states)zones[defaultZone(st.id)].appendChild(st.el);persist();},
  relayout(){refresh();}};
}

var cad3dNavigationTool='select',cad3dBIMCompass=false;

function cad3dApprovedStyleCube(mode){
 // Seven matching cube pictograms: six visual styles and Materials (M).
 var top='24,3 44,13 24,24 4,13',left='4,13 24,24 24,45 4,34',right='44,13 24,24 24,45 44,34';
 var line='#f3f8fc',dark='#23333e';
 var fill=mode==='shaded'?['#bcd0e0','#90a9bf','#738da3']:
   mode==='realistic'?['#91c7fd','#7fe67f','#ee7373']:
   mode==='sketch'?['#f3f4f4','#ededed','#dedede']:
  mode==='materials'?['#d9cbb5','#bd7654','#879eaa']:
   mode==='xray'?['#80c0e92f','#75acc83b','#a3dcff2c']:
   ['none','none','none'];
 var edge=mode==='sketch'?'#28333a':mode==='shaded'?'#e6f2fc':line;
 var widths=mode==='hidden'?'2.3':'1.9';
 var svg='<svg class="cad3dApprovedCubeSvg" viewBox="0 0 48 48" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">';
 if(mode==='xray')svg+='<polygon points="'+top+'" fill="#95c5ed1c"/><polygon points="'+left+'" fill="#95c5ed13"/><polygon points="'+right+'" fill="#95c5ed26"/>';
 svg+='<polygon points="'+top+'" fill="'+fill[0]+'" stroke="'+edge+'" stroke-width="'+widths+'" stroke-linejoin="round"/>'+
  '<polygon points="'+left+'" fill="'+fill[1]+'" stroke="'+edge+'" stroke-width="'+widths+'" stroke-linejoin="round"/>'+
  '<polygon points="'+right+'" fill="'+fill[2]+'" stroke="'+edge+'" stroke-width="'+widths+'" stroke-linejoin="round"/>';
 if(isCad3DWireframe(mode)||mode==='xray'||mode==='hidden')svg+='<path d="M24 24V45M4 13L24 3L44 13M4 34L24 45L44 34" fill="none" stroke="'+edge+'" stroke-width="1.45"/>';
 if(mode==='sketch')svg+='<path d="M18 10l7 3m7 8-1 7M11 25l6 4M27 32l6-2" fill="none" stroke="#7e868d" stroke-width="1.3" stroke-linecap="round"/>';
 if(mode==='shaded')svg+='<path d="M4 13L24 24L44 13" fill="none" stroke="#fff" stroke-opacity=".38"/>';
 if(mode==='materials'){
  svg+='<path d="M5.7 21.7L24 31.7M5.7 29.5L24 40.2M11 16.8V24M16.5 34.5V41.5" fill="none" stroke="#6b3d2e" stroke-width="1.1" opacity=".7"/>'+
   '<path d="M24 31.7L43 21.5M24 39.8L43 29.7M31 20.1V27.9M36.9 33.1V38.2" fill="none" stroke="#415764" stroke-width="1.1" opacity=".75"/>'+
   '<path d="M10.1 10L29.5 20M18.5 5.7L38 15.9" fill="none" stroke="#8c7860" stroke-width="1" opacity=".6"/>';
 }
 return svg+'</svg>';
}

function cad3dCompact3DBar(){
 function b(group,key,label,display){
  var materials=group==='quick-style'&&key==='materials';
  return '<button type="button" class="cad3dQuickTool'+(materials?' cad3dMaterialLaunch':'')+'" data-'+group+'="'+key+'" title="'+label+'" aria-label="'+label+'" aria-pressed="false"'+(materials?' aria-controls="cad3dMaterialsPanel" aria-expanded="false"':'')+'>'+display+'</button>';
 }
 var tools=[['select','Seleccionar objetos 3D','↖']];
 var styles=[
 ['shaded','Sólido'],['wire2d','Alámbrico'],['xray','Transparente'],
 ['realistic','Por colores'],['hidden','Contorno'],['sketch','Croquis'],['materials','Materiales · MATERIALS · texturas JPG']
 ];
 var views=['top','front','right','left','back','bottom'];
 return '<div class="cad3dNavToolbar" role="toolbar" aria-label="Navegación 3D">'+
  '<strong>NAVEGACIÓN</strong>'+tools.map(function(t){return b('nav-tool',t[0],t[1],t[2]);}).join('')+
  '<button type="button" class="cad3dQuickTool cad3dGiroLaunch" data-giro-open aria-expanded="false" aria-pressed="false" aria-controls="cad3dGiroPalette" title="Mostrar u ocultar la paleta Girar">⟳ Girar ▾</button></div>'+
  '<div class="cad3dStyleToolbar" role="toolbar" aria-label="Estilos visuales del modelo">'+
  '<strong>ESTILOS</strong>'+styles.map(function(t){return b('quick-style',t[0],t[1],cad3dApprovedStyleCube(t[0]));}).join('')+'</div>'+
  '<div class="cad3dQuickViews" role="toolbar" aria-label="Vistas, brújula BIM y tema del visor">'+
  '<strong>VISTAS</strong>'+views.map(function(key){return b('quick-view',key,key.toUpperCase(),key.toUpperCase());}).join('')+
  b('quick-view','iso','Isométrica','ISO')+b('quick-view','bim','Brújula BIM · alternar','N/E')+
  '<label class="cad3dThemeQuick"><span>FONDO / BG</span><select data-environment-theme aria-label="Tema de fondo del visor 3D"><option value="gray-medium">Gris medio / Medium gray</option><option value="gray-dark">Gris oscuro / Dark gray</option><option value="gray-light">Gris claro / Light gray</option><option value="white">Blanco técnico / Technical white</option><option value="sketchup">SketchUp</option><option value="revit">BIM / Revit</option><option value="custom">Personalizado / Custom</option></select></label></div>';
}
function cad3dSyncCompactBars(){
 if(!root)return;
 root.querySelectorAll('[data-nav-tool]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.navTool===cad3dNavigationTool));});
 root.querySelectorAll('[data-quick-style]').forEach(function(b){
  b.setAttribute('aria-pressed',String(b.dataset.quickStyle==='materials'?!root.querySelector('.cad3dMaterialsPanel')?.hidden:b.dataset.quickStyle==='sun'?sunSettings.enabled:b.dataset.quickStyle===renderStyle));
 });
 root.querySelector('[data-quick-view="bim"]')?.setAttribute('aria-pressed',String(cad3dBIMCompass));
 root.querySelector('.viewNav')?.classList.toggle('cad3dBIMNavigator',cad3dBIMCompass);
 root.querySelectorAll('[data-giro-action]').forEach(function(b){
  b.setAttribute('aria-pressed',String(b.dataset.giroAction===cad3dNavigationTool||
    (b.dataset.giroAction==='hand'&&cad3dNavigationTool==='pan')));
 });
}
function cad3dBindCompactBars(){
 root.addEventListener('click',function(e){
  var nav=e.target.closest('[data-nav-tool]'),style=e.target.closest('[data-quick-style]'),view=e.target.closest('[data-quick-view]');
  if(nav){
   var kind=nav.dataset.navTool;
   if(kind==='center'||kind==='fit'){fit3DModel();return;}
   cad3dNavigationTool=kind==='hand'?'pan':kind;
   if(cad3dNavigationTool==='select'){
    cad3dMaterialPaint=false;cad3dMaterialRender();
    cad3dEndZoom();setPlacement(null);
   }
   else if(cad3dNavigationTool==='pan'){cad3dEndZoom();if(placing)setPlacement(null);}
   root.querySelector('.view')?.classList.toggle('cad3dPanning',cad3dNavigationTool==='pan');
   cad3dSyncCompactBars();
   if(kind==='ring'){root.querySelector('.orbitBall')?.focus({preventScroll:true});}
   else root.querySelector('.view canvas')?.focus({preventScroll:true});
   text(kind==='select'?'Seleccionar: clic sobre una cara del objeto 3D · Shift + clic selección múltiple':kind==='pan'||kind==='hand'?'Mover vista: arrastrá sobre el dibujo':'Girar vista: arrastrá sobre el dibujo');return;
  }
  if(style){
   var mode=style.dataset.quickStyle;
   if(mode==='materials'){cad3dShowMaterials();cad3dSyncCompactBars();return;}
   if(mode==='sun'){sunSettings.enabled=!sunSettings.enabled;applySunSettings();}
   else setVisualStyle(mode);
   cad3dSyncCompactBars();return;
  }
  if(view){
   var key=view.dataset.quickView;
   if(key==='bim'){
    cad3dBIMCompass=!cad3dBIMCompass;
    if(cad3dBIMCompass)setViewPreset('iso');
    cad3dSyncCompactBars();
    text(cad3dBIMCompass?'Brújula BIM activada · vistas TOP/FRONT/RIGHT y orientación':'Brújula BIM desactivada');
   }else setViewPreset(key);
  }
 });
 cad3dSyncCompactBars();
}


/* Six navigation buttons reproduce the supplied six-button circular reference,
   with a separate pair of hold-to-zoom arrows below the exact original row. */
function cad3dGiroSvg(kind){
 var p={
  orbit:'<path d="M38 18a19 19 0 0 0-32 9m0-9v9h9M12 43a19 19 0 0 0 32-9m0 9v-9h-9"/>',
  panorama:'<path d="M25 8v38M8 27h34M25 8l-7 8m7-8 7 8M25 46l-7-8m7 8 7-8M8 27l8-7m-8 7 8 7m26-7-8-7m8 7-8 7"/>',
  ring:'<ellipse cx="26" cy="26" rx="23" ry="10"/><ellipse cx="26" cy="26" rx="10" ry="23"/><path d="M3 26h46M26 3v46" opacity=".55"/>',
  hand:'<path d="M22 45 13 34c-2-3 1-6 4-4l4 5V11c0-4 6-4 6 0v15-19c0-4 6-4 6 0v20-17c0-4 6-4 6 0v20-12c0-4 6-4 6 0v18c0 9-5 14-15 14h-4z"/>',
  center:'<circle cx="26" cy="26" r="17"/><circle cx="26" cy="26" r="5"/><path d="M26 4v13m0 18v13M4 26h13m18 0h13"/><path d="m22 26 4-4 4 4-4 4z"/>',
  fit:'<path d="M8 18V8h10M34 8h10v10M44 34v10H34M18 44H8V34"/><path d="m22 26 4-4 4 4-4 4z" stroke-width="1.9"/>'
 }[kind];
 return '<svg viewBox="0 0 52 52" aria-hidden="true">'+p+'</svg>';
}

function cad3dGiroMarkup(){
 var items=[
  ['orbit','Giro libre',''],
  ['panorama','Panorámica','(orbitar + mover)'],
  ['ring','Órbita','con anillo'],
  ['hand','Mano','(mover vista)'],
  ['center','Centrar','modelo'],
  ['fit','Ajustar','a todo']
 ];
 function zoomButton(dir,label){
  return '<button type="button" class="cad3dGiroChoice cad3dGiroStep" data-giro-zoom="'+dir+
   '" aria-label="'+label+' · mantener presionado" title="'+label+' · mantener presionado">'+
   '<span class="cad3dGiroDisk"><svg viewBox="0 0 52 52" aria-hidden="true">'+
   (dir>0?'<path d="M26 43V9M14 21 26 9l12 12"/>':
    '<path d="M26 9v34M14 31 26 43l12-12"/>')+'</svg></span>'+
   '<span>'+label+'</span></button>';
 }
 return '<section id="cad3dGiroPalette" class="cad3dGiroPalette" role="group" aria-label="Variantes de interacción (Botón Girar)">'+
  '<header class="cad3dGiroHead"><strong>Variantes de interacción (Botón Girar)</strong>'+
  '<span class="cad3dGiroHeadControls"><button type="button" data-giro-pin title="Anclar o liberar paleta" aria-label="Anclar o liberar paleta" aria-pressed="false">⌖</button>'+
  '<button type="button" data-giro-minimize title="Contraer o ampliar paleta" aria-label="Contraer o ampliar paleta" aria-expanded="true">−</button>'+
  '<button type="button" data-giro-close title="Ocultar paleta" aria-label="Ocultar paleta">×</button></span></header>'+
  '<div class="cad3dGiroChoices">'+items.map(function(item){
   return '<button type="button" class="cad3dGiroChoice" data-giro-action="'+item[0]+'" aria-label="'+item[1]+' '+item[2]+'" title="'+item[1]+' '+item[2]+'" aria-pressed="false">'+
    '<span class="cad3dGiroDisk">'+cad3dGiroSvg(item[0])+'</span>'+
    '<span>'+item[1]+(item[2]?'<small>'+item[2]+'</small>':'')+'</span></button>';
  }).join('')+'<span class="cad3dGiroSep" aria-hidden="true"></span>'+zoomButton(1,'Adelante')+zoomButton(-1,'Atrás')+'</div></section>';
}

function cad3dCenterModelWithoutZoom(){
 var b=cad3dBounds();
 if(b.empty){text('No hay objetos visibles para centrar');return;}
 if(!target)target=T?new T.Vector3(b.x,b.y,b.z):{x:b.x,y:b.y,z:b.z};
 else{target.x=b.x;target.y=b.y;target.z=b.z;}
 applyViewCamera();text('Vista centrada · distancia y escala conservadas');
}
function cad3dGiroSelect(mode){
 if(mode==='center'){cad3dCenterModelWithoutZoom();return;}
 if(mode==='fit'){fit3DModel();return;}
 cad3dNavigationTool=mode==='hand'?'pan':mode;
 if(placing)setPlacement(null);
 cad3dEndZoom();
 root.querySelector('.view')?.classList.toggle('cad3dPanning',cad3dNavigationTool==='pan');
 cad3dSyncCompactBars();
 if(mode==='ring')root.querySelector('.orbitBall')?.focus({preventScroll:true});
 text(mode==='panorama'?'Panorámica: arrastrá para orbitar; Mayús + arrastrar para mover':
  mode==='hand'?'Mano: arrastrá para mover la vista':mode==='ring'?
  'Órbita con anillo: arrastrá el anillo de navegación':'Giro libre: arrastrá sobre el modelo');
}
function cad3dGiroZoomFrame(direction,deltaMs){
 var dt=Math.max(8,Math.min(40,deltaMs||16));
 if(viewMode==='walk'){
  var move=direction*dt*.0014;
  target.x-=Math.cos(orbit.az)*move;
  target.y-=Math.sin(orbit.az)*move;
 }else{
  orbit.dist=clamp(orbit.dist*Math.exp(-direction*dt*.0018),1.4,450);
 }
 applyViewCamera();
}
function cad3dInitGiroPalette(){
 var panel=document.createElement('div');panel.innerHTML=cad3dGiroMarkup();
 panel=panel.firstElementChild;root.appendChild(panel);
 var launch=root.querySelector('[data-giro-open]'),pin=panel.querySelector('[data-giro-pin]'),
  head=panel.querySelector('.cad3dGiroHead'),minimize=panel.querySelector('[data-giro-minimize]'),
  docked=false,drag=null,zoom=null,collapsed=false;
 function show(open){
  panel.hidden=!open;
  launch.setAttribute('aria-expanded',String(open));
  launch.setAttribute('aria-pressed',String(open));
  launch.textContent=open?'⟳ Girar ▴':'⟳ Girar ▾';
  launch.title=open?'Ocultar la paleta Girar':'Mostrar la paleta Girar';
  if(open)cad3dBringPaletteFront(panel);
 }
 function save(){
  try{localStorage.setItem('blackline-cad3d-giro-palette-v1',JSON.stringify({
   docked:docked,left:parseFloat(panel.style.left)||38,top:parseFloat(panel.style.top)||135,
   width:panel.offsetWidth,height:panel.offsetHeight,open:!panel.hidden,collapsed:collapsed,version:3
  }));}catch(_e){}
 }
 function dock(value){
  docked=!!value;panel.classList.toggle('cad3dGiroDocked',docked);
  pin.setAttribute('aria-pressed',String(docked));pin.title=docked?'Liberar paleta':'Anclar paleta';
  if(docked){panel.style.left='';panel.style.top='';}
  else{
   var center=Math.max(8,(root.clientWidth-panel.offsetWidth)/2);
   panel.style.left=center+'px';panel.style.top='135px';
   cad3dPaletteConstrain(panel);
  }
  save();
 }
 launch.addEventListener('click',function(){show(panel.hidden);save();});
 function setCollapsed(value){
  collapsed=!!value;panel.classList.toggle('cad3dGiroCollapsed',collapsed);
  minimize.setAttribute('aria-expanded',String(!collapsed));
  minimize.textContent=collapsed?'+':'−';
  minimize.title=collapsed?'Ampliar paleta Girar':'Contraer paleta Girar';
  save();
 }
 minimize.addEventListener('click',function(){setCollapsed(!collapsed);});
 panel.querySelector('[data-giro-close]').addEventListener('click',function(){stopZoom();show(false);save();});
 pin.addEventListener('click',function(){dock(!docked);});
 panel.addEventListener('pointerdown',function(){cad3dBringPaletteFront(panel);});
 panel.querySelectorAll('[data-giro-action]').forEach(function(button){
  button.addEventListener('click',function(){cad3dGiroSelect(button.dataset.giroAction);});
 });
 head.addEventListener('pointerdown',function(e){
  if(docked||e.button!==0||e.target.closest('button'))return;
  var rect=panel.getBoundingClientRect();
  drag={id:e.pointerId,dx:e.clientX-rect.left,dy:e.clientY-rect.top};
  head.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation();
 });
 head.addEventListener('pointermove',function(e){
  if(!drag||drag.id!==e.pointerId)return;
  var rect=root.getBoundingClientRect();
  panel.style.left=clamp(e.clientX-rect.left-drag.dx,8,Math.max(8,root.clientWidth-panel.offsetWidth-8))+'px';
  panel.style.top=clamp(e.clientY-rect.top-drag.dy,8,Math.max(8,root.clientHeight-panel.offsetHeight-8))+'px';
 });
 function endDrag(e){
  if(!drag||drag.id!==e.pointerId)return;drag=null;save();
 }
 head.addEventListener('pointerup',endDrag);
 head.addEventListener('pointercancel',endDrag);
 head.addEventListener('lostpointercapture',endDrag);
 function stopZoom(){
  if(!zoom)return;
  cancelAnimationFrame(zoom.frame);
  if(zoom.button)delete zoom.button.dataset.held;
  zoom=null;
 }
 function step(ts){
  if(!zoom||panel.hidden||root.hidden){stopZoom();return;}
  var dt=ts-zoom.last;zoom.last=ts;
  cad3dGiroZoomFrame(zoom.direction,dt);
  zoom.frame=requestAnimationFrame(step);
 }
 function beginZoom(button,id){
  stopZoom();zoom={button:button,id:id,direction:Number(button.dataset.giroZoom),last:0,frame:0};
  button.dataset.held='true';cad3dGiroZoomFrame(zoom.direction,18);
  zoom.frame=requestAnimationFrame(function(ts){if(!zoom)return;zoom.last=ts;zoom.frame=requestAnimationFrame(step);});
 }
 panel.querySelectorAll('[data-giro-zoom]').forEach(function(btn){
  btn.addEventListener('pointerdown',function(e){
   if(e.button!==0)return;e.preventDefault();e.stopPropagation();
   btn.setPointerCapture(e.pointerId);beginZoom(btn,e.pointerId);
  });
  btn.addEventListener('pointerup',function(e){if(zoom&&zoom.id===e.pointerId)stopZoom();});
  btn.addEventListener('pointercancel',function(e){if(zoom&&zoom.id===e.pointerId)stopZoom();});
  btn.addEventListener('lostpointercapture',function(e){if(zoom&&zoom.id===e.pointerId)stopZoom();});
  btn.addEventListener('keydown',function(e){
   if((e.key==='Enter'||e.key===' ')&&!zoom){e.preventDefault();beginZoom(btn,'keyboard');}
  });
  btn.addEventListener('keyup',function(e){if((e.key==='Enter'||e.key===' ')&&zoom?.id==='keyboard')stopZoom();});
 });
 window.addEventListener('pointerup',function(){if(zoom&&zoom.id!=='keyboard')stopZoom();});
 window.addEventListener('blur',stopZoom);
 var initial=null;
 try{initial=JSON.parse(localStorage.getItem('blackline-cad3d-giro-palette-v1')||'null');}catch(_e){}
 if(initial&&typeof initial==='object'){
  panel.style.left=clamp(Number(initial.left)||38,8,Math.max(8,root.clientWidth-140))+'px';
  panel.style.top=clamp(Number(initial.top)||135,8,Math.max(8,root.clientHeight-110))+'px';
  // Versions 1-2 stored the large dialog dimensions. Do not carry them over.
  var compactW=initial.version===3&&Number.isFinite(initial.width)?initial.width:334;
  var compactH=initial.version===3&&Number.isFinite(initial.height)?initial.height:42;
  panel.style.width=clamp(compactW,Math.min(318,root.clientWidth-16),Math.min(560,root.clientWidth-16))+'px';
  panel.style.height=clamp(compactH,42,54)+'px';
  if(initial.collapsed)setCollapsed(true);
  if(initial.docked){
   docked=true;panel.classList.add('cad3dGiroDocked');pin.setAttribute('aria-pressed','true');
  }
  show(initial.open!==false);
 }else{
  panel.style.width=Math.min(334,root.clientWidth-16)+'px';
  panel.style.height='42px';
  show(true);
 }
 if(typeof ResizeObserver!=='undefined'){
  var prev='';
  new ResizeObserver(function(){
   if(panel.hidden||docked||!panel.isConnected)return;
   var v=panel.offsetWidth+'x'+panel.offsetHeight;
   if(prev!==v){prev=v;save();}
  }).observe(panel);
 }
 cad3dSyncCompactBars();
}


const CAD3D_RIBBON_GROUPS=[["Draw",[["LINE","l","line"],["PLINE","pl","polyline"],["RECTANG","rec","rectangle"],["ROUNDRECT","rrect","rectangle"],["CIRCLE","c","circle"],["ARC","a","arc"],["ELLIPSE","el","circle"],["DIST","di","dist"]]],["Solids",[["BOX","","cube"],["CYLINDER","cyl","cylinder"],["SPHERE","","sphere"],["CONE","","cone"],["WEDGE","","wedge"],["PYRAMID","","pyramid"],["TORUS","","torus"],["EXTRUDE","ext","extrude"],["PRESSPULL","","extrudeface"],["REVOLVE","rev","revolve"],["LOFT","","loft"],["SWEEP","","sweep"],["VOIDEXTRUDE","","voidextrude"]]],["Solid editing",[["UNION","uni","union"],["SUBTRACT","su","subtract"],["INTERSECT","in","intersect"],["SLICE","sl","slice"],["SHELL","","shell"],["EXTRUDEFACE","ef","extrudeface"],["OFFSETFACE","","extrudeface"],["FILLETEDGE","","fillet"],["CHAMFEREDGE","","chamfer"],["SLABCUT","","slice"],["INTERFERE","inf","intersect"],["CHECK3D","","check"],["MASSPROP","","dist"]]],["Modify",[["SELECT","","select"],["MOVE","m","move"],["COPY","co","copy"],["ROTATE","ro","rotate"],["ERASE","e","erase"],["3DMOVE","","move"],["3DROTATE","","rotate"],["ROTATEX","","rotate"],["ROTATEY","","rotate"],["ROTATEZ","","rotate"],["3DSCALE","","scale3d"],["MIRROR3D","","mirror"],["ARRAY3D","","array"],["ARRAYPOLAR3D","","array"]]],["BIM",[["WALL","","wall"],["SLAB","","slab"],["FLOOR","","floor"],["DOOR","","door"],["WINDOW","","window"],["OPENING","","opening"],["STAIR","","stair"],["RAILING","","railing"],["BIMCOLUMN","","cylinder"],["BIMBEAM","","cube"],["BIMFOOTING","","slab"],["BIMLEVEL","","layer"],["UCS","","snap"],["3DMOVE","","move"],["BIMSELECTLEVEL","","select"],["BIMSELECTCLASS","","select"],["BIMLEVELS","","array"],["BIMWALL","","wall"],["WALLFROM","","wall"],["BIMFROM2D","","cube"],["BIMQTO","","dist"],["BIMSCHEDULE","","array"],["DOORSCHEDULE","","door"],["BIMCSV","","export"],["BIMJSON","","export"],["IFCOUT","","export"],["INTERFERE","inf","intersect"],["CHECK3D","","check"],["SECTION2D","","slice"],["SECTIONTOLAYOUT","","rectangle"],["UPDATESECTIONS","","rotate"]]],["View & layers",[["TOP","","view"],["FRONT","","view"],["LEFT","","view"],["RIGHT","","view"],["BACK","","view"],["BOTTOM","","view"],["ISO","","cube"],["AXO","","cube"],["NE","","cube"],["NW","","cube"],["SE","","cube"],["SW","","cube"],["WALK","","move"],["PERSPECTIVE","","view"],["ORTHOGRAPHIC","","view"],["VIEW","v","view"],["CAMERA","","camera"],["PAN","p","move"],["ZOOM","z","zoom"],["ZOOMEXTENTS","ze","zoom"],["ZOOMIN","+","zoom"],["ZOOMOUT","-","zoom"],["RESTOREPERSPECTIVE","rp","view"],["WIREFRAME","","cube"],["SHADED","","cube"],["LAYER","la","layer"],["LAYISO","","layer"],["LAYUNISO","","layer"],["LAYMRG","","layer"],["LAYSELECT","","layer"],["OSNAP","f3","snap"],["GRID","f7","array"],["ORTHO","f8","rectangle"],["DYN","f12","dist"]]],["Materials & lights",[["MATERIALS","mat","sphere"],["SUN","","sun"],["SKETCH","","renderSketch"],["POINTLIGHT","","sun"],["SPOTLIGHT","","sun"],["DISTANTLIGHT","","sun"],["DOWNLIGHT","","sun"],["GLOBELIGHT","","sphere"],["PANELLIGHT","","rectangle"],["LINEARLIGHT","","line"],["LIGHTLIST","","layer"]]],["Import & export",[["OPEN","","folder-open"],["CAD","","folder"],["PLAN","","rectangle"],["IFCOUT","","export"],["IFCMESH","","export"],["JSON","","export"],["DXF","","export"],["OBJ","","export"],["STL","","export"],["3MF","","export"],["PLY","","export"],["OFF","","export"],["WRL","","export"],["XYZ","","export"],["GLB","","export"],["DAE","","export"],["3DS","","export"],["FBX","","export"],["GLTF","","export"],["SHOT","","export"]]],["UCS / XYZ",[["UCS","","snap"],["UCS WORLD","","snap"],["UCS PREVIOUS","","snap"],["UCS ORIGIN","","move"],["UCS X","","rotate"],["UCS Y","","rotate"],["UCS Z","","rotate"],["UCS 3POINT","","snap"],["UCS SAVE","","layer"],["UCS RESTORE","","layer"],["UCSMAN","","layer"],["UCSICON","","snap"],["3DMOVE","","move"],["3DROTATE","","rotate"],["ROTATEX","","rotate"],["ROTATEY","","rotate"],["ROTATEZ","","rotate"],["3DSCALE","","scale3d"],["3DORBIT","","view"],["3DWALK","","move"]]]];

// Independent command bars share the ribbon catalog, icons and dispatcher.
// New groups default to the lower dock; users can move each independently.
const CAD3D_INDEPENDENT_BARS=[
 ['primitives3d','3D Primitives',['BOX','CYLINDER','SPHERE','CONE','WEDGE','PYRAMID','TORUS'],true],
 ['transform3d','3D Transform',['3DMOVE','3DROTATE','ROTATEX','ROTATEY','ROTATEZ','3DSCALE','MIRROR3D','ARRAY3D','ARRAYPOLAR3D'],true],
 ['ucs3d','UCS / Coordinates',['UCS','UCS WORLD','UCS PREVIOUS','UCS ORIGIN','UCS X','UCS Y','UCS Z','UCS 3POINT','UCS SAVE','UCS RESTORE','UCSMAN','UCSICON'],true],
 ['solid-edit3d','Solid Editing',['EXTRUDE','PRESSPULL','REVOLVE','LOFT','SWEEP','VOIDEXTRUDE','UNION','SUBTRACT','INTERSECT','SLICE','SHELL','EXTRUDEFACE','OFFSETFACE','FILLETEDGE','CHAMFEREDGE','CHECK3D','MASSPROP'],false],
 ['bim-model3d','BIM Modeling',['WALL','SLAB','FLOOR','DOOR','WINDOW','OPENING','STAIR','RAILING','BIMCOLUMN','BIMBEAM','BIMFOOTING','BIMWALL','WALLFROM','BIMFROM2D'],false],
 ['bim-levels3d','BIM Levels / Selection',['BIMLEVEL','BIMSELECTLEVEL','BIMSELECTCLASS','BIMLEVELS'],true],
 ['bim-docs3d','BIM Documentation / IFC',['BIMQTO','BIMSCHEDULE','DOORSCHEDULE','BIMCSV','BIMJSON','IFCOUT','IFCMESH','INTERFERE','CHECK3D','SECTION2D','SECTIONTOLAYOUT','UPDATESECTIONS','SLABCUT'],false],
 ['nav-extra3d','3D Navigation',['3DORBIT','3DWALK','PAN','ZOOM','ZOOMEXTENTS','ZOOMIN','ZOOMOUT','TOP','FRONT','LEFT','RIGHT','BACK','BOTTOM','ISO','PERSPECTIVE','ORTHOGRAPHIC','CAMERA'],false]
];
function cad3dIndependentSelector(id){return '[data-independent-bar="'+id+'"]';}
function cad3dIndependentBars(){
 const catalog=new Map(CAD3D_RIBBON_GROUPS.flatMap(g=>g[1]).map(row=>[row[0],row]));
 return CAD3D_INDEPENDENT_BARS.map(([id,label,commands])=>'<div class="cad3dBar cad3dIndependentBar" data-independent-bar="'+id+'" role="toolbar" aria-label="'+label+'"><strong>'+label+'</strong>'+commands.map(cmd=>{
  const row=catalog.get(cmd);if(!row)throw Error('Unregistered toolbar command: '+cmd);
  const [,alias,icon]=row;
  return '<button type="button" class="btn cad3dIndependentCommand" data-independent-command="'+cmd+'" aria-label="'+cmd+'" title="'+cmd+(alias?' · '+alias.toUpperCase():'')+'">'+cad3dRibbonIcon(icon)+'<span>'+cmd+'</span></button>';
 }).join('')+'</div>').join('');
}
function cad3dDispatchToolbarCommand(cmd,input){
 if(input.value.trim()){text('Finish or clear the current command first.');input.focus();return false;}
 const usage={MIRROR3D:'MIRROR3D X/Y/Z coordinate [COPY/REPLACE]',ARRAY3D:'ARRAY3D nx ny nz dx dy dz (m)',ARRAYPOLAR3D:'ARRAYPOLAR3D n angle cx cy (m)'};
 if(usage[cmd]){input.value=cmd+' ';input.focus();text(usage[cmd]);return true;}
 input.value=cmd;run3DCommand();return true;
}
function cad3dBindIndependentBars(){
 root.addEventListener('click',e=>{
  const b=e.target.closest('[data-independent-command]');if(!b)return;
  cad3dDispatchToolbarCommand(b.dataset.independentCommand,root.querySelector('#cad3dCommand'));
 });
}

function cad3dRibbonIcon(k){
 const special={wedge:'<path d="M3 18V6l18 12H3zm0-12 5-3 13 10v5M3 18l5-3"/>',pyramid:'<path d="m12 2 10 16-10 4-10-4zM12 2v20M2 18l10-4 10 4"/>',torus:'<ellipse cx="12" cy="12" rx="10" ry="7"/><ellipse cx="12" cy="12" rx="4" ry="2.5"/>',scale3d:'<path d="M3 21V8h13v13zM8 16 21 3M14 3h7v7"/>',loft:'<path d="m3 18 9-4 9 4-9 4zM7 5l5-2 5 2-5 2zM3 18 7 5M21 18 17 5"/>',sweep:'<path d="m3 17 5-3 5 3-5 4zM8 14Q20 14 19 4l-4 3m4-3 3 4"/>',shell:'<path d="M3 4h18v16H3zM7 8h10v8H7z"/>',fillet:'<path d="M4 20V9a5 5 0 0 1 5-5h11"/>',chamfer:'<path d="M4 20V9l5-5h11"/>',check:'<path d="m4 12 5 5L20 6"/>',mirror:'<path d="M12 2v20M3 4v16l6-8zM21 4v16l-6-8z"/>',array:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',layer:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',zoom:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',camera:'<rect x="2" y="5" width="15" height="14"/><path d="m17 10 5-4v12l-5-4"/>',select:'<path d="m4 3 16 12-7 1-3 6z"/>',snap:'<path d="M4 4h16v16H4zM12 2v20M2 12h20"/>'};
 return special[k]?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+special[k]+'</svg>':ico(k);
}
function cad3dCommandRibbon(){
 const image=cad3dRibbonIcon;
 const limited=new Set(['PRESSPULL','EXTRUDEFACE','OFFSETFACE','UNION','SUBTRACT','INTERSECT','FILLETEDGE','CHAMFEREDGE','INTERFERE','IFCMESH','ROTATE','3DROTATE','3DSCALE']);
 return '<section class="cad3dCommandRibbon" aria-label="3D Modeling ribbon"><div class="cad3dRibbonTabs"><strong>3D MODELING</strong>'+CAD3D_RIBBON_GROUPS.map((g,i)=>'<button type="button" data-ribbon-tab="'+i+'" aria-pressed="'+(i===1)+'">'+g[0]+'</button>').join('')+'<button type="button" data-ribbon-collapse aria-expanded="true" title="Collapse or expand ribbon">▴</button></div>'+CAD3D_RIBBON_GROUPS.map((g,i)=>'<div class="cad3dRibbonPanel" role="toolbar" aria-label="'+g[0]+'" data-ribbon-panel="'+i+'"'+(i===1?'':' hidden')+'>'+g[1].map(([cmd,alias,k])=>'<button type="button" data-ribbon-command="'+cmd+'" title="'+cmd+(alias?' · '+alias.toUpperCase():'')+(limited.has(cmd)?' · limited implementation':'')+'">'+image(k)+'<span>'+cmd+'</span>'+(alias?'<small>'+alias.toUpperCase()+'</small>':'')+'</button>').join('')+'</div>').join('')+'</section>';
}
function cad3dBindCommandRibbon(){
 const bar=root.querySelector('.cad3dCommandRibbon');let active=1,collapsed=false;
 function sync(){bar.querySelectorAll('[data-ribbon-tab]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.ribbonTab===active)));bar.querySelectorAll('[data-ribbon-panel]').forEach(p=>p.hidden=collapsed||+p.dataset.ribbonPanel!==active);const b=bar.querySelector('[data-ribbon-collapse]');b.setAttribute('aria-expanded',String(!collapsed));b.textContent=collapsed?'▾':'▴';}
 bar.addEventListener('click',e=>{
  const tab=e.target.closest('[data-ribbon-tab]');if(tab){active=+tab.dataset.ribbonTab;collapsed=false;sync();return;}
  if(e.target.closest('[data-ribbon-collapse]')){collapsed=!collapsed;sync();return;}
  const b=e.target.closest('[data-ribbon-command]');if(!b)return;
  cad3dDispatchToolbarCommand(b.dataset.ribbonCommand,root.querySelector('#cad3dCommand'));
 });
}
function cad3dBindToolbarMenu(layout){
 const items=[['ribbon','3D Modeling ribbon','.cad3dCommandRibbon'],['draw','Draw','.cad3dBar[aria-label="Draw"]'],['model3d','3D Solid Modeling','.cad3dModelTools'],['modify','Modify','.cad3dBar[aria-label="Modify"]'],['navigation','Navigation','.cad3dNavToolbar'],['styles','Visual Styles','.cad3dStyleToolbar'],['quickviews','Views / BIM Compass','.cad3dQuickViews'],['options','Import / Export / Architecture','.tools'],['cameras','Cameras','.camera3DBar'],...CAD3D_INDEPENDENT_BARS.map(([id,label])=>[id,label,cad3dIndependentSelector(id)])];
 const key='blackline-cad3d-hidden-bars-v1',defaults=CAD3D_INDEPENDENT_BARS.filter(g=>!g[3]).map(g=>g[0]);let hidden=new Set(defaults);try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))hidden=new Set(saved);if(localStorage.getItem('blackline-cad3d-independent-bars-v1')!=='1'){defaults.forEach(id=>hidden.add(id));localStorage.setItem('blackline-cad3d-independent-bars-v1','1');}}catch(_e){}
 const menu=document.createElement('div');menu.className='cad3dToolbarMenu';menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label','3D toolbars');root.append(menu);
 function apply(){for(const [id,label,selector] of items){const el=root.querySelector(selector);if(el)el.classList.toggle('cad3dUserHiddenBar',hidden.has(id));}try{localStorage.setItem(key,JSON.stringify([...hidden]));}catch(_e){}layout.relayout();}
 function render(){menu.innerHTML='<strong>3D TOOLBARS</strong><button type="button" role="menuitem" data-bar-all>Show all toolbars</button>'+items.map(([id,label,sel])=>root.querySelector(sel)?'<button type="button" role="menuitemcheckbox" aria-checked="'+!hidden.has(id)+'" data-bar-toggle="'+id+'"><span aria-hidden="true">'+(hidden.has(id)?'□':'✓')+'</span>'+label+'</button>':'').join('')+'<button type="button" role="menuitem" data-bar-reset>Restore default layout</button>';}
 function close(){menu.hidden=true;}
 function open(e){hideObjectContextMenu();render();menu.hidden=false;const r=root.getBoundingClientRect();menu.style.left=Math.max(4,Math.min(e.clientX-r.left,r.width-menu.offsetWidth-4))+'px';menu.style.top=Math.max(4,Math.min(e.clientY-r.top,r.height-menu.offsetHeight-4))+'px';}
 menu.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-bar-all'))hidden.clear();else if(b.hasAttribute('data-bar-reset')){hidden=new Set(defaults);layout.reset();}else if(b.dataset.barToggle){const id=b.dataset.barToggle;hidden.has(id)?hidden.delete(id):hidden.add(id);}apply();render();});
 root.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))close();},true);
 root.addEventListener('contextmenu',e=>{if(e.target.closest('.cad3dToolbarMenu')){e.preventDefault();return;}if(e.target.closest('.view,.props,input,textarea,select,[contenteditable],dialog'))return;if(e.target.closest('.head,.cad3dDockZone,.cad3dCommandRibbon,.camera3DBar,.draftBar')){e.preventDefault();open(e);}});
 apply();return {open,close};
}

function cad3dBasicBars(){
 // One shared DRAW group for 2D profiles and 3D primitives.
 // Keep each existing data-action and icon: never fork a second 2D tool implementation.
 return '<div class="cad3dBasicBars" role="group" aria-label="CAD3D Draw and Modify toolbars">'+
  '<div class="cad3dBar" role="toolbar" aria-label="Draw"><strong>DRAW</strong>'+
   tool('line','Line','line')+tool('polyline','Polyline','polyline')+
   tool('rectangle','Rectangle','rectangle')+tool('circle','Circle','circle')+tool('arc','Arc','arc')+
   tool('wall','Wall','wall')+tool('slab','Slab','slab')+tool('floor','Floor','floor')+
   tool('door','Door','door')+tool('window','Window','window')+tool('opening','Opening','opening')+
   tool('stair-gallery','Escaleras','stair','Escaleras 3D · elegir tipología')+tool('railing-gallery','Pasamanos','railing','Pasamanos y barandas 3D · elegir estilo')+
   tool('box','Box','cube')+tool('sphere','Sphere','sphere')+
   tool('cylinder','Cylinder','cylinder')+tool('cone','Cone','cone')+'</div>'+
  '<div class="cad3dBar" role="toolbar" aria-label="Modify"><strong>MODIFY</strong>'+
   '<button type="button" class="btn cad3dHistoryButton" data-history="undo" title="Deshacer 3D · Ctrl+Z / Cmd+Z" aria-label="Deshacer último cambio 3D" disabled><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-2"/></svg></button>'+
   '<button type="button" class="btn cad3dHistoryButton" data-history="redo" title="Rehacer 3D · Ctrl+Y / Ctrl+Shift+Z" aria-label="Rehacer cambio 3D" disabled><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h2"/></svg></button>'+
   tool('move','Move','move')+tool('copy','Copy','copy')+
   tool('rotate','Rotate','rotate')+tool('erase','Erase','erase')+'</div></div>';
}


/* Materials shares the real Layers sidebar docking surface; never clones the editor. */
var cad3dMaterialsDockKey='blackline-cad3d-materials-docked-v1';
function cad3dMaterialsSetDocked(want,options){
 var panel=root?.querySelector('.cad3dMaterialsPanel'),side=root?.querySelector('.side.sidebar');
 if(!panel||!side)return false;
 options=options||{};
 var already=panel.classList.contains('cad3dMaterialsDocked');
 if(!!want===already)return already;
 if(want){
  if(!panel.hidden)cad3dPaletteRemember('materials',panel);
  panel.classList.add('cad3dMaterialsDocked');
  var layers=Array.from(side.querySelectorAll(':scope > .panel')).find(function(el){
   return /^layers$/i.test(el.querySelector('.panel-title')?.textContent.trim()||'');
  });
  side.insertBefore(panel,layers?layers.nextSibling:side.firstChild);
  panel.style.left='';panel.style.top='';panel.style.right='';panel.style.bottom='';
  panel.style.width='';panel.style.height='';
  panel.dataset.userPositioned='false';
  if(!panel.hidden)requestAnimationFrame(function(){cad3dRevealMaterialDock(panel);});
 }else{
  panel.classList.remove('cad3dMaterialsDocked');
  root.appendChild(panel);
  var restored=cad3dPaletteRestore('materials',panel);
  if(!restored){
   panel.style.width=Math.min(370,root.clientWidth-20)+'px';
   panel.style.height=Math.min(670,root.clientHeight-30)+'px';
   panel.style.left='55px';panel.style.top='160px';
  }
  if(options.rect){
   var host=root.getBoundingClientRect();
   panel.style.left=clamp(options.rect.left-host.left,8,Math.max(8,root.clientWidth-panel.offsetWidth-8))+'px';
   panel.style.top=clamp(options.rect.top-host.top,8,Math.max(8,root.clientHeight-panel.offsetHeight-8))+'px';
  }
  panel.dataset.userPositioned='true';
  if(!panel.hidden)cad3dPaletteConstrain(panel);
 }
 var button=panel.querySelector('[data-mat-dock]');
 if(button){
  button.textContent=want?'↗':'⇥';
  button.title=want?'Desacoplar Materiales / Texturas':'Acoplar Materiales debajo de Layers';
  button.setAttribute('aria-pressed',String(!!want));
 }
 cad3dArchDockCandidate(false);
 try{localStorage.setItem(cad3dMaterialsDockKey,want?'yes':'no');}catch(_e){}
 return !!want;
}
/* The original Sun/Environment panel is moved into the Layers dock (no clone). */
var cad3dSunDockKey='blackline-cad3d-sun-docked-v1';
function cad3dSunSetDocked(want,options){
 var panel=root?.querySelector('.sunPanel'),side=root?.querySelector('.side.sidebar');
 if(!panel||!side)return false;
 options=options||{};
 var current=panel.classList.contains('cad3dSunDocked');
 if(!!want===current)return current;
 if(want){
  if(!panel.hidden)cad3dPaletteRemember('sun',panel);
  panel.classList.add('cad3dSunDocked');
  // Stack alongside Layers and Parametric Gallery, preserving the actual controls.
  var gallery=side.querySelector(':scope > .archPalette.cad3dArchDocked');
  var layers=Array.from(side.querySelectorAll(':scope > .panel')).find(function(p){
   return /^layers$/i.test(p.querySelector('.panel-title')?.textContent.trim()||'');
  });
  var anchor=gallery||layers;
  side.insertBefore(panel,anchor?anchor.nextSibling:side.firstChild);
  panel.style.left='';panel.style.top='';panel.style.right='';panel.style.bottom='';
  panel.style.width='';panel.style.height='';
  panel.dataset.userPositioned='false';
 }else{
  panel.classList.remove('cad3dSunDocked');
  root.appendChild(panel);
  var restored=cad3dPaletteRestore('sun',panel);
  if(!restored){
   panel.style.width=Math.min(274,root.clientWidth-20)+'px';
   panel.style.height=Math.min(365,root.clientHeight-30)+'px';
   panel.style.left=Math.max(8,root.clientWidth-panel.offsetWidth-280)+'px';
   panel.style.top='135px';
  }
  if(options.rect){
   var host=root.getBoundingClientRect();
   panel.style.left=clamp(options.rect.left-host.left,8,Math.max(8,root.clientWidth-panel.offsetWidth-8))+'px';
   panel.style.top=clamp(options.rect.top-host.top,8,Math.max(8,root.clientHeight-panel.offsetHeight-8))+'px';
  }
  panel.dataset.userPositioned='true';
  if(!panel.hidden)cad3dPaletteConstrain(panel);
 }
 var button=panel.querySelector('[data-sun-dock]');
 if(button){
  button.textContent=want?'↗':'⇥';
  button.title=want?'Desacoplar Sol / Entorno':'Acoplar Sol / Entorno junto a Layers';
  button.setAttribute('aria-pressed',String(!!want));
 }
 cad3dArchDockCandidate(false);
 try{localStorage.setItem(cad3dSunDockKey,want?'yes':'no');}catch(_e){}
 return !!want;
}
function cad3dMakeSunPanelMovable(){
 var panel=root.querySelector('.sunPanel'),button=root.querySelector('.sunLaunch');
 var handle=panel?.querySelector('.sunFloatingHeader'),close=panel?.querySelector('.sunFloatingClose');
 var dockButton=panel?.querySelector('[data-sun-dock]');
 if(!panel||!handle||!button)return;
 root.appendChild(panel);
 cad3dWatchPaletteResize('sun',panel);
 var restored=cad3dPaletteRestore('sun',panel);
 function place(){
  if(panel.hidden||panel.classList.contains('cad3dSunDocked'))return;
  if(!panel.dataset.userPositioned){
   var rr=root.getBoundingClientRect(),br=button.getBoundingClientRect();
   var width=panel.offsetWidth||274,height=panel.offsetHeight||365;
   var x=br.left-rr.left,y=br.bottom-rr.top+8;
   if(x+width>rr.width-10)x=rr.width-width-10;
   if(y+height>rr.height-10)y=Math.max(44,br.top-rr.top-height-8);
   panel.style.left=Math.max(10,x)+'px';
   panel.style.top=Math.max(10,y)+'px';
  }
  cad3dPaletteConstrain(panel);
  cad3dBringPaletteFront(panel);
 }
 button.addEventListener('click',function(){
  queueMicrotask(function(){
   if(!panel.hidden&&panel.classList.contains('cad3dSunDocked')){
    panel.scrollIntoView({block:'nearest'});
   }else place();
  });
 });
 if(restored){
  var wasHidden=panel.hidden;panel.hidden=false;
  cad3dPaletteConstrain(panel);panel.hidden=wasHidden;
 }
 panel.addEventListener('pointerdown',function(){cad3dBringPaletteFront(panel);});
 close.addEventListener('click',function(e){
  e.stopPropagation();panel.hidden=true;button.setAttribute('aria-expanded','false');
 });
 dockButton?.addEventListener('click',function(e){
  e.stopPropagation();cad3dSunSetDocked(!panel.classList.contains('cad3dSunDocked'));
 });
 handle.addEventListener('pointerdown',function(e){
  if(e.button!==0||e.target.closest('button,input,select'))return;
  e.preventDefault();e.stopPropagation();
  var start=e.pointerId,initial=panel.getBoundingClientRect(),host=root.getBoundingClientRect();
  var offsetX=e.clientX-initial.left,offsetY=e.clientY-initial.top;
  var fromDock=panel.classList.contains('cad3dSunDocked');
  var moved=false,lastX=e.clientX,lastY=e.clientY;
  function move(ev){
   if(ev.pointerId!==start)return;
   lastX=ev.clientX;lastY=ev.clientY;
   if(!moved){
    if(Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<4)return;
    moved=true;
    if(fromDock)cad3dSunSetDocked(false,{rect:initial});
   }
   var rr=root.getBoundingClientRect();
   panel.style.left=clamp(ev.clientX-rr.left-offsetX,8,Math.max(8,root.clientWidth-panel.offsetWidth-8))+'px';
   panel.style.top=clamp(ev.clientY-rr.top-offsetY,8,Math.max(8,root.clientHeight-panel.offsetHeight-8))+'px';
   panel.dataset.userPositioned='true';
   cad3dArchDockCandidate(cad3dArchDockNear(ev.clientX,ev.clientY));
  }
  function finish(ev,canDock){
   if(ev.pointerId!==start)return;
   window.removeEventListener('pointermove',move,true);
   window.removeEventListener('pointerup',end,true);
   window.removeEventListener('pointercancel',cancel,true);
   window.removeEventListener('blur',blur,true);
   if(moved&&canDock&&cad3dArchDockNear(lastX,lastY))cad3dSunSetDocked(true);
   else if(!panel.classList.contains('cad3dSunDocked')){
    cad3dPaletteConstrain(panel);cad3dPaletteRemember('sun',panel);
   }
   cad3dArchDockCandidate(false);
  }
  function end(ev){finish(ev,true);}
  function cancel(ev){finish(ev,false);}
  function blur(){finish({pointerId:start},false);}
  window.addEventListener('pointermove',move,true);
  window.addEventListener('pointerup',end,true);
  window.addEventListener('pointercancel',cancel,true);
  window.addEventListener('blur',blur,true);
 });
 var shouldDock=false;
 try{shouldDock=localStorage.getItem(cad3dSunDockKey)==='yes';}catch(_e){}
 if(shouldDock)cad3dSunSetDocked(true);
}

function cad3dMakeSavePanelMovable(){
 var panel=root.querySelector('.viewSavePanel'),menu=root.querySelector('.viewSaveMenu');
 var handle=panel?.querySelector('.viewSaveHeader'),close=panel?.querySelector('.viewSaveClose');
 if(!panel||!menu||!handle||!close)return;
 root.appendChild(panel);
 cad3dWatchPaletteResize('save-image',panel);
 var drag=null,restored=cad3dPaletteRestore('save-image',panel);
 function positionPanel(){
  if(!panel.dataset.userPositioned){
   var r=root.getBoundingClientRect(),b=menu.getBoundingClientRect();
   panel.style.left=clamp(b.left-r.left,8,Math.max(8,root.clientWidth-panel.offsetWidth-8))+'px';
   panel.style.top=clamp(b.bottom-r.top+7,8,Math.max(8,root.clientHeight-panel.offsetHeight-8))+'px';
  }
  cad3dPaletteConstrain(panel);cad3dBringPaletteFront(panel);
 }
 menu.querySelector('summary').addEventListener('click',function(e){
  e.preventDefault();menu.open=false;
  panel.hidden=!panel.hidden;
  if(!panel.hidden)positionPanel();
 });
 if(restored){panel.hidden=false;cad3dPaletteConstrain(panel);panel.hidden=true;}
 close.addEventListener('click',function(e){e.stopPropagation();panel.hidden=true;});
 panel.addEventListener('pointerdown',function(){cad3dBringPaletteFront(panel);});
 handle.addEventListener('pointerdown',function(e){
  if(e.button!==0||e.target.closest('button'))return;
  e.preventDefault();e.stopPropagation();
  var b=panel.getBoundingClientRect();
  drag={id:e.pointerId,dx:e.clientX-b.left,dy:e.clientY-b.top};
  handle.setPointerCapture(e.pointerId);
  panel.dataset.userPositioned='true';cad3dBringPaletteFront(panel);
 });
 handle.addEventListener('pointermove',function(e){
  if(!drag||drag.id!==e.pointerId)return;
  var rr=root.getBoundingClientRect();
  panel.style.left=clamp(e.clientX-rr.left-drag.dx,8,Math.max(8,root.clientWidth-panel.offsetWidth-8))+'px';
  panel.style.top=clamp(e.clientY-rr.top-drag.dy,8,Math.max(8,root.clientHeight-panel.offsetHeight-8))+'px';
 });
 function finish(e){
  if(!drag||drag.id!==e.pointerId)return;
  var id=drag.id;drag=null;
  cad3dPaletteConstrain(panel);cad3dPaletteRemember('save-image',panel);
  try{if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);}catch(_e){}
 }
 handle.addEventListener('pointerup',finish);
 handle.addEventListener('pointercancel',finish);
 handle.addEventListener('lostpointercapture',finish);
}

var cad3dRenderPanelCSS="";
cad3dRenderPanelCSS+="\n/* Render panel styling; the launcher inherits the standard 3D tools button styling. */\n#cad3dLab .cad3dSketchCapturePanel{resize:both;min-width:330px;min-height:260px}\n#cad3dLab .cad3dSketchCaptureControls{max-height:min(30vh,230px)!important;overflow:auto!important;align-items:center!important}\n#cad3dLab .cad3dSketchCaptureActions{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 9px}\n#cad3dLab .cad3dSketchCaptureActions button{flex:1 1 145px}\n#cad3dLab .cad3dSketchCaptureActions .cad3dSketchDownload{background:#295c73!important;border:1px solid #8bc9e1!important;color:#fff!important;font-weight:700}\n#cad3dLab .cad3dSketchCompare{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin:3px 0 8px}\n#cad3dLab .cad3dSketchCompare>div{min-width:0}\n#cad3dLab .cad3dSketchCompare strong{display:block;font:600 11px Inter,Arial,sans-serif;margin-bottom:5px;color:#d8e8f2}\n#cad3dLab .cad3dSketchCompare canvas{display:block;width:100%;height:auto;max-height:47vh;object-fit:contain;background:#faf7f0;border:1px solid #64788a}\n@media(max-width:650px){#cad3dLab .cad3dSketchCompare{grid-template-columns:1fr}#cad3dLab .cad3dSketchCapturePanel{min-width:260px}}\n";
cad3dRenderPanelCSS+="\n#cad3dLab .cad3dStudioControls{display:flex;flex-wrap:wrap;align-items:center;gap:8px;max-height:min(30vh,230px);overflow:auto;margin-bottom:9px;padding-right:4px}\n#cad3dLab .cad3dStudioControls label{font:11px Inter,Arial,sans-serif;display:grid;gap:4px;min-width:130px;max-width:210px;flex:1 1 150px}\n#cad3dLab .cad3dStudioControls label.cad3dSketchCheck{display:flex;align-items:center;gap:5px;min-width:105px;flex:0 1 auto;white-space:nowrap}\n#cad3dLab .cad3dStudioControls input{width:100%;box-sizing:border-box;background:#213343;color:white;border:1px solid #617e8e;border-radius:5px;padding:4px}\n#cad3dLab .cad3dStudioControls label.cad3dSketchCheck input{width:auto}\n#cad3dLab .cad3dStudioControls input[type=color]{height:30px;padding:2px}\n#cad3dLab .cad3dSketchCapturePanel[data-engine=studio] .cad3dSketchCaptureControls>:not(:first-child){display:none!important}\n#cad3dLab .cad3dSketchCapturePanel[data-engine=studio] .cad3dSketchCaptureControls{max-height:none!important;margin-bottom:6px}\n#cad3dLab .cad3dSketchCapturePanel[data-engine=studio] .cad3dSketchCaptureControls>label:first-child{max-width:none!important;flex:1 1 100%!important}\n#cad3dLab .cad3dSketchCapturePanel:not([data-engine=studio]) .cad3dStudioControls{display:none}\n";
cad3dRenderPanelCSS+="\n#cad3dLab .cad3dSketchCaptureActions .cad3dSketchOutputLabel{display:flex;align-items:center;gap:7px;font:600 11px Inter,Arial,sans-serif;color:#e8f3fa}\n#cad3dLab .cad3dSketchOutputFormat{height:32px;border:1px solid #7c9caf;border-radius:6px;background:#23394c;color:#fff;padding:5px 8px}\n";
/* Captures the actual viewport pixels and applies local, deterministic image
   postprocessing. This is not a generative AI render or a change to 3D geometry. */
var cad3dSketchSource=null;
var cad3dSketchCleanCapture=false;
// Presentation render: image capture only. Temporary studio reflection environment,
// with no persistent changes to geometry, materials, sunlight settings or the CAD model.
var cad3dPresentationSource=null,cad3dPresentationEnhanced=false;
const CAD3D_PRESENTATION_STATES={
 presentation:{label:'Estudio',bg:0x9ba5ad,key:[2.1,2,1.85],fill:[.85,1.02,1.22],rim:[1.05,1.12,1.2],ambient:.52,fillScale:.58,exposure:.92},
 'presentation-daylight':{label:'Luz diurna',bg:0xb7c9dc,key:[2.6,2.5,2.3],fill:[1.1,1.4,1.8],rim:[1.2,1.4,1.6],ambient:.65,fillScale:.65,exposure:1},
 'presentation-overcast':{label:'Cielo cubierto',bg:0xc7cbd0,key:[1.5,1.55,1.6],fill:[1.3,1.4,1.5],rim:[1.4,1.45,1.5],ambient:.85,fillScale:.85,exposure:1.05},
 'presentation-warm':{label:'Luz cálida',bg:0xc6a58d,key:[3,1.9,1.05],fill:[.65,.85,1.25],rim:[1.5,1.05,.7],ambient:.45,fillScale:.45,exposure:.9},
 'presentation-blue':{label:'Hora azul',bg:0x657a9b,key:[.7,.95,1.7],fill:[.4,.6,1.1],rim:[1.4,.85,.45],ambient:.4,fillScale:.4,exposure:.8},
 'presentation-interior':{label:'Interior cálido',bg:0x9b9183,key:[2.4,1.8,1.25],fill:[1.1,1,.85],rim:[1.7,1.35,.95],ambient:.7,fillScale:.6,exposure:1.02}
};
function cad3dPresentationState(panel){const v=panel?.querySelector('[data-sketch-direct-mode]')?.value;return Object.hasOwn(CAD3D_PRESENTATION_STATES,v)?CAD3D_PRESENTATION_STATES[v]:null;}
function cad3dPresentationMode(panel){return !!cad3dPresentationState(panel);}
function cad3dWithPresentationLight(draw,preset=CAD3D_PRESENTATION_STATES.presentation){
 if(!renderer||!scene||!T?.PMREMGenerator)return false;
 var oldEnvironment=scene.environment,oldExposure=renderer.toneMappingExposure;
 var oldAmbient=sunAmbient?.intensity,oldFill=sunFill?.intensity;
 var generator=null,environment=null,geometry=null,materials=[];
 try{
  var rig=new T.Scene();rig.background=new T.Color(preset.bg);
  geometry=new T.PlaneGeometry(1,1);
  // Z-up world; broad luminous cards provide diffuse fill and material reflections.
  function card(x,y,z,w,h,r,g,b){
   var mat=new T.MeshBasicMaterial({color:new T.Color().setRGB(r,g,b),toneMapped:false,side:T.DoubleSide});
   materials.push(mat);var mesh=new T.Mesh(geometry,mat);mesh.position.set(x,y,z);mesh.scale.set(w,h,1);mesh.lookAt(0,0,0);rig.add(mesh);
  }
  card(-4,-3,6,7,5,...preset.key);
  card(5,1,3,4,5,...preset.fill);
  card(0,5,5,6,3,...preset.rim);
  generator=new T.PMREMGenerator(renderer);environment=generator.fromScene(rig,.04,.1,30);
  if(!environment?.texture)return false;
  scene.environment=environment.texture;
  // Reduce flat fill and retain direct sun and authored material maps.
  if(sunAmbient)sunAmbient.intensity=oldAmbient*preset.ambient;
  if(sunFill)sunFill.intensity=oldFill*preset.fillScale;
  renderer.toneMappingExposure=oldExposure*preset.exposure;
  draw();return true;
 }catch(err){text('Presentación: iluminación ambiental no disponible · '+String(err?.message||err));return false;}
 finally{
  scene.environment=oldEnvironment;renderer.toneMappingExposure=oldExposure;
  if(sunAmbient)sunAmbient.intensity=oldAmbient;
  if(sunFill)sunFill.intensity=oldFill;
  environment?.dispose();generator?.dispose();geometry?.dispose();materials.forEach(m=>m.dispose());
 }
}
function cad3dInvalidateCapture(panel){
 // A failed new capture must never be exported as the previous camera view.
 cad3dDirectCancel(panel);cad3dDirectResult=null;
 cad3dSketchSource=null;cad3dPresentationSource=null;cad3dPresentationEnhanced=false;
 cad3dStudioGBuffer=null;cad3dStudioPreview=null;
 if(!panel)return;
 var dl=panel.querySelector('.cad3dSketchDownload');if(dl)dl.disabled=true;
 for(const selector of ['.cad3dSketchCaptureOriginal','.cad3dSketchCapturePreview']){
  var canvas=panel.querySelector(selector);if(canvas){canvas.width=1;canvas.height=1;}
 }
 var title=panel.querySelector('.cad3dSketchCompare>div:last-child strong');if(title)title.textContent='Sin captura válida';
}
function cad3dSketchCapture(){
 var panel=root?.querySelector('.cad3dSketchCapturePanel'),source=renderer?.domElement||fallbackCanvas;
 if(!panel)return;
 cad3dInvalidateCapture(panel);
 if(!source)return text('No hay una vista 3D disponible para capturar');
 var scale=Number(panel.querySelector('[data-sketch-setting="resolution"]')?.value)||1;
 var sw=Math.max(1,source.width),sh=Math.max(1,source.height);
 var max=renderer?.capabilities?.maxTextureSize||4096;
 var factor=Math.min(scale,2560/sw,1600/sh,max/sw,max/sh,Math.sqrt(4000000/(sw*sh)));
 var w=Math.max(1,Math.round(sw*factor)),h=Math.max(1,Math.round(sh*factor));
 var canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 var ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)return text('Canvas para render no disponible');
 var oldStyle=renderStyle,changedStyle=false,hidden=[],oldClean=cad3dSketchCleanCapture;
 cad3dPresentationSource=null;cad3dPresentationEnhanced=false;
 var oldPixelRatio=renderer?.getPixelRatio(),oldAspect=camera?.aspect;
 var oldLeft=camera?.left,oldRight=camera?.right,oldTop=camera?.top,oldBottom=camera?.bottom;
 var resized=false,view=root.querySelector('.view');
 function hide(node){if(node?.visible){hidden.push([node,node.visible]);node.visible=false;}}
 cad3dSketchCleanCapture=true;
 try{
  if(renderer&&scene&&camera){
   if((cad3dPresentationMode(panel)||panel.querySelector('[data-sketch-setting="baseStyle"]')?.value==='realistic')&&
    renderStyle!=='realistic'){renderStyle='realistic';changedStyle=true;applyRenderStyle();}
   hide(gridHelper);hide(axesHelper);hide(underlayGroup);
   if(modelRoot)modelRoot.traverse(function(o){
    if(o.userData?.cadSketch||o.userData?.cadSelectionHelper||o.userData?.cadDraftGuide)hide(o);
   });
   if(w!==source.width||h!==source.height){
    renderer.setPixelRatio(1);renderer.setSize(w,h,false);resized=true;
    if(camera.isPerspectiveCamera)camera.aspect=w/h;
    else if(camera.isOrthographicCamera){
     var cx=(oldLeft+oldRight)/2,halfHeight=(oldTop-oldBottom)/2;
     camera.left=cx-halfHeight*w/h;camera.right=cx+halfHeight*w/h;
    }
    camera.updateProjectionMatrix();
   }
   renderer.render(scene,camera);ctx.drawImage(renderer.domElement,0,0,w,h);
   if(cad3dPresentationMode(panel)){
    var enhanced=document.createElement('canvas');enhanced.width=w;enhanced.height=h;
    var ectx=enhanced.getContext('2d');
    if(ectx&&cad3dWithPresentationLight(()=>{renderer.render(scene,camera);ectx.drawImage(renderer.domElement,0,0,w,h);},cad3dPresentationState(panel))){
     cad3dPresentationSource=enhanced;cad3dPresentationEnhanced=true;
    }
   }
   cad3dStudioGBuffer=!cad3dPresentationMode(panel)&&cad3dDirectMode(panel)===null&&cad3dStudioActive(panel)?cad3dStudioCapture(w,h,panel):null;cad3dStudioPreview=null;
  }else{fallbackDraw();ctx.drawImage(source,0,0,w,h);}
 }catch(err){text('Error de captura: '+String(err?.message||err));return;}
 finally{
  if(renderer&&resized){
   renderer.setPixelRatio(oldPixelRatio);renderer.setSize(view.clientWidth,view.clientHeight,false);
   if(camera.isPerspectiveCamera)camera.aspect=oldAspect;
   else if(camera.isOrthographicCamera){
    camera.left=oldLeft;camera.right=oldRight;camera.top=oldTop;camera.bottom=oldBottom;
   }
   camera.updateProjectionMatrix();
  }
  for(var n=hidden.length-1;n>=0;n--)hidden[n][0].visible=hidden[n][1];
  if(changedStyle){renderStyle=oldStyle;applyRenderStyle();}
  cad3dSketchCleanCapture=oldClean;
  if(renderer&&scene&&camera)renderer.render(scene,camera);
  else if(fallbackCanvas)fallbackDraw();
 }
 cad3dSketchSource=canvas;
 var dl=panel.querySelector('.cad3dSketchDownload');if(dl)dl.disabled=false;
 var original=panel.querySelector('.cad3dSketchCaptureOriginal');
 if(original){
  var f=Math.min(1,680/w,440/h);
  original.width=Math.max(1,Math.round(w*f));
  original.height=Math.max(1,Math.round(h*f));
  original.getContext('2d').drawImage(canvas,0,0,original.width,original.height);
 }
 cad3dSketchProcess();
}
function cad3dSketchGeometryEdges(ctx,w,h,opts){
 if(!T||!renderer||!camera||!modelRoot)return;
 camera.updateMatrixWorld(true);modelRoot.updateMatrixWorld(true);
 var meshes=[];modelRoot.traverse(function(o){
  if(o.isMesh&&o.visible&&o.geometry&&!o.userData?.cadSketch&&!o.userData?.cadGlass)meshes.push(o);
 });
 var ray=new T.Raycaster(),point=new T.Vector2(),count=0,cap=1600,rayBudget=2400;
 ctx.save();ctx.strokeStyle=opts.color;ctx.fillStyle=opts.color;
 ctx.lineCap='round';ctx.lineJoin='round';ctx.globalAlpha=Math.min(.92,Math.max(.2,opts.strength));
 for(var m=0;m<meshes.length&&count<cap&&rayBudget>0;m++){
  var mesh=meshes[m],edges;
  try{edges=new T.EdgesGeometry(mesh.geometry,28);}catch(_e){continue;}
  var attr=edges.getAttribute('position');
  if(!attr){edges.dispose();continue;}
  for(var i=0;i+1<attr.count&&count<cap&&rayBudget>0;i+=2){
   var a=new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
   var b=new T.Vector3().fromBufferAttribute(attr,i+1).applyMatrix4(mesh.matrixWorld);
   var p=a.clone().project(camera),q=b.clone().project(camera);
   if(![p.x,p.y,p.z,q.x,q.y,q.z].every(Number.isFinite)||(p.z>1&&q.z>1)||p.z< -1||q.z< -1)continue;
   var x1=(p.x+1)*w/2,y1=(1-p.y)*h/2,x2=(q.x+1)*w/2,y2=(1-q.y)*h/2;
   var dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);
   if(len<2||len>4*Math.max(w,h)||Math.max(x1,x2)<0||Math.min(x1,x2)>w||Math.max(y1,y2)<0||Math.min(y1,y2)>h)continue;
   // Reject geometry-only joint seams: support must exist in the clean raster.
   // The edge mask is built by the color/luminance non-maximum-suppression pass.
   if(opts.edgeMask){
    var samples=Math.max(4,Math.min(18,Math.ceil(len/12))),support=0;
    for(var step=1;step<samples;step++){
     var t=step/samples,px=Math.round(x1+dx*t),py=Math.round(y1+dy*t);
     var near=false;
     for(var oy=-2;oy<=2&&!near;oy++)for(var ox=-2;ox<=2;ox++){
      var sx=px+ox,sy=py+oy;
      if(sx>=0&&sx<w&&sy>=0&&sy<h&&opts.edgeMask[sy*w+sx]>0){near=true;break;}
     }
     if(near)support++;
    }
    if(support<Math.max(2,Math.floor(samples*.28)))continue;
   }
   // Split edges into fragments and ray-test each one to prevent drawing through solids.
   var slices=Math.max(2,Math.min(8,Math.ceil(len/65)));
   if(slices>rayBudget)break;
   var visible=new Uint8Array(slices),any=false;
   for(var sn=0;sn<slices;sn++){
    var fr=(sn+.5)/slices,world=a.clone().lerp(b,fr),projected=world.clone().project(camera);
    if(projected.z< -1||projected.z>1)continue;
    if(opts.edgeMask){
     var sx=Math.round(x1+dx*fr),sy=Math.round(y1+dy*fr),evidence=false;
     for(var oy=-3;oy<=3&&!evidence;oy++)for(var ox=-3;ox<=3;ox++){
      var nx=sx+ox,ny=sy+oy;
      if(nx>=0&&nx<w&&ny>=0&&ny<h&&opts.edgeMask[ny*w+nx]){evidence=true;break;}
     }
     if(!evidence)continue;
    }
    point.set(projected.x,projected.y);ray.setFromCamera(point,camera);
    var hits=ray.intersectObjects(meshes,false);rayBudget--;
    var expected=ray.ray.origin.distanceTo(world);
    if(hits.length&&hits[0].distance<expected-Math.max(.018,expected*.001))continue;
    visible[sn]=1;any=true;
   }
   if(!any)continue;
   var ux=dx/len,uy=dy/len;
   for(var first=0;first<slices;){
    if(!visible[first]){first++;continue;}
    var last=first+1;while(last<slices&&visible[last])last++;
    var from=first/slices,to=last/slices;
    for(var pass=0;pass<(opts.multiStroke?2:1);pass++){
     var seed=m*2.31+i*.173+pass*11.7,offset=pass?Math.min(.85,opts.jitter*.4+.2):0;
     var steps=Math.max(3,Math.min(25,Math.ceil((to-from)*len/20)));
     ctx.save();ctx.globalAlpha=Math.min(.9,opts.strength)*(pass?.35:1);
     ctx.lineWidth=Math.max(.3,opts.profile)*(pass?.7:1);
     ctx.beginPath();var ex=Number(opts.extension||0);
     ctx.moveTo(x1+dx*from-ux*(first===0?ex:0)-uy*offset,
      y1+dy*from-uy*(first===0?ex:0)+ux*offset);
     for(var n=1;n<steps;n++){
      var t=n/steps,z=from+(to-from)*t,taper=Math.sin(Math.PI*t);
      var shift=(Math.sin(seed+t*16)*opts.jitter+Math.sin(seed*3)*opts.bowing)*taper+offset;
      ctx.lineTo(x1+dx*z-uy*shift,y1+dy*z+ux*shift);
     }
     ctx.lineTo(x1+dx*to+ux*(last===slices?ex:0)-uy*offset,
      y1+dy*to+uy*(last===slices?ex:0)+ux*offset);
     ctx.stroke();ctx.restore();
    }
    first=last;
   }
   count++;
  }
  edges.dispose();
 }
 ctx.restore();
}
function cad3dSketchHex(hex){
 var v=String(hex||'#000000').replace('#','');return [0,2,4].map(function(i){return parseInt(v.slice(i,i+2),16)||0;});
}

/* Image-space architectural sketch renderer, all local browser CPU passes.
   The model/viewpoint are immutable. This pipeline never adds imaginary objects.
   Can later move individual passes to C++/WebAssembly without changing inputs. */

/* Independent raster layers. No geometry mutation and no new objects:
   each renderer can be tuned independently, then accelerated with WASM. */
function cad3dSketchNoise(x,y){
 var n=(Math.imul(x+1,374761393)^Math.imul(y+1,668265263))>>>0;
 n=Math.imul(n^(n>>>13),1274126177)>>>0;
 return ((n^(n>>>16))>>>0)/4294967295;
}
function cad3dSketchWetPigment(layer,source,edge,sky,ground,w,h,amount){
 // Granulating, translucent pigments flow inside areas of similar color.
 // Work on a copy so results do not depend on scanning direction.
 if(amount<=0)return;
 var previous=new Uint8ClampedArray(layer),limit=28;
 var clamp=function(n){return Math.max(0,Math.min(255,n));};
 for(var y=2;y<h-2;y++)for(var x=2;x<w-2;x++){
  var i=y*w+x,k=i*4;
  if(edge[i]>105||sky[i])continue;
  var r=source[k],g=source[k+1],b=source[k+2];
  var sum=[previous[k]*2,previous[k+1]*2,previous[k+2]*2],total=2;
  var neighbors=[i-1,i+1,i-w,i+w];
  for(var t=0;t<neighbors.length;t++){
   var j=neighbors[t],z=j*4;
   if(sky[j]!==sky[i]||ground[j]!==ground[i]||edge[j]>120)continue;
   var delta=Math.abs(source[z]-r)+Math.abs(source[z+1]-g)+Math.abs(source[z+2]-b);
   if(delta>limit*3)continue;
   var weight=delta<limit?1:.32;
   sum[0]+=previous[z]*weight;sum[1]+=previous[z+1]*weight;sum[2]+=previous[z+2]*weight;total+=weight;
  }
  var flow=amount*.64;
  var bloom=Math.sin(x*.041+Math.sin(y*.022)*1.7)*Math.cos(y*.052-x*.016);
  // Edge pooling occurs only along diffuse same-surface tonal transitions.
  var pool=0;
  if(edge[i]<80&&!sky[i]&&!ground[i]){
   var j=(i+w)*4;
   var gradient=(source[j]+source[j+1]+source[j+2]-r-g-b)/3;
   if(gradient>4&&gradient<22)pool=Math.min(4.5,gradient*.16)*amount;
  }
  for(var c=0;c<3;c++){
   var merged=previous[k+c]*(1-flow)+(sum[c]/total)*flow;
   layer[k+c]=clamp(merged+bloom*amount*1.8-pool);
  }
 }
}
function cad3dSketchBrushwork(layer,source,grey,edge,sky,ground,w,h,amount,style){
 if(amount<=0)return;
 var gap=style==='pencil'?5:style==='charcoal'?6:style==='engraving'?8:style==='pastel'?10:style==='marker'?10:style==='watercolor'?11:8;
 var strokes=0;
 for(var y=gap;y<h-gap;y+=gap)for(var x=gap;x<w-gap;x+=gap){
  var i=y*w+x,k=i*4;
  if(sky[i]||edge[i]>80)continue;
  var noise=cad3dSketchNoise(x,y);
  if(noise>(style==='pencil'?.92:.78))continue;
  var dx=grey[i+1]-grey[i-1],dy=grey[i+w]-grey[i-w];
  // Tangential to local tonal gradients, like hand-laid strokes following faces.
  var theta=Math.abs(dx)+Math.abs(dy)>8?Math.atan2(dx,-dy):
   (style==='pencil'?-Math.PI/5:style==='marker'?0:Math.PI/7);
  var len=(style==='pencil'?6:style==='marker'?8:5)+Math.floor(noise*4);
  var ca=Math.cos(theta),sa=Math.sin(theta);
  var tint=style==='charcoal'?-1.6:style==='engraving'?-1.1:style==='pencil'?-1:style==='marker'?.65:.45;
  for(var t=-len;t<=len;t++){
   var xx=Math.round(x+t*ca),yy=Math.round(y+t*sa+Math.sin(t*.37+noise*8)*.36);
   if(xx<1||yy<1||xx>=w-1||yy>=h-1)continue;
   var j=yy*w+xx,z=j*4;
   if(sky[j]!==sky[i]||ground[j]!==ground[i]||edge[j]>75||
    Math.abs(grey[j]-grey[i])>23)continue;
   var taper=1-Math.abs(t)/(len+1),fiber=cad3dSketchNoise(xx*2,yy*3);
   var opacity=amount*taper*(style==='charcoal'?.60:style==='engraving'?.16:style==='pencil'?.36:style==='pastel'?.38:style==='marker'?.33:.28);
   if(fiber<.24)opacity*=.22; // dry-brush gaps, paper texture underneath
   for(var c=0;c<3;c++){
    var stroke=source[k+c]*.66+layer[z+c]*.34+tint*(fiber-.5)*20;
    layer[z+c]=Math.max(0,Math.min(255,layer[z+c]*(1-opacity)+stroke*opacity));
   }
   strokes++;
  }
 }
 return strokes;
}
function cad3dSketchFinalGrade(layer,grey,sky,ground,w,h,amount,style){
 // No global blur: keep silhouettes and openings exactly where source rendered them.
 if(amount<=0)return;
 var contrast=style==='charcoal'?.14:style==='engraving'?.11:style==='pencil'?.080:style==='pastel'?.03:style==='marker'?.040:style==='watercolor'?.025:.048;
 for(var i=0;i<w*h;i++){
  var k=i*4;
  var shade=sky[i]?0:Math.max(0,(155-grey[i])/155);
  var high=ground[i]?.12:.23;
  for(var c=0;c<3;c++){
   var v=layer[k+c],m=(v-128)*contrast*amount;
   layer[k+c]=Math.max(0,Math.min(255,v+m-shade*amount*2.8+high*amount));
  }
 }
}

function cad3dSketchMultiPass(image,w,h,options){
 var p=image.data||image,n=w*h,opt=options||{};
 if(!w||!h||p.length!==n*4)throw Error('Invalid sketch source image');
 var clamp255=function(v){return Math.max(0,Math.min(255,v));};
 var mix=function(a,b,t){return a+(b-a)*t;};
 var dist=function(a,b,c,d,e,f){return Math.abs(a-d)+Math.abs(b-e)+Math.abs(c-f);};
 var smooth=new Uint8ClampedArray(n*4);
 var offsets=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
 var sky=new Uint8Array(n),ground=new Uint8Array(n),queue=new Int32Array(n);
 var grey=new Uint8Array(n),grad=new Uint8Array(n),direction=new Uint8Array(n);
 var line=new Uint8Array(n),output=new Uint8ClampedArray(n*4);
 var style=opt.style||'ink',strength=Math.max(0,Math.min(1,opt.strength??.6));
 var styleConfig={
  ink:{wash:.66,levels:19,edge:.86,threshold:47,grain:.7,hatch:.14},
  watercolor:{wash:.84,levels:13,edge:.43,threshold:56,grain:1.45,hatch:0},
  pencil:{wash:.39,levels:23,edge:.65,threshold:39,grain:1.15,hatch:.24},
  charcoal:{wash:.43,levels:25,edge:.91,threshold:38,grain:2.15,hatch:.43},
  engraving:{wash:.58,levels:18,edge:.96,threshold:34,grain:.75,hatch:.51},
  pastel:{wash:.80,levels:12,edge:.36,threshold:56,grain:1.85,hatch:.025},
  marker:{wash:.89,levels:8,edge:.62,threshold:53,grain:.48,hatch:.03},
  wash:{wash:.75,levels:18,edge:.39,threshold:54,grain:1.12,hatch:.025}
 }[style]||{wash:.7,levels:16,edge:.6,threshold:48,grain:.8,hatch:.03};
 var edgeRGB=opt.edgeRGB||[48,56,67],skyRGB=opt.skyRGB||[185,219,242];
 var groundRGB=opt.groundRGB||[221,214,200],wallRGB=opt.wallRGB||[232,215,185];
 var paper=opt.paper==='cream'?[249,243,232]:opt.paper==='watercolor'?[248,246,235]:[250,249,246];
 var userGrain=Math.max(0,Math.min(1,Number(opt.grain??40)/100));
 var userShadow=Math.max(0,Math.min(1,Number(opt.shadow??45)/100));
 var detail=Math.max(0,Math.min(1,Number(opt.detail??50)/100));
 // PASS 1: gentle edge-aware spatial smoothing, no geometry or view changes.
 for(var y=0;y<h;y++)for(var x=0;x<w;x++){
  var i=y*w+x,k=i*4;
  var r=p[k],g=p[k+1],b=p[k+2],rs=r*2,gs=g*2,bs=b*2,total=2;
  for(var v=0;v<offsets.length;v++){
   var xx=x+offsets[v][0],yy=y+offsets[v][1];
   if(xx<0||xx>=w||yy<0||yy>=h)continue;
   var j=(yy*w+xx)*4,delta=dist(r,g,b,p[j],p[j+1],p[j+2]);
   var wgt=delta<24?1:delta<55?.45:delta<85?.12:0;
   if(v>=4)wgt*=.5;
   rs+=p[j]*wgt;gs+=p[j+1]*wgt;bs+=p[j+2]*wgt;total+=wgt;
  }
  smooth[k]=rs/total;smooth[k+1]=gs/total;smooth[k+2]=bs/total;smooth[k+3]=255;
  grey[i]=Math.round(.299*smooth[k]+.587*smooth[k+1]+.114*smooth[k+2]);
 }
 // PASS 2: connect flat sky/ground backgrounds from the image edges.
 // A boundary can never become sky or ground merely because it has the same hue.
 function seedFill(mask,fromTop,ref,limit){
  var head=0,tail=0;
  function push(i){
   if(mask[i])return;
   var k=i*4;
   if(dist(smooth[k],smooth[k+1],smooth[k+2],ref[0],ref[1],ref[2])>limit)return;
   mask[i]=1;queue[tail++]=i;
  }
  for(var x=0;x<w;x++)push((fromTop?0:h-1)*w+x);
  while(head<tail){
   var i=queue[head++],x=i%w,y=(i/w)|0;
   if(x>0)push(i-1);
   if(x<w-1)push(i+1);
   if(y>0)push(i-w);
   if(y<h-1)push(i+w);
  }
 }
 function borderSample(y){
  var offsets=[0,Math.round(w*.1),Math.round(w*.5),Math.round(w*.9),w-1];
  var samples=offsets.map(function(x){
   var k=(y*w+Math.min(w-1,x))*4;
   return [smooth[k],smooth[k+1],smooth[k+2]];
  });
  var best=samples[0],score=Infinity;
  samples.forEach(function(v){
   var sum=samples.reduce(function(a,t){return a+dist(v[0],v[1],v[2],t[0],t[1],t[2]);},0);
   if(sum<score){score=sum;best=v;}
  });
  return best;
 }
 var skySample=borderSample(0),groundSample=borderSample(h-1);
 if(opt.sky!==false)seedFill(sky,true,skySample,66);
 if(opt.ground&&dist(skySample[0],skySample[1],skySample[2],groundSample[0],groundSample[1],groundSample[2])>30){
  seedFill(ground,false,groundSample,53);
 }
 // PASS 3: detect meaningful edges after smoothing (Sobel + non-max suppression).
 // Spurious low-contrast joins between coplanar CAD elements are attenuated.
 for(var y=1;y<h-1;y++)for(var x=1;x<w-1;x++){
  var i=y*w+x,u=i-w,d=i+w;
  var gx=-grey[u-1]+grey[u+1]-2*grey[i-1]+2*grey[i+1]-grey[d-1]+grey[d+1];
  var gy=-grey[u-1]-2*grey[u]-grey[u+1]+grey[d-1]+2*grey[d]+grey[d+1];
  var kl=(i-1)*4,kr=(i+1)*4,ku=(i-w)*4,kd=(i+w)*4;
  var chromaX=dist(smooth[kl],smooth[kl+1],smooth[kl+2],smooth[kr],smooth[kr+1],smooth[kr+2]);
  var chromaY=dist(smooth[ku],smooth[ku+1],smooth[ku+2],smooth[kd],smooth[kd+1],smooth[kd+2]);
  var luminanceEdge=Math.hypot(gx,gy)*.35;
  var colorEdge=Math.max(chromaX,chromaY)*.72;
  var magnitude=Math.min(255,Math.max(luminanceEdge,colorEdge));
  grad[i]=magnitude;
  var angle=(Math.atan2(gy,gx)+Math.PI)*180/Math.PI%180;
  direction[i]=colorEdge>luminanceEdge?(chromaX>=chromaY?0:2):
   angle<22.5||angle>=157.5?0:angle<67.5?1:angle<112.5?2:3;
 }
 var threshold=styleConfig.threshold+(1-detail)*14;
 for(var y=2;y<h-2;y++)for(var x=2;x<w-2;x++){
  var i=y*w+x,v=grad[i];if(v<threshold)continue;
  var shift=[1,w+1,w,w-1][direction[i]];
  if(v<grad[i-shift]||v<grad[i+shift])continue;
  // Ground shading is valuable, but the ground's tiny repetitive details are not.
  if(ground[i]&&v<105)continue;
  if(sky[i]&&sky[i-1]&&sky[i+1]&&v<110)continue;
  line[i]=v;
 }
 // PASS 4: tonal painting and paper, working on source light/dark information.
 // The source renderer is responsible for actual sun/shadow placement.
 var grainScale=styleConfig.grain*userGrain;
 for(var y=0;y<h;y++)for(var x=0;x<w;x++){
  var i=y*w+x,k=i*4;
  var r=smooth[k],g=smooth[k+1],b=smooth[k+2];
  var isSky=sky[i]===1,isGround=ground[i]===1;
  if(isSky&&opt.sky!==false){
   r=mix(r,skyRGB[0],.73);g=mix(g,skyRGB[1],.73);b=mix(b,skyRGB[2],.73);
  }else if(isGround&&opt.ground){
   r=mix(r,groundRGB[0],.38);g=mix(g,groundRGB[1],.38);b=mix(b,groundRGB[2],.38);
  }else if(opt.recolor&&!isSky&&grey[i]>68&&grey[i]<240&&Math.max(r,g,b)-Math.min(r,g,b)<30){
   r=mix(r,wallRGB[0],.38);g=mix(g,wallRGB[1],.38);b=mix(b,wallRGB[2],.38);
  }
  if(style==='pencil'||style==='charcoal'||style==='engraving'){
   var lum=grey[i],blend=style==='charcoal'?.96:style==='engraving'?.94:.78;
   r=mix(r,lum,blend);g=mix(g,lum,blend);b=mix(b,lum,blend);
  }else if(style==='wash'){
   var neutral=grey[i];r=mix(r,neutral,.20);g=mix(g,neutral,.24);b=mix(b,neutral,.25);
  }else if(style==='pastel'){
   var mid=(r+g+b)/3;r=mix(r,mid,.15);g=mix(g,mid,.15);b=mix(b,mid,.15);
  }
  var step=255/styleConfig.levels,quantBlend=style==='marker'?.32:style==='engraving'?.22:style==='pastel'?.08:.12;
  var rgb=[r,g,b];
  var shade=(!isSky&&!isGround)?Math.pow(Math.max(0,(175-grey[i])/175),1.55)*userShadow*.14:0;
  var hsh=((x*374761393+y*668265263)|0)>>>0;
  hsh=Math.imul(hsh^(hsh>>>13),1274126177)>>>0;
  var grain=(((hsh>>>15)&65535)/65535-.5)*grainScale*5.5;
  var washTexture=Math.sin(x*.051+y*.027)*Math.sin(x*.016-y*.063)*grainScale*2.3;
  for(var c=0;c<3;c++){
   var toned=mix(rgb[c],Math.round(rgb[c]/step)*step,quantBlend);
   var painted=mix(paper[c],toned,styleConfig.wash)*(1-shade);
   output[k+c]=clamp255(painted+grain+washTexture);
  }
  output[k+3]=255;
 }
 // PASS 5: ink/graphite marks only on significant contours.
 var thickness=Math.max(1,Math.min(4,Math.round(Number(opt.weight||2)/2)));
 for(var y=2;y<h-2;y++)for(var x=2;x<w-2;x++){
  var i=y*w+x,value=line[i],k=i*4;
  if(!value)continue;
  var intensity=Math.min(.82,Math.max(0,(value-threshold)/125)*strength*styleConfig.edge);
   intensity*=.88+.22*cad3dSketchNoise((x/8)|0,(y/8)|0);
  if(intensity<=0)continue;
  for(var dy=-(thickness-1);dy<=thickness-1;dy++)for(var dx=-(thickness-1);dx<=thickness-1;dx++){
   var j=(i+dy*w+dx)*4,falloff=(dx===0&&dy===0)?1:.30;
   var alpha=intensity*falloff;
   for(var c=0;c<3;c++)output[j+c]=mix(output[j+c],edgeRGB[c],alpha);
  }
 }
 // PASS 6: crosshatching limited to tonal shadows from the actual model.
 var hatch=styleConfig.hatch*userShadow;
 if(hatch){
  var spacing=style==='engraving'?8:style==='charcoal'?9:11;
  for(var y=3;y<h-3;y++)for(var x=3;x<w-3;x++){
   var i=y*w+x,k=i*4;
   if(sky[i]||ground[i]||line[i]||grey[i]>148)continue;
   var shade=Math.max(0,(148-grey[i])/148);
   var first=(x+Math.round(y*.73))%spacing===0;
   var crossing=(style==='engraving'||style==='charcoal')&&
    grey[i]<98&&((x-Math.round(y*.64)+spacing*1024)%spacing===0);
   if(!first&&!crossing)continue;
   var dry=.53+.47*cad3dSketchNoise((x/3)|0,(y/3)|0);
   var alpha=hatch*shade*dry*(crossing?.72:1);
   for(var c=0;c<3;c++)output[k+c]=mix(output[k+c],edgeRGB[c],alpha);
  }
 }
 // PASS 7-9: local brush strokes, pigment diffusion and final color grade.
 // Style parameters are layered, not replacements for source illumination.
 var brushScale=style==='pencil'?.88:style==='charcoal'?.95:style==='engraving'?.06:style==='pastel'?.73:style==='marker'?.68:style==='watercolor'?.26:style==='wash'?.30:.42;
 var pigmentScale=style==='watercolor'?.87:style==='wash'?.74:style==='pastel'?.46:style==='marker'?.28:(style==='pencil'||style==='engraving'||style==='charcoal')?.05:.33;
 var brushAmount=Math.max(0,Math.min(1,Number(opt.brush??58)/100))*brushScale;
 var pigmentAmount=Math.max(0,Math.min(1,Number(opt.pigment??60)/100))*pigmentScale;
 cad3dSketchWetPigment(output,smooth,line,sky,ground,w,h,pigmentAmount);
 cad3dSketchBrushwork(output,smooth,grey,line,sky,ground,w,h,brushAmount,style);
 cad3dSketchFinalGrade(output,grey,sky,ground,w,h,
  Math.max(0,Math.min(1,Number(opt.finish??65)/100)),style);
  return {data:output,skyMask:sky,groundMask:ground,edgeMask:line};
}
function cad3dSketchRenderPasses(panel,ctx,src,w,h){
 var control=function(key){return panel.querySelector('[data-sketch-setting="'+key+'"]');};
 var value=function(key){return control(key)?.value;};
 var checked=function(key){return !!control(key)?.checked;};
 var result=cad3dSketchMultiPass(src,w,h,{
  style:panel.querySelector('.cad3dSketchCaptureStyle')?.value||'ink',
  strength:Number(panel.querySelector('.cad3dSketchCaptureStrength')?.value||60)/100,
  edgeRGB:cad3dSketchHex(value('edgeColor')),
  skyRGB:cad3dSketchHex(value('skyColor')),groundRGB:cad3dSketchHex(value('groundColor')),
  wallRGB:cad3dSketchHex(value('wallColor')),paper:value('paper'),
  grain:Number(value('grain')??40),shadow:Number(value('shadow')??45),
  brush:Number(value('brush')??58),pigment:Number(value('pigment')??60),
  finish:Number(value('finish')??65),
  detail:Number(value('detail')??50),weight:Number(value('weight')||2),
  sky:checked('sky'),ground:checked('ground'),recolor:value('wallMode')==='tint'
 });
 var image=ctx.createImageData(w,h);
 image.data.set(result.data);ctx.putImageData(image,0,0);
 // Optional geometry overlay, never the default: filtering by source gradient
 // avoids printing invisible joints where materials/coplanar panels agree.
 if(checked('geometry'))cad3dSketchGeometryEdges(ctx,w,h,{
  color:value('edgeColor'),profile:Number(value('profile')||1),
  extension:Number(value('extension')||0),endpoints:Number(value('endpoints')||0),
  jitter:Number(value('jitter')||0),bowing:Number(value('bowing')||0),
  multiStroke:checked('multiStroke'),strength:(panel.querySelector('.cad3dSketchCaptureStyle')?.value==='watercolor'?.19:.43),edgeMask:result.edgeMask
 });
}

var cad3dSketchRedrawPending=false;
function cad3dSketchRequestRedraw(){
 if(cad3dSketchRedrawPending)return;
 cad3dSketchRedrawPending=true;
 requestAnimationFrame(function(){
  cad3dSketchRedrawPending=false;
  cad3dSketchProcess(false);
 });
}
/* RGB-only render: raw camera image, bundled model, no file picker. */
var cad3dDirectJob=null,cad3dDirectResult=null;
function cad3dDirectMode(panel){
 var v=panel?.querySelector('[data-sketch-direct-mode]')?.value;
 if(v==='ejemplo')return 'ejemplo';
 return /^[0-3]$/.test(v||'')?Number(v):null;
}
/* ---- Render IA por ejemplo: camera image + example image → new painting (PyTorch model, local worker) ---- */
var cad3dExamplePresets=null,cad3dExampleChoice={id:'acuarela',canvas:null,label:'Acuarela'};
function cad3dExampleKey(){return 'ejemplo:'+cad3dExampleChoice.id;}
function cad3dExampleImage(src){return new Promise(function(ok,fail){var im=new Image();im.onload=function(){ok(im)};im.onerror=function(){fail(Error('No se pudo leer el ejemplo'))};im.src=src;});}
function cad3dExampleFit(img,max){var f=Math.min(1,max/Math.max(img.width||img.naturalWidth,img.height||img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(8,Math.round((img.width||img.naturalWidth)*f));c.height=Math.max(8,Math.round((img.height||img.naturalHeight)*f));c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c;}
function cad3dExampleInit(panel){
 var list=panel.querySelector('[data-example-list]'),file=panel.querySelector('[data-example-file]');if(!list||list.dataset.ready)return;list.dataset.ready='1';
 function choose(id,label,canvas,btn){
  cad3dExampleChoice={id:id,label:label,canvas:canvas};cad3dDirectResult=null;
  list.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',b===btn?'true':'false')});
  if(cad3dDirectMode(panel)==='ejemplo')cad3dSketchProcess();
 }
 fetch(new URL('assets/render-examples/presets.json',document.baseURI)).then(function(r){return r.json()}).then(function(rows){
  cad3dExamplePresets=rows;
  rows.forEach(function(p,i){
   var b=document.createElement('button');b.type='button';b.className='cad3dExampleItem';b.title=p.label;b.setAttribute('aria-pressed',i===0?'true':'false');
   var im=document.createElement('img');im.alt=p.label;im.src=new URL(p.file,document.baseURI).href;im.loading='lazy';
   var t=document.createElement('span');t.textContent=p.label;b.append(im,t);
   b.addEventListener('click',function(){cad3dExampleImage(im.src).then(function(img){choose(p.id,p.label,cad3dExampleFit(img,224),b)}).catch(function(e){text('Ejemplo: '+e.message)})});
   list.append(b);
  });
 }).catch(function(){text('Ejemplos precargados no disponibles; podés usar tu propio ejemplo.')});
 file.addEventListener('change',function(){
  var f=file.files&&file.files[0];if(!f)return;
  if(f.size>15e6){text('Ejemplo demasiado grande (máx. 15 MB)');return;}
  var url=URL.createObjectURL(f);
  cad3dExampleImage(url).then(function(img){URL.revokeObjectURL(url);choose('propio-'+Date.now(),'Mi ejemplo',cad3dExampleFit(img,224),null);text('Ejemplo propio cargado · la IA imita su estilo');})
   .catch(function(e){URL.revokeObjectURL(url);text('Ejemplo: '+e.message)});
  file.value='';
 });
}
function cad3dExampleRender(panel,source){
 var key=cad3dExampleKey();
 if(cad3dDirectResult?.source===source&&cad3dDirectResult.key===key){cad3dDirectDisplay(panel,cad3dDirectResult.canvas,'Render IA por ejemplo · '+cad3dExampleChoice.label);return;}
 if(cad3dDirectJob?.source===source&&cad3dDirectJob.key===key)return;
 cad3dDirectCancel(panel);cad3dDirectResult=null;
 var dl=panel.querySelector('.cad3dSketchDownload');dl.disabled=true;
 var job={source,style:'ejemplo',key,worker:null,timer:null};cad3dDirectJob=job;
 cad3dDirectDisplay(panel,source,'IA pintando como «'+cad3dExampleChoice.label+'»…');
 function done(error,result){
  if(cad3dDirectJob!==job)return;
  cad3dDirectCancel(panel);
  if(panel.hidden||cad3dSketchSource!==source||cad3dDirectMode(panel)!=='ejemplo'||cad3dExampleKey()!==key)return;
  if(error){cad3dDirectDisplay(panel,source,'IA no disponible · imagen original');text('Render IA: '+error);return;}
  try{
   var small=document.createElement('canvas');small.width=result.width;small.height=result.height;
   small.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(result.pixels),result.width,result.height),0,0);
   var canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
   var g=canvas.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(small,0,0,canvas.width,canvas.height);
   cad3dDirectResult={source,style:'ejemplo',key,canvas};cad3dDirectDisplay(panel,canvas,'Render IA por ejemplo · '+cad3dExampleChoice.label);
   text('Render IA terminado ('+(result.backend==='webgl'?'placa de video':'procesador')+') · imagen original intacta');
  }catch(e){cad3dDirectDisplay(panel,source,'IA no disponible · imagen original');text('Render IA: '+e.message);}
 }
 (cad3dExampleChoice.canvas?Promise.resolve(cad3dExampleChoice.canvas):fetch(new URL('assets/render-examples/presets.json',document.baseURI)).then(function(r){return r.json()}).then(function(rows){var p=rows.find(function(x){return x.id===cad3dExampleChoice.id})||rows[0];return cad3dExampleImage(new URL(p.file,document.baseURI).href).then(function(img){cad3dExampleChoice.canvas=cad3dExampleFit(img,224);return cad3dExampleChoice.canvas;});}))
 .then(function(ex){
  if(cad3dDirectJob!==job)return;
  var f=Math.min(1,384/Math.max(source.width,source.height)),c=document.createElement('canvas');
  c.width=Math.max(8,Math.round(source.width*f));c.height=Math.max(8,Math.round(source.height*f));
  var cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(source,0,0,c.width,c.height);
  var px=cx.getImageData(0,0,c.width,c.height),ep=ex.getContext('2d',{willReadFrequently:true}).getImageData(0,0,ex.width,ex.height);
  job.worker=new Worker(new URL('assets/cad3d-example-worker.js?v=1',document.baseURI));
  job.timer=setTimeout(function(){done('Tiempo máximo superado')},180000);
  job.worker.onerror=function(e){done(e.message||'Motor local no disponible')};
  job.worker.onmessage=function(e){var d=e.data;if(d.error)done(d.error);else if(d.pixels)done(null,d);else if(d.progress!=null&&d.progress<1)cad3dDirectDisplay(panel,source,'IA pintando… '+Math.round(d.progress*100)+' %');};
  job.worker.postMessage({width:c.width,height:c.height,pixels:px.data.buffer,ew:ex.width,eh:ex.height,example:ep.data.buffer},[px.data.buffer,ep.data.buffer]);
 }).catch(function(e){done(e.message)});
}
function cad3dDirectCancel(panel){
 if(cad3dDirectJob){clearTimeout(cad3dDirectJob.timer);cad3dDirectJob.worker?.terminate();cad3dDirectJob=null;}
 var dl=panel?.querySelector('.cad3dSketchDownload');if(dl)dl.disabled=false;
}
function cad3dDirectDisplay(panel,canvas,label){
 var preview=panel.querySelector('.cad3dSketchCapturePreview'),f=Math.min(1,680/canvas.width,440/canvas.height);
 preview.width=Math.max(1,Math.round(canvas.width*f));preview.height=Math.max(1,Math.round(canvas.height*f));
 preview.getContext('2d').drawImage(canvas,0,0,preview.width,preview.height);
 var title=panel.querySelector('.cad3dSketchCompare>div:last-child strong');if(title)title.textContent=label;
}
function cad3dDirectRender(panel,source,style){
 if(style==='ejemplo')return cad3dExampleRender(panel,source);
 if(cad3dDirectResult?.source===source&&cad3dDirectResult.style===style){cad3dDirectDisplay(panel,cad3dDirectResult.canvas,'Render IA RGB · experimental');return;}
 if(cad3dDirectJob?.source===source&&cad3dDirectJob.style===style)return;
 cad3dDirectCancel(panel);cad3dDirectResult=null;
 var dl=panel.querySelector('.cad3dSketchDownload');dl.disabled=true;
 cad3dDirectDisplay(panel,source,'IA procesando imagen…');
 var job={source,style,worker:null,timer:null};cad3dDirectJob=job;
 function finish(error,result){
  if(cad3dDirectJob!==job)return;
  cad3dDirectCancel(panel);
  if(panel.hidden||cad3dSketchSource!==source||cad3dDirectMode(panel)!==style)return;
  if(error){cad3dDirectDisplay(panel,source,'IA no disponible · imagen original');text('Render IA: '+error);return;}
  try{
   if(result.width!==source.width||result.height!==source.height||!(result.pixels instanceof ArrayBuffer)||result.pixels.byteLength!==source.width*source.height*4)throw Error('Resultado inválido');
   var canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
   canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(result.pixels),canvas.width,canvas.height),0,0);
   cad3dDirectResult={source,style,canvas};cad3dDirectDisplay(panel,canvas,'Render IA RGB · experimental');
   text('Render IA local terminado · imagen original intacta');
  }catch(e){cad3dDirectDisplay(panel,source,'IA no disponible · imagen original');text('Render IA: '+e.message);}
 }
 try{
  if(source.width*source.height>4000000)throw Error('Imagen demasiado grande');
  var small=document.createElement('canvas'),f=Math.min(1,384/Math.max(source.width,source.height));
  small.width=Math.max(1,Math.round(source.width*f));small.height=Math.max(1,Math.round(source.height*f));
  var ctx=small.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0,small.width,small.height);
  var full=source.getContext('2d',{willReadFrequently:true}).getImageData(0,0,source.width,source.height),pix=ctx.getImageData(0,0,small.width,small.height);
  job.worker=new Worker(new URL('assets/cad3d-rgb-finish-worker.js?v=2',document.baseURI));
  job.timer=setTimeout(()=>finish('Tiempo máximo superado'),120000);
  job.worker.onerror=e=>finish(e.message||'Motor local no disponible');
  job.worker.onmessage=e=>e.data.error?finish(e.data.error):finish(null,e.data);
  job.worker.postMessage({width:source.width,height:source.height,sw:small.width,sh:small.height,pixels:full.data.buffer,small:pix.data.buffer,style},[full.data.buffer,pix.data.buffer]);
 }catch(e){finish(e.message);}
}
function cad3dSketchProcess(fullResolution,outputCanvas){
 var panel=root?.querySelector('.cad3dSketchCapturePanel'),source=cad3dSketchSource;
 if(!panel||!source||panel.hidden)return false;
 if(cad3dPresentationMode(panel)){
  var image=cad3dPresentationSource||source,out=outputCanvas||panel.querySelector('.cad3dSketchCapturePreview');
  var f=fullResolution===true?1:Math.min(1,680/image.width,440/image.height);
  out.width=Math.max(1,Math.round(image.width*f));out.height=Math.max(1,Math.round(image.height*f));
  var ctx=out.getContext('2d');if(!ctx)return false;
  ctx.drawImage(image,0,0,out.width,out.height);
  var label=panel.querySelector('.cad3dSketchCompare>div:last-child strong');
  if(label)label.textContent=cad3dPresentationEnhanced?'Presentación · '+cad3dPresentationState(panel).label:'Presentación · captura original (sin iluminación ambiental)';
  return true;
 }
 var directStyle=cad3dDirectMode(panel);
 if(directStyle!==null){
  if(outputCanvas){if(cad3dDirectResult?.source!==source||cad3dDirectResult.style!==directStyle||directStyle==='ejemplo'&&cad3dDirectResult.key!==cad3dExampleKey())return false;var c=cad3dDirectResult.canvas;outputCanvas.width=c.width;outputCanvas.height=c.height;outputCanvas.getContext('2d').drawImage(c,0,0);return true;}
  cad3dDirectRender(panel,source,directStyle);return;
 }
 var exportMode=fullResolution===true;
 if(cad3dStudioActive(panel)&&cad3dStudioGBuffer&&cad3dStudioProcess(panel,source,exportMode,outputCanvas))return;
 var processing=source;
 var downscale=exportMode?1:Math.min(1,680/source.width,440/source.height);
 if(downscale<1){
  processing=document.createElement('canvas');
  processing.width=Math.max(1,Math.round(source.width*downscale));
  processing.height=Math.max(1,Math.round(source.height*downscale));
  var reduced=processing.getContext('2d',{willReadFrequently:true});
  if(!reduced)return;
  reduced.drawImage(source,0,0,processing.width,processing.height);
 }
 var out=outputCanvas||panel.querySelector('.cad3dSketchCapturePreview');
 var w=processing.width,h=processing.height;
 out.width=w;out.height=h;
 var ctx=out.getContext('2d',{willReadFrequently:true});
 if(!ctx)return;
 var src=processing.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h);
 if(panel.querySelector('[data-sketch-setting="passes"]')?.checked){
  cad3dSketchRenderPasses(panel,ctx,src,w,h);return;
 }
 var dst=ctx.createImageData(w,h),pixels=src.data,data=dst.data;
 var val=function(key){return panel.querySelector('[data-sketch-setting="'+key+'"]')?.value;};
 var checked=function(key){return !!panel.querySelector('[data-sketch-setting="'+key+'"]')?.checked;};
 var style=panel.querySelector('.cad3dSketchCaptureStyle').value;
 var strength=Number(panel.querySelector('.cad3dSketchCaptureStrength').value)/100;
 var edgeColor=cad3dSketchHex(val('edgeColor')),skyColor=cad3dSketchHex(val('skyColor'));
 var groundColor=cad3dSketchHex(val('groundColor')),wallColor=cad3dSketchHex(val('wallColor'));
 var weight=Number(val('weight')||1),jitter=Number(val('jitter')||0),profile=Number(val('profile')||2),extension=Number(val('extension')||0),endpoints=Number(val('endpoints')||0),paperType=val('paper');
 var bowing=Number(val('bowing')||0),multiStroke=checked('multiStroke');
 var sky=checked('sky'),ground=checked('ground'),clouds=checked('clouds'),trees=checked('trees');
 var recolor=val('wallMode')==='tint';
 var grey=new Uint8Array(w*h),edge=new Uint8Array(w*h),skyMask=new Uint8Array(w*h);
 var skySample=[pixels[0],pixels[1],pixels[2]];
 var floorPixel=((h-1)*w+(w-1))*4,floorSample=[pixels[floorPixel],pixels[floorPixel+1],pixels[floorPixel+2]];
 var distance=function(r,g,b,v){return Math.hypot(r-v[0],g-v[1],b-v[2]);};
 for(var i=0;i<grey.length;i++){
  var k=i*4;grey[i]=Math.round(.299*pixels[k]+.587*pixels[k+1]+.114*pixels[k+2]);
 }
 for(var y=0;y<h;y++)for(var x=0;x<w;x++){
  var j=y*w+x,k=j*4,g=0;
  if(x>0&&x<w-1&&y>0&&y<h-1){
   var a=j-w,b=j+w;
   var gx=-grey[a-1]+grey[a+1]-2*grey[j-1]+2*grey[j+1]-grey[b-1]+grey[b+1];
   var gy=-grey[a-1]-2*grey[a]-grey[a+1]+grey[b-1]+2*grey[b]+grey[b+1];
   g=Math.min(255,Math.hypot(gx,gy)*.5);
  }
  edge[j]=g;
 }
 // Build a sky mask, flood-filling similar sky pixels from the image's top border.
 // This prevents repainting building faces with the same blue colour as the sky.
 if(sky||clouds){
  var queue=new Int32Array(w*h),head=0,tail=0,limit=65;
  function add(pos){
   if(skyMask[pos])return;
   var k=pos*4;
   if(distance(pixels[k],pixels[k+1],pixels[k+2],skySample)>limit)return;
   skyMask[pos]=1;queue[tail++]=pos;
  }
  for(var sx=0;sx<w;sx++)add(sx);
  while(head<tail){
   var p=queue[head++],px=p%w,py=(p/w)|0;
   if(px>0)add(p-1);if(px<w-1)add(p+1);
   if(py>0)add(p-w);if(py<h-1)add(p+w);
  }
 }
 for(var y=0;y<h;y++)for(var x=0;x<w;x++){
  var j=y*w+x,k=j*4;
  var r=pixels[k],g=pixels[k+1],b=pixels[k+2];
  var isSky=skyMask[j]===1;
  if(isSky&&sky){r=skyColor[0];g=skyColor[1];b=skyColor[2];}
  else if(ground&&y>h*.35&&distance(r,g,b,floorSample)<37&&edge[j]<70){
   r=r*.4+groundColor[0]*.6;g=g*.4+groundColor[1]*.6;b=b*.4+groundColor[2]*.6;
  }else if(recolor&&!isSky&&y<h*.88&&edge[j]<54&&Math.max(r,g,b)-Math.min(r,g,b)<29&&grey[j]>65&&grey[j]<245){
   r=r*.32+wallColor[0]*.68;g=g*.32+wallColor[1]*.68;b=b*.32+wallColor[2]*.68;
  }
  var paper=(Math.sin(x*.17+y*.11)*Math.sin(x*.071-y*.13)+1)*(paperType==='watercolor'?3.1:1.25);
  var wash=style==='watercolor'?.57:style==='marker'?.82:style==='pencil'?.12:.55;
  var steps=style==='marker'?7:style==='watercolor'?13:20;
  var tone=[r,g,b].map(function(v){return Math.round(v/(255/steps))*(255/steps);});
  var base=paperType==='cream'?[249,241,224]:paperType==='watercolor'?[247,245,235]:style==='pencil'?[243,242,239]:[247,246,242];
  var v=(255-grey[j])/255*.11;
  for(var c=0;c<3;c++)data[k+c]=Math.max(0,Math.min(255,base[c]*(1-wash)+tone[c]*wash-v*25+paper));
  data[k+3]=255;
 }
 // Separate edge pass: adjustable black/colored profiles, weight and irregular strokes.
 // Preserve source linework under a colored wash instead of replacing it with color alone.
 var radius=Math.max(0,Math.round(weight/2)-1);
 for(var y=1;y<h-1;y++)for(var x=1;x<w-1;x++){
  var j=y*w+x,k=j*4;
  var jitterX=jitter?Math.round(Math.sin(y*.37+x*.13)*jitter):0;
  var jitterY=jitter?Math.round(Math.cos(y*.19-x*.07)*jitter):0;
  var xx=Math.max(0,Math.min(w-1,x+jitterX)),yy=Math.max(0,Math.min(h-1,y+jitterY));
  var peak=0;
  for(var oy=-radius;oy<=radius;oy++)for(var ox=-radius;ox<=radius;ox++){
   var nx=Math.max(0,Math.min(w-1,xx+ox)),ny=Math.max(0,Math.min(h-1,yy+oy));
   peak=Math.max(peak,edge[ny*w+nx]);
  }
  var alpha=Math.min(.90,Math.max(0,(peak-24)/175)*strength*(style==='pencil'?.73:1));
  for(var c=0;c<3;c++)data[k+c]=Math.max(0,Math.min(255,data[k+c]*(1-alpha)+edgeColor[c]*alpha));
 }
 ctx.putImageData(dst,0,0);
 if(checked('geometry'))cad3dSketchGeometryEdges(ctx,w,h,{color:val('edgeColor'),profile:profile,extension:extension,endpoints:endpoints,jitter:jitter,bowing:bowing,multiStroke:multiStroke,strength:strength});
 if(clouds&&skyMask.some(function(p){return !!p;})){
  // Clouds are drawn only on a valid sky mask, not over the building.
  var cloudLayer=document.createElement('canvas');cloudLayer.width=w;cloudLayer.height=h;
  var cc=cloudLayer.getContext('2d');
  cc.fillStyle='rgba(255,255,255,.72)';
  for(var i=0;i<6;i++){
   var cx=w*(.13+(i%3)*.31),cy=h*(.08+Math.floor(i/3)*.075);
   cc.beginPath();cc.ellipse(cx,cy,w*.065,h*.021,0,0,Math.PI*2);
   cc.ellipse(cx-w*.025,cy-h*.012,w*.034,h*.025,0,0,Math.PI*2);
   cc.ellipse(cx+w*.018,cy-h*.019,w*.046,h*.029,0,0,Math.PI*2);cc.fill();
  }
  var cd=cc.getImageData(0,0,w,h),od=ctx.getImageData(0,0,w,h);
  for(var j=0;j<w*h;j++)if(skyMask[j]&&cd.data[j*4+3]){
   var k=j*4,alpha=cd.data[k+3]/255;
   for(var c=0;c<3;c++)od.data[k+c]=od.data[k+c]*(1-alpha)+cd.data[k+c]*alpha;
  }
  ctx.putImageData(od,0,0);
 }
 if(trees){
  // Decorative trees at image margins. Deliberately separate from 3D model.
  var tree=function(x,y,scale){
   ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
   ctx.strokeStyle='#6d6554';ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-75);ctx.moveTo(0,-42);ctx.lineTo(-24,-70);
   ctx.moveTo(0,-51);ctx.lineTo(25,-81);ctx.stroke();
   var colors=['#9aaa6c','#b6bf82','#7c956d','#c6c58e'];
   for(var i=0;i<18;i++){
    var a=i*2.39996,r=14+Math.sqrt(i)*8;
    ctx.fillStyle=colors[i%4];ctx.globalAlpha=.65;
    ctx.beginPath();ctx.ellipse(Math.cos(a)*r,-85+Math.sin(a)*r*.5,13,8,a,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
  };
  tree(w*.045,h*.84,Math.max(.6,Math.min(1.7,w/950)));
  tree(w*.955,h*.79,Math.max(.6,Math.min(1.5,w/1050)));
 }
}

/* ===== Estudio de render artístico: pases geométricos (G-buffer) =====
   Depth, world normals, material ids and Lambert light with/without cast
   shadows are rendered off-screen from the same camera, then handed to
   cad3d-croquis-studio.js. Model, layers and camera are left untouched. */
var cad3dStudioGBuffer=null,cad3dStudioPreview=null,cad3dStudioEdgeCache=new WeakMap();
function cad3dStudioEngine(){return window.BlacklineCroquisStudio||null;}
function cad3dStudioActive(panel){
 return !!cad3dStudioEngine()&&panel?.querySelector('[data-sketch-setting="engine"]')?.value==='studio';
}
function cad3dStudioReadPass(w,h,clear,draw){
 var rt=new T.WebGLRenderTarget(w,h,{depthBuffer:true,stencilBuffer:false,type:T.UnsignedByteType,samples:0});
 var oldTarget=renderer.getRenderTarget(),oldColor=new T.Color(),oldAlpha=renderer.getClearAlpha();
 renderer.getClearColor(oldColor);
 var raw=new Uint8Array(w*h*4);
 try{
  renderer.setRenderTarget(rt);renderer.setClearColor(clear,1);renderer.clear(true,true,true);
  draw();renderer.readRenderTargetPixels(rt,0,0,w,h,raw);
 }finally{renderer.setRenderTarget(oldTarget);renderer.setClearColor(oldColor,oldAlpha);rt.dispose();}
 var out=new Uint8Array(w*h*4),row=w*4;
 for(var y=0;y<h;y++)out.set(raw.subarray((h-1-y)*row,(h-y)*row),y*row);
 return out;
}
function cad3dStudioCapture(w,h,panel){
 var engine=cad3dStudioEngine();
 if(!engine||!T||!renderer||!scene||!camera)return null;
 var n=w*h,hidden=[],swapped=[],oldBackground=scene.background,oldFog=scene.fog,oldOverride=scene.overrideMaterial;
 var forceSun=!!panel?.querySelector('[data-sketch-setting="studioSun"]')?.checked;
 var oldSun={enabled:sunSettings.enabled,onFaces:sunSettings.onFaces,onGround:sunSettings.onGround},sunChanged=false;
 var clip=cad3dSection.enabled&&cad3dSectionPlane?[cad3dSectionPlane]:null;
 var mats=[null],matKeys=new Map(),idOf=new Map();
 var gb={w:w,h:h,id:new Uint16Array(n),depth:new Float32Array(n),normal:new Int8Array(n*3),
  light:new Uint8Array(n),lightFree:new Uint8Array(n),materials:mats,up:[0,0,1],segments:[]};
 function inModel(o){for(var p=o;p;p=p.parent)if(p===modelRoot)return true;return false;}
 function hide(o){if(o.visible){hidden.push(o);o.visible=false;}}
 try{
  if(forceSun&&(!sunSettings.enabled||!sunSettings.onFaces)){
   sunSettings.enabled=true;sunSettings.onFaces=true;sunSettings.onGround=true;applySunSettings();sunChanged=true;
  }
  scene.background=null;scene.fog=null;
  camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
  scene.traverse(function(o){
   if(!o.visible||o===scene)return;
   var model=inModel(o)||o===sunGround;
   if(o.isLine||o.isPoints||o.isSprite){hide(o);return;}
   if(o.isMesh&&(!model||o.userData?.cadSketch||o.userData?.cadSelectionHelper||o.userData?.cadDraftGuide||o.userData?.cadProfileFace))hide(o);
  });
  /* Every pass swaps materials per mesh (no global override), so 2.5D cut-outs
     keep their transparent silhouette in ids, normals, depth, light and shadows. */
  var masks=new Map();
  function isCut(m,o){return !!(m&&m.map&&(o.userData?.cadCutout||m.alphaTest>0||m.transparent));}
  function maskOf(tex){
   if(masks.has(tex))return masks.get(tex);
   var img=tex.image,c=document.createElement('canvas');c.width=img.width;c.height=img.height;
   var x=c.getContext('2d');x.drawImage(img,0,0);var d=x.getImageData(0,0,c.width,c.height);
   for(var q=0;q<d.data.length;q+=4){var al=d.data[q+3];d.data[q]=d.data[q+1]=d.data[q+2]=al;d.data[q+3]=255;}
   x.putImageData(d,0,0);var t=new T.CanvasTexture(c);t.flipY=tex.flipY;masks.set(tex,t);return t;
  }
  function swapAll(make){
   var list=[];
   scene.traverse(function(o){
    if(!o.isMesh||!o.visible)return;
    var orig=o.material,arr=Array.isArray(orig)?orig:[orig];
    var rep=arr.map(function(m){var r=make(m,o);if(r&&!r.clippingPlanes)r.clippingPlanes=m?.clippingPlanes||clip;return r;});
    list.push([o,orig,rep]);o.material=Array.isArray(orig)?rep:rep[0];
   });
   swapped=list;
   return function(){list.forEach(function(e){e[0].material=e[1];e[2].forEach(function(m){m&&m.dispose&&m.dispose();});});swapped=[];};
  }
  function pass(clear,make){
   var restore=swapAll(make);
   try{return cad3dStudioReadPass(w,h,clear,function(){renderer.render(scene,camera);});}finally{restore();}
  }
  var anyCut=false;
  /* PASS 1 · material ids (exact colours, no tone mapping in render targets) */
  var idPix=pass(0x000000,function(m,o){
   var cut=isCut(m,o),c=m?.color?m.color.clone().convertLinearToSRGB():new T.Color(1,1,1);
   var glass=!cut&&(!!o.userData?.cadGlass||!!(m&&m.transparent&&m.opacity<.65)),ground=o===sunGround;
   var rgb=cut?[150,150,150]:[Math.round(c.r*255),Math.round(c.g*255),Math.round(c.b*255)];
   var key=cut?'cut:'+m.map.uuid:rgb.join(',')+(glass?'g':'')+(ground?'s':'');
   var idv=matKeys.get(key);
   if(!idv){idv=Math.min(65000,mats.length);if(mats.length<=65000){mats.push({rgb:rgb,glass:glass,ground:ground,cutout:cut,name:m?.name||''});matKeys.set(key,idv);}}
   if(cut)anyCut=true;
   var basic=new T.MeshBasicMaterial({side:cut?T.DoubleSide:(m?.side??T.FrontSide)});
   if(cut){basic.alphaMap=maskOf(m.map);basic.alphaTest=.5;}
   basic.color.setRGB((idv&255)/255,((idv>>8)&255)/255,0,T.LinearSRGBColorSpace);basic.toneMapped=false;
   return basic;
  });
  for(var i=0;i<n;i++)gb.id[i]=idPix[i*4]|(idPix[i*4+1]<<8);
  /* PASS 2 · view normals -> world normals */
  var camPos=new T.Vector3().setFromMatrixPosition(camera.matrixWorld);
  var nPix=pass(0x8080ff,function(m,o){
   if(!isCut(m,o))return new T.MeshNormalMaterial({side:T.DoubleSide});
   var nw=new T.Vector3(0,-1,0).transformDirection(o.matrixWorld),op=new T.Vector3().setFromMatrixPosition(o.matrixWorld);
   if(nw.dot(camPos.clone().sub(op))<0)nw.negate();
   if(camera.isOrthographicCamera){var cd=new T.Vector3();camera.getWorldDirection(cd);if(nw.dot(cd)>0)nw.negate();}
   var nv=nw.clone().transformDirection(camera.matrixWorldInverse);
   var mb=new T.MeshBasicMaterial({side:T.DoubleSide,alphaMap:maskOf(m.map),alphaTest:.5});
   mb.color.setRGB(nv.x*.5+.5,nv.y*.5+.5,nv.z*.5+.5,T.LinearSRGBColorSpace);mb.toneMapped=false;return mb;
  });
  var e=camera.matrixWorld.elements;
  var R=[e[0],e[1],e[2]],U=[e[4],e[5],e[6]],B=[e[8],e[9],e[10]];
  [R,U,B].forEach(function(v){var l=Math.hypot(v[0],v[1],v[2])||1;v[0]/=l;v[1]/=l;v[2]/=l;});
  for(i=0;i<n;i++){
   if(!gb.id[i])continue;
   var vx=nPix[i*4]/127.5-1,vy=nPix[i*4+1]/127.5-1,vz=nPix[i*4+2]/127.5-1;
   var wx=R[0]*vx+U[0]*vy+B[0]*vz,wy=R[1]*vx+U[1]*vy+B[1]*vz,wz=R[2]*vx+U[2]*vy+B[2]*vz,l=Math.hypot(wx,wy,wz)||1;
   gb.normal[i*3]=Math.round(wx/l*127);gb.normal[i*3+1]=Math.round(wy/l*127);gb.normal[i*3+2]=Math.round(wz/l*127);
  }
  /* PASS 3 · packed depth -> linear view depth */
  var dPix=pass(0xffffff,function(m,o){
   var cut=isCut(m,o);
   return new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide,map:cut?m.map:null,alphaTest:cut?.5:0});
  });
  var near=camera.near,far=camera.far,f0=255/256;
  for(i=0;i<n;i++){
   if(!gb.id[i]){gb.depth[i]=far;continue;}
   var k=i*4,d=f0*(dPix[k]/255/16777216+dPix[k+1]/255/65536+dPix[k+2]/255/256+dPix[k+3]/255);
   gb.depth[i]=camera.isOrthographicCamera?near+d*(far-near):near*far/Math.max(1e-9,far-d*(far-near));
  }
  /* PASS 4/5 · neutral Lambert light, with and without cast shadows (cut-outs cast theirs) */
  var casting=sunLight?sunLight.castShadow:false;
  function lightPass(shadows){
   if(sunLight)sunLight.castShadow=shadows&&casting;
   renderer.shadowMap.needsUpdate=true;if(sunLight)sunLight.shadow.needsUpdate=true;
   var px=pass(0x000000,function(m,o){
    var cut=isCut(m,o),lm=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide});
    if(cut){lm.alphaMap=maskOf(m.map);lm.alphaTest=.5;}
    return lm;
   }),out=new Uint8Array(n);
   for(var j=0;j<n;j++){
    var lin=(.2126*px[j*4]+.7152*px[j*4+1]+.0722*px[j*4+2])/255;
    out[j]=Math.min(255,Math.round(Math.pow(Math.max(0,lin),1/2.2)*255));
   }
   return out;
  }
  try{gb.light=lightPass(true);gb.lightFree=lightPass(false);}
  finally{if(sunLight)sunLight.castShadow=casting;}
  /* PASS 6 · the cut-out drawings themselves (people, trees) */
  if(anyCut){
   var cPix=pass(0x000000,function(m,o){
    if(!isCut(m,o)){var k0=new T.MeshBasicMaterial({color:0x000000,side:m?.side??T.FrontSide});k0.toneMapped=false;return k0;}
    var mb=new T.MeshBasicMaterial({map:m.map,alphaTest:.5,side:T.DoubleSide});mb.toneMapped=false;return mb;
   });
   gb.cut=new Uint8Array(n*3);
   for(i=0;i<n;i++)for(var ch=0;ch<3;ch++)gb.cut[i*3+ch]=Math.round(Math.pow(cPix[i*4+ch]/255,1/2.2)*255);
  }
  masks.forEach(function(t){t.dispose();});
  /* camera for world reconstruction inside the art engine */
  var cam={pos:[e[12],e[13],e[14]],right:R,up:U,back:B,ortho:!!camera.isOrthographicCamera};
  if(camera.isOrthographicCamera){
   var z=camera.zoom||1;cam.halfW=(camera.right-camera.left)/2/z;cam.halfH=(camera.top-camera.bottom)/2/z;
   cam.offX=(camera.right+camera.left)/2/z;cam.offY=(camera.top+camera.bottom)/2/z;
  }else{
   cam.tanY=Math.tan(camera.fov*Math.PI/360)/(camera.zoom||1);cam.tanX=cam.tanY*camera.aspect;
  }
  gb.camera=cam;
  var pre=engine.prepare(gb);
  gb.segments=cad3dStudioSegments(gb,pre,w,h);
 }catch(err){
  swapped.forEach(function(s){s[0].material=s[1];});
  text('Estudio artístico: pases no disponibles ('+String(err?.message||err)+'). Se usa el motor clásico.');
  gb=null;
 }finally{
  scene.overrideMaterial=oldOverride;scene.background=oldBackground;scene.fog=oldFog;
  for(var hdx=hidden.length-1;hdx>=0;hdx--)hidden[hdx].visible=true;
  if(sunChanged){sunSettings.enabled=oldSun.enabled;sunSettings.onFaces=oldSun.onFaces;sunSettings.onGround=oldSun.onGround;applySunSettings();}
  renderer.shadowMap.needsUpdate=true;
 }
 return gb;
}
/* Visible model edges as resolution-free strokes. Hidden-line removal uses
   the captured depth buffer, and every stroke needs pixel evidence of a real
   silhouette, crease or material change, so coplanar joints stay invisible. */
function cad3dStudioSegments(gb,pre,w,h){
 var segs=[],seen=new Set(),budget=1500000,maxSegs=40000;
 var view=camera.matrixWorldInverse,proj=camera.projectionMatrix,near=camera.near;
 var va=new T.Vector3(),vb=new T.Vector3(),vs=new T.Vector3(),pp=new T.Vector3();
 var zr=Math.max(1e-6,pre.zmax-pre.zmin);
 function toPixel(v,out){pp.copy(v).applyMatrix4(proj);out[0]=(pp.x+1)*w/2;out[1]=(1-pp.y)*h/2;return out;}
 function zOf(v){return camera.isOrthographicCamera?-v.z:-v.z;}
 function evidence(px,py,profileOnly){
  var hit=0;
  for(var oy=-2;oy<=2;oy++)for(var ox=-2;ox<=2;ox++){
   var x=px+ox,y=py+oy;if(x<0||y<0||x>=w||y>=h)continue;
   var kd=pre.kind[y*w+x];if(kd===3||kd===4)return 2;if(kd&&!profileOnly)hit=1;
  }
  return hit;
 }
 var meshes=[];
 modelRoot.traverse(function(o){
  if(o.isMesh&&o.visible&&o.geometry&&!o.userData?.cadSketch&&!o.userData?.cadGlass&&!o.userData?.cadCutout&&!o.userData?.cadSelectionHelper&&!o.userData?.cadDraftGuide)meshes.push(o);
 });
 var A=[0,0],Bp=[0,0],S=[0,0];
 for(var m=0;m<meshes.length&&segs.length<maxSegs&&budget>0;m++){
  var mesh=meshes[m],geo=mesh.geometry,edges=cad3dStudioEdgeCache.get(geo);
  if(!edges){try{edges=new T.EdgesGeometry(geo,24);cad3dStudioEdgeCache.set(geo,edges);}catch(_e){continue;}}
  var attr=edges.getAttribute('position');if(!attr)continue;
  var mv=new T.Matrix4().multiplyMatrices(view,mesh.matrixWorld);
  for(var i=0;i+1<attr.count&&segs.length<maxSegs&&budget>0;i+=2){
   va.fromBufferAttribute(attr,i).applyMatrix4(mv);vb.fromBufferAttribute(attr,i+1).applyMatrix4(mv);
   var za=zOf(va),zb=zOf(vb),lim=near*1.02;
   if(za<lim&&zb<lim)continue;
   if(za<lim||zb<lim){
    var t=(lim-za)/(zb-za);vs.copy(va).lerp(vb,t);
    if(za<lim)va.copy(vs);else vb.copy(vs);
   }
   toPixel(va,A);toPixel(vb,Bp);
   var len=Math.hypot(Bp[0]-A[0],Bp[1]-A[1]);
   if(!(len>=2)||len>8*Math.max(w,h))continue;
   if(Math.max(A[0],Bp[0])<0||Math.min(A[0],Bp[0])>w||Math.max(A[1],Bp[1])<0||Math.min(A[1],Bp[1])>h)continue;
   var key=[Math.round(A[0]/2),Math.round(A[1]/2),Math.round(Bp[0]/2),Math.round(Bp[1]/2)];
   var k1=key.join(','),k2=[key[2],key[3],key[0],key[1]].join(',');
   if(seen.has(k1)||seen.has(k2))continue;seen.add(k1);
   var samples=Math.max(3,Math.min(160,Math.ceil(len/3)));budget-=samples;
   var vis=new Uint8Array(samples),prof=0,visCount=0,zsum=0,depthVis=0;
   for(var s=0;s<samples;s++){
    var tt=(s+.5)/samples;vs.copy(va).lerp(vb,tt);
    var z=zOf(vs);toPixel(vs,S);
    var px=Math.floor(S[0]),py=Math.floor(S[1]);
    if(px<0||py<0||px>=w||py>=h)continue;
    var minD=Infinity;
    for(var oy=-1;oy<=1;oy++)for(var ox=-1;ox<=1;ox++){
     var x=px+ox,y=py+oy;if(x<0||y<0||x>=w||y>=h)continue;
     var q=y*w+x;if(gb.id[q]&&gb.depth[q]<minD)minD=gb.depth[q];
    }
    if(!(z<=minD*1.008+near*.5))continue;
    depthVis++;
    var ev=evidence(px,py,false);if(!ev)continue;
    vis[s]=1;visCount++;if(ev===2)prof++;zsum+=z;
   }
   if(!visCount||visCount<depthVis*.55)continue;
   for(s=1;s<samples-1;s++)if(!vis[s]&&vis[s-1]&&vis[s+1])vis[s]=1;
   var runs=[];
   for(var a0=0;a0<samples;){
    if(!vis[a0]){a0++;continue;}
    var a1=a0+1;while(a1<samples&&vis[a1])a1++;
    if((a1-a0)/samples*len>=3)runs.push([a0===0?0:a0/samples,a1===samples?1:a1/samples]);
    a0=a1;
   }
   if(!runs.length)continue;
   segs.push({a:[A[0]/w,A[1]/h],b:[Bp[0]/w,Bp[1]/h],runs:runs,profile:prof>=visCount*.4?1:0,
    d:Math.max(0,Math.min(1,(zsum/visCount-pre.zmin)/zr))});
  }
 }
 return segs;
}
function cad3dStudioOptions(panel){
 var v=function(k){return panel.querySelector('[data-sketch-setting="'+k+'"]');};
 var val=function(k){return v(k)?.value;},chk=function(k){return !!v(k)?.checked;};
 return {style:val('studioStyle')||'estudio',ink:val('studioInk'),paper:val('studioPaper'),accent:val('studioAccent'),
  sky:val('studioSky'),color:Number(val('studioColor')),density:Number(val('studioDensity')),
  shadow:Number(val('studioShadow')),grain:Number(val('studioGrain')),lineWeight:Number(val('studioLineWeight')),
  extension:Number(val('studioExtension')),jitter:Number(val('studioJitter')),depthCue:Number(val('studioDepthCue')),warp:Number(val('studioWarp')),dirt:Number(val('studioDirt')),
  vectorLines:chk('studioVector'),border:chk('studioBorder'),accentMode:chk('studioAccentAuto')?'auto':'none'};
}
function cad3dStudioApplyDefaults(panel,style){
 var engine=cad3dStudioEngine();if(!engine)return;
 var d=engine.DEFAULTS[style]||engine.DEFAULTS.estudio;
 var set=function(k,v){var el=panel.querySelector('[data-sketch-setting="'+k+'"]');if(!el)return;if(el.type==='checkbox')el.checked=!!v;else el.value=String(v);};
 set('engine','studio');set('studioStyle',style);set('studioInk',d.ink);set('studioPaper',d.paper);
 set('studioAccent',d.accent);set('studioSky',d.sky);set('studioColor',d.color);set('studioDensity',d.density);
 set('studioShadow',d.shadow);set('studioGrain',d.grain);set('studioLineWeight',1);
 set('studioExtension',d.line.extension);set('studioJitter',d.line.jitter);set('studioDepthCue',Math.round(d.line.depthCue*100));
 set('studioBorder',style==='riso');set('studioWarp',d.warp||0);set('studioDirt',d.dirt||0);
 cad3dStudioSyncPanel(panel);
}
function cad3dStudioSyncPanel(panel){
 var studio=cad3dStudioActive(panel);
 panel.dataset.engine=studio?'studio':'classic';
 var finish=panel.querySelector('.cad3dSketchCompare>div:last-child strong');
 if(finish)finish.textContent=studio?'Render artístico · pases geométricos':'Croquis · pasadas NPR';
}
function cad3dStudioProcess(panel,source,exportMode,outputCanvas){
 var engine=cad3dStudioEngine(),full=cad3dStudioGBuffer;
 if(!engine||!full)return false;
 var f=exportMode?1:Math.min(1,680/full.w,440/full.h);
 var W=Math.max(1,Math.round(full.w*f)),H=Math.max(1,Math.round(full.h*f));
 var gb=full;
 if(W!==full.w||H!==full.h){
  if(!cad3dStudioPreview||cad3dStudioPreview.src!==full||cad3dStudioPreview.gb.w!==W||cad3dStudioPreview.gb.h!==H)
   cad3dStudioPreview={src:full,gb:engine.resample(full,W,H)};
  gb=cad3dStudioPreview.gb;
 }
 var out=outputCanvas||panel.querySelector('.cad3dSketchCapturePreview');
 out.width=W;out.height=H;
 var ctx=out.getContext('2d',{willReadFrequently:true});if(!ctx)return false;
 engine.render(ctx,gb,cad3dStudioOptions(panel));
 return true;
}
function cad3dSketchStyleData(panel){
 var o={style:panel.querySelector('.cad3dSketchCaptureStyle').value,strength:panel.querySelector('.cad3dSketchCaptureStrength').value};
 panel.querySelectorAll('[data-sketch-setting]').forEach(function(el){o[el.dataset.sketchSetting]=el.type==='checkbox'?el.checked:el.value;});
 return o;
}
function cad3dSketchSetStyle(panel,o){
 if(!o)return;
 if(o.style)panel.querySelector('.cad3dSketchCaptureStyle').value=o.style;
 if(o.strength!=null)panel.querySelector('.cad3dSketchCaptureStrength').value=o.strength;
 panel.querySelectorAll('[data-sketch-setting]').forEach(function(el){
  var v=o[el.dataset.sketchSetting];if(v==null)return;
  if(el.type==='checkbox')el.checked=!!v;else el.value=String(v);
 });
 cad3dStudioSyncPanel(panel);
 if(cad3dStudioActive(panel)&&!cad3dStudioGBuffer)return cad3dSketchCapture();
 cad3dSketchProcess();
}
cad3dRenderPanelCSS+='\n#cad3dLab .cad3dExamplePicker{display:none;flex-direction:column;gap:6px;width:100%}#cad3dLab .cad3dExampleMode .cad3dExamplePicker{display:flex}#cad3dLab .cad3dExampleList{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}#cad3dLab .cad3dExampleItem{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:2px;padding:3px;border:1px solid #4d6676;border-radius:6px;background:#141c24;color:#dfe8ef;font-size:11px;cursor:pointer}#cad3dLab .cad3dExampleItem img{width:96px;height:64px;object-fit:cover;border-radius:4px;display:block}#cad3dLab .cad3dExampleItem[aria-pressed=true]{border-color:#d3b47a;box-shadow:0 0 0 2px #d3b47a66}#cad3dLab .cad3dExampleUpload{align-self:flex-start;cursor:pointer}#cad3dLab [data-example-note]{opacity:.75}\n';
cad3dRenderPanelCSS+='\n#cad3dLab .cad3dDirectMode .cad3dSketchCaptureControls,#cad3dLab .cad3dDirectMode .cad3dStudioControls,#cad3dLab .cad3dDirectMode [data-sketch-save-preset],#cad3dLab .cad3dDirectMode [data-sketch-load-preset]{display:none!important}\n';
function cad3dSketchRenderMarkup(){return "<section class=\"cad3dSketchCapturePanel\" hidden role=\"dialog\" aria-label=\"Render arquitectónico Croquis\">\n <div class=\"cad3dSketchCaptureHead\"><strong>RENDER ARTÍSTICO · ESTUDIO DE CROQUIS</strong><button type=\"button\" class=\"cad3dSketchClose\" aria-label=\"Cerrar render\">×</button></div>\n <div class=\"cad3dSketchCaptureControls\">\n  <label>Estilo artístico<select data-sketch-preset aria-label=\"Estilo de render de croquis\">\n   <optgroup label=\"Estudio artístico · geometría real\"><option value=\"studio:estudio\" selected>Croquis de estudio · grafito (tipo SketchUp)</option><option value=\"studio:acuarela\">Acuarela de arquitecto</option><option value=\"studio:plumilla\">Plumilla densa · tinta</option><option value=\"studio:grabado\">Grabado a dos tintas</option><option value=\"studio:bicromia\">Bicromía de trama</option><option value=\"studio:aguada\">Aguada de tinta · ilustración 60</option><option value=\"studio:lineaclara\">Línea clara color</option><option value=\"studio:riso\">Póster risográfico</option><option value=\"studio:sucio\">Acuarela sucia · capas y deformación</option></optgroup>\n   <optgroup label=\"Croquis clásico · procesado de imagen\">\n   <option value=\"technical\">Técnico limpio</option><option value=\"ink\">Tinta arquitectónica</option>\n   <option value=\"pencil\">Lápiz y grafito</option><option value=\"charcoal\">Carboncillo</option>\n   <option value=\"engraving\">Grabado a plumilla</option><option value=\"watercolor\">Acuarela arquitectónica</option>\n   <option value=\"pastel\">Pastel sobre papel</option><option value=\"marker\">Marcadores</option>\n   <option value=\"wash\">Lavado ilustrado</option><option value=\"custom\">Personalizado</option>\n  </optgroup></select></label>\n  <label>Motor de acabado<select class=\"cad3dSketchCaptureStyle\" aria-label=\"Acabado de croquis\">\n   <option value=\"ink\">Tinta</option><option value=\"pencil\">Grafito</option>\n   <option value=\"charcoal\">Carboncillo</option><option value=\"engraving\">Grabado</option>\n   <option value=\"watercolor\" selected>Acuarela</option><option value=\"pastel\">Pastel</option>\n   <option value=\"marker\">Marcador</option><option value=\"wash\">Lavado</option>\n  </select></label>\n  <label>Base cromática<select data-sketch-setting=\"baseStyle\">\n   <option value=\"realistic\" selected>Materiales originales del 3D</option>\n   <option value=\"current\">Colores de la vista actual</option>\n  </select></label>\n  <label>Resolución WebGL<select data-sketch-setting=\"resolution\">\n   <option value=\"1\">Original</option><option value=\"1.5\" selected>Alta · 1,5×</option>\n   <option value=\"2\">Máxima · 2×</option></select></label>\n  <label>Fuerza del trazo<input class=\"cad3dSketchCaptureStrength\" type=\"range\" min=\"0\" max=\"100\" value=\"68\"></label>\n  <label>Papel<select data-sketch-setting=\"paper\">\n   <option value=\"white\">Blanco</option><option value=\"cream\">Crema</option>\n   <option value=\"watercolor\" selected>Algodón acuarela</option></select></label>\n  <label>Contorno<input type=\"range\" data-sketch-setting=\"profile\" min=\".4\" max=\"3.2\" step=\".1\" value=\"1.2\"></label>\n  <label>Trazo irregular<input type=\"range\" data-sketch-setting=\"jitter\" min=\"0\" max=\"3\" step=\".1\" value=\".55\"></label>\n  <label>Curvatura<input type=\"range\" data-sketch-setting=\"bowing\" min=\"0\" max=\"2\" step=\".1\" value=\".2\"></label>\n  <label>Detalle<input type=\"range\" data-sketch-setting=\"detail\" min=\"0\" max=\"100\" value=\"65\"></label>\n  <label>Grosor de tinta<input type=\"range\" data-sketch-setting=\"weight\" min=\"1\" max=\"6\" value=\"2\"></label>\n  <label>Sombras<input type=\"range\" data-sketch-setting=\"shadow\" min=\"0\" max=\"100\" value=\"55\"></label>\n  <label>Grano del papel<input type=\"range\" data-sketch-setting=\"grain\" min=\"0\" max=\"100\" value=\"58\"></label>\n  <label>Pinceladas<input type=\"range\" data-sketch-setting=\"brush\" min=\"0\" max=\"100\" value=\"50\"></label>\n  <label>Pigmento / agua<input type=\"range\" data-sketch-setting=\"pigment\" min=\"0\" max=\"100\" value=\"78\"></label>\n  <label>Acabado<input type=\"range\" data-sketch-setting=\"finish\" min=\"0\" max=\"100\" value=\"65\"></label>\n  <label>Color del trazo<input type=\"color\" data-sketch-setting=\"edgeColor\" value=\"#303843\"></label>\n  <label>Cielo<input type=\"color\" data-sketch-setting=\"skyColor\" value=\"#b9dbf2\"></label>\n  <label>Suelo<input type=\"color\" data-sketch-setting=\"groundColor\" value=\"#ddd6c8\"></label>\n  <label>Muros<input type=\"color\" data-sketch-setting=\"wallColor\" value=\"#e8d7b9\"></label>\n  <label>Muros coloreados<select data-sketch-setting=\"wallMode\"><option value=\"original\" selected>Material original</option><option value=\"tint\">Veladura suave</option></select></label>\n  <label class=\"cad3dSketchCheck\"><input type=\"checkbox\" data-sketch-setting=\"passes\" checked> Pasadas artísticas</label>\n  <label class=\"cad3dSketchCheck\"><input type=\"checkbox\" data-sketch-setting=\"geometry\" checked> Aristas visibles del 3D</label>\n  <label class=\"cad3dSketchCheck\"><input type=\"checkbox\" data-sketch-setting=\"multiStroke\"> Doble trazo</label>\n  <label class=\"cad3dSketchCheck\"><input type=\"checkbox\" data-sketch-setting=\"sky\" checked> Cielo pintado</label>\n  <label class=\"cad3dSketchCheck\"><input type=\"checkbox\" data-sketch-setting=\"ground\" checked> Suelo pintado</label>\n  <input type=\"hidden\" data-sketch-setting=\"extension\" value=\"0\"><input type=\"hidden\" data-sketch-setting=\"endpoints\" value=\"0\">\n </div>\n <div class=\"cad3dStudioControls\" aria-label=\"Ajustes del estudio artístico\">\n  <input type=\"hidden\" data-sketch-setting=\"engine\" value=\"studio\"><input type=\"hidden\" data-sketch-setting=\"studioStyle\" value=\"estudio\">\n  <label>Tinta / grafito<input type=\"color\" data-sketch-setting=\"studioInk\" value=\"#33363a\"></label><label>Papel<input type=\"color\" data-sketch-setting=\"studioPaper\" value=\"#f5f0e3\"></label><label>Segunda tinta / acento<input type=\"color\" data-sketch-setting=\"studioAccent\" value=\"#c8643a\"></label><label>Cielo<input type=\"color\" data-sketch-setting=\"studioSky\" value=\"#b8cdd9\"></label>\n  <label>Color de materiales<input type=\"range\" data-sketch-setting=\"studioColor\" min=\"0\" max=\"100\" step=\"1\" value=\"38\"></label><label>Densidad de trama<input type=\"range\" data-sketch-setting=\"studioDensity\" min=\"0\" max=\"100\" step=\"1\" value=\"55\"></label><label>Sombras proyectadas<input type=\"range\" data-sketch-setting=\"studioShadow\" min=\"0\" max=\"100\" step=\"1\" value=\"70\"></label><label>Grano del papel<input type=\"range\" data-sketch-setting=\"studioGrain\" min=\"0\" max=\"100\" step=\"1\" value=\"55\"></label>\n  <label>Grosor de línea<input type=\"range\" data-sketch-setting=\"studioLineWeight\" min=\".4\" max=\"2.6\" step=\".05\" value=\"1\"></label><label>Prolongación de aristas<input type=\"range\" data-sketch-setting=\"studioExtension\" min=\"0\" max=\"20\" step=\".5\" value=\"7\"></label><label>Vibrado del trazo<input type=\"range\" data-sketch-setting=\"studioJitter\" min=\"0\" max=\"3\" step=\".05\" value=\".85\"></label><label>Profundidad atmosférica<input type=\"range\" data-sketch-setting=\"studioDepthCue\" min=\"0\" max=\"100\" step=\"1\" value=\"45\"></label><label>Deformación de la imagen<input type=\"range\" data-sketch-setting=\"studioWarp\" min=\"0\" max=\"100\" step=\"1\" value=\"0\"></label><label>Suciedad · manchas y frotado<input type=\"range\" data-sketch-setting=\"studioDirt\" min=\"0\" max=\"100\" step=\"1\" value=\"0\"></label>\n  <label class=\"cad3dSketchCheck\"><input type=\"checkbox\" data-sketch-setting=\"studioVector\" checked> Aristas a mano alzada</label><label class=\"cad3dSketchCheck\"><input type=\"checkbox\" data-sketch-setting=\"studioSun\" checked> Sol artístico (sombras)</label><label class=\"cad3dSketchCheck\"><input type=\"checkbox\" data-sketch-setting=\"studioAccentAuto\" checked> Acento en material de color</label><label class=\"cad3dSketchCheck\"><input type=\"checkbox\" data-sketch-setting=\"studioBorder\"> Margen de lámina</label>\n </div>\n <div class=\"cad3dSketchCaptureActions\">\n  <label class=\"cad3dSketchOutputLabel\">Salida\n    <select class=\"cad3dSketchOutputFormat\" aria-label=\"Formato para exportar el croquis\">\n      <option value=\"png\" selected>PNG</option><option value=\"jpg\">JPG</option><option value=\"pdf\">PDF</option>\n    </select>\n  </label>\n  <button type=\"button\" class=\"btn cad3dSketchRecapture\">Actualizar desde cámara</button>\n  <button type=\"button\" class=\"btn\" data-sketch-save-preset>Guardar ajustes</button>\n  <button type=\"button\" class=\"btn\" data-sketch-load-preset>Cargar ajustes</button>\n  <label>Motor de render<select data-sketch-direct-mode><option value=\"legacy\" selected>Croquis tipo SketchUp · geometría 3D</option><option value=\"presentation\">Presentación · materiales y luz de estudio</option><option value=\"presentation-daylight\">Luz diurna · presentación</option><option value=\"presentation-overcast\">Cielo cubierto · presentación</option><option value=\"presentation-warm\">Luz cálida · presentación</option><option value=\"presentation-blue\">Hora azul · presentación</option><option value=\"presentation-interior\">Interior cálido · presentación</option><optgroup label=\"Retoque IA anterior\"><option value=\"0\">Grafito IA</option><option value=\"1\">Acuarela IA</option><option value=\"2\">Tinta IA</option><option value=\"3\">Color IA</option></optgroup></select></label>\n  <button type=\"button\" class=\"btn cad3dSketchDownload\">Exportar croquis PNG</button>\n </div>\n <div class=\"cad3dSketchCompare\">\n  <div><strong>Vista 3D · origen</strong><canvas class=\"cad3dSketchCaptureOriginal\" aria-label=\"Captura original 3D\"></canvas></div>\n  <div><strong>Croquis · pasadas NPR</strong><canvas class=\"cad3dSketchCapturePreview\" aria-label=\"Vista previa del croquis\"></canvas></div>\n </div>\n <small>Render local en tu navegador: profundidad, normales, materiales, luz y sombras reales del modelo, más trazo, trama, pigmento y papel. No modifica objetos, capas ni herramientas CAD.</small>\n</section>";}
function cad3dInitSketchCapture(){
 var panel=root.querySelector('.cad3dSketchCapturePanel');
 if(!panel)return;
 root.appendChild(panel);
 var handle=panel.querySelector('.cad3dSketchCaptureHead'),drag=null;
 /* The render panel styles are added after the main stylesheet was created. */
 if(!document.getElementById('cad3dRenderPanelCSS')){var rcss=document.createElement('style');rcss.id='cad3dRenderPanelCSS';rcss.textContent=cad3dRenderPanelCSS;document.head.appendChild(rcss);}
 if(cad3dStudioEngine())cad3dStudioApplyDefaults(panel,'estudio');
 else{var eng0=panel.querySelector('[data-sketch-setting="engine"]');if(eng0)eng0.value='classic';var pr0=panel.querySelector('[data-sketch-preset]');if(pr0)pr0.value='watercolor';}
 cad3dStudioSyncPanel(panel);
 root.querySelector('.cad3dRenderSketchLaunch').addEventListener('click',function(){
  panel.hidden=false;cad3dBringPaletteFront(panel);
  cad3dSketchCapture();
 });
 panel.querySelector('.cad3dSketchClose').addEventListener('click',function(){panel.hidden=true;});
 panel.querySelector('.cad3dSketchRecapture').addEventListener('click',cad3dSketchCapture);
 panel.querySelector('.cad3dSketchCaptureStyle').addEventListener('change',cad3dSketchRequestRedraw);
 panel.querySelector('.cad3dSketchCaptureStrength').addEventListener('input',cad3dSketchRequestRedraw);
 var preset=panel.querySelector('[data-sketch-preset]');
 preset.addEventListener('change',function(){
  var styles={
   technical:{style:'ink',profile:'1',extension:'0',endpoints:'0',jitter:'0',bowing:'0',multiStroke:false,
    paper:'white',passes:true,geometry:false,shadow:'20',grain:'12',detail:'82',brush:'6',pigment:'0',finish:'35'},
   ink:{style:'ink',profile:'1.4',extension:'0',endpoints:'0',jitter:'0.55',bowing:'0.25',multiStroke:true,
    paper:'cream',passes:true,geometry:true,shadow:'48',grain:'28',detail:'70',brush:'40',pigment:'23',finish:'75'},
   watercolor:{style:'watercolor',profile:'1',extension:'0',endpoints:'0',jitter:'0.55',bowing:'0.22',multiStroke:false,
    paper:'watercolor',passes:true,geometry:true,shadow:'54',grain:'76',detail:'42',brush:'47',pigment:'85',finish:'65'},
   pencil:{style:'pencil',profile:'1.1',extension:'0',endpoints:'0',jitter:'0.85',bowing:'0.45',multiStroke:true,
    paper:'cream',passes:true,geometry:true,shadow:'60',grain:'67',detail:'82',brush:'91',pigment:'8',finish:'70'},
   charcoal:{style:'charcoal',profile:'1.6',extension:'0',endpoints:'0',jitter:'1.15',bowing:'0.65',multiStroke:true,
    paper:'cream',passes:true,geometry:true,shadow:'82',grain:'88',detail:'56',brush:'93',pigment:'8',finish:'76'},
   engraving:{style:'engraving',profile:'0.8',extension:'0',endpoints:'0',jitter:'0.15',bowing:'0.10',multiStroke:false,
    paper:'cream',passes:true,geometry:true,shadow:'86',grain:'30',detail:'94',brush:'5',pigment:'0',finish:'84'},
   pastel:{style:'pastel',profile:'1',extension:'0',endpoints:'0',jitter:'0.48',bowing:'0.32',multiStroke:false,
    paper:'watercolor',passes:true,geometry:true,shadow:'34',grain:'83',detail:'42',brush:'66',pigment:'46',finish:'66'},
   marker:{style:'marker',profile:'1.2',extension:'0',endpoints:'0',jitter:'0.35',bowing:'0.18',multiStroke:false,
    paper:'white',passes:true,geometry:true,shadow:'35',grain:'18',detail:'53',brush:'78',pigment:'20',finish:'67'},
   wash:{style:'wash',profile:'1',extension:'0',endpoints:'0',jitter:'0.5',bowing:'0.3',multiStroke:true,
    paper:'watercolor',passes:true,geometry:true,shadow:'69',grain:'64',detail:'41',brush:'43',pigment:'79',finish:'73'}
  };
  if(this.value.indexOf('studio:')===0&&cad3dStudioEngine()){
   cad3dStudioApplyDefaults(panel,this.value.slice(7));
   if(!cad3dStudioGBuffer)cad3dSketchCapture();else cad3dSketchProcess();
   return;
  }
  var eng=panel.querySelector('[data-sketch-setting="engine"]');if(eng)eng.value='classic';
  cad3dStudioSyncPanel(panel);
  if(styles[this.value])cad3dSketchSetStyle(panel,styles[this.value]);
 });
 /* Local artistic rendering and optional on-device neural enhancement only. */
 panel.querySelector('[data-sketch-save-preset]').addEventListener('click',function(){
  try{localStorage.setItem('blackline-cad3d-sketch-user-style',JSON.stringify(cad3dSketchStyleData(panel)));text('Estilo de croquis guardado');}
  catch(err){text('Error guardando estilo: '+err.message);}
 });
 panel.querySelector('[data-sketch-load-preset]').addEventListener('click',function(){
  try{var saved=JSON.parse(localStorage.getItem('blackline-cad3d-sketch-user-style')||'null');
   if(!saved)return text('No hay estilo guardado');preset.value='custom';cad3dSketchSetStyle(panel,saved);
  }catch(err){text('Error cargando estilo: '+err.message);}
 });
 panel.querySelectorAll('[data-sketch-setting]').forEach(function(el){
  if(el.dataset.sketchSetting==='baseStyle'||el.dataset.sketchSetting==='resolution'||el.dataset.sketchSetting==='studioSun'){
   el.addEventListener('change',cad3dSketchCapture);return;
  }
  el.addEventListener('input',cad3dSketchRequestRedraw);
  el.addEventListener('change',cad3dSketchRequestRedraw);
 });
 var directSelect=panel.querySelector('[data-sketch-direct-mode]');
 cad3dExampleInit(panel);
 function directControls(){
  var on=cad3dDirectMode(panel)!==null||cad3dPresentationMode(panel);
  panel.classList.toggle('cad3dDirectMode',on);
  panel.classList.toggle('cad3dExampleMode',cad3dDirectMode(panel)==='ejemplo');
 }
 directControls();
 directSelect.addEventListener('change',function(){
  directControls();
  cad3dDirectCancel(panel);
  // Re-capture on all engine changes: never feed a previous presentation capture to the RGB model.
  cad3dSketchCapture();
 });
 panel.querySelector('.cad3dSketchClose').addEventListener('click',()=>cad3dDirectCancel(panel));
 directControls();
 panel.querySelector('.cad3dSketchDownload').addEventListener('click',function(){
  if(!cad3dSketchSource)return text('Primero renderizá un croquis');
  var out=document.createElement('canvas'),fmt=panel.querySelector('.cad3dSketchOutputFormat')?.value||'png';
  if(cad3dSketchProcess(true,out)===false)return text('Esperá a que termine el render IA o elegí Croquis clásico');
  var filename='cad2d3d-'+(cad3dPresentationMode(panel)?'presentacion':'croquis')+'-'+(activeView||'3d')+'.'+fmt;
  function saveBlob(blob){
   if(!blob)return text('No se pudo generar el archivo de croquis');
   var url=URL.createObjectURL(blob),link=document.createElement('a');
   link.href=url;link.download=filename;
   document.body.appendChild(link);link.click();link.remove();
   setTimeout(function(){URL.revokeObjectURL(url)},1500);
  }
  try{
   if(fmt==='pdf')saveBlob(cad3dPDFfromJPEG(out.toDataURL('image/jpeg',.94),out.width,out.height,150));
   else out.toBlob(saveBlob,fmt==='jpg'?'image/jpeg':'image/png',.95);
  }catch(err){text('Error exportando croquis: '+String(err?.message||err));}
 });
 handle.addEventListener('pointerdown',function(e){
  if(e.button!==0||e.target.closest('button'))return;
  e.preventDefault();var r=panel.getBoundingClientRect();
  drag={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top};
  handle.setPointerCapture(e.pointerId);cad3dBringPaletteFront(panel);
 });
 handle.addEventListener('pointermove',function(e){
  if(!drag||e.pointerId!==drag.id)return;
  var r=root.getBoundingClientRect();
  panel.style.left=clamp(e.clientX-r.left-drag.dx,8,Math.max(8,root.clientWidth-panel.offsetWidth-8))+'px';
  panel.style.top=clamp(e.clientY-r.top-drag.dy,8,Math.max(8,root.clientHeight-panel.offsetHeight-8))+'px';
 });
 function end(e){
  if(!drag||e.pointerId!==drag.id)return;
  var id=drag.id;drag=null;
  try{if(handle.hasPointerCapture(id))handle.releasePointerCapture(id)}catch(_e){}
 }
 handle.addEventListener('pointerup',end);
 handle.addEventListener('pointercancel',end);
 handle.addEventListener('lostpointercapture',end);
}
function build(){
 if(root)return;
 root=document.createElement('section');root.id='cad3dLab';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Blackline CAD 3D');
 root.innerHTML='<div class="head"><button type="button" class="btn" data-cad3d-file-menu aria-haspopup="menu" aria-expanded="false" title="Blackline CAD · File menu" aria-label="Blackline CAD3D File menu">'+ico('cube')+'</button><strong>BLACKLINE · CAD3D</strong><button type="button" class="btn" data-open-local title="Open… · Ctrl+O / Cmd+O · Abrir archivo local" aria-label="Open local file">'+ico('folder-open')+'</button><div class="stretch"></div>'+
 '<button type="button" class="btn" data-max title="Maximizar o restaurar ventana 3D">□</button>'+
 '<button type="button" class="btn" data-close title="Cerrar 3D">×</button></div>'+
 cad3dCommandRibbon()+cad3dBasicBars()+cad3dIndependentBars()+cad3dCompact3DBar()+
 '<div class="camera3DBar" role="toolbar" aria-label="Cámaras 3D"><button type="button" class="btn cad3dRenderSketchLaunch" title="Render IA desde la imagen de cámara" aria-label="Render artístico">'+ico('renderSketch')+'<span>Render artístico</span></button><strong>CÁMARAS · CAMERA</strong><button type="button" class="btn" data-camera-restore title="Corregir perspectiva y reducir distorsión óptica sin cambiar el modelo">Restaurar perspectiva</button><button type="button" class="btn" data-camera-create title="Guardar la cámara actual">＋ Crear cámara</button><select class="camera3DList" aria-label="Cámaras guardadas"><option value="">Seleccionar cámara…</option></select><button type="button" class="btn" data-camera-back title="Retroceder por el recorrido">◀ Atrás</button><button type="button" class="btn" data-camera-forward title="Avanzar por el recorrido">Adelante ▶</button></div>'+cad3dSketchRenderMarkup()+

 '<div class="cad3dModelTools" role="toolbar" aria-label="3D solid modeling" style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:7px 12px;border-bottom:1px solid #354552;background:#16232d">'+
 '<strong style="font-size:11px;margin-right:5px;color:#aabecb">3D MODEL</strong>'+
 '<label style="font-size:11px;color:#b9c9d3">Height (m) <input class="cad3dExtrudeHeight" type="number" min="-1000" max="1000" step="0.1" value="2.8" aria-label="Extrude height or signed face distance in meters" style="width:68px;padding:5px;background:#263641;color:white;border:1px solid #536876;border-radius:5px"></label>'+
 '<button type="button" class="btn" data-solid-command="extrude" title="Extrude · EXT + Enter" aria-label="Extrude">'+ico('extrude')+'<span>Extrude</span></button>'+
 '<button type="button" class="btn" data-solid-command="extrudeface" title="Extrude Face · empujar o tirar una cara" aria-label="Extrude Face">'+ico('extrudeface')+'<span>Extrude Face</span></button>'+
 '<button type="button" class="btn" data-solid-command="revolve" title="Revolve · perfil cerrado alrededor de un eje" aria-label="Revolve">'+ico('revolve')+'<span>Revolve</span></button>'+
 '<button type="button" class="btn" data-solid-command="loft" title="LOFT · perfiles convexos a distintas alturas" aria-label="Loft"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 17l9-3 9 3-9 4zM7 6l5-2 5 2-5 2zM3 17L7 6M21 17L17 6M12 21V8"/></svg><span>Loft</span></button>'+
 '<button type="button" class="btn" data-solid-command="sweep" title="SWEEP · perfil sobre trayectoria recta" aria-label="Sweep"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 14l5-4 5 4-5 4zM13 6l5-4 5 4-5 4zM3 14L13 6M13 14L23 6M8 18L18 10"/></svg><span>Sweep</span></button>'+
 '<button type="button" class="btn" data-solid-command="voidextrude" title="Void Extrude · vaciado a partir de un perfil" aria-label="Void Extrude">'+ico('voidextrude')+'<span>Void Extrude</span></button>'+
 '<button type="button" class="btn" data-solid-command="slice" title="Slice · corte real en dos sólidos" aria-label="Slice">'+ico('slice')+'<span>Slice</span></button>'+
 '<button type="button" class="btn" data-solid-command="union" title="Union of two unrotated box solids">'+ico('union')+'<span>Union</span></button>'+
 '<button type="button" class="btn" data-solid-command="subtract" title="Subtract: select slab first, then a through-cutting box, cylinder or extruded profile; also supports two unrotated boxes">'+ico('subtract')+'<span>Subtract</span></button>'+
 '<button type="button" class="btn" data-solid-command="intersect" title="Intersection of two unrotated box solids">'+ico('intersect')+'<span>Intersect</span></button>'+
 '</div>'+
 '<div class="tools"><label class="btn" style="cursor:pointer" title="Import 3D · IFC4 (compatible tessellation subset), STEP, IGES, BREP, 3DS, OBJ, STL, OFF, PLY, GLB, glTF" aria-label="Import 3D">'+ico('folder')+'<span>Import 3D</span><input class="cad3dOBJInput" type="file" accept=".dwg,.ifc,.step,.stp,.iges,.igs,.brep,.brp,.3ds,.obj,.stl,.off,.ply,.glb,.gltf,.dae,.fbx,.dxf" hidden></label>'+cad3DBlockCatalog()+'<button type="button" class="btn archLaunch" aria-controls="cad3dArchPalette" aria-expanded="false" title="Architecture · Muros, puertas, ventanas, escaleras y vanos paramétricos" aria-label="Herramientas paramétricas de arquitectura">'+'<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h12v22H3z" stroke="#e9f2f7" stroke-width="2"/><path d="M6 8h6v16H6z" stroke="#75b5d0" stroke-width="1.3"/><circle cx="12.7" cy="17" r="1" fill="#e9f2f7"/><path d="M18 5h11v22H18zM23.5 5v22M18 16h11" stroke="#e9f2f7" stroke-width="2"/><path d="M20 8h7v6h-7M20 18h7v7h-7" stroke="#83cfed" stroke-width="1.2"/></svg>'+'<span>ARQ 3D</span></button>'+
 
 '<div class="sunControl"><button type="button" class="btn sunLaunch" aria-controls="cad3dSunPanel" aria-expanded="false" title="Sun and shadows">'+ico('sun')+'<span>Sol / Entorno</span></button>'+
 '<div class="sunPanel" id="cad3dSunPanel" hidden>'+ 
 '<div class="sunFloatingHeader" title="Arrastrar para mover los controles de sol"><strong>☀ SOL / ENTORNO</strong><button type="button" class="sunDockButton" data-sun-dock aria-pressed="false" title="Acoplar a Layers" aria-label="Acoplar o desacoplar Sol / Entorno">⇥</button><button type="button" class="sunFloatingClose" aria-label="Cerrar controles solares">×</button></div>'+
 '<label class="sunToggle"><input type="checkbox" data-sun-enabled> Sun / Shadows</label>'+
 '<label>Azimuth <output data-sun-azimuth>135°</output><input data-sun-setting="azimuth" type="range" min="0" max="360" step="5" value="135"></label>'+
 '<label>Elevation <output data-sun-elevation>45°</output><input data-sun-setting="elevation" type="range" min="5" max="85" step="5" value="45"></label>'+
 '<label class="sunToggle"><input type="checkbox" data-sun-ground checked> On ground</label>'+
 '<label class="sunToggle"><input type="checkbox" data-sun-faces checked> On faces</label>'+
 '<div class="sunPresetRow"><button type="button" class="btn" data-sun-preset="morning">Morning</button><button type="button" class="btn" data-sun-preset="noon">Noon</button><button type="button" class="btn" data-sun-preset="afternoon">Afternoon</button></div>'+
 '<button type="button" class="btn" data-check-shadows title="Compare render with shadows on and off">Check visible shadows</button>'+
 '<output class="shadowFeedback" role="status">Shadow check requires WebGL and visible objects.</output>'+
  '<fieldset class="cad3dEnvironment"><legend>FONDO · SUELO · NUBES</legend>'+
 '<label class="envRow">Color del cielo <input type="color" data-environment-color="sky" value="#444444" aria-label="Color del cielo"></label>'+
 '<label class="envRow">Color del suelo <input type="color" data-environment-color="ground" value="#4e4e4e" aria-label="Color del suelo"></label>'+
 '<label class="envRow envSwitch"><input type="checkbox" data-environment-ground checked> Mostrar suelo</label>'+
 '<label class="envRow">Nubes <select data-environment-clouds aria-label="Nubes"><option value="none">Sin nubes</option><option value="scattered">Dispersas</option><option value="cloudy">Nublado</option></select></label>'+
 '<button type="button" class="btn" data-environment-reset>Restaurar colores del estilo</button>'+
 '<small>Solo presentación; no afecta materiales ni el dibujo 2D.</small></fieldset>'+
 '<small>Visual simulation only, not geolocated solar analysis.</small></div></div>'+
 tool('sketch','Croquis','view')+
 '<div class="styleControl"><button type="button" class="btn styleLaunch" aria-expanded="false" aria-controls="cad3dVisualStyles" title="Choose visual rendering style" aria-label="Visual Style">'+ico('view')+'<span>Visual Style</span></button>'+
 '<div class="stylePanel" id="cad3dVisualStyles" hidden><header>VISUAL STYLES · CAD3D <small>SketchUp-inspired workspace</small></header>'+
 '<div class="styleGalleryControls"><input class="styleGallerySearch" type="search" aria-label="Buscar estilo visual" placeholder="Buscar estilo…">'+
 '<span class="styleGalleryCount"></span></div>'+
 '<div class="styleGalleryScroll"><div class="styleGrid" role="group" aria-label="Galería de estilos visuales">'+
 [
 ['Técnico','wire2d','2D Wireframe','Planta · blanco sobre negro'],['Técnico','wire3d','3D Wireframe','Aristas blancas sobre negro'],['Técnico','hidden','Ocultas','Líneas visibles'],
 ['Técnico','shaded','Sombreado','Colores sólidos'],['Técnico','shaded-edges','Sólido + aristas','Arquitectura'],['Técnico','realistic','Realista','Materiales'],
 ['Técnico','monochrome','Monocromo','Blanco neutro'],['Técnico','xray','Rayos X','Transparencia'],
 ['Luz y presentación','sketch-sunlit','Interior soleado','Sol y sombras'],['Luz y presentación','sketch-sunset','Atardecer ilustrado','Luz cálida'],
 ['Luz y presentación','sketch-white-model','Maqueta blanca','Volumen y sombra'],['Luz y presentación','sketch-presentation','Presentación','Líneas y luz'],
 ['Luz y presentación','sketch-concept','Conceptual','Croquis de proyecto'],['Luz y presentación','sketch','Técnico ilustrado','Tinta y sol'],
 ['Lápiz y tinta','sketch-pencil','Lápiz','Grafito'],['Lápiz y tinta','sketch-pencil-soft','Lápiz suave','Trazo tenue'],
 ['Lápiz y tinta','sketch-pencil-bold','Grafito intenso','Sombreado tramado'],['Lápiz y tinta','sketch-charcoal','Carbón','Carboncillo'],
 ['Lápiz y tinta','sketch-ink','Tinta negra','Contornos definidos'],['Lápiz y tinta','sketch-ink-light','Tinta fina','Plumilla ligera'],
 ['Lápiz y tinta','sketch-sepia','Plumilla sepia','Papel cálido'],['Lápiz y tinta','sketch-mono','Gris suave','Dibujo monocromo'],
 ['Grabados y editorial','sketch-engraving','Grabado lineal','Tramas finas'],['Grabados y editorial','sketch-blue-engraving','Grabado azul','Tinta azul y tramas'],
 ['Grabados y editorial','sketch-monochrome-contrast','Grabado monocromo','Negro y blanco'],['Grabados y editorial','sketch-vintage-print','Impresión vintage','Tinta envejecida'],
 ['Grabados y editorial','sketch-comic','Historieta','Tinta editorial'],['Grabados y editorial','sketch-comic-teal','Historieta turquesa','Líneas azules'],
 ['Color y acuarela','sketch-marker','Marcadores','Colores suaves'],['Color y acuarela','sketch-watercolor','Acuarela','Lavado de color'],
 ['Color y acuarela','sketch-watercolor-warm','Acuarela cálida','Ocres'],['Color y acuarela','sketch-watercolor-cool','Acuarela fría','Tonos verdosos'],
 ['Color y acuarela','sketch-bluewash','Lavado azul','Tonos fríos'],['Color y acuarela','sketch-red-ochre','Rojo y ocre','Lámina cálida'],
 ['Color y acuarela','sketch-graphic','Rojo y azul','Ilustración gráfica'],['Color y acuarela','sketch-technical-red','Tinta roja','Plano ilustrado'],
 ['Urbano','sketch-urban','Urbano rápido','Líneas y tramas'],['Urbano','sketch-blueprint','Blueprint','Azul técnico']
 ].map(function(st){return '<button type="button" data-render-family="'+st[0]+'" data-render-style="'+st[1]+'" aria-pressed="false" title="'+st[2]+' · '+st[3]+'"><span class="styleThumb" data-kind="'+st[1]+'"></span><span><strong>'+st[2]+'</strong><small>'+st[3]+'</small></span></button>';}).join('')+
 '</div></div><small class="styleGalleryNote">Los croquis usan sol, luz y sombras cuando WebGL está disponible. Los estilos no cambian la geometría.</small></div></div>'+
 '<details class="ioMenu"><summary class="btn" title="Import" aria-label="Import">'+ico('folder')+'<span>Import</span></summary><div>'+
 tool('open','Open…','folder-open','OPEN · Ctrl+O / Cmd+O · Abrir archivo local')+tool('cad','Import DWG / DXF','folder')+tool('plan','Use CAD2D plan','view','Open the current 2D drawing as a scaled 3D reference / Abrir planta 2D a escala')+tool('bimfrom2d','Build BIM from CAD2D','view','Load the 2D plan and build editable BIM walls, openings, slabs and columns / Abrir planta y construir BIM')+'</div></details>'+
 '<details class="viewSaveMenu"><summary class="btn" title="Guardar vista en PNG, JPG o PDF" aria-label="Save view">'+ico('export')+'<span>Save view</span></summary>'+
 '<div class="viewSavePanel" role="group" aria-label="Exportar vista 3D" hidden><div class="viewSaveHeader" title="Arrastrar para desplazar el cuadro"><strong>GUARDAR IMAGEN / PDF</strong><button type="button" class="viewSaveClose" aria-label="Cerrar cuadro de exportación">×</button></div>'+
 '<label>Formato<select data-save-format><option value="png">PNG</option><option value="jpg">JPG</option><option value="pdf">PDF</option></select></label>'+
 '<label>Tamaño<select data-save-size><option value="viewport">Vista actual</option><option value="hd">1920 × 1080 px</option><option value="2k">2560 × 1440 px</option><option value="4k">3840 × 2160 px</option><option value="a4">A4 horizontal</option><option value="a3">A3 horizontal</option><option value="a2">A2 horizontal</option><option value="custom">Personalizado (píxeles)</option></select></label>'+
 '<div class="saveRow"><label>Ancho (px)<input data-save-width type="number" min="128" max="8192" step="1" value="1920"></label>'+
 '<label>Alto (px)<input data-save-height type="number" min="128" max="8192" step="1" value="1080"></label></div>'+
 '<label>Resolución de impresión (DPI)<select data-save-dpi><option value="96">96</option><option value="150">150</option><option value="300" selected>300</option></select></label>'+
 '<output class="saveViewInfo">1920 × 1080 píxeles</output>'+
 '<button type="button" class="btn" data-save-go>Guardar imagen / PDF</button>'+
 '</div></details>'+
 '<details class="ioMenu"><summary class="btn" title="Export" aria-label="Export">'+ico('export')+'<span>Export</span></summary><div>'+
 tool('json','Editable .3DJSON','export')+tool('obj','OBJ','export')+tool('dxf','DXF 3D','export')+tool('glb','GLB','export')+tool('ply','PLY','export')+tool('off','OFF','export')+tool('3mf','3MF','export')+tool('wrl','VRML','export')+tool('xyz','XYZ points','export')+tool('stl','STL','export')+tool('fbx','FBX','export')+tool('dae','DAE','export')+tool('3ds','3DS','export')+tool('gltf','glTF','export')+tool('ifcout','IFC4','export')+tool('computo','Cómputo CSV','export')+
 tool('shot','PNG','export')+tool('sketchSvg','SVG Croquis','export')+'</div></details></div>'+
  cad3dMaterialMarkup()+
 '<div class="body">'+
 '<aside id="cad3dArchPalette" class="archPalette" aria-label="Galería paramétrica 3D" hidden>'+
 '<header class="archTitle"><h2>PARAMETRIC 3D GALLERY</h2>'+
 '<div class="archSizes" role="group" aria-label="Tamaño de la paleta">'+
 '<button type="button" class="btn" data-arch-size="small">▯ Chica</button>'+
 '<button type="button" class="btn" data-arch-size="medium">◧ Media</button>'+
 '<button type="button" class="btn" data-arch-size="large">▣ Grande</button></div>'+
 '<button type="button" class="btn" data-arch-dock aria-pressed="false" title="Acoplar junto a Layers">⇥ Acoplar</button>'+
 '<button type="button" class="btn" data-arch-close aria-label="Cerrar paleta">×</button></header>'+
 '<label class="cad3dStairsBeta"><input type="checkbox" data-stairs-beta checked> Escaleras y barandas paramétricas (se pueden desactivar)</label>'+
 '<div class="archTools" role="group" aria-label="Tipos paramétricos">'+
 Object.keys(archLabels).map(function(kind){
  return '<button type="button" class="btn" data-arch-tool="'+kind+'">'+archLabels[kind]+'</button>';
 }).join('')+'</div><div class="catalogItems"></div>'+
 ['n','s','e','w','ne','nw','se','sw'].map(function(d){
  return '<div class="archGrip '+d+'" data-arch-grip="'+d+'" title="Arrastrá para cambiar el tamaño" aria-hidden="true"></div>';
 }).join('')+'</aside>'+
 '<div class="view"><div class="rulerX" hidden aria-hidden="true"></div><div class="rulerY" hidden aria-hidden="true"></div>'+
 '<div class="snapMarker" hidden aria-hidden="true"></div><div class="cad3dGripLayer" aria-label="Pinzamientos paramétricos 3D"></div><nav class="viewNav" aria-label="Vistas 3D">'+
 '<div class="viewNavTop"><div class="viewCube" tabindex="0" role="group" aria-label="Cubo de vistas 3D: clic en caras, aristas o esquinas; arrastrar para orbitar. Flechas para giro fino" title="ViewCube · Faces, edges, corners · Drag to orbit">'+
 '<svg class="cubeScene" viewBox="0 0 100 100" aria-hidden="true"></svg>'+
 '</div><button type="button" class="orbitBall" aria-label="Órbita: arrastrar el anillo para girar, arrastrar el centro para desplazar y rueda para zoom" title="Orbit ring · Center pan · Wheel zoom"><svg viewBox="0 0 72 72" aria-hidden="true">'+
  '<circle cx="36" cy="36" r="33" fill="#e9f1f8" stroke="#24415b" stroke-width="1.8"/>'+
 '<circle cx="36" cy="36" r="29.3" fill="none" stroke="#fafcff" stroke-width="1.3"/>'+
 '<path d="M14 29 A25 25 0 0 1 45 13" fill="none" stroke="#1679df" stroke-width="2.9" stroke-linecap="round"/>'+
 '<path d="M41 10l7 1-5 6" fill="none" stroke="#1679df" stroke-width="2.9" stroke-linejoin="round"/>'+
 '<path d="M49 15 A25 25 0 0 1 58 43" fill="none" stroke="#e53b39" stroke-width="2.9" stroke-linecap="round"/>'+
 '<path d="M53 40l6 6 2-8" fill="none" stroke="#e53b39" stroke-width="2.9" stroke-linejoin="round"/>'+
 '<path d="M54 49 A25 25 0 0 1 27 59" fill="none" stroke="#27a444" stroke-width="2.9" stroke-linecap="round"/>'+
 '<path d="M31 55l-7 5 9 3" fill="none" stroke="#27a444" stroke-width="2.9" stroke-linejoin="round"/>'+
 '<path d="M17 53 A25 25 0 0 1 13 33" fill="none" stroke="#27a444" stroke-width="2.9" stroke-linecap="round"/>'+
 '<path d="M9 36l3-7 5 6" fill="none" stroke="#27a444" stroke-width="2.9" stroke-linejoin="round"/>'+
 '<path d="M36 19v34M19 36h34" fill="none" stroke="#1b2835" stroke-width="3" stroke-linecap="round"/>'+
 '<path d="M36 19l-5 6m5-6 5 6M36 53l-5-6m5 6 5-6M19 36l6-5m-6 5 6 5M53 36l-6-5m6 5-6 5" fill="none" stroke="#1b2835" stroke-width="2.6" stroke-linejoin="round"/>'+
 '<circle cx="36" cy="36" r="3" fill="#1b2835"/></svg></button></div><select class="cad3dViewSelect" aria-label="Vista de cámara CAD3D"></select></nav>'+
 '<div class="placementGuide" hidden aria-hidden="true"></div><output class="dynReadout" aria-live="off"></output><div class="cad3dContextMenu" role="menu" aria-label="CAD3D context menu" hidden></div>'+
 '<div class="viewShortcuts" role="group" aria-label="3D view shortcuts"><button type="button" data-view-shortcut="top">Top</button><button type="button" data-view-shortcut="front">Front</button><button type="button" data-view-shortcut="left">Left</button><button type="button" data-view-shortcut="right">Right</button><button type="button" data-view-shortcut="iso">Iso</button><button type="button" data-view-shortcut="perspective">3D</button><button type="button" data-view-shortcut="fit">Fit</button><button type="button" data-view-shortcut="zoom-in" aria-label="Zoom in">+</button><button type="button" data-view-shortcut="zoom-out" aria-label="Zoom out">−</button><button type="button" data-view-shortcut="views">Views</button></div></div>'+
 '<div class="sideGrip" title="Arrastrar para cambiar el ancho de Properties"></div>'+
 '<aside class="side sidebar"><section class="panel"><header class="panel-title">Layers</header>'+
 '<div class="layerPanel panel-content"><select aria-label="Capa activa 3D"></select>'+
 '<button type="button" class="btn" data-layer-toggle="add">+ Layer</button> '+
 '<button type="button" class="btn" data-layer-toggle="visible"></button> '+
 '<button type="button" class="btn" data-layer-toggle="locked"></button> <button type="button" class="btn" data-layer-toggle="rename">Renombrar</button> <button type="button" class="btn" data-layer-toggle="assign">Asignar selección</button> <button type="button" class="btn" data-layer-toggle="delete">Eliminar vacía</button> <button type="button" class="btn" data-layer-toggle="freeze">Congelar</button> <button type="button" class="btn" data-layer-toggle="isolate">Aislar</button> <button type="button" class="btn" data-layer-toggle="unisolate">Restaurar</button> <button type="button" class="btn" data-layer-toggle="merge">Fusionar</button> <button type="button" class="btn" data-layer-toggle="selectobjects">Seleccionar objetos</button><input type="search" data-layer-search aria-label="Buscar capas 3D" placeholder="Filtrar capas" style="width:100%;margin:5px 0"><div class="cad3dLayerList" role="group" aria-label="Lista de capas 3D"></div></div></section>'+
 '<section class="panel cad3dLightsPanel" aria-label="Luces paramétricas 3D"><header class="panel-title">ILUMINACIÓN 3D</header>'+
 '<div class="panel-content cad3dLightTools">'+
 '<div><select data-light-newtype aria-label="Tipo de luz"><option value="point">Globular / puntual</option><option value="spot">Foco orientable</option><option value="linear">Lineal / tubo LED</option><option value="ceiling">Cenital / downlight</option><option value="globe">Globo difuso / globe</option><option value="distant">Direccional / distant</option><option value="panel">Panel cenital / ceiling panel</option></select> <button type="button" class="btn" data-light-add>＋ Crear luz</button></div>'+
 '<small data-light-count>0 luces</small><select data-light-select aria-label="Seleccionar luz"></select><label><input type="checkbox" data-light-symbols checked> Mostrar símbolos de luz</label>'+
 '<div data-light-edit>'+
 '<label><input type="checkbox" data-light-field="enabled"> Encendida</label>'+
 '<label>Nombre <input type="text" maxlength="60" data-light-field="name"></label>'+
 '<label>Potencia relativa <input type="number" min="0" max="80" step=".5" data-light-field="power"></label>'+
 '<label>Color <input type="color" data-light-field="color"></label>'+
 '<label>Alcance (m) <input type="number" min="1" max="100" step=".5" data-light-field="range"></label>'+
 '<label>X (m) <input type="number" step=".1" data-light-field="x"></label>'+
 '<label>Y (m) <input type="number" step=".1" data-light-field="y"></label>'+
 '<label>Z (m) <input type="number" step=".1" data-light-field="z"></label>'+
 '<label>Dirección horizontal (°) <input type="number" min="-360" max="360" step="5" data-light-field="azimuth"></label>'+
 '<label>Inclinación (°) <input type="number" min="-90" max="90" step="5" data-light-field="elevation"></label>'+
 '<label>Semiángulo foco (°) <input type="number" min="3" max="90" step="1" data-light-field="angleDeg"></label>'+
 '<label>Longitud tubo (m) <input type="number" min=".1" max="12" step=".1" data-light-field="length"></label>'+
 '<label><input type="checkbox" data-light-field="shadow"> Sombras (puntual / foco)</label>'+
 '</div><button type="button" class="btn" data-light-copy>Duplicar luz</button> <button type="button" class="btn" data-light-remove>Eliminar luz</button>'+
 '<small>Luces locales sin costo. Globo, panel y tubo: aproximaciones visuales; no son simulación fotométrica IES.</small>'+
 '</div></section>'+
 '<section class="panel cad3dSectionPanel" aria-label="Planos de sección 3D"><header class="panel-title">SECCIÓN 3D · CORTE MÓVIL</header>'+
 '<div class="panel-content cad3dSectionTools">'+
 '<label><input type="checkbox" data-section-enable> Corte activo</label>'+
 '<label>Plano <select data-section-axis><option value="x">Vertical X · derecha / izquierda</option><option value="y">Vertical Y · frente / fondo</option><option value="z">Horizontal · planta</option></select></label>'+
 '<label>Desplazar corte <input type="range" min="-30" max="30" step=".1" value="0" data-section-offset></label>'+
 '<label>Posición (m) <input type="number" min="-500" max="500" step=".1" value="0" data-section-number></label>'+
 '<button type="button" class="btn" data-section-reverse aria-pressed="false" title="Invertir hacia dónde mira el corte">↔ Invertir dirección</button>'+
 '<button type="button" class="btn" data-section-center>Situar en el modelo</button>'+
 '<button type="button" class="btn" data-section-to2d title="Genera el corte como dibujo 2D editable (polilíneas, relleno y cotas de nivel) al costado de la planta">Enviar corte a 2D</button>'+
 '<button type="button" class="btn" data-section-tolayout title="Envía el corte al 2D y arma una lámina nueva con su ventana a escala y el rótulo">Corte a lámina</button>'+
 '<button type="button" class="btn" data-section-refresh title="Regenera en su lugar todos los cortes ya enviados al 2D con el modelo actual (ACTUALIZARCORTES)">Actualizar cortes en 2D</button>'+
 '<label title="Al cambiar el modelo 3D, los cortes del 2D se regeneran solos"><input type="checkbox" data-section-live> Cortes vivos (se actualizan solos)</label>'+
 '<button type="button" class="btn" data-schedule-to2d title="Planilla de puertas y ventanas del modelo, con alto y antepecho, en el plano 2D">Planilla de aberturas</button>'+
 '<button type="button" class="btn" data-bim-inventory title="Exportar inventario BIM del modelo 3D y sus aberturas">BIM CSV</button>'+
 '<label><input type="checkbox" data-section-visible checked> Mostrar plano y flecha</label>'+
 '</div></section>'+
 '<section class="panel"><header class="panel-title">Selection / Properties</header>'+
 '<div class="props panel-content"></div><div class="solidCheck" role="status"></div><button type="button" class="btn" data-verify-solids title="Check 3D geometry">Check 3D solids</button></section></aside></div>'+
 '<div class="draftBar"><form><label for="cad3dCommand">Command</label>'+
 '<input type="text" id="cad3dCommand" autocomplete="off" spellcheck="false" placeholder="WALL · X,Y · @ΔX,ΔY">'+
 '<button type="submit" class="btn" aria-label="Ejecutar comando 3D">↵</button></form>'+
 '<button type="button" class="btn" data-draft-mode="ortho" title="Ortogonalidad · F8">ORTHO</button>'+
 '<button type="button" class="btn" data-draft-mode="osnap" title="Extremos y puntos medios · F3">OSNAP</button>'+'<button type="button" class="btn" data-3dosnap title="3D Object Snap · F4" aria-pressed="'+String(!(cad3dSnapMode&1)&&!!(cad3dSnapMode&78))+'">3DOSNAP</button>'+
 '<button type="button" class="btn" data-draft-mode="grid" title="Grilla · F7">GRID</button>'+ 
 '<button type="button" class="btn" data-draft-mode="dyn" title="Dynamic coordinate feedback · F12">DYN</button>'+
 '<button type="button" class="btn" data-draft-action="dist" title="Medir dos puntos">DIST</button>'+
 '<output class="draftCoordinates">X: 0.00 · Y: 0.00 · Z: 0.00 m</output></div>'+
 '<footer><span class="cad3dStatus" role="status"></span></footer>'+
 '<div class="edgeResizeR" data-resize="x" title="Arrastrar borde para ajustar ancho 3D"></div>'+
 '<div class="edgeResizeB" data-resize="y" title="Arrastrar borde para ajustar altura 3D"></div>'+
 '<div class="resizeGrip" data-resize="xy" title="Arrastrar la esquina para ajustar ancho y alto"></div>'+
 '<input type="file" class="fileInput" accept=".3djson,.json,.bak,.dwg,.dxf,.ifc,.step,.stp,.iges,.igs,.brep,.brp,.3ds,.obj,.stl,.off,.ply,.glb,.gltf,.dae,.fbx" hidden><input type="file" class="cadInput" accept=".dwg,.dxf" hidden>';
 (document.getElementById('cad3dOpen')?.closest('.app')||document.body).appendChild(root);
 root.querySelector('[data-close]').addEventListener('click',close);
 var viewSelect=root.querySelector('.cad3dViewSelect');
 viewSelect.innerHTML='<option value="orbit" hidden>Órbita libre</option>'+
  viewPresets.map(function(v){return '<option value="'+v[0]+'">'+v[1]+'</option>';}).join('');
 syncViewControls();renderNavigationCube();
 viewSelect.addEventListener('change',function(){setViewPreset(this.value);});
 root.querySelector('[data-camera-restore]').addEventListener('click',cad3dRestorePerspective);
 root.querySelector('[data-camera-create]').addEventListener('click',cad3dCreateCamera);
 root.querySelector('[data-camera-back]').addEventListener('click',function(){cad3dWalkStep(-1);});
 root.querySelector('[data-camera-forward]').addEventListener('click',function(){cad3dWalkStep(1);});
 root.querySelector('.camera3DList').addEventListener('change',function(){cad3dActivateCamera(this.value);});
 root.querySelector('.viewShortcuts').addEventListener('click',function(e){
  var key=e.target.closest('[data-view-shortcut]')?.dataset.viewShortcut;
  if(!key)return;
  if(key==='fit')fit3DModel();
  else if(key==='zoom-in')cad3dZoomStep(1);
  else if(key==='zoom-out')cad3dZoomStep(-1);
  else if(key==='views'){viewSelect.focus();viewSelect.click();}
  else setViewPreset(key);
 });
 bindOrbitBall(root.querySelector('.orbitBall'));
 bindNavigationCube(root.querySelector('.viewCube'));
 root.querySelector('[data-max]').addEventListener('click',toggleMaximize);
 root.querySelector('.sideGrip').addEventListener('pointerdown',beginSideResize);
 root.querySelector('.head').addEventListener('pointerdown',moveWindow);
 cad3dToolbarLayout=cad3dEnableMovableToolbars();
 cad3dBindCommandRibbon();cad3dBindIndependentBars();cad3dToolbarMenu=cad3dBindToolbarMenu(cad3dToolbarLayout);
 cad3dBindCompactBars();
 cad3dInitGiroPalette();
 root.querySelector('.resizeGrip').addEventListener('pointerdown',beginResize);
 root.querySelector('.edgeResizeR').addEventListener('pointerdown',beginResize);
 root.querySelector('.edgeResizeB').addEventListener('pointerdown',beginResize);
 /* Menús desplegables de la barra (Import, Guardar vista): mientras están abiertos, su barra queda por encima
    de las paletas flotantes (galería 3D, luces), que antes tapaban opciones como «Build BIM from CAD2D». */
 root.addEventListener('toggle',function(e){
  var menu=e.target;if(!menu||!menu.matches||!menu.matches('details.ioMenu, details.viewSaveMenu'))return;
  for(var el=menu.parentElement;el&&el!==root;el=el.parentElement){
   if(menu.open){if(el.dataset.cad3dMenuZ===undefined){el.dataset.cad3dMenuZ=el.style.zIndex||'';el.style.zIndex='400';}}
   else if(!root.querySelector('details.ioMenu[open], details.viewSaveMenu[open]')&&el.dataset.cad3dMenuZ!==undefined){el.style.zIndex=el.dataset.cad3dMenuZ;delete el.dataset.cad3dMenuZ;}
  }
 },true);
 root.addEventListener('click',function(e){
  var button=e.target.closest('.tools [data-action], .cad3dBar [data-action]'), menu=e.target.closest('.ioMenu');
  root.querySelectorAll('.ioMenu[open]').forEach(function(openMenu){if(button||openMenu!==menu)openMenu.open=false;});
  if(button){if(menu)menu.querySelector('summary').focus();if(button.dataset.action==='sketch'){
   var panel=root.querySelector('.stylePanel');panel.hidden=!panel.hidden;
   root.querySelector('.styleLaunch').setAttribute('aria-expanded',String(!panel.hidden));
  }else if(['stair-gallery','railing-gallery'].includes(button.dataset.action)){
   cad3dStairsBetaEnabled=true;try{localStorage.setItem('blackline-cad3d-stairs-beta-v1','on');}catch(_e){}
   setPlacement(null);activeCategory=button.dataset.action==='stair-gallery'?'stair':'railing';showArchPalette(true);
  }else action(button.dataset.action);}
 });
 root.querySelector('.cad3dModelTools').addEventListener('click',function(e){
  var button=e.target.closest('[data-solid-command]');if(!button)return;
  var command=button.dataset.solidCommand;
  if(command==='extrude')cad3dExtrudeSelection();
  else if(command==='extrudeface')action('extrudeface');
  else if(['union','subtract','intersect','revolve','voidextrude','slice','loft','sweep'].includes(command))action(command);
 });
 root.querySelector('.cad3dOBJInput').addEventListener('change',async function(e){
  var file=e.target.files&&e.target.files[0];if(!file)return;
  if(/\.(dwg|dxf)$/i.test(file.name))return importCADFile(e,true);
  try{this.disabled=true;await cad3dImportMeshFile(file);}catch(err){text('Error al importar 3D: '+err.message);}finally{this.disabled=false;}
  this.value='';
 });
 var objectMenu=root.querySelector('.block3DMenu'),objectPanel=root.querySelector('.block3DPanel');
 // Float outside dockable toolbars; their overflow must never clip object previews.
 root.appendChild(objectPanel);objectPanel.hidden=true;
 objectMenu.addEventListener('toggle',function(){
  objectPanel.hidden=!objectMenu.open;
  if(!objectMenu.open)return;
  var host=root.getBoundingClientRect(),anchor=objectMenu.getBoundingClientRect();
  if(!objectPanel.style.left){
   objectPanel.style.left=Math.max(8,Math.min(anchor.left-host.left,host.width-Math.min(560,host.width-16)-8))+'px';
   objectPanel.style.top=Math.max(8,Math.min(anchor.bottom-host.top+6,host.height-Math.min(580,host.height-16)-8))+'px';
  }
  cad3dPaletteConstrain(objectPanel);cad3dBringPaletteFront(objectPanel);
  cad3dRefreshBlockCatalog();objectPanel.querySelector('.cad3dBlockSearch').focus({preventScroll:true});
  cad3dLoadRemoteCatalogue().then(function(ok){if(ok&&objectMenu.open)cad3dRefreshBlockCatalog();});
 });
 objectPanel.querySelector('[data-object-gallery-close]').addEventListener('click',function(){objectMenu.open=false;objectPanel.hidden=true;});
 objectPanel.addEventListener('pointerdown',function(){cad3dBringPaletteFront(objectPanel);});
 objectPanel.querySelector('.cad3dObjectTitle').addEventListener('pointerdown',function(e){
  if(e.button!==0||e.target.closest('button'))return;
  var x=e.clientX,y=e.clientY,left=objectPanel.offsetLeft,top=objectPanel.offsetTop,id=e.pointerId,header=e.currentTarget;
  header.setPointerCapture(id);e.preventDefault();
  function move(ev){if(ev.pointerId!==id)return;objectPanel.style.left=left+ev.clientX-x+'px';objectPanel.style.top=top+ev.clientY-y+'px';cad3dPaletteConstrain(objectPanel);}
  function end(ev){if(ev.pointerId!==id)return;header.removeEventListener('pointermove',move);header.removeEventListener('pointerup',end);header.removeEventListener('pointercancel',end);}
  header.addEventListener('pointermove',move);header.addEventListener('pointerup',end);header.addEventListener('pointercancel',end);
 });
 root.querySelector('.cad3dBlockSearch').addEventListener('input',function(){cad3dGalleryPage=0;cad3dBlockCatalogItems();});
 root.querySelector('[data-gallery-provisional]').addEventListener('change',function(){cad3dShowProvisional=this.checked;cad3dGalleryPage=0;cad3dRefreshBlockCatalog();});
 root.querySelector('.block3DPanel').addEventListener('click',async function(e){
  var pageButton=e.target.closest('[data-gallery-page]');
  if(pageButton){if(!pageButton.disabled){cad3dGalleryPage+=pageButton.dataset.galleryPage==='next'?1:-1;cad3dBlockCatalogItems();}return;}
  var tab=e.target.closest('[data-block-kind]');
  if(tab){cad3dBlockView=tab.dataset.blockKind;cad3dBlockCategory='all';cad3dGalleryPage=0;cad3dRefreshBlockCatalog();return;}
  var category=e.target.closest('[data-block-category]');
  if(category){cad3dBlockCategory=category.dataset.blockCategory;cad3dGalleryPage=0;cad3dRefreshBlockCatalog();return;}
  var button=e.target.closest('[data-3d-block]');if(!button)return;
  var id=button.dataset['3dBlock'];if(!CAD3D_COMPONENTS[id])return;
  var spec=CAD3D_COMPONENTS[id];
  activeCAD3DBlock=id;setPlacement('block3d');objectMenu.open=false;
  text('Bloque '+spec.name+' · clic para colocarlo');
 });
 // The gallery renders previews only when opened, not on 3D startup.
 root.querySelector('[data-verify-solids]').addEventListener('click',verify3DSolids);
 // Keep the complete Visual Style gallery alongside the six quick-access cube buttons.
 // Float the gallery above dockable toolbars so it is not clipped by their overflow.
 var fullStylePanel=root.querySelector('.stylePanel');
 root.appendChild(fullStylePanel);
 // CAD3D visual styles: movable, dockable and independently resizable palette.
 (function(){
  var panel=fullStylePanel, head=panel.querySelector('header');
  var tools=document.createElement('span');tools.className='cad3dStylePaletteActions';
  tools.innerHTML='<button type="button" data-style-palette="compact" title="Cambiar entre lista compacta y galería" aria-label="Alternar tamaño">▤</button><button type="button" data-style-palette="left" title="Acoplar a la izquierda" aria-label="Acoplar a la izquierda">◧</button><button type="button" data-style-palette="right" title="Acoplar a la derecha" aria-label="Acoplar a la derecha">◨</button><button type="button" data-style-palette="float" title="Desacoplar y mover" aria-label="Desacoplar">▣</button><button type="button" data-style-palette="close" title="Cerrar" aria-label="Cerrar">×</button>';
  head.appendChild(tools);
  var mode='float',compact=false;
  try{mode=localStorage.getItem('blackline-cad3d-style-palette-mode')||'float';compact=localStorage.getItem('blackline-cad3d-style-palette-compact')==='true';}catch(_e){}
  function applyMode(next){
   if(next)mode=next;
   panel.classList.toggle('cad3dStyleDocked',mode!=='float');
   panel.classList.toggle('cad3dStyleDockLeft',mode==='left');
   panel.classList.toggle('cad3dStyleDockRight',mode==='right');
   panel.classList.toggle('cad3dStyleCompact',compact);
   panel.dataset.paletteMode=mode;
   if(mode!=='float'){panel.style.removeProperty('left');panel.style.removeProperty('top');}
   try{localStorage.setItem('blackline-cad3d-style-palette-mode',mode);localStorage.setItem('blackline-cad3d-style-palette-compact',String(compact));}catch(_e){}
  }
  applyMode();
  tools.addEventListener('click',function(ev){
   var b=ev.target.closest('[data-style-palette]');if(!b)return;ev.stopPropagation();
   var a=b.dataset.stylePalette;
   if(a==='close'){panel.hidden=true;var launch=root.querySelector('.styleLaunch');if(launch)launch.setAttribute('aria-expanded','false');return;}
   if(a==='compact'){compact=!compact;applyMode();return;}
   applyMode(a);
  });
  var start=null;
  head.addEventListener('pointerdown',function(ev){
   if(ev.button!==0||ev.target.closest('button')||mode!=='float')return;
   var rr=root.getBoundingClientRect(),pr=panel.getBoundingClientRect();
   start={x:ev.clientX,y:ev.clientY,left:pr.left-rr.left,top:pr.top-rr.top};
   try{head.setPointerCapture(ev.pointerId);}catch(_e){}
   ev.preventDefault();
  });
  head.addEventListener('pointermove',function(ev){
   if(!start)return;
   var rr=root.getBoundingClientRect();
   panel.style.left=Math.max(0,Math.min(rr.width-55,start.left+ev.clientX-start.x))+'px';
   panel.style.top=Math.max(0,Math.min(rr.height-45,start.top+ev.clientY-start.y))+'px';
  });
  function endDrag(ev){
   if(!start)return;
   start=null;
   var rr=root.getBoundingClientRect(),pr=panel.getBoundingClientRect();
   if(pr.left-rr.left<22)applyMode('left');
   else if(rr.right-pr.right<22)applyMode('right');
  }
  head.addEventListener('pointerup',endDrag);head.addEventListener('pointercancel',endDrag);
 })();
 root.querySelector('.styleLaunch').addEventListener('click',function(){
  var panel=root.querySelector('.stylePanel'),opening=panel.hidden;
  panel.hidden=!opening;
  this.setAttribute('aria-expanded',String(opening));
  if(opening){
   var rr=root.getBoundingClientRect(),br=this.getBoundingClientRect();
   var width=panel.offsetWidth||360,height=panel.offsetHeight||400;
   if(panel.dataset.paletteMode==='float'){
    panel.style.left=Math.max(8,Math.min(rr.width-width-8,br.left-rr.left))+'px';
    panel.style.top=Math.max(45,Math.min(rr.height-height-8,br.bottom-rr.top+6))+'px';
   }
  }
 });
 var gallerySearch=root.querySelector('.styleGallerySearch');
 gallerySearch.addEventListener('input',function(){
  var needle=this.value.toLocaleLowerCase().trim(),visible=0;
  root.querySelectorAll('.styleGrid [data-render-style]').forEach(function(b){
   var show=(b.textContent+' '+b.dataset.renderFamily).toLocaleLowerCase().includes(needle);
   b.hidden=!show;if(show)visible++;
  });
  root.querySelector('.styleGalleryCount').textContent=visible+' estilos';
 });
 gallerySearch.dispatchEvent(new Event('input'));
 root.querySelector('.styleGrid').addEventListener('click',function(e){
  var button=e.target.closest('[data-render-style]');if(!button)return;
  setVisualStyle(button.dataset.renderStyle);root.querySelector('.stylePanel').hidden=true;
  root.querySelector('.styleLaunch').setAttribute('aria-expanded','false');
 });
 renderStyleControls();
 cad3dMaterialSetup();
 cad3dSectionSetup();
 cad3dLightSetup();cad3dLightBind();
 cad3dMakeSunPanelMovable();
 cad3dMakeSavePanelMovable();
 cad3dInitSketchCapture(); // Render artístico: motor de pases geométricos (cad3d-croquis-studio.js) + croquis clásico.
 root.querySelector('.sunLaunch').addEventListener('click',function(){
  var p=root.querySelector('.sunPanel'),opening=p.hidden;
  p.hidden=!opening;this.setAttribute('aria-expanded',String(opening));
  if(opening){
   sunSettings.enabled=true;applySunSettings();
   if(!renderer)text('Sol activo · Las sombras reales requieren WebGL');
   else if(isCad3DWireframe(renderStyle)||renderStyle==='hidden')text('Sol activo · Elegí un estilo sólido para ver las sombras');
   else text('Sol activo · ajustá azimut y elevación');
  }
 });
 root.querySelector('[data-sun-enabled]').addEventListener('change',function(){sunSettings.enabled=this.checked;applySunSettings();});
 root.querySelector('[data-check-shadows]').addEventListener('click',checkVisibleShadows);
 root.querySelector('[data-sun-ground]').addEventListener('change',function(){sunSettings.onGround=this.checked;applySunSettings();});
 root.querySelector('[data-sun-faces]').addEventListener('change',function(){sunSettings.onFaces=this.checked;applySunSettings();});
 root.querySelectorAll('[data-sun-preset]').forEach(function(btn){btn.addEventListener('click',function(){
  var preset={morning:[80,28],noon:[135,70],afternoon:[245,28]}[this.dataset.sunPreset];
  if(!preset)return;sunSettings.azimuth=preset[0];sunSettings.elevation=preset[1];sunSettings.enabled=true;applySunSettings();
 });});
 root.querySelectorAll('[data-sun-setting]').forEach(function(input){input.addEventListener('input',function(){sunSettings[this.dataset.sunSetting]=Number(this.value);applySunSettings();});});
  root.querySelector('[data-environment-theme]').addEventListener('change',function(){
  if(this.value==='custom'){
   environmentSettings.theme='custom';environmentSettings.customSky=true;environmentSettings.customGround=true;
  }else if(CAD3D_ENV_THEMES[this.value]){
   environmentSettings.theme=this.value;environmentSettings.customSky=false;environmentSettings.customGround=false;
   environmentSettings.sky=CAD3D_ENV_THEMES[this.value].sky;environmentSettings.ground=CAD3D_ENV_THEMES[this.value].ground;
  }
  save3DEnvironment();apply3DEnvironment();
 });
 root.querySelectorAll('[data-environment-color]').forEach(function(el){
  el.addEventListener('input',function(){
   var k=this.dataset.environmentColor;
   if(k!=='sky'&&k!=='ground')return;
   environmentSettings[k]=this.value;
   if(environmentSettings.theme!=='custom'){
    var theme=cad3dEnvironmentTheme();
    if(!environmentSettings.customSky)environmentSettings.sky=theme.sky;
    if(!environmentSettings.customGround)environmentSettings.ground=theme.ground;
    environmentSettings.customSky=true;environmentSettings.customGround=true;environmentSettings.theme='custom';
   }
   environmentSettings[k==='sky'?'customSky':'customGround']=true;
   save3DEnvironment();apply3DEnvironment();
  });
 });
 root.querySelector('[data-environment-ground]').addEventListener('change',function(){
  environmentSettings.showGround=this.checked;save3DEnvironment();apply3DEnvironment();
 });
 root.querySelector('[data-environment-clouds]').addEventListener('change',function(){
  environmentSettings.clouds=this.value;save3DEnvironment();apply3DEnvironment();
 });
 root.querySelector('[data-environment-reset]').addEventListener('click',function(){
  environmentSettings={sky:CAD3D_ENV_THEMES['gray-medium'].sky,ground:CAD3D_ENV_THEMES['gray-medium'].ground,theme:'gray-medium',customSky:false,customGround:false,showGround:true,clouds:'none'};
  save3DEnvironment();apply3DEnvironment();
 });
 apply3DEnvironment();
 root.querySelector('.viewSavePanel').addEventListener('change',updateSaveViewSettings);
 root.querySelector('.viewSavePanel').addEventListener('input',updateSaveViewSettings);
 root.querySelector('[data-save-go]').addEventListener('click',saveCAD3DView);
 updateSaveViewSettings();
 root.querySelector('.draftBar form').addEventListener('submit',function(e){e.preventDefault();run3DCommand();});
 // Typed aliases are submitted with Enter; no single letter steals the input.
 root.querySelector('.draftBar').addEventListener('click',function(e){
  var mode=e.target.closest('[data-draft-mode]');
  if(mode)toggleDraftMode(mode.dataset.draftMode);
  if(e.target.closest('[data-3dosnap]'))cad3dToggle3DSnap();
  if(e.target.closest('[data-draft-action="dist"]'))action('dist');
 });
 root.querySelector('.layerPanel select').addEventListener('change',function(){currentLayer=this.value;renderLayerPanel();});
 root.querySelector('.layerPanel').addEventListener('click',function(e){
  var rowButton=e.target.closest('[data-cad3d-layer-action]');
  if(rowButton){
   var l=layers.find(function(item){return item.id===rowButton.dataset.layerId;});
   if(!l)return;
   var a=rowButton.dataset.cad3dLayerAction;
   if(a==='select')currentLayer=l.id;
   else if(a==='visible'||a==='locked')l[a]=!l[a];
   selected=selected.filter(function(id){return records.some(function(rec){return rec.id===id&&editableRecord(rec);});});
   renderLayerPanel();redraw();renderProps();return;
  }
  var button=e.target.closest('[data-layer-toggle]');
  if(button)changeLayer(button.dataset.layerToggle);
 });
 root.querySelector('.layerPanel').addEventListener('input',function(e){
  if(e.target.matches('[data-layer-search]')){renderLayerPanel();return;}
  var input=e.target.closest('[data-cad3d-layer-action="color"]');if(!input)return;
  var l=layers.find(function(item){return item.id===input.dataset.layerId;});if(l)l.color=input.value;
 });
 root.querySelector('.layerPanel').addEventListener('change',function(e){if(e.target.matches('[data-cad3d-layer-action="color"]'))cad3dHistoryCapture();});
 renderDraftModes();renderLayerPanel();
 root.addEventListener('click',function(e){
  // Root delegation survives dragging MODIFY to a different dock or floating slot.
  var button=e.target.closest('.cad3dHistoryButton[data-history]');
  if(!button||button.disabled)return;
  if(button.dataset.history==='undo')cad3dUndo();
  if(button.dataset.history==='redo')cad3dRedo();
 });
 // Property-slider dragging counts as a single edit.
 root.querySelector('.props').addEventListener('pointerdown',function(e){
  if(e.target.matches('input[type=range][data-opening-param]'))cad3dHistory.suspended++;
 },true);
 var finishHistorySlider=function(){
  if(cad3dHistory.suspended>0){cad3dHistory.suspended=0;cad3dHistoryCapture();}
 };
 window.addEventListener('pointerup',finishHistorySlider);
 window.addEventListener('pointercancel',finishHistorySlider);
 cad3dHistoryStart();
 root.querySelector('.props').addEventListener('input',function(e){
  var field=e.target.closest('input[type="range"][data-opening-param]');
  if(!field)return;
  var host=records.find(function(r){return selected.length===1&&r.id===selected[0]&&editableRecord(r);});
  var op=(host?.openings||[]).find(function(o){return o.id===Number(field.dataset.openingParam);});
  if(!op||!['openAngle','openPercent'].includes(field.dataset.param))return;
  op[field.dataset.param]=Number(field.value);
  var output=root.querySelector('[data-opening-value="'+op.id+'"]');
  if(output)output.textContent=field.value+(field.dataset.param==='openPercent'?'%':'°');
  redraw();
 });
 root.querySelector('.props').addEventListener('change',change);
 root.querySelector('.props').addEventListener('click',clickProps);
 bind3DGripOverlay(root.querySelector('.cad3dGripLayer'));
 root.querySelector('.cad3dContextMenu').addEventListener('click',function(e){
  var cmd=e.target.closest('[data-context-action]')?.dataset.contextAction;
  if(!cmd)return;
  hideObjectContextMenu();
  if(cmd.startsWith('cmd:')){cad3dContextRun(cmd.slice(4));}
  else if(cmd.startsWith('snap3d:')){cad3dSnapOverride=Number(cmd.slice(7));cad3dOneShotSnap=null;text('3D snap override · next XYZ point (WebGL)');}
  else if(cmd.startsWith('onesnap:')){cad3dSnapOverride=0;cad3dOneShotSnap=cmd.slice(8);text('OSNAP '+cad3dOneShotSnap+' · next XY point');}
  else if(cmd==='repeat')cad3dRightEnter();
  else if(cmd==='navexit'){action('select');if(viewMode==='walk')cad3dRestorePerspective();cad3dEndZoom();}
  else if(cmd==='navpan')cad3dGiroSelect('hand');
  else if(cmd==='visualstyles')root.querySelector('.styleLaunch')?.click();
  else if(cmd==='grid')toggleDraftMode('grid');
  else if(cmd==='selectall')cad3dSelectAll();
  else if(cmd==='closepoly'){cad3dDraftProfile.closed=true;cad3dFinishPolyline();}
  else if(cmd==='undovertex'){cad3dDraftProfile.pop();cad3dUpdateDraftPreview();}
  else if(cmd==='wall'){selectedOpeningId=null;renderProps();highlight();}
  else if(cmd==='properties')focus3DProperties();
  else if(cmd==='enter')cad3dRightEnter();
  else if(cmd==='cancel'){root.querySelector('#cad3dCommand').value='';setPlacement(null);cad3dEndZoom();text('Command cancelled');}
  else if(cmd==='snap'||cmd==='ortho')toggleDraftMode(cmd==='snap'?'osnap':'ortho');
  else if(cmd==='deselect'){selected=[];selectedOpeningId=null;highlight();renderProps();}
  else if(cmd==='undo')cad3dUndo();
  else if(cmd==='redo')cad3dRedo();
  else if(cmd==='fit')fit3DModel();
  else if(cmd==='massprop')cad3dMassReport();
  else if(cmd==='toolbars')cad3dToolbarMenu?.open(e);
  else if(['move','copy','rotate','erase'].includes(cmd))action(cmd);
 });
 root.addEventListener('pointerdown',function(e){
  if(!e.target.closest('.cad3dContextMenu'))hideObjectContextMenu();
 });
 var palette=root.querySelector('.archPalette');
 palette.addEventListener('click',clickArchPalette);
 palette.addEventListener('pointerdown',beginArchGesture);
 // Make the complete gallery a free floating workspace panel (not clipped by the viewport).
 root.appendChild(palette);
 cad3dWatchPaletteResize('architecture',palette);
 if(cad3dPaletteRestore('architecture',palette)){
  var wasHidden=palette.hidden;palette.hidden=false;
  cad3dPaletteConstrain(palette);palette.hidden=wasHidden;
 }
 palette.addEventListener('pointerdown',function(){cad3dBringPaletteFront(palette);});

 root.querySelector('.archLaunch').addEventListener('click',function(){objectMenu.open=false;showArchPalette(palette.hidden);});
 renderArchPalette();
 cad3dBindSidebarPalettes();
 cad3dArchRestoreDocking();
 root.querySelector('[data-open-local]').addEventListener('click',function(){action('open');});
 cad3dBindFileMenu();
 root.querySelector('.fileInput').addEventListener('change',cad3dOpenLocalFile);
 root.querySelector('.cadInput').addEventListener('change',importCADFile);
 observer=new ResizeObserver(function(){resize();});
 observer.observe(root.querySelector('.view'));
}
function moveWindow(e){
 if(e.button!==0||e.target.closest('button'))return;
 e.preventDefault();var head=root.querySelector('.head'),r=root.getBoundingClientRect();
 if(restoredWindow){var fraction=clamp((e.clientX-r.left)/Math.max(1,r.width),0,1);toggleMaximize();r=root.getBoundingClientRect();root.style.left=clamp(e.clientX-fraction*r.width,0,Math.max(0,window.innerWidth-r.width))+'px';root.style.top=clamp(e.clientY-16,0,Math.max(0,window.innerHeight-r.height))+'px';r=root.getBoundingClientRect();}
 winDrag={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top};head.setPointerCapture(e.pointerId);
 function move(ev){if(!winDrag||ev.pointerId!==winDrag.id)return;root.style.left=clamp(ev.clientX-winDrag.dx,0,window.innerWidth-80)+'px';root.style.top=clamp(ev.clientY-winDrag.dy,0,window.innerHeight-50)+'px';}
 function done(ev){if(!winDrag||ev.pointerId!==winDrag.id)return;winDrag=null;head.removeEventListener('pointermove',move);head.removeEventListener('pointerup',done);head.removeEventListener('pointercancel',done);head.removeEventListener('lostpointercapture',done);}
 head.addEventListener('pointermove',move);head.addEventListener('pointerup',done);head.addEventListener('pointercancel',done);head.addEventListener('lostpointercapture',done);
}

function toggleMaximize(){
 if(!root)return;
 if(restoredWindow){
  root.style.left=restoredWindow.left;root.style.top=restoredWindow.top;root.style.width=restoredWindow.width;root.style.height=restoredWindow.height;
  restoredWindow=null;root.querySelector('[data-max]').textContent='□';
 }else{
  const r=root.getBoundingClientRect();
  restoredWindow={left:root.style.left||r.left+'px',top:root.style.top||r.top+'px',width:root.style.width||r.width+'px',height:root.style.height||r.height+'px'};
  root.style.left='10px';root.style.top='10px';root.style.width='calc(100vw - 20px)';root.style.height='calc(100vh - 20px)';
  root.querySelector('[data-max]').textContent='▣';
 }
 resize();
}
function beginSideResize(e){
 if(e.button!==0)return;
 e.preventDefault();e.stopPropagation();
 var handle=e.currentTarget,side=root.querySelector('.side'),w=side.getBoundingClientRect().width,x=e.clientX,id=e.pointerId;
 handle.setPointerCapture(id);
 function move(ev){if(ev.pointerId!==id)return;side.style.width=clamp(w+x-ev.clientX,155,Math.max(155,root.clientWidth*.65))+'px';resize();}
 function end(ev){if(ev.pointerId!==id)return;handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',end);}
 handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end);
}
function beginResize(e){
 if(e.button!==0)return;
 e.preventDefault();e.stopPropagation();
 if(restoredWindow)toggleMaximize();
 var grip=e.currentTarget,rect=root.getBoundingClientRect();
 var axis=grip.dataset.resize||'xy';
 var start={id:e.pointerId,x:e.clientX,y:e.clientY,w:rect.width,h:rect.height};
 grip.setPointerCapture(e.pointerId);
 var move=function(ev){
  if(ev.pointerId!==start.id)return;
  var minW=Math.min(360,window.innerWidth-16),maxW=Math.max(minW,window.innerWidth-root.getBoundingClientRect().left-4);
  var minH=Math.min(250,window.innerHeight-16),maxH=Math.max(minH,window.innerHeight-root.getBoundingClientRect().top-4);
  if(axis.includes('x'))root.style.width=clamp(start.w+ev.clientX-start.x,minW,maxW)+'px';
  if(axis.includes('y'))root.style.height=clamp(start.h+ev.clientY-start.y,minH,maxH)+'px';
  resize();
 };
 var end=function(ev){
  if(ev.pointerId!==start.id)return;
  grip.removeEventListener('pointermove',move);grip.removeEventListener('pointerup',end);grip.removeEventListener('pointercancel',end);
  resize();
 };
 grip.addEventListener('pointermove',move);
 grip.addEventListener('pointerup',end);
 grip.addEventListener('pointercancel',end);
}
function layerForRecord(r){return layers.find(function(l){return l.id===(r.layerId||'0');})||layers[0];}
function visibleRecord(r){const layer=layerForRecord(r);return layer.visible&&!layer.frozen;}
function editableRecord(r){var layer=layerForRecord(r);return layer.visible&&!layer.frozen&&!layer.locked;}
function layerOptions(id){
 return layers.map(function(l){return '<option value="'+escapeHtml(l.id)+'"'+(l.id===id?' selected':'')+'>'+escapeHtml(l.name)+'</option>';}).join('');
}
function renderLayerPanel(){
 var panel=root.querySelector('.layerPanel'),layer=layerForRecord({layerId:currentLayer});
 panel.querySelector('select').innerHTML=layerOptions(layer.id);
 panel.querySelector('[data-layer-toggle=visible]').textContent=layer.visible?'Hide':'Show';
 panel.querySelector('[data-layer-toggle=locked]').textContent=layer.locked?'Unlock':'Lock';
 panel.querySelector('[data-layer-toggle=freeze]').textContent=layer.frozen?'Descongelar':'Congelar';
 panel.querySelector('[data-layer-toggle=unisolate]').disabled=!layers.some(l=>typeof l.isoVisible==='boolean');
 var list=panel.querySelector('.cad3dLayerList'),counts=new Map();for(const r of records){const id=r.layerId||'0';counts.set(id,(counts.get(id)||0)+1);}
 const query=(panel.querySelector('[data-layer-search]')?.value||'').trim().toLocaleLowerCase();
 if(list)list.innerHTML=layers.filter(l=>!query||l.name.toLocaleLowerCase().includes(query)).map(function(l){
  var color=/^#[0-9a-f]{6}$/i.test(l.color||'')?l.color:'#92b3c8';
  return '<div class="cad3dLayerRow'+(l.id===currentLayer?' cad3dLayerCurrent':'')+'">'+
   '<button type="button" data-cad3d-layer-action="visible" data-layer-id="'+escapeHtml(l.id)+'" title="Mostrar u ocultar">'+(l.visible?'◉':'○')+'</button>'+
   '<button type="button" data-cad3d-layer-action="locked" data-layer-id="'+escapeHtml(l.id)+'" title="Bloquear o desbloquear">'+(l.locked?'🔒':'♢')+'</button>'+
   '<input type="color" data-cad3d-layer-action="color" data-layer-id="'+escapeHtml(l.id)+'" aria-label="Color de capa" value="'+color+'">'+
   '<button type="button" class="cad3dLayerName" data-cad3d-layer-action="select" data-layer-id="'+escapeHtml(l.id)+'" aria-pressed="'+(l.id===currentLayer)+'">'+(l.frozen?'❄ ':'')+escapeHtml(l.name)+' · '+(counts.get(l.id)||0)+'</button></div>';
 }).join('');
}
// Isolation changes visibility only, preserving each layer's original state.
function cad3dIsolationPlan(list,keep,restore){
 const saved=list.some(l=>typeof l.isoVisible==='boolean');
 if(restore&&!saved)return null;
 return list.map(l=>{
  const n={...l};
  if(restore){if(typeof n.isoVisible==='boolean')n.visible=n.isoVisible;delete n.isoVisible;}
  else{if(typeof n.isoVisible!=='boolean')n.isoVisible=n.visible!==false;n.visible=keep.has(n.id)&&n.isoVisible;}
  return n;
 });
}
function cad3dIsolateLayers(restore=false){
 const ids=new Set(selected),keep=new Set(records.filter(r=>ids.has(r.id)&&visibleRecord(r)).map(r=>r.layerId||'0'));
 if(!restore&&!keep.size)return text('LAYISO · Seleccioná objetos en las capas a aislar');
 const next=cad3dIsolationPlan(layers,keep,restore);
 if(!next)return text('LAYUNISO · No hay capas aisladas');
 layers=next;
 if(!restore&&!keep.has(currentLayer))currentLayer=next.find(l=>keep.has(l.id)&&l.visible&&!l.locked&&!l.frozen)?.id||currentLayer;
 const editable=new Set(records.filter(editableRecord).map(r=>r.id));selected=selected.filter(id=>editable.has(id));
 renderLayerPanel();redraw();renderProps();
 text(restore?'LAYUNISO · Visibilidad anterior restaurada':'LAYISO · '+keep.size+' capa(s) aislada(s)');
}
function cad3dMergeLayerPlan(list,objects,sourceId,targetId){
 const source=list.find(l=>l.id===sourceId),target=list.find(l=>l.id===targetId);
 if(!source||!target||source===target||source.id==='0'||source.locked||source.frozen||target.locked||target.frozen||!target.visible)return null;
 if(list.some(l=>typeof l.isoVisible==='boolean'))return null;
 return {layers:list.filter(l=>l!==source),moved:objects.filter(r=>(r.layerId||'0')===sourceId),target};
}
function cad3dMergeLayer(){
 const source=layers.find(l=>l.id===currentLayer);
 if(!source||source.id==='0')return text('LAYMRG · Elegí una capa de origen distinta de 0');
 const name=window.prompt('Fusionar '+source.name+' en la capa de destino:',layers.find(l=>l!==source&&l.visible&&!l.locked&&!l.frozen)?.name||'0');
 if(name===null)return;
 const target=layers.find(l=>l.name.toLowerCase()===name.trim().toLowerCase());
 const plan=cad3dMergeLayerPlan(layers,records,source.id,target?.id);
 if(!plan)return text('LAYMRG · Capas inválidas, protegidas o aislamiento activo');
 if(!window.confirm('Mover '+plan.moved.length+' objeto(s) a '+plan.target.name+' y eliminar '+source.name+'? Ctrl+Z deshace.'))return;
 cad3dHistoryStart();
 for(const r of plan.moved)r.layerId=plan.target.id;
 layers=plan.layers;currentLayer=plan.target.id;renderLayerPanel();redraw();renderProps();
 text('LAYMRG · '+plan.moved.length+' objeto(s) reasignados');
}
function cad3dSelectLayer(){
 const ids=records.filter(r=>(r.layerId||'0')===currentLayer&&editableRecord(r)).map(r=>r.id);
 selected=ids;selectedOpeningId=null;highlight();renderProps();text('LAYSELECT · '+ids.length+' objeto(s)');
}
function changeLayer(kind){
 if(kind==='merge')return cad3dMergeLayer();
 if(kind==='selectobjects')return cad3dSelectLayer();
 if(kind==='isolate'||kind==='unisolate')return cad3dIsolateLayers(kind==='unisolate');
 const active=layerForRecord({layerId:currentLayer});
 if(kind==='freeze'){
  active.frozen=!active.frozen;
 }else if(kind==='rename'){
  if(active.id==='0')return text('No se puede renombrar la capa 0');
  const name=window.prompt('Nuevo nombre de capa 3D',active.name)?.trim().slice(0,60);
  if(!name||name===active.name)return;
  if(layers.some(l=>l!==active&&l.name.toLowerCase()===name.toLowerCase()))return text('Ya existe una capa con ese nombre');
  active.name=name;
 }else if(kind==='assign'){
  if(!active.visible||active.locked||active.frozen)return text('La capa de destino debe estar visible, descongelada y desbloqueada');
  const ids=new Set(selected),items=records.filter(r=>ids.has(r.id)&&editableRecord(r));
  if(!items.length)return text('Seleccioná objetos 3D editables');
  for(const r of items)r.layerId=active.id;
 }else if(kind==='delete'){
  if(active.id==='0')return text('La capa 0 no se elimina');
  if(records.some(r=>(r.layerId||'0')===active.id))return text('La capa contiene objetos; reasignalos primero');
  layers=layers.filter(l=>l!==active);currentLayer='0';
 }else if(kind==='add'){
  var name=window.prompt('Nombre de la capa 3D','Capa '+layers.length)?.trim();
  if(!name)return;
  if(layers.length>=100||layers.some(function(l){return l.name.toLowerCase()===name.toLowerCase();}))return text('Usá un nombre de capa único · máximo 100 capas');
  currentLayer='layer-'+serial++;
  layers.push({id:currentLayer,name:name.slice(0,60),visible:true,locked:false});
 }else{
  var layer=layerForRecord({layerId:currentLayer});layer[kind]=!layer[kind];
 }
 selected=selected.filter(function(id){return records.some(function(r){return r.id===id&&editableRecord(r);});});
 renderLayerPanel();redraw();renderProps();
}
function cad3dBounds(modelOnly){
 var b={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity};
 function add(x,y,z){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return;
  b.minX=Math.min(b.minX,x);b.maxX=Math.max(b.maxX,x);
  b.minY=Math.min(b.minY,y);b.maxY=Math.max(b.maxY,y);
  b.minZ=Math.min(b.minZ,z);b.maxZ=Math.max(b.maxZ,z);
 }
 records.filter(visibleRecord).forEach(function(r){
  var halfW=(r.w||r.radius*2||2)/2,halfD=(r.d||r.radius*2||2)/2;
  if(r.type==='sphere')halfW=halfD=r.radius||1;
  var angle=(r.rot||0)*Math.PI/180;
  var ex=Math.abs(Math.cos(angle))*halfW+Math.abs(Math.sin(angle))*halfD;
  var ey=Math.abs(Math.sin(angle))*halfW+Math.abs(Math.cos(angle))*halfD;
  var height=r.type==='sphere'?(r.radius||1)*2:(r.h||2)+(r.type==='stair'?finite(r.railHeight,.95):r.type==='railing'?Math.max(0,finite(r.railRise,0)):0);
  add((r.x||0)-ex,(r.y||0)-ey,r.z||0);
  add((r.x||0)+ex,(r.y||0)+ey,(r.z||0)+height);
  if(r.type==='stair'&&cad3dStairRadial(r)){
   var rad=cad3dRadialStairPlan(r).outer;add(r.x-rad,r.y-rad,r.z);add(r.x+rad,r.y+rad,r.z+height);
  }else if(r.type==='stair'&&cad3dStairLayout(r)!=='straight'){
   var p=cad3dStairLayoutPlan(r);p.flights.concat([p.landing]).forEach(function(f){var a=(f.rot||0)*Math.PI/180,co=Math.cos(a),si=Math.sin(a),depth=f.d||r.d;[-1,1].forEach(i=>[-1,1].forEach(j=>{var x=i*f.w/2,y=j*depth/2,q=cad3dStairLocalWorld(r,f.x+x*co-y*si,f.y+x*si+y*co,0);add(q.x,q.y,q.z);add(q.x,q.y,q.z+height);}));});
  }
  if(r.type==='profile2d'&&Array.isArray(r.profilePoints)){
   var c=Math.cos(angle),sn=Math.sin(angle);
   r.profilePoints.forEach(function(p){add((r.x||0)+p[0]*c-p[1]*sn,(r.y||0)+p[0]*sn+p[1]*c,r.z||0);});
  }
 });
 if(!modelOnly&&underlay&&Array.isArray(underlay.segments)){
  var planZ=Number.isFinite(underlay.elevation)?underlay.elevation:0;
  underlay.segments.forEach(function(p){if(p.length>=4){add(p[0],p[1],planZ);add(p[2],p[3],planZ);}});
 }
 if(!Number.isFinite(b.minX))return {x:0,y:0,z:0,span:24,width:24,depth:24,height:4,empty:true};
 var width=Math.max(.1,b.maxX-b.minX),depth=Math.max(.1,b.maxY-b.minY),height=Math.max(.1,b.maxZ-b.minZ);
 return {x:(b.minX+b.maxX)/2,y:(b.minY+b.maxY)/2,z:(b.minZ+b.maxZ)/2,
  width:width,depth:depth,height:height,span:Math.max(2,width,depth,height*2),empty:false};
}
function fit3DModel(){
 var b=cad3dBounds(),view=root?.querySelector('.view');
 if(b.empty){text('No hay objetos visibles para centrar');return false;}
 if(!target)target=T?new T.Vector3(b.x,b.y,b.z):{x:b.x,y:b.y,z:b.z};
 else {target.x=b.x;target.y=b.y;target.z=b.z;}
 var aspect=view?Math.max(.25,view.clientWidth/Math.max(1,view.clientHeight)):1.5;
 if(viewMode==='ortho'){
  // OrthographicCamera half-height equals orbit.dist * .38.
  var top=activeView==='top'||activeView==='bottom';
  var spanX=top?b.width:b.span,spanY=top?b.depth:b.span;
  var half=Math.max(spanY/2,spanX/(2*aspect)) * 1.25;
  orbit.dist=clamp(half/.38,1.4,450);
 }else{
  var fov=(perspectiveCamera?.fov||35)*Math.PI/180;
  orbit.dist=clamp(b.span*.75/Math.tan(fov/2),2,450);
 }
 applyViewCamera();
 text('Zoom Extents · objetos visibles centrados');
 return true;
}
/* Atmosfera visual, sin alterar la geometría 2D o 3D. */
function read3DEnvironment(){
 var v={sky:MODEL_BACKGROUND,ground:MODEL_GROUND,theme:'gray-medium',customSky:false,customGround:false,showGround:true,clouds:'none'};
 try{
  var p=JSON.parse(localStorage.getItem('blackline-cad3d-environment-v1')||'null');
  if(p&&typeof p==='object'){
   ['sky','ground'].forEach(function(k){if(typeof p[k]==='string'&&/^#[0-9a-f]{6}$/i.test(p[k]))v[k]=p[k];});
   v.customSky=p.customSky===true;v.customGround=p.customGround===true;
   v.theme=p.theme==='custom'?'custom':Object.prototype.hasOwnProperty.call(CAD3D_ENV_THEMES,p.theme)?p.theme:'gray-medium';
   if(p.theme!=='custom'&&!Object.prototype.hasOwnProperty.call(CAD3D_ENV_THEMES,p.theme)){v.customSky=false;v.customGround=false;v.sky=CAD3D_ENV_THEMES['gray-medium'].sky;v.ground=CAD3D_ENV_THEMES['gray-medium'].ground;}
   v.showGround=p.showGround!==false;
   if(['none','scattered','cloudy'].includes(p.clouds))v.clouds=p.clouds;
  }
 }catch(_e){}
 return v;
}
function save3DEnvironment(){
 try{localStorage.setItem('blackline-cad3d-environment-v1',JSON.stringify(environmentSettings));}catch(_e){}
}
function cad3dEnvironmentTheme(){return CAD3D_ENV_THEMES[environmentSettings.theme]||CAD3D_ENV_THEMES['gray-medium'];}
function cad3dSkyColor(){
 var st=CAD3D_SKETCH_PRESETS[renderStyle];
 if(isCad3DWireframe(renderStyle))return '#000000';
 if(environmentSettings.customSky)return environmentSettings.sky;
 if(st)return '#'+st.bg.toString(16).padStart(6,'0');
 if(['hidden','monochrome'].includes(renderStyle))return '#f6f5f1';
 return cad3dEnvironmentTheme().sky;
}
function cad3dGroundColor(){
 var st=CAD3D_SKETCH_PRESETS[renderStyle];
 if(environmentSettings.customGround)return environmentSettings.ground;
 return st?'#'+st.ground.toString(16).padStart(6,'0'):cad3dEnvironmentTheme().ground;
}
function cad3dGridColor(){var st=CAD3D_SKETCH_PRESETS[renderStyle];return st?('#'+st.edge.toString(16).padStart(6,'0')):cad3dEnvironmentTheme().grid;}
function cad3dGridAxisColor(){return cad3dEnvironmentTheme().axis;}
/* Panorama procedimental 360°, nubes al fondo y no sobre los objetos. */
function cad3dMakeClouds(color,mode){
 var c=document.createElement('canvas');c.width=1536;c.height=768;
 var ctx=c.getContext('2d');if(!ctx)return null;
 ctx.fillStyle=color;ctx.fillRect(0,0,c.width,c.height);
 var haze=ctx.createLinearGradient(0,260,0,600);
 haze.addColorStop(0,'rgba(255,255,255,0)');haze.addColorStop(.7,'rgba(255,255,255,.12)');haze.addColorStop(1,'rgba(255,255,255,.02)');
 ctx.fillStyle=haze;ctx.fillRect(0,260,c.width,340);
 var seed=17411;
 function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
 var n=mode==='cloudy'?63:26,alpha=mode==='cloudy'?.65:.49;
 for(var i=0;i<n;i++){
  var x=random()*c.width,y=185+random()*280,w=50+random()*125,h=14+random()*30;
  for(var j=0;j<6;j++){
   var px=x+(random()-.5)*w*1.4,py=y+(random()-.5)*h*1.4,r=w*(.25+random()*.32);
   ctx.save();ctx.translate(px,py);ctx.scale(1,h/w*(1.4+random()));
   var grad=ctx.createRadialGradient(0,0,0,0,0,r);
   grad.addColorStop(0,'rgba(255,255,255,'+alpha+')');
   grad.addColorStop(.62,'rgba(255,255,255,'+(alpha*.7)+')');
   grad.addColorStop(1,'rgba(255,255,255,0)');
   ctx.fillStyle=grad;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.restore();
  }
 }
 var tex=new T.CanvasTexture(c);
 tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
 return tex;
}
function apply3DEnvironment(){
 if(root){
  root.querySelectorAll('[data-environment-color]').forEach(function(input){
   input.value=input.dataset.environmentColor==='sky'?cad3dSkyColor():cad3dGroundColor();
  });
  var ground=root.querySelector('[data-environment-ground]');
  if(ground)ground.checked=environmentSettings.showGround;
  var clouds=root.querySelector('[data-environment-clouds]');
  if(clouds)clouds.value=environmentSettings.clouds;
  var theme=root.querySelector('[data-environment-theme]');
  if(theme)theme.value=environmentSettings.theme;
 }
 if(T&&scene){
  var sky=cad3dSkyColor(),on=environmentSettings.clouds!=='none'&&!['wire2d','wire3d','hidden'].includes(renderStyle);
  var key=on?sky+'/'+environmentSettings.clouds:'';
  if(key!==cloudTextureKey){
   if(cloudTexture){cloudTexture.dispose();cloudTexture=null;}
   cloudTextureKey=key;
   if(on)cloudTexture=cad3dMakeClouds(sky,environmentSettings.clouds);
  }
  scene.background=cloudTexture&&on?cloudTexture:new T.Color(sky);
 }
 if(typeof gridHelper!=='undefined'&&gridHelper&&Array.isArray(gridHelper.material)){
  gridHelper.material[0].color.set(cad3dGridAxisColor());
  gridHelper.material[1].color.set(cad3dGridColor());
 }
 if(sunGround){
  var groundHex=cad3dGroundColor().replace('#',''),groundValue=parseInt(groundHex,16),groundAlbedo='#'+[16,8,0].map(function(shift){return Math.round(((groundValue>>shift)&255)*.24).toString(16).padStart(2,'0');}).join('');
  sunGround.material.color.set(groundAlbedo);
  sunGround.visible=environmentSettings.showGround&&!['hidden','wire2d','wire3d'].includes(renderStyle);
  sunGround.receiveShadow=sunSettings.enabled&&sunSettings.onGround;
 }
 if(fallbackCanvas)fallbackDraw();
}
function applySunSettings(){
 if(root){
  [['enabled',sunSettings.enabled],['ground',sunSettings.onGround],['faces',sunSettings.onFaces]].forEach(function(pair){
   var field=root.querySelector('[data-sun-'+pair[0]+']');if(field)field.checked=pair[1];
  });
  ['azimuth','elevation'].forEach(function(key){
   var input=root.querySelector('[data-sun-setting="'+key+'"]'),output=root.querySelector('[data-sun-'+key+']');
   if(input)input.value=String(sunSettings[key]);if(output)output.textContent=sunSettings[key]+'°';
  });
  root.querySelector('.sunLaunch')?.setAttribute('aria-pressed',String(sunSettings.enabled));
 }
 apply3DEnvironment();
 if(sunAmbient)sunAmbient.intensity=sunSettings.enabled?1.05:1.15;
 if(sunFill)sunFill.intensity=sunSettings.enabled?0.38:0.7;
 if(modelRoot)modelRoot.traverse(function(o){if(o.isMesh){
  o.receiveShadow=sunSettings.enabled&&sunSettings.onFaces&&!['wire2d','wire3d','hidden'].includes(renderStyle);
  o.castShadow=!['wire2d','wire3d','hidden'].includes(renderStyle);
  // Texture overlays and drafting profiles are presentation surfaces, not new solids.
  if(o.userData?.cadWallTexture)o.castShadow=false;
  if(o.userData?.cadGlass||o.userData?.cadProfileFace){o.receiveShadow=false;o.castShadow=false;}
 }});
 if(!sunLight||!T||!scene)return;
 var bounds=cad3dBounds(true),az=sunSettings.azimuth*Math.PI/180,el=sunSettings.elevation*Math.PI/180;
 var radius=Math.max(45,bounds.span*2),range=Math.max(7,Math.min(280,bounds.span*1.25));
 sunLight.target.position.set(bounds.x,bounds.y,bounds.z);if(sunLight.target.parent!==scene)scene.add(sunLight.target);
 sunLight.position.set(bounds.x+radius*Math.cos(el)*Math.cos(az),
  bounds.y+radius*Math.cos(el)*Math.sin(az),bounds.z+radius*Math.sin(el));
 sunLight.target.updateMatrixWorld(true);sunLight.updateMatrixWorld(true);
 sunLight.intensity=sunSettings.enabled?2.35:2.1;
 sunLight.castShadow=sunSettings.enabled;
 sunLight.shadow.mapSize.set(2048,2048);
 var shadowCamera=sunLight.shadow.camera;
 shadowCamera.left=-range;shadowCamera.right=range;
 shadowCamera.top=range;shadowCamera.bottom=-range;
 shadowCamera.near=.5;shadowCamera.far=radius*3.5;
 sunLight.shadow.bias=-.00012;sunLight.shadow.normalBias=.014;sunLight.shadow.radius=2;
 shadowCamera.updateProjectionMatrix();
 if(renderer){renderer.shadowMap.enabled=true;renderer.shadowMap.needsUpdate=true;sunLight.shadow.needsUpdate=true;}
 cad3dSyncCompactBars();
}
function renderDraftModes(){
 root.querySelectorAll('[data-draft-mode]').forEach(function(button){
  button.setAttribute('aria-pressed',String(draftModes[button.dataset.draftMode]));
 });
}
function toggleDraftMode(mode){
 draftModes[mode]=!draftModes[mode];renderDraftModes();
 if(mode==='grid'){if(gridHelper)gridHelper.visible=cad3dShowsGrid();fallbackDraw();}
 if(mode==='dyn'&&!draftModes.dyn)root?.querySelector('.dynReadout')?.removeAttribute('data-show');
 text(mode.toUpperCase()+(draftModes[mode]?' activado':' desactivado'));
}
function setPlacement(which){
 if(dragging?.rectangle){
  var pointer=dragging.id,canvas=renderer?.domElement||fallbackCanvas;
  dragging=null;if(canvas?.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);
 }
 if(which&&cad3dMaterialPaint){
  cad3dMaterialPaint=false;cad3dMaterialRender();
 }
 if(which)cad3dEndZoom();
 cad3dRemoteEpoch++;cad3dRemotePending=false;
 placing=which;firstPoint=null;cursorPoint=null;cad3dDraftProfile=[];
 if(which){
  // All placement commands, including hosted doors/windows, own the left click.
  cad3dNavigationTool='select';root?.querySelector('.view')?.classList.remove('cad3dPanning');cad3dSyncCompactBars();
 }
 cad3dUpdateDraftPreview();
 if(!root)return;
 root.querySelectorAll('.cad3dBar button[data-action]').forEach(function(b){
  var armed=b.dataset.action===which;b.classList.toggle('armed',armed);
  if(!['union','subtract','intersect','erase'].includes(b.dataset.action))b.setAttribute('aria-pressed',String(armed));
 });
 root.querySelector('.archLaunch').classList.toggle('armed',!!ARCH_STYLES[which]);
 root.querySelector('.view').classList.toggle('placing',!!which);
 root.querySelector('.placementGuide').hidden=true;root.querySelector('.snapMarker').hidden=true;
 root.querySelector('.dynReadout').removeAttribute('data-show');
 render3DGrips();
 if(!which)return;
 var openingHost=which==='opening'&&archStyle(which,activePreset.opening).host;
 var instructions={
  wall:'Muro continuo: clic en cada vértice para seguir dibujando · Enter finaliza · Esc cancela',
  stair:'Escalera: dos puntos (caracol/curva: centro y radio exterior) · editá forma, escalones y barandas en Propiedades',
  railing:'Baranda recta: elegí inicio y final del recorrido · editá altura y estilo en Propiedades',
  rectangle:'Rectángulo · marcá dos esquinas opuestas o arrastrá de una a otra',
  ellipse:'Elipse · indicá las esquinas opuestas de su rectángulo envolvente',
  roundrect:'Rectángulo redondeado · dos esquinas · radio '+cad3dRoundRectRadius+' m · comando RADIO valor para ajustarlo',
  slab:'Losa rectangular · marcá dos esquinas opuestas o arrastrá de una a otra',
  floor:'Piso rectangular · marcá dos esquinas opuestas o arrastrá de una a otra',
  door:'Puertas continuas: clic sobre cada muro · Enter o Esc termina',
  window:'Ventanas continuas: clic sobre cada muro · Enter o Esc termina',
  opening:'Vanos continuos: clic sobre '+(openingHost==='slab'?'la losa':'el muro')+' · Enter o Esc termina',
  move:'Move: elegí punto base y destino',copy:'Copy: elegí punto base y destino',
  rotate:'Rotate: escribí los grados en Command y pulsá Enter',dist:'Distancia: elegí dos puntos',
  extrudeface:'Extrude Face: indicá la distancia en Height (m) y hacé clic en una cara de BOX · Esc cancela'
 };
 text((instructions[which]||which.toUpperCase()+': clic en el plano de trabajo para colocar')+' · Esc cancela');
}

function viewAxes(){
 var az=orbit.az, el=viewMode==='walk'?-orbit.el:orbit.el;
 if(Math.abs(el)===Math.PI/2){
  var sign=Math.sign(el);
  return {right:[sign,0,0],up:[0,1,0],back:[0,0,sign]};
 }
 var ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
 return {right:[-sa,ca,0],up:[-ca*se,-sa*se,ce],back:[ca*ce,sa*ce,se]};
}
function fallbackScale(w,h){return Math.max(1,Math.min(w,h))*1.25/orbit.dist;}
function fallbackProjector(){
 var w=fallbackCanvas.clientWidth,h=fallbackCanvas.clientHeight,scale=fallbackScale(w,h);
 var axes=viewAxes(),right=axes.right,up=axes.up;
 return function(x,y,z){
  var dx=x-target.x,dy=y-target.y,dz=z-target.z;
  return {x:w/2+(dx*right[0]+dy*right[1]+dz*right[2])*scale,
   y:h/2-(dx*up[0]+dy*up[1]+dz*up[2])*scale,scale:scale};
 };
}
function fallbackRayAt(e){
 var rect=fallbackCanvas.getBoundingClientRect(),scale=fallbackScale(rect.width,rect.height);
 var u=(e.clientX-rect.left-rect.width/2)/scale,v=(rect.top+rect.height/2-e.clientY)/scale;
 var axes=viewAxes();
 return {origin:[target.x,target.y,target.z].map(function(t,i){return t+u*axes.right[i]+v*axes.up[i]+orbit.dist*axes.back[i];}),
  dir:axes.back.map(function(v){return -v;})};
}
function fallbackGround(e){
 var ray=fallbackRayAt(e);
 if(Math.abs(ray.dir[2])<1e-8)return null;
 var t=-ray.origin[2]/ray.dir[2];
 if(t<0)return null;
 return {x:ray.origin[0]+ray.dir[0]*t,y:ray.origin[1]+ray.dir[1]*t,z:0};
}
function pointOnScreen(point,view){
 if(fallbackCanvas)return fallbackProjector()(point.x,point.y,point.z);
 var q=new T.Vector3(point.x,point.y,point.z).project(camera);
 return {x:(q.x+1)*view.clientWidth/2,y:(1-q.y)*view.clientHeight/2};
}
function worldPerPixel(view){
 return !camera?1/fallbackScale(view.clientWidth,view.clientHeight):viewMode==='ortho'?
  (camera.top-camera.bottom)/Math.max(1,view.clientHeight):
  2*orbit.dist*Math.tan(camera.fov*Math.PI/360)/Math.max(1,view.clientHeight);
}

/* Architectural plan presentation over the parametric 3D model.
   The overlay never replaces or edits actual wall/opening records. */

/* Architectural TOP view: external boundary of the union of wall footprints.
   Render-only; no changes to the underlying editable wall/opening objects. */
var cad3dPlanBoundaryCache={key:null,edges:[]};
function cad3dPlanBoundarySegments(){
 var walls=records.filter(function(r){return r.type==='wall'&&visibleRecord(r);});
 var key=JSON.stringify(walls.map(function(r){return [r.id,r.x,r.y,r.z,r.w,r.d,r.rot,r.openings];}));
 if(cad3dPlanBoundaryCache.key===key)return cad3dPlanBoundaryCache.edges;
 var polys=[];
 walls.forEach(function(r){
  var half=(r.w||0)/2,d=(r.d||.2)/2;if(half<=0||d<=0)return;
  var gaps=(r.openings||[]).filter(function(o){
   return (o.kind==='door'||o.kind==='opening'||o.styleId==='open-door')&&(o.sill||0)<1.55;
  }).map(function(o){return {a:Math.max(-half,(o.offset||0)-(o.w||0)/2),
   b:Math.min(half,(o.offset||0)+(o.w||0)/2)};})
   .filter(function(v){return v.b>v.a;}).sort(function(a,b){return a.a-b.a;});
  var parts=[],start=-half;
  gaps.forEach(function(v){if(v.a>start+.0001)parts.push([start,v.a]);start=Math.max(start,v.b);});
  if(start<half-.0001)parts.push([start,half]);
  var join=wallJoinOffsets(r),ang=(r.rot||0)*Math.PI/180,c=Math.cos(ang),sn=Math.sin(ang);
  function world(x,y){return {x:(r.x||0)+x*c-y*sn,y:(r.y||0)+x*sn+y*c};}
  parts.forEach(function(p){
   var atStart=Math.abs(p[0]+half)<.0001?join.start:null;
   var atEnd=Math.abs(p[1]-half)<.0001?join.end:null;
   var pts=[world(p[0]+(atStart?atStart.minus:0),-d),
    world(p[1]+(atEnd?atEnd.minus:0),-d),
    world(p[1]+(atEnd?atEnd.plus:0),d),
    world(p[0]+(atStart?atStart.plus:0),d)];
   var xs=pts.map(function(v){return v.x;}),ys=pts.map(function(v){return v.y;});
   polys.push({id:r.id,z:r.z||0,pts:pts,
    minX:Math.min.apply(null,xs),maxX:Math.max.apply(null,xs),
    minY:Math.min.apply(null,ys),maxY:Math.max.apply(null,ys)});
  });
 });
 function cross(ax,ay,bx,by){return ax*by-ay*bx;}
 function contains(vertices,p){
  var inside=false;
  for(var i=0,j=vertices.length-1;i<vertices.length;j=i++){
   var a=vertices[i],b=vertices[j];
   if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
 }
 function occupied(pt,z){
  return polys.some(function(p){
   return Math.abs(p.z-z)<.025&&pt.x>=p.minX&&pt.x<=p.maxX&&
    pt.y>=p.minY&&pt.y<=p.maxY&&contains(p.pts,pt);
  });
 }
 var edges=[],eps=1e-8;
 polys.forEach(function(poly){
  for(var i=0;i<poly.pts.length;i++){
   var a=poly.pts[i],b=poly.pts[(i+1)%poly.pts.length];
   var rx=b.x-a.x,ry=b.y-a.y,len2=rx*rx+ry*ry;
   if(len2<1e-12)continue;
   var cuts=[0,1],len=Math.sqrt(len2);
   polys.forEach(function(other){
    if(other===poly||Math.abs(other.z-poly.z)>=.025||
     Math.max(a.x,b.x)<other.minX-eps||Math.min(a.x,b.x)>other.maxX+eps||
     Math.max(a.y,b.y)<other.minY-eps||Math.min(a.y,b.y)>other.maxY+eps)return;
    other.pts.forEach(function(c,j){
     var d=other.pts[(j+1)%other.pts.length],sx=d.x-c.x,sy=d.y-c.y;
     var qx=c.x-a.x,qy=c.y-a.y,den=cross(rx,ry,sx,sy);
     if(Math.abs(den)>1e-12){
      var t=cross(qx,qy,sx,sy)/den,u=cross(qx,qy,rx,ry)/den;
      if(t>eps&&t<1-eps&&u>=-eps&&u<=1+eps)cuts.push(t);
     }else if(Math.abs(cross(qx,qy,rx,ry))<1e-8*len){
      [c,d].forEach(function(pt){
       var t=((pt.x-a.x)*rx+(pt.y-a.y)*ry)/len2;
       if(t>eps&&t<1-eps)cuts.push(t);
      });
     }
    });
   });
   cuts.sort(function(a,b){return a-b;});
   for(var k=1;k<cuts.length;k++){
    var t0=cuts[k-1],t1=cuts[k];if(t1-t0<1e-7)continue;
    var t=(t0+t1)/2,mid={x:a.x+rx*t,y:a.y+ry*t};
    var shift=Math.min(.0003,len*(t1-t0)*.1),nx=-ry/len,ny=rx/len;
    var inL=occupied({x:mid.x+nx*shift,y:mid.y+ny*shift},poly.z);
    var inR=occupied({x:mid.x-nx*shift,y:mid.y-ny*shift},poly.z);
    if(inL!==inR)edges.push({id:poly.id,z:poly.z,
     a:{x:a.x+rx*t0,y:a.y+ry*t0},b:{x:a.x+rx*t1,y:a.y+ry*t1}});
   }
  }
 });
 cad3dPlanBoundaryCache={key:key,edges:edges};
 return edges;
}

function cad3dRenderPlanWalls(){
 if(!root)return;
 var view=root.querySelector('.view');if(!view)return;
 var overlay=view.querySelector('.cad3dPlanWallOverlay');
 if(!overlay){
  overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');
  overlay.classList.add('cad3dPlanWallOverlay');
  overlay.setAttribute('aria-hidden','true');view.appendChild(overlay);
 }
 var top=activeView==='top'||(viewMode==='ortho'&&orbit.el>1.555);
 var plan=top&&['wire2d','wire3d','hidden','shaded','shaded-edges','monochrome'].includes(renderStyle);
 overlay.style.display=plan?'block':'none';
 if(modelRoot){
  // Build membership once instead of scanning all records for each scene group.
  var wallIds=new Set();if(plan)records.forEach(function(r){if(r.type==='wall')wallIds.add(r.id);});
  modelRoot.children.forEach(function(group){
   var wall=wallIds.has(group.userData.owner);
   group.traverse(function(o){if(o.userData&&o.userData.cadSketch)o.visible=!(plan&&wall);});
  });
 }
 if(!plan)return;
 var w=view.clientWidth,h=view.clientHeight;
 overlay.setAttribute('viewBox','0 0 '+w+' '+h);overlay.setAttribute('width',w);
 overlay.setAttribute('height',h);if(w<=0||h<=0)return;
 var xml=[],fmt=function(n){return Number(n).toFixed(2);};
 var color=isCad3DWireframe(renderStyle)?'#ffffff':renderStyle==='shaded-edges'?'#394954':'#43535e';
 var project=function(rec,x,y,z){
  var a=(rec.rot||0)*Math.PI/180,c=Math.cos(a),sn=Math.sin(a);
  return pointOnScreen({x:(rec.x||0)+x*c-y*sn,y:(rec.y||0)+x*sn+y*c,z:(rec.z||0)+(z||0)},view);
 };
 var line=function(a,b,extra){
  xml.push('<line x1="'+fmt(a.x)+'" y1="'+fmt(a.y)+'" x2="'+fmt(b.x)+'" y2="'+fmt(b.y)+'" '+(extra||'')+'/>');
 };
 // Joined outlines: no fake wall caps or interior crossing seams.
 cad3dPlanBoundarySegments().forEach(function(seg){
  var a=pointOnScreen({x:seg.a.x,y:seg.a.y,z:seg.z},view);
  var b=pointOnScreen({x:seg.b.x,y:seg.b.y,z:seg.z},view);
  xml.push('<line x1="'+fmt(a.x)+'" y1="'+fmt(a.y)+'" x2="'+fmt(b.x)+'" y2="'+fmt(b.y)+
   '" stroke="'+color+'" stroke-width="'+(selected.includes(seg.id)?'2.5':'1.6')+
   '" stroke-linecap="square"/>');
 });
 records.filter(function(r){return r.type==='wall'&&visibleRecord(r);}).forEach(function(r){
  var half=(r.w||0)/2,d=(r.d||.2)/2;
  var openings=(r.openings||[]).filter(function(o){
   return (o.kind==='door'||o.kind==='opening'||o.styleId==='open-door')&&(o.sill||0)<1.55;
  }).map(function(o){return {a:Math.max(-half,(o.offset||0)-(o.w||0)/2),
   b:Math.min(half,(o.offset||0)+(o.w||0)/2),o:o};})
   .filter(function(v){return v.b>v.a;});
  xml.push('<g fill="none" stroke="'+color+'" stroke-width="'+(selected.includes(r.id)?'2.5':'1.6')+'">');
  (r.openings||[]).filter(function(o){return o.kind==='window';}).forEach(function(o){
   var x=o.offset||0,ww=o.w||1;
   line(project(r,x-ww/2,-d),project(r,x-ww/2,d),'stroke-width="1.4"');
   line(project(r,x+ww/2,-d),project(r,x+ww/2,d),'stroke-width="1.4"');
   line(project(r,x-ww/2,0),project(r,x+ww/2,0),'stroke-width="1"');
  });
  openings.filter(function(v){return v.o.kind==='door';}).forEach(function(v){
   var o=v.o,width=v.b-v.a,hingeRight=/right/.test(String(o.styleId||''));
   var hx=hingeRight?v.b:v.a;
   line(project(r,hx,0),project(r,hx,hingeRight?width:-width),'stroke-width="1.1"');
  });
  xml.push('</g>');
 });
 overlay.innerHTML=xml.join('');
}

function renderRulers(){
 cad3dRenderPlanWalls();
 var view=root.querySelector('.view'),xRuler=view.querySelector('.rulerX'),yRuler=view.querySelector('.rulerY');
 var visible=activeView==='top'&&view.clientWidth>0&&!!target;
 xRuler.hidden=yRuler.hidden=!visible;view.classList.toggle('planRulers',visible);
 if(!visible)return;
 var unit=worldPerPixel(view),base=Math.pow(10,Math.floor(Math.log10(unit*72))),step=[base,base*2,base*5,base*10].find(function(s){return s>=unit*72;});
 var digits=Math.max(0,-Math.floor(Math.log10(step))),left=target.x-view.clientWidth*unit/2,top=target.y+view.clientHeight*unit/2,markup='';
 for(var x=Math.ceil(left/step)*step;x<left+view.clientWidth*unit;x+=step){
  if((x-left)/unit>24)markup+='<span style="left:'+((x-left)/unit).toFixed(2)+'px">'+x.toFixed(digits)+'</span>';
 }
 xRuler.innerHTML=markup;markup='';
 for(var y=Math.floor(top/step)*step;y>top-view.clientHeight*unit;y-=step){
  var px=(top-y)/unit-16;
  if(px>=0)markup+='<span style="top:'+px.toFixed(2)+'px">'+y.toFixed(digits)+'</span>';
 }
 yRuler.innerHTML=markup;
}
function assistedPoint(p,view){
 if(placing==='move3d')return {x:p.x,y:p.y,z:p.z,snapped:false};
 // CAD2D-style drafting over the 3D XY workplane: ORTHO for lines and
 // polylines, OSNAP on true vertices and midpoints, never the visual grid alone.
 var x=p.x,y=p.y,snapped=false,tol=worldPerPixel(view)*9,nearest=tol*tol;
 var draftPoint=cad3dDraftProfile.length?cad3dDraftProfile[cad3dDraftProfile.length-1]:null;
 var base=draftPoint?{x:draftPoint[0],y:draftPoint[1]}:firstPoint;
 var useOrtho=draftModes.ortho&&base&&['wall','move','copy','line','polyline'].includes(placing);
 var axis=useOrtho?(Math.abs(p.x-base.x)>=Math.abs(p.y-base.y)?'x':'y'):null;
 function consider(sx,sy,kind='END'){
  if(cad3dOneShotSnap&&cad3dOneShotSnap!==kind)return;
  if(!Number.isFinite(sx)||!Number.isFinite(sy))return;
  if(axis==='x'&&Math.abs(sy-base.y)>1e-7||axis==='y'&&Math.abs(sx-base.x)>1e-7)return;
  var dx=sx-p.x,dy=sy-p.y,d=dx*dx+dy*dy;
  if(d<nearest){nearest=d;x=sx;y=sy;snapped=true;}
 }
 if(cad3dOneShotSnap!=='NONE'&&(draftModes.osnap||cad3dOneShotSnap)){
  (underlay?.segments||[]).forEach(function(g){
   consider(g[0],g[1]);consider(g[2],g[3]);consider((g[0]+g[2])/2,(g[1]+g[3])/2,'MID');
  });
  records.forEach(function(r){
   if(!visibleRecord(r))return;
   if(r.type==='profile2d'&&Array.isArray(r.profilePoints)){
    var ang=(r.rot||0)*Math.PI/180,c=Math.cos(ang),sn=Math.sin(ang),pts=r.profilePoints;
    var world=pts.map(function(v){return [(r.x||0)+v[0]*c-v[1]*sn,(r.y||0)+v[0]*sn+v[1]*c];});
    world.forEach(function(v,i){
     consider(v[0],v[1]);
     if(i)consider((v[0]+world[i-1][0])/2,(v[1]+world[i-1][1])/2,'MID');
    });
    if(r.profileClosed&&world.length>2){
     var first=world[0],last=world[world.length-1];
     consider((first[0]+last[0])/2,(first[1]+last[1])/2,'MID');
    }
   }else if(r.type==='wall'){
    var a=(r.rot||0)*Math.PI/180,dx=Math.cos(a)*r.w/2,dy=Math.sin(a)*r.w/2;
    consider(r.x-dx,r.y-dy);consider(r.x+dx,r.y+dy);consider(r.x,r.y,'MID');
   }else consider(r.x,r.y,'CEN');
  });
  cad3dDraftProfile.forEach(function(pt){consider(pt[0],pt[1]);});
 }
 if(axis==='x')y=base.y;
 if(axis==='y')x=base.x;
 return {x:x,y:y,z:0,snapped:snapped};
}
function updatePlacementGuide(e){
 var view=root.querySelector('.view'),marker=view.querySelector('.snapMarker'),guide=view.querySelector('.placementGuide');
 var snap3d=cad3dSnapAt(e),raw=snap3d||groundAt(e);
 if(!raw){marker.hidden=true;guide.hidden=true;if(cad3dIsRectangle(placing))cad3dUpdateDraftPreview();return;}
 cursorPoint=snap3d||(placing?assistedPoint(raw,view):raw);
 if(cad3dIsRectangle(placing)||cad3dDraftProfile.length)cad3dUpdateDraftPreview(cursorPoint);
 root.querySelector('.draftCoordinates').textContent='X: '+cursorPoint.x.toFixed(2)+' · Y: '+cursorPoint.y.toFixed(2)+' · Z: '+(cursorPoint.z||0).toFixed(2)+' m';
 if(!placing)return;
 var p=pointOnScreen(cursorPoint,view);
 Object.assign(marker.style,{left:p.x+'px',top:p.y+'px'});marker.hidden=!cursorPoint.snapped;
 if(!firstPoint||cad3dIsRectangle(placing)){guide.hidden=true;return;}
 var start=pointOnScreen(firstPoint,view),dx=p.x-start.x,dy=p.y-start.y;
 Object.assign(guide.style,{left:start.x+'px',top:start.y+'px',width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'});
 guide.hidden=false;
}
function fallbackPolygon(points,fill,stroke,width){
 var g=fallbackCtx;if(!points.length)return;
 g.beginPath();g.moveTo(points[0].x,points[0].y);for(var i=1;i<points.length;i++)g.lineTo(points[i].x,points[i].y);g.closePath();
 var wire=isCad3DWireframe(renderStyle);
 g.fillStyle=isCad3DSketch(renderStyle)||renderStyle==='hidden'?'#f8f6ef':
  renderStyle==='monochrome'?'#e1e3e4':renderStyle==='realistic'?'#aa9b86':fill;
 if(!wire){g.globalAlpha=renderStyle==='xray'?.26:1;g.fill();g.globalAlpha=1;}
 g.strokeStyle=wire?'#ffffff':['sketch','hidden'].includes(renderStyle)?'#303537':stroke;
 g.lineWidth=['sketch','wire2d','wire3d'].includes(renderStyle)?1.2:(width||1);g.stroke();
}
function fallbackBox(project,rec,w,d,h,x,y,z,color,slope){
 var a=(rec.rot||0)*Math.PI/180,c=Math.cos(a),ss=Math.sin(a);
 var pts=[];
 for(var iz=0;iz<=1;iz++)for(var iy=0;iy<=1;iy++)for(var ix=0;ix<=1;ix++){
  var lx=x+(ix-.5)*w,ly=y+(iy-.5)*d;
  pts.push(project(rec.x+lx*c-ly*ss,rec.y+lx*ss+ly*c,rec.z+z+iz*h+lx*(slope||0)));
 }
 var selectedObject=selected.includes(rec.id);
 var stroke=selectedObject?'#efc978':'#5a7585';
 var faces=[
  {v:[0,1,3,2],fill:'#243440'},{v:[4,6,7,5],fill:color||'#617788'},
  {v:[0,4,5,1],fill:'#2e4554'},{v:[2,3,7,6],fill:'#395569'},
  {v:[0,2,6,4],fill:'#425a68'},{v:[1,5,7,3],fill:'#4e6a7b'}
 ];
 faces.sort(function(a,b){return b.v.reduce(function(n,i){return n+pts[i].y;},0)-a.v.reduce(function(n,i){return n+pts[i].y;},0);});
 faces.forEach(function(face){fallbackPolygon(face.v.map(function(i){return pts[i];}),face.fill,stroke,selectedObject?1.8:.85);});
 if(renderStyle==='wire2d'){
  fallbackCtx.fillStyle='#ffffff';
  pts.forEach(function(p){fallbackCtx.beginPath();fallbackCtx.arc(p.x,p.y,2,0,Math.PI*2);fallbackCtx.fill();});
 }
}
function fallbackDraw(){
 if(!fallbackCanvas||!fallbackCtx||root?.hidden)return;
 var ctx=fallbackCtx,w=fallbackCanvas.clientWidth,h=fallbackCanvas.clientHeight;
 if(w<=0||h<=0)return;
 var projection=fallbackProjector(),wire=isCad3DWireframe(renderStyle);
 ctx.clearRect(0,0,w,h);
 if(environmentSettings.showGround&&!isCad3DWireframe(renderStyle)&&renderStyle!=='hidden'){
  var bg=ctx.createLinearGradient(0,0,0,h),horizon=clamp(h*.48,0,h);
  bg.addColorStop(0,cad3dSkyColor());bg.addColorStop(Math.max(0,Math.min(1,horizon/Math.max(1,h))),cad3dSkyColor());bg.addColorStop(Math.max(0,Math.min(1,(horizon+1)/Math.max(1,h))),cad3dGroundColor());bg.addColorStop(1,cad3dGroundColor());
  ctx.fillStyle=bg;
 }else ctx.fillStyle=cad3dSkyColor();
 ctx.fillRect(0,0,w,h);
 ctx.lineWidth=.65;ctx.strokeStyle=cad3dGridColor();
 if(!cad3dSketchCleanCapture&&cad3dShowsGrid())for(var i=-20;i<=20;i++){
  var a=projection(i,-20,0),b=projection(i,20,0),c=projection(-20,i,0),d=projection(20,i,0);
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.moveTo(c.x,c.y);ctx.lineTo(d.x,d.y);ctx.stroke();
 }
 if(!wire&&!cad3dSketchCleanCapture){
  var origin=projection(0,0,0);
  ctx.strokeStyle=isCad3DSketch(renderStyle)?'#8d918e':'#7191a2';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(origin.x-4,origin.y);ctx.lineTo(origin.x+4,origin.y);ctx.moveTo(origin.x,origin.y-4);ctx.lineTo(origin.x,origin.y+4);ctx.stroke();
 }
 if(!cad3dSketchCleanCapture&&underlay?.segments?.length){
  ctx.strokeStyle=wire?'#ffffff':'#83a9c4';ctx.lineWidth=1.1;ctx.setLineDash([]);
  ctx.beginPath();
  underlay.segments.forEach(function(p){
   var z=Number.isFinite(underlay.elevation)?underlay.elevation:0;
   var a=projection(p[0],p[1],z),b=projection(p[2],p[3],z);
   if((a.x<0&&b.x<0)||(a.x>w&&b.x>w)||(a.y<0&&b.y<0)||(a.y>h&&b.y>h))return;
   ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
  });
  ctx.stroke();
 }
 records.filter(visibleRecord).forEach(function(rec){
  if(rec.type==='profile2d'){
   var points=rec.profilePoints||[],angle=(rec.rot||0)*Math.PI/180,c=Math.cos(angle),sn=Math.sin(angle);
   ctx.beginPath();points.forEach(function(p,i){var x=rec.x+c*p[0]-sn*p[1],y=rec.y+sn*p[0]+c*p[1],v=projection(x,y,rec.z||0);if(i)ctx.lineTo(v.x,v.y);else ctx.moveTo(v.x,v.y);});
   if(rec.profileClosed)ctx.closePath();
   var active=selected.includes(rec.id);
   if(!wire&&active&&rec.profileClosed){ctx.fillStyle='rgba(255,205,96,.19)';ctx.fill();}
   ctx.strokeStyle=wire?'#ffffff':active?'#ffcf60':'#82c6df';ctx.lineWidth=active?2.6:1.6;ctx.stroke();
   if(wire&&rec.extrudedHeight>0&&rec.profileClosed){
    var tops=points.map(function(p){return projection(rec.x+c*p[0]-sn*p[1],rec.y+sn*p[0]+c*p[1],(rec.z||0)+rec.extrudedHeight);});
    ctx.beginPath();points.forEach(function(p,i){
     var bottom=projection(rec.x+c*p[0]-sn*p[1],rec.y+sn*p[0]+c*p[1],rec.z||0),next=tops[(i+1)%tops.length];
     ctx.moveTo(bottom.x,bottom.y);ctx.lineTo(tops[i].x,tops[i].y);ctx.lineTo(next.x,next.y);
    });ctx.stroke();
   }
   if(active)points.forEach(function(p){var x=rec.x+c*p[0]-sn*p[1],y=rec.y+sn*p[0]+c*p[1],v=projection(x,y,rec.z||0);ctx.fillStyle='#ffcf60';ctx.fillRect(v.x-3.5,v.y-3.5,7,7);});
  }else if(rec.type==='stair'&&cad3dStairRadial(rec)){
   cad3dFallbackRadialStair(projection,rec);
  }else if(rec.type==='stair'&&cad3dStairLayout(rec)!=='straight'){
   var plan=cad3dStairLayoutPlan(rec);plan.flights.forEach(function(f){var world=cad3dStairLocalWorld(rec,f.x,f.y,f.z),fr=Object.assign(cad3dStairFlightRecord(rec,f),world,{rot:(rec.rot||0)+f.rot}),st=cad3dStairSpec(fr);for(var i=0;i<st.n;i++){var h=(i+1)*st.rise;fallbackBox(projection,fr,st.going,st.width,h,-st.run/2+st.going*(i+.5),0,0,'#a5abb1');}if(['left','right','both'].includes(fr.rails)){var sides=fr.rails==='both'?[-1,1]:[fr.rails==='left'?-1:1];sides.forEach(function(side){var a=cad3dStairLocalWorld(fr,-st.run/2,side*(st.width/2-.055),st.rise+finite(fr.railHeight,.95)),b=cad3dStairLocalWorld(fr,st.run/2,side*(st.width/2-.055),fr.h+finite(fr.railHeight,.95)),v=projection(a.x,a.y,a.z),w=projection(b.x,b.y,b.z);ctx.beginPath();ctx.moveTo(v.x,v.y);ctx.lineTo(w.x,w.y);ctx.strokeStyle='#b5bdc3';ctx.stroke();});}});var p=plan.landing,t=cad3dStairLandingThickness(rec,p);fallbackBox(projection,rec,p.w,p.d,t,p.x,p.y,p.z-t,'#a5abb1');
  }else if(rec.type==='stair'){
   var st=cad3dStairSpec(rec);
   for(var i=0;i<st.n;i++){
    var top=(i+1)*st.rise,build=cad3dStairConstruction(rec),bottom=build==='open'?top-cad3dTreadThickness(rec,st):build==='waist'?Math.max(0,i*st.rise-clamp(finite(rec.waistThickness,.18),.08,.40)):0;
    fallbackBox(projection,rec,st.going+.001,st.width,top-bottom,-st.run/2+st.going*(i+.5),0,bottom,'#a5abb1');
   }
   if(['left','right','both'].includes(rec.rails)){
    var ca=Math.cos(rec.rot*Math.PI/180),sa=Math.sin(rec.rot*Math.PI/180),sides=rec.rails==='both'?[-1,1]:[rec.rails==='left'?-1:1];
    sides.forEach(function(sign){
     var y=sign*(st.width/2-.055),rh=finite(rec.railHeight,.95),prev=null;
     for(var i=0;i<=st.n;i++){
      var x=-st.run/2+st.run*i/st.n,z=Math.min(st.n,Math.max(1,i))*st.rise+rh;
      var a=projection(rec.x+x*ca-y*sa,rec.y+x*sa+y*ca,rec.z+z);
      if(prev){ctx.strokeStyle=wire?'#ffffff':'#b5bdc3';ctx.lineWidth=2;
       ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(a.x,a.y);ctx.stroke();}
      prev=a;
     }
    });
   }
  }else if(rec.type==='railing'){
   var ca=Math.cos(rec.rot*Math.PI/180),sa=Math.sin(rec.rot*Math.PI/180),rise=finite(rec.railRise,0);
   ctx.strokeStyle=wire?'#ffffff':'#a5becd';ctx.lineWidth=3;
   var a=projection(rec.x-rec.w/2*ca,rec.y-rec.w/2*sa,rec.z+rec.h);
   var b=projection(rec.x+rec.w/2*ca,rec.y+rec.w/2*sa,rec.z+rec.h+rise);
   ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
   var count=Math.max(1,Math.ceil(rec.w/clamp(rec.postSpacing||1,.35,3)));
   for(var k=0;k<=count;k++){
    var t=k/count,x=(t-.5)*rec.w,z=t*rise;
    var foot=projection(rec.x+x*ca,rec.y+x*sa,rec.z+z);
    var top=projection(rec.x+x*ca,rec.y+x*sa,rec.z+z+rec.h);
    ctx.beginPath();ctx.moveTo(foot.x,foot.y);ctx.lineTo(top.x,top.y);ctx.stroke();
   }
  }else if(rec.type==='slab'&&rec.slabPolyHoles?.length){
   cad3dFallbackSlabHoles(projection,rec);
  }else if(rec.type==='wall'||rec.type==='slab'){
   architectureParts(rec,function(w,d,h,x,y,z,color,slope,id,motion,shape){
    if(!shape){fallbackBox(projection,rec,w,d,h,x,y,z,'#'+color.toString(16).padStart(6,'0'),slope);return;}
    const ang=(rec.rot||0)*Math.PI/180,c=Math.cos(ang),sn=Math.sin(ang);
    const project=(p,side)=>projection(rec.x+(x+p[0])*c-(y+side*d/2)*sn,rec.y+(x+p[0])*sn+(y+side*d/2)*c,(rec.z||0)+z+p[1]);
    ctx.save();ctx.fillStyle='#'+color.toString(16).padStart(6,'0');ctx.strokeStyle='#75818a';ctx.lineWidth=.7;ctx.globalAlpha=color===0x4d8297?.3:1;
    for(const side of [-1,1]){ctx.beginPath();for(const loop of [shape.outer,...shape.holes]){loop.forEach((p,i)=>{const a=project(p,side);if(i)ctx.lineTo(a.x,a.y);else ctx.moveTo(a.x,a.y)});ctx.closePath();}if(!wire)ctx.fill('evenodd');ctx.stroke();}ctx.restore();
   });
  }else if(wire&&rec.type==='block3d'&&(rec.detailSpec||CAD3D_COMPONENTS[rec.blockId])?.parts){
   var def=rec.detailSpec||CAD3D_COMPONENTS[rec.blockId],sx=rec.w/def.w,sy=rec.d/def.d,sz=rec.h/def.h;
   def.parts.forEach(function(part){
    fallbackBox(projection,rec,part[3]*sx,part[4]*sy,part[5]*sz,part[0]*sx,part[1]*sy,part[2]*sz);
   });
  }else if(rec.type==='box'||rec.type==='block3d'){
   fallbackBox(projection,rec,rec.w,rec.d,rec.h,0,0,0,rec.type==='block3d'?'#a58a69':'#648b9f');
  }else if(rec.type==='sphere'){
   var p=projection(rec.x,rec.y,rec.z+rec.radius),radius=Math.max(4,rec.radius*p.scale);
   var grad=ctx.createRadialGradient(p.x-radius*.25,p.y-radius*.25,1,p.x,p.y,radius);grad.addColorStop(0,'#b2cad7');grad.addColorStop(1,'#435b6d');
   ctx.fillStyle=isCad3DSketch(renderStyle)?'#f7f5ee':grad;
   ctx.strokeStyle=wire?'#ffffff':isCad3DSketch(renderStyle)?'#2e3334':selected.includes(rec.id)?'#efc978':'#5e8399';
   ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);if(!wire)ctx.fill();ctx.stroke();
  }else if(rec.type==='cylinder'||rec.type==='cone'){
   var low=projection(rec.x,rec.y,rec.z),high=projection(rec.x,rec.y,rec.z+rec.h),rad=Math.max(4,rec.radius*low.scale);
   ctx.fillStyle=isCad3DSketch(renderStyle)?'#f7f5ee':'#547b91';
   ctx.strokeStyle=wire?'#ffffff':isCad3DSketch(renderStyle)?'#2e3334':selected.includes(rec.id)?'#efc978':'#789aaa';ctx.lineWidth=1.4;
   if(wire){
    var ry=rad*Math.abs(Math.sin(orbit.el));
    ctx.beginPath();ctx.ellipse(low.x,low.y,rad,ry,0,0,Math.PI*2);
    if(rec.type==='cylinder'){ctx.moveTo(high.x+rad,high.y);ctx.ellipse(high.x,high.y,rad,ry,0,0,Math.PI*2);}
    for(var j=0;j<8;j++){
     var angle=j*Math.PI/4,dx=rad*Math.cos(angle),dy=ry*Math.sin(angle);
     ctx.moveTo(low.x+dx,low.y+dy);ctx.lineTo(high.x+(rec.type==='cone'?0:dx),high.y+(rec.type==='cone'?0:dy));
    }
    ctx.stroke();return;
   }
   ctx.beginPath();ctx.moveTo(low.x-rad,low.y);ctx.lineTo(rec.type==='cone'?high.x:high.x-rad,high.y);ctx.lineTo(rec.type==='cone'?high.x:high.x+rad,high.y);ctx.lineTo(low.x+rad,low.y);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.beginPath();ctx.ellipse(low.x,low.y,rad,rad*.22,0,0,Math.PI*2);ctx.stroke();
  }else if((rec.type==='boolean'&&rec.triangles?.length)||(wire&&rec.type==='imported3d'&&rec.meshVertices?.length)){
   var imported=rec.type==='imported3d',p=imported?rec.meshVertices:rec.triangles;
   var angle=(rec.rot||0)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
   var vertex=function(i){
    var x=p[i]*(imported?rec.w:1),y=p[i+1]*(imported?rec.d:1),z=p[i+2]*(imported?rec.h:1);
    return projection(rec.x+x*cos-y*sin,rec.y+x*sin+y*cos,rec.z+z);
   };
   ctx.strokeStyle=wire?'#ffffff':isCad3DSketch(renderStyle)?'#2e3334':'#789ab3';ctx.lineWidth=1;
   for(var i=0;i+8<p.length;i+=9){
    var a=vertex(i),b=vertex(i+3),c=vertex(i+6);
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath();ctx.stroke();
   }
  }
 });
}
function scheduleFallbackDraw(){
 if(fallbackFrame||!fallbackCanvas||root.hidden)return;
 fallbackFrame=requestAnimationFrame(function(){
  fallbackFrame=0;fallbackDraw();renderRulers();
 });
}
function beginFallback(){
 if(!root||fallbackCanvas)return;
 var holder=root.querySelector('.view');
 fallbackCanvas=document.createElement('canvas');fallbackCanvas.className='cad3dFallback';
 fallbackCanvas.setAttribute('aria-label','3D editing viewport compatibility renderer');
 fallbackCtx=fallbackCanvas.getContext('2d',{alpha:false});
 if(!fallbackCtx){text('No se pudo iniciar el visor 3D (Canvas2D no disponible)');return;}
 holder.appendChild(fallbackCanvas);
 if(!target)target={x:0,y:0,z:1};
 camera=null;renderer=null;modelRoot=null;raycaster=null;underlayGroup=null;
 bindCanvas(fallbackCanvas);resize();renderProps();fallbackDraw();

}

async function open(){
 var firstOpen=!root;
 build();root.hidden=false;document.getElementById('cad3dOpen').setAttribute('aria-pressed','true');
 if(firstOpen)showArchPalette(true);
 if(renderer){resize();loop();return;}
 if(!fallbackCanvas)beginFallback();
 resize();
 if(cad3dLoading){text('Visor de compatibilidad operativo · motor 3D completo cargándose');return;}
 if(T&&renderer)return;
 cad3dLoading=true;
 text('Podés dibujar ahora · intentando activar el visor WebGL completo…');
 try{
  if(!T){try{T=await import('./assets/three-cad3d-r160.module.js');}
   catch(localError){console.warn('Local THREE module unavailable; trying CDN',localError);
    try{T=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');}
    catch(e){T=await import('https://unpkg.com/three@0.160.0/build/three.module.js');}}}
  if(root.hidden)return;
  var previous=target;
  if(fallbackCanvas){fallbackCanvas.remove();fallbackCanvas=null;fallbackCtx=null;dragging=null;}
  target=new T.Vector3(previous.x,previous.y,previous.z);
  init();redraw();renderProps();loop();
  if(!placing)text('Botón central: paneo · Mayús + central: órbita');
 }catch(e){
  console.warn('Blackline CAD3D: WebGL fallback',e);
  if(modelRoot)disposeMeshes(modelRoot);
  renderer?.domElement?.remove();renderer?.dispose();renderer=null;modelRoot=null;camera=null;perspectiveCamera=null;orthographicCamera=null;
  if(!fallbackCanvas)beginFallback();
  if(!placing)text('Vista compatible · botón central: paneo · Mayús + central: órbita');
 }finally{cad3dLoading=false;}
}
function close(){
 if(!root)return;
 var launcher=document.getElementById('cad3dOpen');
 var focused=root.contains(document.activeElement);
 cad3dCloseMaterialColor(root.querySelector('.cad3dMaterialsPanel'));
 hideObjectContextMenu();cad3dToolbarMenu?.close();if(!root.querySelector('.cad3dFileMenu')?.hidden)root.querySelector('[data-cad3d-file-menu]').click();root.hidden=true;launcher.setAttribute('aria-pressed','false');dragging=null;
 if(focused)launcher.focus({preventScroll:true});
 if(frame)cancelAnimationFrame(frame);frame=0;
 if(fallbackFrame)cancelAnimationFrame(fallbackFrame);fallbackFrame=0;
}
function init(){
 scene=new T.Scene();scene.background=new T.Color(MODEL_BACKGROUND);
 cad3dLightObjects=[];
 perspectiveCamera=new T.PerspectiveCamera(35,1,.02,2000);perspectiveCamera.up.set(0,0,1);
 orthographicCamera=new T.OrthographicCamera(-7,7,7,-7,.02,2500);orthographicCamera.up.set(0,0,1);
 camera=viewMode==='ortho'?orthographicCamera:perspectiveCamera;camera.up.set(0,0,1);
 var initialTarget=target||{x:0,y:0,z:1};target=new T.Vector3(initialTarget.x,initialTarget.y,initialTarget.z);updateCamera();
 renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.localClippingEnabled=true;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
 root.querySelector('.view').appendChild(renderer.domElement);
 sunAmbient=new T.HemisphereLight(0xdceefb,0x918c83,1.15);scene.add(sunAmbient);
 sunLight=new T.DirectionalLight(0xffeed1,2.1);sunLight.position.set(-8,-6,16);scene.add(sunLight);
 sunFill=new T.DirectionalLight(0xc4e4fa,.7);sunFill.position.set(7,9,7);scene.add(sunFill);
 cad3dLightsUpdateScene();
 // The grid is lines, not a shadow receiver. Keep visual ground separate from editable model.
 sunGround=new T.Mesh(new T.PlaneGeometry(2000,2000),
  new T.MeshStandardMaterial({color:MODEL_GROUND,roughness:.98,metalness:0,side:T.DoubleSide}));
 sunGround.position.z=-.03;sunGround.receiveShadow=true;sunGround.castShadow=false;
 sunGround.renderOrder=0;scene.add(sunGround);
 gridHelper=new T.GridHelper(60,60,new T.Color(cad3dGridAxisColor()),new T.Color(cad3dGridColor()));gridHelper.rotation.x=Math.PI/2;scene.add(gridHelper);
 axesHelper=new T.AxesHelper(2);scene.add(axesHelper);
 modelRoot=new T.Group();scene.add(modelRoot);raycaster=new T.Raycaster();
 underlayGroup=new T.Group();scene.add(underlayGroup);if(underlay)drawUnderlay();
 bindCanvas(renderer.domElement);resize();applyViewCamera();applyRenderStyle();applySunSettings();
}
function updateCamera(){
 renderNavigationCube();
 if(!camera){scheduleFallbackDraw();render3DGrips();cad3dDrawUcsIcon();return;}
 camera.up.set(0,0,1);
 if(Math.abs(orbit.el)===Math.PI/2)camera.up.set(0,1,0);
 if(viewMode==='walk'){
  camera.position.set(target.x,target.y,1.65);
  camera.lookAt(new T.Vector3(target.x-Math.cos(orbit.az)*8,target.y-Math.sin(orbit.az)*8,1.65+8*Math.tan(orbit.el)));
 }else{
  camera.position.set(target.x+orbit.dist*Math.cos(orbit.el)*Math.cos(orbit.az),
   target.y+orbit.dist*Math.cos(orbit.el)*Math.sin(orbit.az),target.z+orbit.dist*Math.sin(orbit.el));
  camera.lookAt(target);
 }
 camera.updateMatrixWorld();renderRulers();render3DGrips();cad3dDrawUcsIcon();
 if(fallbackCanvas)fallbackDraw();
}
function applyViewCamera(){
 if(!perspectiveCamera||!orthographicCamera){updateCamera();return;}
 camera=viewMode==='ortho'?orthographicCamera:perspectiveCamera;
 var rect=root.querySelector('.view'),aspect=rect.clientWidth/Math.max(1,rect.clientHeight);
 if(viewMode==='ortho'){
  var half=Math.max(.15,orbit.dist*.38);
  camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
 }else camera.aspect=aspect;
 camera.updateProjectionMatrix();updateCamera();
}
function resize(){
 if(root&&!root.hidden)fitArchPalette();
 if(fallbackCanvas&&root&&!root.hidden){
  var rect=root.querySelector('.view'),scale=Math.min(2,window.devicePixelRatio||1);
  fallbackCanvas.width=Math.max(1,Math.round(rect.clientWidth*scale));
  fallbackCanvas.height=Math.max(1,Math.round(rect.clientHeight*scale));
  fallbackCtx.setTransform(scale,0,0,scale,0,0);
  fallbackDraw();renderRulers();
 }
 if(!renderer||!root||root.hidden)return;
 var v=root.querySelector('.view');if(v.clientWidth<2||v.clientHeight<2)return;
 renderer.setSize(v.clientWidth,v.clientHeight,false);applyViewCamera();
}
function loop(){
 if(!renderer){if(fallbackCanvas)fallbackDraw();return;}
 if(frame)return;
 var lastRender=-Infinity;
 function tick(now){frame=0;if(!renderer||root.hidden)return;
  if(!cad3dHeavyViewport||now-lastRender>=32){renderer.render(scene,camera);cad3dLightGlyphs();lastRender=now;}
  frame=requestAnimationFrame(tick);
 }
 frame=requestAnimationFrame(tick);
}
function panView(dx,dy,canvas){
 var axes=viewAxes(),height=Math.max(1,canvas.clientHeight);
 var scale=!camera?1/fallbackScale(canvas.clientWidth,height):viewMode==='ortho'?
  (camera.top-camera.bottom)/height:2*orbit.dist*Math.tan(camera.fov*Math.PI/360)/height;
 if(viewMode==='walk'){
  target.x+=scale*(-dx*axes.right[0]-dy*Math.cos(orbit.az));
  target.y+=scale*(-dx*axes.right[1]-dy*Math.sin(orbit.az));
 }else{
  target.x+=scale*(-dx*axes.right[0]+dy*axes.up[0]);
  target.y+=scale*(-dx*axes.right[1]+dy*axes.up[1]);
  target.z+=scale*(-dx*axes.right[2]+dy*axes.up[2]);
 }
}
function hideObjectContextMenu(){
 if(!root)return;
 var menu=root.querySelector('.cad3dContextMenu');
 if(menu){menu.hidden=true;menu.innerHTML='';}
}
function focus3DProperties(){
 if(!root||!selected.length)return;
 renderProps();highlight();
 var props=root.querySelector('.props');
 var panel=props?.closest('.panel')||props;
 if(panel&&typeof panel.scrollIntoView==='function')panel.scrollIntoView({block:'nearest'});
 var control=props?.querySelector(selectedOpeningId!=null?'select[data-opening-style],input[data-opening]':'input[data-key],select[data-object-style]');
 if(control&&typeof control.focus==='function')control.focus({preventScroll:true});
}

var cad3dLastCommand='',cad3dOneShotSnap=null;
function cad3dContextMode(){return placing||root.querySelector('#cad3dCommand').value.trim()?'command':selected.length?'edit':'default';}
function cad3dContextOptions(){return ['line','polyline','wall','door','window','opening'].includes(placing);}
function cad3dContextRun(name){const input=root.querySelector('#cad3dCommand');input.value=name;run3DCommand();}
function cad3dRightEnter(){
 const input=root.querySelector('#cad3dCommand');
 if(input.value.trim()||placing){run3DCommand();return;}
 if(cad3dZoomActive||cad3dNavigationTool!=='select'){action('select');cad3dEndZoom();return;}
 if(cad3dLastCommand)cad3dContextRun(cad3dLastCommand);
}
function cad3dHandleSecondary(e,elapsed=0,forced=false){
 if(e.shiftKey||cad3dZoomActive||cad3dNavigationTool!=='select'||viewMode==='walk')return showObjectContextMenu(e);
 if(window.BlacklineShortcutMenu?.decide(cad3dContextMode(),cad3dContextOptions(),elapsed,forced||e.ctrlKey)??true)showObjectContextMenu(e);
 else cad3dRightEnter();
}
function showObjectContextMenu(e){
 if(!root)return;
 var menu=root.querySelector('.cad3dContextMenu'),view=root.querySelector('.view');
 if(!menu||!view)return;
 var host=records.find(r=>selected.includes(r.id)),opening=host?.openings?.find(o=>o.id===selectedOpeningId);
 const button=(id,name)=>'<button type="button" role="menuitem" data-context-action="'+escapeHtml(id)+'">'+escapeHtml(name)+'</button>';
 const sep='<hr style="border:0;border-top:1px solid #41474e;margin:4px 6px">';
 const header=t=>'<span class="contextObject">'+escapeHtml(t)+'</span>';
 const cmd=(c,n)=>button('cmd:'+c,n||c);
 const repeat=cad3dLastCommand?button('repeat','Repeat '+cad3dLastCommand)+sep:'';
 const nav=cad3dZoomActive||cad3dNavigationTool!=='select'||viewMode==='walk';
 if(e.shiftKey){
  menu.innerHTML=header('Object snap · XY workplane')+button('onesnap:END','Endpoint')+button('onesnap:MID','Midpoint')+button('onesnap:CEN','Center')+button('onesnap:NONE','None')+sep+header('3D object snap · XYZ')+button('snap3d:2','Vertex · ZVER')+button('snap3d:4','Midpoint on edge · ZMID')+button('snap3d:8','Center of face · ZCEN')+button('snap3d:64','Nearest to face · ZNEA')+cmd('3DOSNAP','3D Object Snap settings')+sep+button('snap','OSNAP · F3 '+(draftModes.osnap?'✓':''));
 }else if(nav){
  menu.innerHTML=header('3D Navigation')+button('navexit','Exit')+sep+cmd('3DORBIT','Orbit')+cmd('3DFORBIT','Free Orbit')+button('navpan','Pan')+cmd('3DWALK','Walk')+cmd('ZOOM','Zoom')+button('fit','Zoom Extents')+sep+cmd('ORTHOGRAPHIC','Parallel')+cmd('PERSPECTIVE','Perspective')+cmd('VIEW','Preset Views…')+cmd('CAMERA','Named Views / Cameras…')+button('visualstyles','Visual Styles…')+button('grid','Grid')+cmd('UCSICON','UCS Icon');
 }else if(cad3dContextMode()==='command'){
  menu.innerHTML=header('Command · '+(placing||'Input'))+button('enter','Enter')+button('cancel','Cancel · Esc')+
   (placing==='polyline'&&cad3dDraftProfile.length>=3?button('closepoly','Close · C'):'')+
   (placing==='polyline'&&cad3dDraftProfile.length?button('undovertex','Undo · U'):'')+sep+button('fit','Zoom Extents')+cmd('ZOOM','Zoom');
 }else if(selected.length){
  menu.innerHTML=header('Selection · '+selected.length)+repeat+button('properties','Properties · Ctrl+1')+(opening?button('wall','Select host wall'):'')+sep+
  button('move','Move · M')+button('copy','Copy · CO')+button('rotate','Rotate · RO')+cmd('3DMOVE')+cmd('3DROTATE')+cmd('3DSCALE')+cmd('MIRROR3D')+cmd('ARRAY3D')+button('erase','Erase · E')+sep+
  cmd('LIST','List · LI')+cmd('MASSPROP','Mass properties')+cmd('LAYISO','Isolate layer')+cmd('LAYUNISO','Unisolate layers')+button('deselect','Deselect')+sep+button('undo','Undo · Ctrl+Z')+button('redo','Redo · Ctrl+Y')+button('fit','Zoom Extents');
 }else{
  menu.innerHTML=header('Model space')+repeat+button('undo','Undo · Ctrl+Z')+button('redo','Redo · Ctrl+Y')+sep+
   button('selectall','Select All · Ctrl+A')+cmd('LINE','Line · L')+cmd('PLINE','Polyline · PL')+cmd('RECTANG','Rectangle · REC')+cmd('CIRCLE','Circle · C')+sep+
   button('navpan','Pan')+cmd('ZOOM','Zoom')+button('fit','Zoom Extents')+cmd('3DORBIT','3D Orbit')+cmd('VIEW','Views…')+button('visualstyles','Visual Styles…')+sep+button('toolbars','3D Toolbars…')+cmd('SHORTCUTMENU','Right-click settings');
 }
 var rect=view.getBoundingClientRect();
 menu.hidden=false;menu.scrollTop=0;
 var maxX=Math.max(4,rect.width-menu.offsetWidth-5),maxY=Math.max(4,rect.height-menu.offsetHeight-5);
 menu.style.left=Math.min(Math.max(4,e.clientX-rect.left),maxX)+'px';
 menu.style.top=Math.min(Math.max(4,e.clientY-rect.top),maxY)+'px';
}

// Max/3ds-style view aliases. These control camera only, never mutate CAD records.
// T=Top, L=Left, R=Right, B=Back, Z=Zoom.
var cad3dZoomActive=false;
function cad3dEndZoom(){
 cad3dZoomActive=false;
 if(root)root.querySelector('.view').style.cursor='';
}
function cad3dStartZoom(){
 setPlacement(null);
 cad3dZoomActive=true;
 root.querySelector('.view').style.cursor='zoom-in';
 text('ZOOM · clic para acercar · Shift+clic para alejar · arrastrar verticalmente para zoom · Esc para salir');
}
function cad3dZoomStep(direction){
 orbit.dist=clamp(orbit.dist*(direction>0?.8:1.25),1.4,450);
 if(viewMode==='walk'){
  target.x-=Math.cos(orbit.az)*(direction>0?.7:-.7);
  target.y-=Math.sin(orbit.az)*(direction>0?.7:-.7);
 }
 applyViewCamera();
 text('Zoom '+(direction>0?'+':'−')+' · '+(viewMode==='ortho'?'ortogonal':viewMode==='walk'?'peatonal':'perspectiva'));
}
function cad3dViewMenu(){
 var picker=root&&root.querySelector('.cad3dViewSelect');
 if(!picker)return false;
 picker.focus({preventScroll:true});
 if(typeof picker.showPicker==='function'){try{picker.showPicker();return true;}catch(_err){}}
 // Accessibility fallback: an expanded native select, restored on selection/blur.
 picker.size=viewPresets.length+1;picker.style.position='absolute';picker.style.zIndex='60';
 function closePicker(){picker.removeAttribute('size');picker.style.position='';picker.style.zIndex='';}
 picker.addEventListener('change',closePicker,{once:true});
 picker.addEventListener('blur',closePicker,{once:true});
 return true;
}
function cad3dSetProjection(mode){
 if(mode!=='ortho'&&mode!=='perspective')return false;
 if(viewMode==='walk')viewMode='perspective';
 viewMode=mode;activeView=mode==='perspective'?'perspective':'orbit';
 syncViewControls();applyViewCamera();
 text(mode==='ortho'?'Orthographic · proyección paralela con orientación conservada':'Perspective · proyección cónica con orientación conservada');
 return true;
}
function cad3dOrthographicView(){return cad3dSetProjection('ortho');}
/* Architectural camera correction: use a moderate focal length instead of a wide
   angle. Walking mode is converted to an orbit around a point in front of the
   existing eye, preserving the eye position and facing direction. */
function cad3dRestorePerspective(){
 cad3dEndZoom();
 var wasWalk=viewMode==='walk';
 var oldEye=wasWalk?{x:target.x,y:target.y,z:1.65}:null;
 if(perspectiveCamera){perspectiveCamera.fov=35;perspectiveCamera.zoom=1;perspectiveCamera.filmOffset=0;perspectiveCamera.updateProjectionMatrix();}
 if(wasWalk){
  var dist=8,az=orbit.az,el=clamp(orbit.el,-.5,.5);
  target.x=oldEye.x-dist*Math.cos(el)*Math.cos(az);
  target.y=oldEye.y-dist*Math.cos(el)*Math.sin(az);
  target.z=oldEye.z-dist*Math.sin(el);
  orbit.dist=dist;orbit.el=el;
 }
 viewMode='perspective';activeView='perspective';
 syncViewControls();applyViewCamera();
 text('Perspectiva restaurada · lente arquitectónica 35° · cámara corregida sin cambiar el modelo');
 return true;
}
function cad3dCreateCamera(){
 var entry={id:'camera-'+camera3DSequence,name:'Cámara '+camera3DSequence,position:{x:target.x,y:target.y,z:target.z},az:orbit.az,el:orbit.el,dist:orbit.dist,mode:viewMode};
 camera3DSequence++;saved3DCameras.push(entry);
 var list=root.querySelector('.camera3DList');
 list.add(new Option(entry.name,entry.id));list.value=entry.id;
 text(entry.name+' guardada · Utilizá Adelante/Atrás para recorrer');
 return true;
}
function cad3dActivateCamera(id){
 if(!id){cad3dViewMenu();return true;}
 var entry=saved3DCameras.find(function(c){return c.id===id;});
 if(!entry)return false;
 target.x=entry.position.x;target.y=entry.position.y;target.z=entry.position.z;
 orbit.az=entry.az;orbit.el=entry.el;orbit.dist=entry.dist;
 viewMode=entry.mode;activeView='orbit';
 syncViewControls();applyViewCamera();
 text(entry.name+' activada');return true;
}
function cad3dCameraMenu(){
 var list=root.querySelector('.camera3DList');
 if(!saved3DCameras.length){text('No hay cámaras guardadas · Crear cámara para guardar la perspectiva actual');root.querySelector('[data-camera-create]').focus();return true;}
 list.focus({preventScroll:true});
 if(typeof list.showPicker==='function'){try{list.showPicker();return true;}catch(_err){}}
 list.click();return true;
}
function cad3dWalkStep(direction){
 if(viewMode!=='walk'){
  viewMode='walk';activeView='walk';
  // The walk target is the actual eye position, not an orbit center.
  if(camera&&camera.position){target.x=camera.position.x;target.y=camera.position.y;}
  syncViewControls();
 }
 var step=.75*direction;
 target.x-=Math.cos(orbit.az)*step;
 target.y-=Math.sin(orbit.az)*step;
 applyViewCamera();
 text((direction>0?'Cámara adelante':'Cámara atrás')+' · 0,75 m');
 return true;
}
function cad3dViewAlias(word){
 var aliases={TOP:'top',FRONT:'front',LEFT:'left',RIGHT:'right',BACK:'back',PERSPECTIVE:'perspective',ISO:'iso'};
 var key=String(word||'').trim().toUpperCase();
 if(key==='CAMERA'||key==='CAMARAS'||key==='CÁMARAS')return cad3dCameraMenu();
 if(['ZE','ZOOMEXTENTS','ZOOM E','ZOOM EXTENTS'].includes(key)){cad3dEndZoom();fit3DModel();return true;}
 if(['Z','ZOOM','ZI','ZOOMINTERACTIVE'].includes(key)){cad3dStartZoom();return true;}
 if(key==='RP'||key==='RESTOREPERSPECTIVE'||key==='RESTAURARPERSPECTIVA')return cad3dRestorePerspective();
 if(key==='V'||key==='VIEW'||key==='VIEWS'||key==='VISTA')return cad3dViewMenu();
 if(key==='ORTHOGRAPHIC')return cad3dOrthographicView();
 if(key==='PERSPECTIVE'||key==='PERSPECTIVA')return cad3dSetProjection('perspective');
 if(key==='+'||key==='PLUS'||key==='ZOOMIN'){cad3dZoomStep(1);return true;}
 if(key==='-'||key==='MINUS'||key==='ZOOMOUT'){cad3dZoomStep(-1);return true;}
 if(!Object.prototype.hasOwnProperty.call(aliases,key))return false;
 cad3dEndZoom();
 setViewPreset(aliases[key]);
 return true;
}

function cad3dMarqueeNode(){
 var view=root?.querySelector('.view');if(!view)return null;
 var box=view.querySelector('.cad3dMarquee');
 if(!box){box=document.createElement('div');box.className='cad3dMarquee';box.hidden=true;view.appendChild(box);}
 return box;
}
function cad3dMarqueeHide(){var box=root?.querySelector('.cad3dMarquee');if(box)box.hidden=true;}
function cad3dMarqueeDraw(ax,ay,bx,by){
 var box=cad3dMarqueeNode(),view=root?.querySelector('.view');if(!box||!view)return;
 var r=view.getBoundingClientRect();
 var x1=clamp(ax-r.left,0,r.width),x2=clamp(bx-r.left,0,r.width);
 var y1=clamp(ay-r.top,0,r.height),y2=clamp(by-r.top,0,r.height);
 box.hidden=false;box.classList.toggle('crossing',bx<ax);
 box.style.left=Math.min(x1,x2)+'px';box.style.top=Math.min(y1,y2)+'px';
 box.style.width=Math.abs(x2-x1)+'px';box.style.height=Math.abs(y2-y1)+'px';
}
function cad3dRecordScreenBounds(rec,view){
 var pts=[];
 if(fallbackCanvas){
  var project=fallbackProjector(),angle=(rec.rot||0)*Math.PI/180,c=Math.cos(angle),si=Math.sin(angle);
  if(rec.type==='profile2d'&&rec.profilePoints?.length){
   rec.profilePoints.forEach(function(v){pts.push(project(rec.x+v[0]*c-v[1]*si,rec.y+v[0]*si+v[1]*c,rec.z||0));});
  }else{
   var radius=rec.radius||1,w=rec.w||radius*2,d=rec.d||radius*2,h=rec.h||radius*2;
   if(rec.type==='sphere'||rec.type==='cylinder'||rec.type==='cone')w=d=radius*2;
   for(var iz=0;iz<2;iz++)for(var iy=0;iy<2;iy++)for(var ix=0;ix<2;ix++){
    var lx=(ix-.5)*w,ly=(iy-.5)*d;
    pts.push(project(rec.x+lx*c-ly*si,rec.y+lx*si+ly*c,(rec.z||0)+iz*h));
   }
  }
 }else if(modelRoot&&camera){
  var group=modelRoot.children.find(function(g){return g.userData.owner===rec.id;});
  if(!group)return null;
  group.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  var bounds=new T.Box3().setFromObject(group);if(bounds.isEmpty())return null;
  for(var iz=0;iz<2;iz++)for(var iy=0;iy<2;iy++)for(var ix=0;ix<2;ix++){
   var v=new T.Vector3(ix?bounds.max.x:bounds.min.x,iy?bounds.max.y:bounds.min.y,iz?bounds.max.z:bounds.min.z).project(camera);
   if(Number.isFinite(v.x+v.y+v.z))pts.push({x:(v.x+1)*view.clientWidth/2,y:(1-v.y)*view.clientHeight/2});
  }
 }
 if(!pts.length)return null;
 var left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 pts.forEach(function(p){left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);});
 return Number.isFinite(left+right+top+bottom)?{left:left,right:right,top:top,bottom:bottom}:null;
}
function cad3dMarqueeFinish(ax,ay,bx,by,add){
 cad3dMarqueeHide();
 var view=root?.querySelector('.view');if(!view)return;
 var r=view.getBoundingClientRect(),left=Math.min(ax,bx)-r.left,right=Math.max(ax,bx)-r.left;
 var top=Math.min(ay,by)-r.top,bottom=Math.max(ay,by)-r.top,crossing=bx<ax,ids=[];
 records.filter(editableRecord).forEach(function(rec){
  var b=cad3dRecordScreenBounds(rec,view);if(!b)return;
  var contained=b.left>=left&&b.right<=right&&b.top>=top&&b.bottom<=bottom;
  var overlaps=b.left<=right&&b.right>=left&&b.top<=bottom&&b.bottom>=top;
  if(crossing?overlaps:contained)ids.push(rec.id);
 });
 selected=add?Array.from(new Set(selected.concat(ids))):ids;
 selectedOpeningId=null;renderProps();highlight();
 text((crossing?'Ventana verde · cruce':'Ventana azul · contenido')+' · '+selected.length+' objetos seleccionados');
}
function bindCanvas(el){
 el.tabIndex=0;
 el.addEventListener('contextmenu',function(e){
  e.preventDefault();
  // A physical right-click is dispatched exactly once on pointerup.
  if(e.button===0&&!dragging)cad3dHandleSecondary(e,0,true);
 });
 el.addEventListener('pointerdown',function(e){
  if(dragging||e.button>2)return;
  e.preventDefault();el.focus({preventScroll:true});
  // Drawing takes precedence over navigation. Commit a point at pointerdown,
  // so a slight mouse movement or a lost pointerup cannot pan/orbit instead.
  // Alt+left, middle and right buttons remain available for navigation.
  if(e.button===0&&cad3dZoomActive&&!placing&&cad3dNavigationTool!=='pan'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
   dragging={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,zoom:true};
   el.setPointerCapture(e.pointerId);return;
  }
  // The material brush is active only when no placement command is armed.
  if(e.button===0&&cad3dMaterialPaint&&!placing&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
   hideObjectContextMenu();
   cad3dApplyMaterialClick(e);
   return;
  }
  if(e.button===0&&placing&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
   hideObjectContextMenu();
   var startRectangle=cad3dIsRectangle(placing)&&!firstPoint;
   placeAt(e);
   if(startRectangle&&firstPoint){
    dragging={id:e.pointerId,x:e.clientX,y:e.clientY,rectangle:placing};
    el.setPointerCapture(e.pointerId);
   }
   return;
  }
  var pan=e.button===2||(e.button===1&&!e.shiftKey)||(e.button===0&&cad3dNavigationTool==='pan')||(e.button===0&&cad3dNavigationTool==='panorama'&&e.shiftKey);
  dragging={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,pressTime:performance.now(),pan:pan,select:e.button===0&&cad3dNavigationTool==='select'};
  el.dataset.navigationDrag='false';
  el.setPointerCapture(e.pointerId);
 });
 el.addEventListener('pointermove',function(e){
  if(dragging&&dragging.id===e.pointerId){
   if(dragging.rectangle){updatePlacementGuide(e);updateDynamicReadout(e);return;}
   if(dragging.zoom){
    var delta=e.clientY-dragging.lastY;
    if(Math.hypot(e.clientX-dragging.x,e.clientY-dragging.y)>4)dragging.moved=true;
    if(dragging.moved&&Math.abs(delta)>.01){
     orbit.dist=clamp(orbit.dist*Math.exp(delta*.012),1.4,450);
     dragging.lastY=e.clientY;applyViewCamera();
    }
    return;
   }
   var dx=e.clientX-dragging.lastX,dy=e.clientY-dragging.lastY;
   if(dragging.moved||Math.hypot(e.clientX-dragging.x,e.clientY-dragging.y)>5){
    hideObjectContextMenu();
    dragging.moved=true;dragging.lastX=e.clientX;dragging.lastY=e.clientY;
    el.dataset.navigationDrag='true';
    if(dragging.select){
     cad3dMarqueeDraw(dragging.x,dragging.y,e.clientX,e.clientY);
    }else if(dragging.pan)panView(dx,dy,el);
    else{
     orbit.az-=dx*.007;orbit.el=clamp(orbit.el+dy*.007,-1.45,1.45);
     if(viewMode==='ortho')activeView='orbit';
     syncViewControls();
    }
    if(!dragging.select)updateCamera();
   }
  }
  if(!dragging?.moved){updatePlacementGuide(e);updateDynamicReadout(e);}
 });
 el.addEventListener('pointerup',function(e){
  if(!dragging||dragging.id!==e.pointerId)return;
  if(dragging.rectangle){
   var gesture=dragging,bounds=el.getBoundingClientRect();dragging=null;
   var inside=e.clientX>=bounds.left&&e.clientX<=bounds.right&&e.clientY>=bounds.top&&e.clientY<=bounds.bottom;
   if(inside&&placing===gesture.rectangle&&firstPoint&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>5)placeAt(e);
   return;
  }
  if(dragging.zoom){
   var zoomClick=!dragging.moved;
   dragging=null;
   if(zoomClick){orbit.dist=clamp(orbit.dist*(e.shiftKey?1.25:.8),1.4,450);applyViewCamera();}
   return;
  }
  var click=!dragging.moved&&Math.hypot(e.clientX-dragging.x,e.clientY-dragging.y)<=5;
  var selectionWindow=dragging.select&&dragging.moved&&!placing;
  var startX=dragging.x,startY=dragging.y,elapsed=performance.now()-(dragging.pressTime||performance.now());
  dragging=null;delete el.dataset.navigationDrag;
  if(selectionWindow){cad3dMarqueeFinish(startX,startY,e.clientX,e.clientY,e.shiftKey);return;}
  cad3dMarqueeHide();
  if(click&&e.button===0&&cad3dNavigationTool==='select'){
    hideObjectContextMenu();
    if(cad3dMaterialPaint&&!placing)cad3dApplyMaterialClick(e);
    else if(placing)placeAt(e);else selectAt(e);
   }
  if(click&&e.button===2)cad3dHandleSecondary(e,elapsed);
  if(draftModes.dyn)updateDynamicReadout(e);
 });
 function cancelGesture(e){
  if(dragging?.id!==e.pointerId)return;
  if(dragging.rectangle)setPlacement(null);
  dragging=null;delete el.dataset.navigationDrag;cad3dMarqueeHide();
 }
 el.addEventListener('lostpointercapture',cancelGesture);
 el.addEventListener('pointercancel',cancelGesture);
 el.addEventListener('wheel',function(e){
  e.preventDefault();
  if(viewMode==='walk'){
   var step=clamp(Math.abs(e.deltaY)*.004,.08,1.4)*(e.deltaY>0?1:-1);
   target.x+=Math.cos(orbit.az)*step;target.y+=Math.sin(orbit.az)*step;
  }else orbit.dist=clamp(orbit.dist*Math.exp(e.deltaY*.001),1.4,450);
  applyViewCamera();updatePlacementGuide(e);
 },{passive:false});
}

function rayAt(e){
 var rect=renderer.domElement.getBoundingClientRect();
 raycaster.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);
}

/* 3D snapping on visible WebGL mesh faces; planar tools remain on XY. */
var cad3dSnapMode=15,cad3dSnapOverride=0,cad3dSnapCache=new WeakMap();
try{const v=localStorage.getItem('blackline-3dosmode');if(v!==null&&/^\d+$/.test(v))cad3dSnapMode=Number(v)&79;}catch(e){}
function cad3dSetSnapMode(n){
 if(!Number.isInteger(n)||n<0||(n&~79)!==0){text('3DOSMODE: supported bits 1, 2, 4, 8, 64');return false;}
 cad3dSnapMode=n;try{localStorage.setItem('blackline-3dosmode',String(n));}catch(e){}
 const b=root?.querySelector('[data-3dosnap]');if(b)b.setAttribute('aria-pressed',String(!(n&1)&&!!(n&78)));
 text('3DOSMODE = '+n);return true;
}
function cad3dToggle3DSnap(){cad3dSetSnapMode((cad3dSnapMode&1)?((cad3dSnapMode&78)||14):cad3dSnapMode|1);}
function cad3dSnapSettings(){const n=window.prompt('3DOSMODE · 1=off, 2=vertex, 4=edge midpoint, 8=face center, 64=nearest face. Sum modes.',String(cad3dSnapMode));if(n!==null&&n.trim()!=='')cad3dSetSnapMode(Number(n));}
function cad3dSnapTopology(g){
 if(cad3dSnapCache.has(g))return cad3dSnapCache.get(g);
 const p=g.getAttribute('position'),idx=g.getIndex(),count=Math.floor((idx?idx.count:p.count)/3);if(count>30000)return null;
 const faces=[],edges=new Map(),vertices=new Map();
 const vertex=i=>{const a=[p.getX(i),p.getY(i),p.getZ(i)],key=a.map(v=>Math.round(v*1e7)).join(',');if(!vertices.has(key))vertices.set(key,a);return key;};
 for(let i=0;i<count;i++){
  const k=[0,1,2].map(j=>vertex(idx?idx.getX(i*3+j):i*3+j)),a=k.map(v=>vertices.get(v));
  const u=a[1].map((v,j)=>v-a[0][j]),v=a[2].map((q,j)=>q-a[0][j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],area=Math.hypot(...n);
  const normal=area>1e-12?n.map(v=>v/area):[0,0,0],e=k.map((v,j)=>[v,k[(j+1)%3]].sort().join('|'));
  faces.push({a,normal,area,e});for(const edge of e){if(!edges.has(edge))edges.set(edge,[]);edges.get(edge).push(i);}
 }
 const result={faces,edges,vertices,patches:new Map()};cad3dSnapCache.set(g,result);return result;
}
function cad3dSnapPatch(t,face){
 if(t.patches.has(face))return t.patches.get(face);const base=t.faces[face];if(!base||base.area<=1e-12)return null;
 const seen=new Set([face]),queue=[face],boundary=new Map();let total=0,center=[0,0,0];
 for(let qi=0;qi<queue.length;qi++){
  const f=t.faces[queue[qi]];total+=f.area;for(let j=0;j<3;j++)center[j]+=f.area*(f.a[0][j]+f.a[1][j]+f.a[2][j])/3;
  for(const e of f.e){boundary.set(e,(boundary.get(e)||0)+1);for(const next of t.edges.get(e)||[]){if(seen.has(next))continue;const other=t.faces[next],dot=other.normal.reduce((sum,v,j)=>sum+v*base.normal[j],0);if(dot>0.999999){seen.add(next);queue.push(next);}}}
 }
 const segments=[...boundary].filter(([,n])=>n===1).map(([e])=>e.split('|').map(k=>t.vertices.get(k)));
 const result={segments,center:center.map(v=>v/total)};for(const i of seen)t.patches.set(i,result);return result;
}
function cad3dSnapAt(e){
 const mask=cad3dSnapOverride||(!(cad3dSnapMode&1)?cad3dSnapMode&78:0);
 if(!mask||!renderer||!T||!modelRoot||!camera||!['move3d','move','copy','dist','box','sphere','cylinder','cone'].includes(placing))return null;
 const meshes=[];modelRoot.updateMatrixWorld(true);
 modelRoot.traverse(o=>{if(!o.isMesh||o.userData.cadWallTexture||!o.geometry?.getAttribute('position'))return;for(let p=o;p;p=p.parent)if(!p.visible)return;meshes.push(o);});
 rayAt(e);const hit=raycaster.intersectObjects(meshes,false).find(h=>h.face&&Number.isInteger(h.faceIndex));if(!hit)return null;
 const view=root.querySelector('.view'),r=view.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,mesh=hit.object;
 let best=null,distance=12;
 function candidate(v,kind){const p=pointOnScreen(v,view),d=Math.hypot(p.x-px,p.y-py);if(d<=distance){distance=d;best={x:v.x,y:v.y,z:v.z,snapped:true,snap3d:kind};}}
 const world=a=>new T.Vector3(...a).applyMatrix4(mesh.matrixWorld);
 if(mask&14){const t=cad3dSnapTopology(mesh.geometry),patch=t&&cad3dSnapPatch(t,hit.faceIndex);if(patch){
  if(mask&2)for(const [a,b] of patch.segments){candidate(world(a),'ZVER');candidate(world(b),'ZVER');}
  if(mask&4)for(const [a,b] of patch.segments)candidate(world(a.map((v,i)=>(v+b[i])/2)),'ZMID');
  if(mask&8)candidate(world(patch.center),'ZCEN');
 }}
 if(!best&&(mask&64))return {x:hit.point.x,y:hit.point.y,z:hit.point.z,snapped:true,snap3d:'ZNEA'};
 return best;
}

function groundAt(e){
 if(placing==='move3d'){
  let o,d;if(fallbackCanvas){const ray=fallbackRayAt(e);o=ray.origin;d=ray.dir;}else{rayAt(e);o=raycaster.ray.origin.toArray();d=raycaster.ray.direction.toArray();}
  const p=cad3dUcsRayPlane(o,d);return p?{x:p[0],y:p[1],z:p[2]}:null;
 }
 if(fallbackCanvas)return fallbackGround(e);
 rayAt(e);var p=new T.Vector3();
 if(Math.abs(raycaster.ray.direction.z)<1e-8)return null;
 if(!raycaster.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),0),p))return null;
 return p;
}
function fallbackHostHit(e,type){
 var ray=fallbackRayAt(e),nearest=null,near=Infinity;
 records.forEach(function(r){
  if(r.type!==type||!editableRecord(r))return;
  var a=(r.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  var x=ray.origin[0]-r.x,y=ray.origin[1]-r.y;
  var origin=[x*c+y*s,-x*s+y*c,ray.origin[2]-r.z];
  var direction=[ray.dir[0]*c+ray.dir[1]*s,-ray.dir[0]*s+ray.dir[1]*c,ray.dir[2]];
  var slope=Math.tan((r.pitch||0)*Math.PI/180);
  origin[2]-=origin[0]*slope;direction[2]-=direction[0]*slope;
  var low=[-r.w/2,-r.d/2,0],high=[r.w/2,r.d/2,r.h],entry=0,exit=near;
  for(var i=0;i<3;i++){
   if(Math.abs(direction[i])<1e-8){
    if(origin[i]<low[i]||origin[i]>high[i])return;
   }else{
    var t1=(low[i]-origin[i])/direction[i],t2=(high[i]-origin[i])/direction[i];
    entry=Math.max(entry,Math.min(t1,t2));exit=Math.min(exit,Math.max(t1,t2));
    if(exit<entry)return;
   }
  }
  near=entry;nearest={host:r,point:{x:ray.origin[0]+entry*ray.dir[0],y:ray.origin[1]+entry*ray.dir[1]}};
 });
 return nearest;
}
function hostHitAt(e,type){
 if(fallbackCanvas)return fallbackHostHit(e,type);
 if(!renderer||!modelRoot)return null;
 rayAt(e);var meshes=[],hosts=new Map();
 var eligible=new Map(records.filter(function(r){return r.type===type&&editableRecord(r);}).map(function(r){return [r.id,r];}));
 modelRoot.updateMatrixWorld(true);
 modelRoot.children.forEach(function(group){
  var host=eligible.get(group.userData.owner);
  if(!host||group.visible===false)return;
  group.traverse(function(o){
   // Only actual host surfaces, not existing door leaves or window glass.
   if(o.isMesh&&o.visible!==false&&(o.userData.cadWallPart||o.userData.cadWallTexture)){meshes.push(o);hosts.set(o,host);}
  });
 });
 var hit=raycaster.intersectObjects(meshes,false)[0];
 if(!hit)return null;
 return {host:hosts.get(hit.object),point:hit.point};
}
/* Validate architectural opening edits before changing the wall geometry. */
/* Polygonal through-holes in rectangular architectural slabs. Coordinates are slab-local. */
function cad3dPolyCross(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function cad3dPolyOn(a,b,c){return Math.abs(cad3dPolyCross(a,b,c))<1e-8&&c[0]>=Math.min(a[0],b[0])-1e-8&&c[0]<=Math.max(a[0],b[0])+1e-8&&c[1]>=Math.min(a[1],b[1])-1e-8&&c[1]<=Math.max(a[1],b[1])+1e-8;}
function cad3dPolyIntersect(a,b,c,d){
 var ab1=cad3dPolyCross(a,b,c),ab2=cad3dPolyCross(a,b,d),cd1=cad3dPolyCross(c,d,a),cd2=cad3dPolyCross(c,d,b);
 return ((ab1>1e-8&&ab2< -1e-8||ab1< -1e-8&&ab2>1e-8)&&(cd1>1e-8&&cd2< -1e-8||cd1< -1e-8&&cd2>1e-8))||cad3dPolyOn(a,b,c)||cad3dPolyOn(a,b,d)||cad3dPolyOn(c,d,a)||cad3dPolyOn(c,d,b);
}
function cad3dPolyArea(p){return p.reduce(function(sum,v,i){var q=p[(i+1)%p.length];return sum+v[0]*q[1]-q[0]*v[1];},0)/2;}
function cad3dPolyInside(p,q){var inside=false;for(var i=0,j=p.length-1;i<p.length;j=i++){
 var a=p[i],b=p[j];if(cad3dPolyOn(a,b,q))return true;
 if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }return inside;}
function cad3dPolyOverlaps(a,b){
 for(var i=0;i<a.length;i++)for(var j=0;j<b.length;j++)if(cad3dPolyIntersect(a[i],a[(i+1)%a.length],b[j],b[(j+1)%b.length]))return true;
 return cad3dPolyInside(a,b[0])||cad3dPolyInside(b,a[0]);
}
function cad3dSlabRectPoly(o){return [[o.offset-o.w/2,o.offsetY-o.d/2],[o.offset+o.w/2,o.offsetY-o.d/2],[o.offset+o.w/2,o.offsetY+o.d/2],[o.offset-o.w/2,o.offsetY+o.d/2]];}
function cad3dPolyValid(p,r){
 if(!Array.isArray(p)||p.length<3||p.length>512||!p.every(function(v){return Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&Math.abs(v[0])<r.w/2-.001&&Math.abs(v[1])<r.d/2-.001;}))return false;
 if(Math.abs(cad3dPolyArea(p))<.0001)return false;
 for(var i=0;i<p.length;i++){
 var a=p[i],b=p[(i+1)%p.length];if(Math.hypot(a[0]-b[0],a[1]-b[1])<.0001)return false;
 for(var j=i+1;j<p.length;j++){if(j===i+1||i===0&&j===p.length-1)continue;if(cad3dPolyIntersect(a,b,p[j],p[(j+1)%p.length]))return false;}
 }return true;
}
function cad3dSlabHoles(r){return (r.slabPolyHoles||[]).concat((r.openings||[]).map(cad3dSlabRectPoly));}
function cad3dSlabHolesValid(r){
 var holes=cad3dSlabHoles(r);
 return holes.every(function(p,i){return cad3dPolyValid(p,r)&&holes.slice(0,i).every(function(q){return !cad3dPolyOverlaps(p,q);});});
}
// Bounds are in slab-local metres, so edits remain attached to moved/rotated slabs.
function cad3dSlabCutBounds(p){
 if(!Array.isArray(p)||p.length<3||p.some(v=>!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)))return null;
 var xs=p.map(v=>v[0]),ys=p.map(v=>v[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);
 return b>a&&d>c?{x:(a+b)/2,y:(c+d)/2,w:b-a,d:d-c}:null;
}
function cad3dSlabCutEditPlan(r,index,key,value){
 var holes=r.slabPolyHoles||[],p=holes[index],q=cad3dSlabCutBounds(p);
 if(!Number.isInteger(index)||!q||!Number.isFinite(value)||!['x','y','w','d','rotate'].includes(key)||((key==='w'||key==='d')&&value<.02))return null;
 var angle=key==='rotate'?((value%360)*Math.PI/180):0,co=Math.cos(angle),si=Math.sin(angle);
 var x=key==='x'?value:q.x,y=key==='y'?value:q.y,sx=key==='w'?value/q.w:1,sy=key==='d'?value/q.d:1;
 var next=p.map(v=>{var a=(v[0]-q.x)*sx,b=(v[1]-q.y)*sy;return [x+a*co-b*si,y+a*si+b*co];});
 var result=holes.map((v,i)=>i===index?next:v);
 return cad3dSlabHolesValid(Object.assign({},r,{slabPolyHoles:result}))?result:null;
}
function cad3dSlabCutShapePlan(r,shape,x,y,w,d,angle=0){
 if(!['rectangle','ellipse','circle'].includes(shape)||![x,y,w,d,angle].every(Number.isFinite)||w<.02||d<.02||(r.slabPolyHoles||[]).length>=32)return null;
 if(shape==='circle')d=w;
 var points=shape==='rectangle'?[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]:
  Array.from({length:96},(_,i)=>[w/2*Math.cos(2*Math.PI*i/96),d/2*Math.sin(2*Math.PI*i/96)]);
 var a=(angle%360)*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
 var p=points.map(v=>[x+v[0]*co-v[1]*si,y+v[0]*si+v[1]*co]);
 var holes=(r.slabPolyHoles||[]).concat([p]);
 return cad3dSlabHolesValid(Object.assign({},r,{slabPolyHoles:holes}))?holes:null;
}
function cad3dSlabCutHTML(r){
 var fmt=v=>Number(v.toFixed(4)),number=(i,key,label,v)=>'<label>'+label+' <input type="number" step="any" data-slab-cut="'+i+'" data-cut-param="'+key+'" value="'+fmt(v)+'"></label>';
 var html='<div class="detail"><strong>CORTES PARAMÉTRICOS / SLAB CUTS</strong><small>LOSACORTE / SUBTRACT · coordenadas locales de la losa (m).</small>';
 (r.slabPolyHoles||[]).forEach((p,i)=>{var q=cad3dSlabCutBounds(p);if(!q)return;
  html+='<div class="detail"><strong>Corte '+(i+1)+' · '+Math.abs(cad3dPolyArea(p)).toFixed(3)+' m²</strong>'+
   number(i,'x','Centro X',q.x)+number(i,'y','Centro Y',q.y)+number(i,'w','Ancho envolvente X',q.w)+number(i,'d','Largo envolvente Y',q.d)+number(i,'rotate','Girar (° relativos)',0)+
   '<button type="button" class="btn" data-remove-slab-poly="'+i+'">Cerrar vano / Remove</button></div>';
 });
 return html+'<div class="detail" data-slab-cut-create><strong>Nuevo corte / New cut</strong>'+
  '<label>Forma <select data-cut-new="shape"><option value="rectangle">Rectangular</option><option value="circle">Circular</option><option value="ellipse">Elíptico / Ellipse</option></select></label>'+
  '<label>Centro X <input type="number" step="any" data-cut-new="x" value="0"></label><label>Centro Y <input type="number" step="any" data-cut-new="y" value="0"></label>'+
  '<label>Ancho / diámetro <input type="number" min=".02" step="any" data-cut-new="w" value="1"></label><label>Largo (no aplica al círculo) <input type="number" min=".02" step="any" data-cut-new="d" value="1"></label>'+
  '<label>Giro (°) <input type="number" step="any" data-cut-new="angle" value="0"></label><button type="button" class="btn" data-add-slab-cut>Perforar / Cut slab</button></div></div>';
}
function cad3dCutSlabPolyline(){
 var chosen=records.filter(function(r){return selected.includes(r.id);});
 var slab=chosen.find(r=>r.type==='slab'),profile=chosen.find(r=>r.type==='profile2d');
 if(chosen.length!==2||!slab||!profile||!editableRecord(slab)||!editableRecord(profile))return text('Seleccioná una losa y una polilínea cerrada (dos objetos editables).');
 if(!profile.profileClosed||profile.extrudedHeight>0)return text('El contorno debe ser una polilínea cerrada sin extruir.');
 if((slab.slabPolyHoles||[]).length>=32)return text('Límite de 32 cortes poligonales por losa.');
 var a=(profile.rot||0)*Math.PI/180,b=(slab.rot||0)*Math.PI/180,c=Math.cos(a),d=Math.sin(a),u=Math.cos(b),v=Math.sin(b);
 var p=(profile.profilePoints||[]).map(function(pt){var x=profile.x+pt[0]*c-pt[1]*d-slab.x,y=profile.y+pt[0]*d+pt[1]*c-slab.y;return [x*u+y*v,-x*v+y*u];});
 if(p.length>3&&Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1])<1e-7)p.pop();
 var proposal=Object.assign({},slab,{slabPolyHoles:(slab.slabPolyHoles||[]).concat([p])});
 if(!cad3dSlabHolesValid(proposal))return text('Corte inválido: el contorno debe ser simple, quedar dentro de la losa y no tocar otros vanos.');
 cad3dHistoryStart();slab.slabPolyHoles=proposal.slabPolyHoles;
 records=records.filter(r=>r.id!==profile.id);selected=[slab.id];selectedOpeningId=null;
 setPlacement(null);redraw();renderProps();text('Losa perforada · corte pasante real · Ctrl+Z deshace');
}
function cad3dSlabOuter(r){return [[-r.w/2,-r.d/2],[r.w/2,-r.d/2],[r.w/2,r.d/2],[-r.w/2,r.d/2]];}
function cad3dBuildSlabWithHoles(r,group){
 var shape=new T.Shape(),outer=cad3dSlabOuter(r);
 function path(target,p){target.moveTo(p[0][0],p[0][1]);p.slice(1).forEach(v=>target.lineTo(v[0],v[1]));target.closePath();}
 path(shape,outer);
 cad3dSlabHoles(r).forEach(function(p){var h=new T.Path();path(h,p);shape.holes.push(h);});
 var g=new T.ExtrudeGeometry(shape,{depth:r.h,steps:1,bevelEnabled:false});
 var pos=g.getAttribute('position'),slope=Math.tan((r.pitch||0)*Math.PI/180);
 if(slope)for(var i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)+pos.getX(i)*slope);
 g.computeVertexNormals();g.clearGroups();
 var n=g.getAttribute('normal');
 // Assign material face groups by normal, including sloped caps and diagonal cut walls.
 for(var i=0;i<pos.count;i+=3){var x=n.getX(i),y=n.getY(i),z=n.getZ(i),face=Math.abs(z)>.5?(z>0?4:5):Math.abs(x)>Math.abs(y)?(x>0?0:1):(y>0?2:3);g.addGroup(i,3,face);}
 var mesh=addMesh(g,r.slabKind==='roof'?0x89939a:0xb5bdc3,r.id,group,0,0,0);
 mesh.userData.cadWallPart=true;cad3dAddWallTextures(r,mesh,g,0,0,0);
}
function cad3dFallbackSlabHoles(projection,r){
 var a=(r.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),slope=Math.tan((r.pitch||0)*Math.PI/180),ctx=fallbackCtx;
 var loops=[cad3dSlabOuter(r)].concat(cad3dSlabHoles(r));
 function project(p,z){return projection(r.x+p[0]*c-p[1]*s,r.y+p[0]*s+p[1]*c,r.z+z+p[0]*slope);}
 var wire=['wire2d','wireframe'].includes(renderStyle),stroke=selected.includes(r.id)?'#efc978':wire?'#ffffff':'#5a7585';
 loops.forEach(function(p){p.forEach(function(v,i){var q=p[(i+1)%p.length];fallbackPolygon([project(v,0),project(q,0),project(q,r.h),project(v,r.h)],'#425a68',stroke,.85);});});
 ctx.beginPath();loops.forEach(function(p){p.forEach(function(v,i){var q=project(v,r.h);if(i===0)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y);});ctx.closePath();});
 if(!wire){ctx.fillStyle='#b5bdc3';ctx.fill('evenodd');}ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();
}
function openingFitsCADHost(host,item,excludeId){
 if(!host||!Number.isFinite(item.offset)||!Number.isFinite(item.w)||item.w<=0)return false;
 if(Math.abs(item.offset)+item.w/2>host.w/2+1e-6)return false;
 if(host.type==='wall'){
  if(!Number.isFinite(item.sill)||!Number.isFinite(item.h)||item.h<=0||item.sill<0||item.sill+item.h>host.h+1e-6)return false;
  if(item.kind==='window'&&/^bl-curved-(?:round|oval)-/.test(item.styleId||'')){
   if(Math.min(item.w,item.h)<.15||item.sill<.02||item.sill+item.h>host.h-.02||Math.abs(item.offset)+item.w/2>host.w/2-.02)return false;
   if(/^bl-curved-round-/.test(item.styleId)&&Math.abs(item.w-item.h)>1e-6)return false;
  }
 }else if(host.type==='slab'){
  if(!Number.isFinite(item.offsetY)||!Number.isFinite(item.d)||item.d<=0||Math.abs(item.offsetY)+item.d/2>host.d/2+1e-6)return false;
 }
 if(host.type==='slab'&&host.slabPolyHoles?.length){var polygon=cad3dSlabRectPoly(item);if(!cad3dPolyValid(polygon,host)||host.slabPolyHoles.some(p=>cad3dPolyOverlaps(p,polygon)))return false;}
 return !(host.openings||[]).some(function(other){
  if(other.id===excludeId)return false;
  if(Math.abs(other.offset-item.offset)>=(other.w+item.w)/2+.015)return false;
  return host.type==='wall'?
   Math.max(other.sill,item.sill)<Math.min(other.sill+other.h,item.sill+item.h)+.015:
   Math.abs(other.offsetY-item.offsetY)<(other.d+item.d)/2+.015;
 });
}
function placeOpening(e){
 var kind=placing,style=archStyle(kind,activePreset[kind]),type=style.host||'wall';
 var hit=hostHitAt(e,type);
 if(!hit){text('Hacé clic sobre '+(type==='slab'?'una losa':'un muro')+' para colocar el vano');return;}
 var rec=hit.host,slab=type==='slab';
 var span=slab?style.d:style.h;
 if(style.w>rec.w||span>(slab?rec.d:rec.h)){
  text('El vano es más grande que el elemento. Elegí otro estilo o ajustá el tamaño del elemento.');return;
 }
 if(!Array.isArray(rec.openings))rec.openings=[];
 if(rec.openings.length>=150){text('Este elemento ya alcanzó el límite de 150 vanos');return;}
 var dx=hit.point.x-rec.x,dy=hit.point.y-rec.y,rot=(rec.rot||0)*Math.PI/180,c=Math.cos(rot),s=Math.sin(rot);
 var maxX=(rec.w-style.w)/2;
 var op=Object.assign({id:serial++,kind:kind,styleId:style.id,offset:clamp(dx*c+dy*s,-maxX,maxX),w:style.w},
  kind==='door'||kind==='window'?cad3DOpeningDefaults(kind,style.id):{});
 if(slab){
  var maxY=(rec.d-span)/2;
  op.offsetY=clamp(-dx*s+dy*c,-maxY,maxY);op.d=span;
 }else{
  op.h=span;op.sill=Math.min(style.sill,rec.h-span);
 }
 var overlaps=(rec.openings||[]).some(function(other){
  var left=Math.abs(other.offset-op.offset)<(other.w+op.w)/2+.015;
  if(!left)return false;
  if(slab)return Math.abs((other.offsetY||0)-(op.offsetY||0))<((other.d||0)+(op.d||0))/2+.015;
  return Math.max(other.sill||0,op.sill||0)<Math.min((other.sill||0)+(other.h||0),(op.sill||0)+op.h)+.015;
 });
 if(overlaps||!openingFitsCADHost(rec,op,op.id)){text('La abertura no entra o se superpone a otra existente.');return;}
 cad3dHistoryStart();rec.openings.push(op);selected=[rec.id];selectedOpeningId=op.id;redraw();renderProps();
 // Remain armed for another opening on this wall or a different wall.
 text((kind==='door'?'Puerta colocada':kind==='window'?'Ventana colocada':'Vano colocado')+
  ' · '+rec.openings.length+' abertura(s) en este elemento · clic para colocar otra · Enter / Esc termina');
}
function placeAt(e){
 if(!renderer&&!fallbackCanvas)return;
 if(['door','window','opening'].includes(placing)){placeOpening(e);return;}
 if(placing==='rotate'){root.querySelector('#cad3dCommand').focus();return;}
 if(placing==='extrudeface'){cad3dExtrudeFaceAt(e);return;}
 var snap3d=cad3dSnapAt(e),pt=snap3d||groundAt(e);if(!pt){text(placing==='move3d'?'Change view: ray parallel to UCS plane':'Elegí Planta o Isométrica para trabajar sobre Z=0');return;}
 const snapped=snap3d||assistedPoint(pt,root.querySelector('.view'));cad3dOneShotSnap=null;cad3dSnapOverride=0;placePoint(snapped);updatePlacementGuide(e);
}
function placePoint(pt){
 var kind=placing;
 if(kind==='move3d'){cad3dUcsMovePoint(pt);return;}
 if(['line','polyline','circle','arc'].includes(kind)){cad3dDrawProfilePoint(pt);return;}
 if(cad3dIsRectangle(kind)&&!firstPoint){
  firstPoint=pt;cad3dUpdateDraftPreview();
  text('Esquina opuesta · clic o escribí largo × ancho (por ejemplo 5x4)');return;
 }
 if(['wall','move','copy','dist','stair','railing'].includes(kind)&&!firstPoint){
  firstPoint=pt;
  text(kind==='wall'?'Muro: indicá el extremo final':kind==='stair'||kind==='railing'?'Indicá el extremo final: largo y dirección se calculan automáticamente':'Indicá el segundo punto o escribí sus coordenadas');return;
 }
 if(kind==='dist'){
  var length=Math.hypot(pt.x-firstPoint.x,pt.y-firstPoint.y,(pt.z||0)-(firstPoint.z||0));
  setPlacement(null);text('Distancia: '+length.toFixed(4)+' m');return;
 }
 if(kind==='move'||kind==='copy'){
  var ids=new Set(selected),dx=pt.x-firstPoint.x,dy=pt.y-firstPoint.y,dz=(pt.z||0)-(firstPoint.z||0),moved=[];
  records.filter(function(r){return ids.has(r.id)&&editableRecord(r);}).forEach(function(r){
   var dest=kind==='copy'?cad3dCloneRecord(r):r;
   if(kind==='copy'){
    dest.id=serial++;delete dest.bimSource2D;dest.openings?.forEach(o=>delete o.bimSource2D);delete dest.ifcGuid;if(dest.ifcNativeProps)delete dest.ifcNativeProps.NativeId;dest.openings?.forEach(function(o){o.id=serial++;});records.push(dest);
   }
   dest.x+=dx;dest.y+=dy;dest.z=(dest.z||0)+dz;moved.push(dest.id);
  });
  selected=moved;redraw();renderProps();setPlacement(null);text(moved.length+' objeto(s) '+(kind==='copy'?'copiados':'movidos'));return;
 }
 if(!editableRecord({layerId:currentLayer}))return text('Activá una capa visible y desbloqueada para dibujar');
 var rec;
 if(kind==='wall'){
  var dx=pt.x-firstPoint.x,dy=pt.y-firstPoint.y;
  if(Math.hypot(dx,dy)<.05){text('Muro: elegí un segundo punto distinto');return;}
  var wallStyle=archStyle('wall',activePreset.wall);rec=newRecord('wall');
  Object.assign(rec,{styleId:wallStyle.id,d:wallStyle.d,h:wallStyle.h,x:(firstPoint.x+pt.x)/2,y:(firstPoint.y+pt.y)/2,
   w:Math.hypot(dx,dy),rot:Math.atan2(dy,dx)*180/Math.PI,z:0});
 }else if(cad3dIsRectangle(kind)){
  var corners=cad3dRectangleCorners(firstPoint,pt),w=Math.abs(pt.x-firstPoint.x),d=Math.abs(pt.y-firstPoint.y);
  if(kind==='ellipse'||kind==='roundrect'){
   var profile=cad3dCurvedRectangle(kind,firstPoint,pt,cad3dRoundRectRadius);if(!profile)return text('Indicá largo y ancho de al menos 1 cm');
   cad3dProfileRecord(profile,true,kind==='ellipse'?'Ellipse':'Rounded rectangle');setPlacement(null);text('Perfil cerrado creado · listo para EXTRUDE o LOSACORTE');return;
  }
  if(kind==='rectangle'){
   if(w<1e-6||d<1e-6)return text('Rectángulo · elegí una esquina con largo y ancho');
   cad3dProfileRecord(corners,true,kind);setPlacement(null);text('Rectángulo creado');return;
  }
  if(w<.05-1e-9||d<.05-1e-9)return text('Losa / Piso · ambos lados deben medir al menos 0,05 m');
  var slabStyle=archStyle('slab',kind==='floor'?'floor-20':activePreset.slab);rec=newRecord('slab');
  Object.assign(rec,{styleId:slabStyle.id,slabKind:slabStyle.slabKind,pitch:slabStyle.pitch,h:slabStyle.h,
   w:w,d:d,x:(corners[0][0]+corners[2][0])/2,y:(corners[0][1]+corners[2][1])/2,z:slabStyle.slabKind==='roof'?2.8:0});
 }else if(kind==='stair'||kind==='railing'){
  if(!cad3dStairsBetaEnabled){text('Activá Escaleras y Barandas BETA desde la Galería Paramétrica');return;}
  var style=archStyle(kind,activePreset[kind]),dx=pt.x-firstPoint.x,dy=pt.y-firstPoint.y,len=Math.hypot(dx,dy);
  if(len<.20){text('El tramo debe medir al menos 20 cm');return;}
  rec=newRecord(kind);
  Object.assign(rec,{styleId:style.id,w:len,d:style.d,h:style.h,
   x:(pt.x+firstPoint.x)/2,y:(pt.y+firstPoint.y)/2,z:0,rot:Math.atan2(dy,dx)*180/Math.PI});
  if(kind==='stair')Object.assign(rec,{stepCount:style.stepCount,rails:style.rails,
   railStyle:style.railStyle,railHeight:style.railHeight,postSpacing:style.postSpacing||1,stairBuild:cad3dStairConstruction(style),stairLayout:cad3dStairLayout(style),innerRadius:style.innerRadius,turnAngle:style.turnAngle,clockwise:!!style.clockwise,landingDepth:style.landingDepth??style.d,stairGap:style.stairGap??.12,treadThickness:style.treadThickness??.05,waistThickness:style.waistThickness??.18});
  else Object.assign(rec,{railStyle:style.railStyle,postSpacing:style.postSpacing,railRise:style.railRise});
  cad3dRailCopyParts(rec,style);
  if(kind==='stair'&&cad3dStairRadial(rec)){rec.x=firstPoint.x;rec.y=firstPoint.y;rec.innerRadius=clamp(len-rec.d,.06,20);}
 }else if(kind==='block3d'){
  var spec=CAD3D_COMPONENTS[activeCAD3DBlock];if(!spec)return;
  if(spec.remote){
   if(cad3dRemotePending)return;
   cad3dRemotePending=true;var epoch=++cad3dRemoteEpoch,blockId=activeCAD3DBlock,location={x:pt.x,y:pt.y};
   text('Descargando '+spec.name+' para insertar…');
   cad3dFetchRemoteModel(spec).then(function(mesh){
    if(epoch!==cad3dRemoteEpoch||placing!=='block3d'||activeCAD3DBlock!==blockId)return;
    cad3dHistoryStart();var obj=newRecord(mesh.detail||mesh.cutout?'block3d':'imported3d');
    Object.assign(obj,{name:spec.name,x:location.x,y:location.y,z:0,w:spec.w,d:spec.d,h:spec.h});
    if(mesh.cutout)Object.assign(obj,{blockId,cutoutSpec:mesh.cutout});else if(mesh.detail)Object.assign(obj,{blockId,detailSpec:mesh.detail});else Object.assign(obj,{meshVertices:mesh.meshVertices,materialColor:mesh.materialColor});
    records.push(obj);selected=[obj.id];redraw();renderProps();setPlacement(null);cad3dHistoryCapture();text(spec.name+' · insertado');
   }).catch(function(err){if(epoch===cad3dRemoteEpoch)text('No se pudo insertar: '+err.message+' · clic para reintentar');}).finally(function(){if(epoch===cad3dRemoteEpoch)cad3dRemotePending=false;});return;
  }else{
   rec=newRecord('block3d');
   Object.assign(rec,{blockId:activeCAD3DBlock,x:pt.x,y:pt.y,z:0,w:spec.w,d:spec.d,h:spec.h});
  }
 }else if(['box','sphere','cylinder','cone'].includes(kind)){
  rec=newRecord(kind);rec.x=pt.x;rec.y=pt.y;rec.z=pt.z||0;
 }
 if(!rec)return;
 records.push(rec);selected=[rec.id];redraw();renderProps();
 if(kind==='wall'){
  // Continue exactly from the last vertex, like LINE / PLINE.
  // Keep each wall as an editable 3D solid so doors/windows remain parametric.
  firstPoint={x:pt.x,y:pt.y,z:pt.z||0};
  cursorPoint=null;
  text('Muro '+rec.w.toFixed(2)+' m creado · próximo tramo desde este vértice · Enter finaliza / Esc cancela');
  return;
 }
 setPlacement(null);
 text(kind==='stair'?'Escalera · '+rec.stepCount+' escalones · '+rec.w.toFixed(2)+' m · editable en Propiedades':kind==='railing'?'Baranda · '+rec.w.toFixed(2)+' m · editable en Propiedades':kind==='wall'?'Muro dibujado · '+rec.w.toFixed(2)+' m':kind==='slab'||kind==='floor'?'Losa / Piso dibujado · '+rec.w.toFixed(2)+' × '+rec.d.toFixed(2)+' m':kind.toUpperCase()+' colocado');
}

/* Hit-test the projected visible object area in the Canvas2D compatibility viewer. */
function cad3dFallbackPolyHit(points,x,y,tol){
 var inside=false;
 for(var i=0,j=points.length-1;i<points.length;j=i++){
  var a=points[i],b=points[j],dx=b.x-a.x,dy=b.y-a.y,dd=dx*dx+dy*dy;
  if(dd){var t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/dd));
   if(Math.hypot(x-a.x-t*dx,y-a.y-t*dy)<=tol)return true;}
  if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }
 return points.length>=3&&inside;
}
function cad3dFallbackSurfaceHit(rec,projection,x,y){
 var tol=renderStyle.startsWith('wire')?5:2;
 function box(w,d,h,ox,oy,oz,slope){
  var angle=(rec.rot||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),pts=[];
  for(var iz=0;iz<=1;iz++)for(var iy=0;iy<=1;iy++)for(var ix=0;ix<=1;ix++){
   var lx=ox+(ix-.5)*w,ly=oy+(iy-.5)*d;
   pts.push(projection(rec.x+lx*c-ly*s,rec.y+lx*s+ly*c,rec.z+oz+iz*h+lx*(slope||0)));
  }
  return [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]].some(function(face){
   return cad3dFallbackPolyHit(face.map(function(i){return pts[i];}),x,y,tol);
  });
 }
 if(rec.type==='profile2d'){
  var angle=(rec.rot||0)*Math.PI/180,c=Math.cos(angle),sn=Math.sin(angle);
  var points=(rec.profilePoints||[]).map(function(pt){
   return projection(rec.x+pt[0]*c-pt[1]*sn,rec.y+pt[0]*sn+pt[1]*c,rec.z||0);
  });
  return !!rec.profileClosed&&cad3dFallbackPolyHit(points,x,y,tol);
 }
 if(rec.type==='imported3d'||rec.type==='boolean')return box(rec.w||2,rec.d||2,rec.h||2,0,0,0,0);
 if(rec.type==='box'||rec.type==='block3d')return box(rec.w,rec.d,rec.h,0,0,0,0);
 if(rec.type==='stair')return box(rec.w,rec.d,rec.h,0,0,0,0);
 if(rec.type==='railing')return box(rec.w,Math.max(.08,rec.d),rec.h+Math.max(0,rec.railRise||0),0,0,0,0);
 if(rec.type==='wall'||rec.type==='slab'){
  var hit=false;architectureParts(rec,function(w,d,h,ox,oy,oz,color,slope,id,motion,shape){
   if(!hit&&!shape)hit=box(w,d,h,ox,oy,oz,slope);
  });return hit;
 }
 if(rec.type==='sphere'){
  var p=projection(rec.x,rec.y,rec.z+rec.radius);
  return Math.hypot(x-p.x,y-p.y)<=Math.max(4,rec.radius*p.scale)+tol;
 }
 if(rec.type==='cylinder'||rec.type==='cone'){
  var low=projection(rec.x,rec.y,rec.z),high=projection(rec.x,rec.y,rec.z+rec.h),rad=Math.max(4,rec.radius*low.scale);
  return cad3dFallbackPolyHit([{x:low.x-rad,y:low.y},{x:rec.type==='cone'?high.x:high.x-rad,y:high.y},
   {x:rec.type==='cone'?high.x:high.x+rad,y:high.y},{x:low.x+rad,y:low.y}],x,y,tol)||
   Math.pow((x-low.x)/(rad+tol),2)+Math.pow((y-low.y)/(Math.max(3,rad*.22)+tol),2)<=1;
 }
 return false;
}
function cad3dSelectAll(){
 if(!root||root.hidden)return false;
 selected=records.filter(editableRecord).map(function(r){return r.id;});
 selectedOpeningId=null;
 setPlacement(null);cad3dMaterialPaint=false;cad3dMaterialRender();
 cad3dNavigationTool='select';cad3dSyncCompactBars();
 renderProps();highlight();render3DGrips();
 text(selected.length+' objetos 3D seleccionados');
 return true;
}
function selectAt(e){
 if(fallbackCanvas){
  var r=fallbackCanvas.getBoundingClientRect(),best=null,limit=34,projection=fallbackProjector();
  records.filter(editableRecord).forEach(function(rec){
   var p=projection(rec.x,rec.y,rec.type==='profile2d'?(rec.z||0):rec.z+(rec.h||rec.radius||1)*.5);
   var distance=Math.hypot((e.clientX-r.left)-p.x,(e.clientY-r.top)-p.y);
   if(rec.type==='profile2d'&&rec.profilePoints?.length){
    var pts=rec.profilePoints.map(function(v){var a=(rec.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
     return projection(rec.x+c*v[0]-s*v[1],rec.y+s*v[0]+c*v[1],rec.z||0);});
    for(var j=0;j<pts.length-(rec.profileClosed?0:1);j++){
     var a=pts[j],b=pts[(j+1)%pts.length],dx=b.x-a.x,dy=b.y-a.y,dd=dx*dx+dy*dy;
     var t=dd?Math.max(0,Math.min(1,((e.clientX-r.left-a.x)*dx+(e.clientY-r.top-a.y)*dy)/dd)):0;
     distance=Math.min(distance,Math.hypot(e.clientX-r.left-a.x-t*dx,e.clientY-r.top-a.y-t*dy));
    }
   }
   if(distance<limit&&(!best||distance<best.distance))best={id:rec.id,distance:distance};
  });
  // Prefer the topmost projected solid surface, including off-centre face clicks.
  var px=e.clientX-r.left,py=e.clientY-r.top;
  var surface=records.filter(editableRecord).slice().reverse().find(function(rec){
   return cad3dFallbackSurfaceHit(rec,projection,px,py);
  });
  var id=surface?.id??best?.id;
  selectedOpeningId=null;
  if(id==null){if(!e.shiftKey)selected=[];}
  else if(e.shiftKey)selected=selected.includes(id)?selected.filter(function(v){return v!==id;}):selected.concat(id);
  else selected=[id];
  renderProps();highlight();text(selected.length+' objetos seleccionados');
  return;
 }
 var box=renderer.domElement.getBoundingClientRect();
 var p=new T.Vector2(2*(e.clientX-box.left)/box.width-1,-2*(e.clientY-box.top)/box.height+1);
 raycaster.setFromCamera(p,camera);
 raycaster.params.Line.threshold=.16;
 var hits=[];modelRoot.updateMatrixWorld(true);
 modelRoot.traverse(function(o){
  if(!o.visible||o.userData.cadSketch||o.userData.cadProfileHandles)return;
  if((o.isMesh||o.isLine||o.isLineSegments)&&o.userData.owner!=null)hits.push(o);
 });
 var intersects=raycaster.intersectObjects(hits,false);
 var eligible=function(item){return records.some(function(r){return r.id===item.object.userData.owner&&editableRecord(r);});};
 var visibleHits=intersects.filter(eligible),front=visibleHits[0]||null;
 var lineHit=visibleHits.find(function(item){return item.object.userData.cadProfileOutline;});
 if(lineHit&&(!front||lineHit.distance<=front.distance+.12))front=lineHit;
 var tagged=front&&visibleHits.find(function(item){
  if(item.object.userData.openingId==null||item.object.userData.owner!==front.object.userData.owner)return false;
  var host=records.find(function(r){return r.id===item.object.userData.owner;});
  return item.distance<=front.distance+Math.max(.12,Math.min(.7,(host?.d||.2)*2+.2));
 });
 var hit=tagged||front,id=hit?hit.object.userData.owner:null;
 if(id===null){if(!e.shiftKey)selected=[];selectedOpeningId=null;}
 else if(e.shiftKey){
  var already=selected.includes(id);
  selected=already?selected.filter(function(n){return n!==id;}):selected.concat(id);
  selectedOpeningId=already?null:(hit.object.userData.openingId??null);
 }else{selected=[id];selectedOpeningId=hit.object.userData.openingId??null;}
 renderProps();highlight();text(selectedOpeningId!=null?'Carpintería seleccionada: Model, Width, Height y Sill en Properties':selected.length+' seleccionados · '+records.length+' objetos');
}

/* Parametric 3D grips: edit record dimensions, with hosted door/window voids preserved. */
var active3DGrip=null;
function grip3DWorldPoint(r,x,y,z){
 var a=(r.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return {x:r.x+c*x-s*y,y:r.y+s*x+c*y,z:(r.z||0)+z};
}
function get3DGripDefinitions(r,openingId){
 var grips=[],opening=(r.openings||[]).find(function(o){return o.id===openingId;});
 function add(kind,label,x,y,z,axis){
  grips.push({kind:kind,label:label,point:grip3DWorldPoint(r,x,y,z),axis:axis});
 }
 if(opening&&(r.type==='wall'||r.type==='slab')){
  var o=opening,s=r.type==='slab',z=s?r.h:o.sill;
  add('opening-offset','Desplazar abertura',o.offset,s?o.offsetY:0,s?r.h:o.sill+o.h*.5,'x');
  add('opening-start','Jamba izquierda · ancho',o.offset-o.w/2,s?o.offsetY:0,s?r.h:o.sill+o.h*.5,'x');
  add('opening-end','Jamba derecha · ancho',o.offset+o.w/2,s?o.offsetY:0,s?r.h:o.sill+o.h*.5,'x');
  if(s){
   add('opening-depth-start','Profundidad inferior',o.offset,o.offsetY-o.d/2,r.h,'y');
   add('opening-depth-end','Profundidad superior',o.offset,o.offsetY+o.d/2,r.h,'y');
   add('opening-offset-y','Desplazar abertura en Y',o.offset,o.offsetY,r.h,'y');
  }else{
   add('opening-height','Altura de puerta o ventana',o.offset,0,o.sill+o.h,'z');
   add('opening-sill','Antepecho / solera',o.offset,0,o.sill,'z');
   if(['door','window'].includes(o.kind)&&
    (typeof cad3DOpeningConfig!=='function'||cad3DOpeningConfig(o).operation!=='fixed'))
    add('opening-motion','Abrir/cerrar hojas 3D',o.offset+o.w*.35,0,o.sill+o.h*.45,'motion');
  }
  return grips;
 }
 var height=r.type==='sphere'?(r.radius||1)*2:(r.h||1);
 add('move','Mover elemento',0,0,height*.5,'xy');
 if(r.type==='boolean')return grips;
 add('rotate','Girar elemento',(r.w||r.radius*2||2)/2+.55,(r.d||0)/2,height*.55,'rotate');
 if(r.type==='stair'||r.type==='railing'){
  var radial=r.type==='stair'&&cad3dStairRadial(r),straight=r.type==='railing'||cad3dStairLayout(r)==='straight';
  if(straight){add('length-start','Longitud inicial',-r.w/2,0,height*.35,'x');add('length-end','Longitud final',r.w/2,0,height*.75,'x');}
  if(r.type==='stair'&&!radial&&straight)add('stair-width','Ancho de escalera',0,r.d/2,height*.5,'y');
  if(radial){var plan=cad3dRadialStairPlan(r);add('stair-radius','Radio interior',plan.inner,0,plan.rise,'x');add('radial-width','Ancho radial',plan.outer,0,plan.rise,'x');}
  if(r.type==='railing')add('rail-rise','Desnivel del extremo',r.w/2,0,r.h+finite(r.railRise,0),'z');
  add('height',r.type==='stair'?'Desnivel total':'Altura de baranda',0,0,height,'z');
 }else if(['wall','slab','box'].includes(r.type)){
  add('length-start','Estirar extremo inicial',-r.w/2,0,height*.55,'x');
  add('length-end','Estirar extremo final',r.w/2,0,height*.55,'x');
  if(r.type==='wall')add('thickness','Espesor de muro',0,r.d/2,height*.55,'y');
  else {
   add('depth-start','Estirar profundidad inicial',0,-r.d/2,height*.55,'y');
   add('depth-end','Estirar profundidad final',0,r.d/2,height*.55,'y');
  }
  add('height','Altura / espesor',0,0,r.h,'z');
 }else if(r.type==='sphere'){
  add('radius','Radio de esfera',r.radius,0,r.radius,'x');
 }else if(r.type==='cone'||r.type==='cylinder'){
  add('radius','Radio de sólido',r.radius,0,r.h*.5,'x');
  add('height','Altura de sólido',0,0,r.h,'z');
 }
 return grips;
}
function valid3DGripCandidate(r){
 if(!Number.isFinite(r.x+r.y+r.z+(r.rot||0)))return false;
 if(r.type==='slab'&&r.slabPolyHoles?.length&&!cad3dSlabHolesValid(r))return false;
 var keys=['w','d','h','radius'];
 for(var k of keys)if(r[k]!=null&&(!Number.isFinite(r[k])||r[k]<.01||r[k]>1000))return false;
 if((r.type==='wall'||r.type==='slab')&&(r.openings||[]).some(function(o){
  return !openingFitsCADHost(r,o,o.id);
 }))return false;
 return true;
}
function apply3DGripCandidate(original,kind,delta,openingId){
 var r=cad3dCloneRecord(original);
 if(kind==='move'){
  if(!delta||!Number.isFinite(delta.x+delta.y))return null;
  r.x=original.x+delta.x;r.y=original.y+delta.y;
  return valid3DGripCandidate(r)?r:null;
 }
 if(!Number.isFinite(delta))return null;
 if(kind==='rotate'){r.rot=((original.rot||0)+delta)%360;return valid3DGripCandidate(r)?r:null;}
 var o=(r.openings||[]).find(function(v){return v.id===openingId;});
 if(kind.startsWith('opening-')){
  if(!o)return null;
  if(kind==='opening-offset')o.offset+=delta;
  else if(kind==='opening-start'){o.w-=delta;o.offset+=delta/2;}
  else if(kind==='opening-end'){o.w+=delta;o.offset+=delta/2;}
  else if(kind==='opening-height'&&r.type==='wall')o.h+=delta;
  else if(kind==='opening-sill'&&r.type==='wall')o.sill+=delta;
  else if(kind==='opening-depth-start'&&r.type==='slab'){o.d-=delta;o.offsetY+=delta/2;}
  else if(kind==='opening-depth-end'&&r.type==='slab'){o.d+=delta;o.offsetY+=delta/2;}
  else if(kind==='opening-offset-y'&&r.type==='slab')o.offsetY+=delta;
  else if(kind==='opening-motion'){
   var config=cad3DOpeningConfig(o),slide=['sliding','sectional'].includes(config.operation);
   var k=slide?'openPercent':'openAngle';o[k]=clamp(config[k]+delta,0,slide?100:120);
  }
  else return null;
  if(!Number.isFinite(o.w)||o.w<.05||o.w>1000)return null;
  if(r.type==='wall'&&(!Number.isFinite(o.h)||o.h<.05))return null;
  if(r.type==='slab'&&(!Number.isFinite(o.d)||o.d<.05))return null;
  return valid3DGripCandidate(r)?r:null;
 }
 var a=(original.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 if(kind==='length-start'||kind==='length-end'){
  var change=kind==='length-start'?-delta:delta,shift=delta/2;
  r.w=original.w+change;r.x=original.x+c*shift;r.y=original.y+s*shift;
  if(r.openings)r.openings.forEach(function(op){op.offset-=shift;});
 }else if(kind==='depth-start'||kind==='depth-end'){
  var diff=kind==='depth-start'?-delta:delta,advance=delta/2;
  r.d=original.d+diff;r.x=original.x-s*advance;r.y=original.y+c*advance;
  if(r.openings)r.openings.forEach(function(op){if(op.offsetY!=null)op.offsetY-=advance;});
 }else if(kind==='thickness'&&r.type==='wall')r.d=original.d+2*delta;
 else if(kind==='height')r.h=original.h+delta;
 else if(kind==='stair-width')r.d=clamp(original.d+2*delta,.30,20);
 else if(kind==='radial-width')r.d=clamp(original.d+delta,.30,20);
 else if(kind==='stair-radius')r.innerRadius=clamp(finite(original.innerRadius,cad3dRadialStairPlan(original).inner)+delta,.06,20);
 else if(kind==='rail-rise')r.railRise=clamp(finite(original.railRise,0)+delta,-10,10);
 else if(kind==='radius')r.radius=original.radius+delta;
 else return null;
 if(!valid3DGripCandidate(r))return null;
 return r;
}
function grip3DAxisVector(r,axis){
 var a=(r.rot||0)*Math.PI/180;
 if(axis==='z')return {x:0,y:0,z:1};
 if(axis==='y')return {x:-Math.sin(a),y:Math.cos(a),z:0};
 return {x:Math.cos(a),y:Math.sin(a),z:0};
}
function grip3DDragMeters(source,def,dx,dy){
 var view=root.querySelector('.view'),screen=pointOnScreen(def.point,view);
 if(def.axis==='xy'){
  var px=pointOnScreen({x:def.point.x+1,y:def.point.y,z:def.point.z},view),
      py=pointOnScreen({x:def.point.x,y:def.point.y+1,z:def.point.z},view);
  var ax=px.x-screen.x,ay=px.y-screen.y,bx=py.x-screen.x,by=py.y-screen.y;
  var det=ax*by-ay*bx;
  if(Math.abs(det)>5)return {x:clamp((dx*by-dy*bx)/det,-1000,1000),y:clamp((dy*ax-dx*ay)/det,-1000,1000)};
  var xa=ax*ax+ay*ay,ya=bx*bx+by*by;
  if(xa>ya&&xa>.001)return {x:clamp((dx*ax+dy*ay)/xa,-1000,1000),y:0};
  if(ya>.001)return {x:0,y:clamp((dx*bx+dy*by)/ya,-1000,1000)};
  return null;
 }
 var axis=grip3DAxisVector(source,def.axis);
 var projected=pointOnScreen({x:def.point.x+axis.x,y:def.point.y+axis.y,z:def.point.z+axis.z},view);
 var ux=projected.x-screen.x,uy=projected.y-screen.y,length2=ux*ux+uy*uy;
 if(length2<3)return null;
 return clamp((dx*ux+dy*uy)/length2,-1000,1000);
}
function grip3DValue(r,kind,openingId){
 var o=(r.openings||[]).find(function(v){return v.id===openingId;});
 var obj=kind.startsWith('opening-')?o:r;if(!obj)return '';
 var field=kind.startsWith('opening-')?
  ({'opening-offset':'offset','opening-start':'w','opening-end':'w','opening-height':'h','opening-sill':'sill',
   'opening-depth-start':'d','opening-depth-end':'d','opening-offset-y':'offsetY'})[kind]:
  ({'length-start':'w','length-end':'w','depth-start':'d','depth-end':'d','thickness':'d',
   'height':'h','radius':'radius','rotate':'rot','stair-width':'d','radial-width':'d','stair-radius':'innerRadius','rail-rise':'railRise'})[kind];
 if(kind==='move')return 'X '+r.x.toFixed(3)+' · Y '+r.y.toFixed(3);
 return field?Number(field==='innerRadius'?cad3dRadialStairPlan(r).inner:field==='railRise'?finite(obj[field],0):obj[field]).toFixed(3)+(field==='rot'?'°':' m'):'';
}
function render3DGrips(){
 if(!root)return;
 var layer=root.querySelector('.cad3dGripLayer');
 if(!layer||active3DGrip)return;
 if(!camera&&!fallbackCanvas||selected.length!==1||placing){layer.replaceChildren();return;}
 var r=records.find(function(v){return v.id===selected[0]&&editableRecord(v);});
 if(!r){layer.replaceChildren();return;}
 var view=root.querySelector('.view');
 var html='';
 get3DGripDefinitions(r,selectedOpeningId).forEach(function(def){
  var p=pointOnScreen(def.point,view);
  if(!Number.isFinite(p.x+p.y)||p.x<6||p.x>view.clientWidth-6||p.y<6||p.y>view.clientHeight-6)return;
  html+='<button type="button" class="cad3dGrip" style="left:'+p.x.toFixed(1)+'px;top:'+p.y.toFixed(1)+'px" data-kind="'+def.kind+
   '" title="'+escapeHtml(def.label)+' · Arrastrá o clic para ingresar valor" aria-label="'+escapeHtml(def.label)+'" ></button>';
 });
 layer.innerHTML=html;
}
function numeric3DGripAdjustment(r,kind,openingId){
 if(kind==='move')return null;
 var o=(r.openings||[]).find(function(x){return x.id===openingId;});
 var current=kind.startsWith('opening-')?o:r;
 if(!current)return null;
 var field=kind.startsWith('opening-')?({'opening-offset':'offset','opening-start':'w','opening-end':'w','opening-height':'h','opening-sill':'sill',
 'opening-depth-start':'d','opening-depth-end':'d','opening-offset-y':'offsetY'})[kind]:
 ({'length-start':'w','length-end':'w','depth-start':'d','depth-end':'d','thickness':'d','height':'h','radius':'radius','rotate':'rot','stair-width':'d','radial-width':'d','stair-radius':'innerRadius','rail-rise':'railRise'})[kind];
 if(!field)return null;
 var old=field==='innerRadius'?cad3dRadialStairPlan(r).inner:field==='railRise'?finite(current[field],0):current[field];
 var response=window.prompt('Nuevo valor '+field+(field==='rot'?' (grados)':' (metros)'),String(old));
 if(response===null||response.trim()==='')return null;
 var value=Number(response);
 if(!Number.isFinite(value))return null;
 var d=value-old;
 if(kind==='length-start'||kind==='depth-start'||kind==='opening-start'||kind==='opening-depth-start')d=-d;
 if(kind==='thickness'||kind==='stair-width')d/=2;
 return d;
}
function bind3DGripOverlay(layer){
 if(!layer)return;
 var hint=null,drag=null;
 function show(def,r,p){
  if(!hint){hint=document.createElement('output');hint.className='cad3dGripHint';layer.appendChild(hint);}
  hint.textContent=def.label+' · '+grip3DValue(r,def.kind,drag?.openingId);
  hint.style.left=clamp(p.x+13,4,Math.max(4,layer.clientWidth-160))+'px';
  hint.style.top=clamp(p.y-10,20,Math.max(20,layer.clientHeight-20))+'px';
 }
 function cleanup(){active3DGrip=null;drag=null;hint?.remove();hint=null;render3DGrips();}
 layer.addEventListener('pointerdown',function(e){
  var btn=e.target.closest('.cad3dGrip');
  if(!btn||e.button!==0||drag)return;
  var r=records.find(function(v){return selected.length===1&&v.id===selected[0]&&editableRecord(v);});
  if(!r||placing)return;
  var def=get3DGripDefinitions(r,selectedOpeningId).find(function(g){return g.kind===btn.dataset.kind;});
  if(!def)return;
  e.preventDefault();e.stopPropagation();btn.focus({preventScroll:true});
  var original=cad3dCloneRecord(r);
  var center=pointOnScreen(grip3DWorldPoint(r,0,0,(r.h||r.radius*2||2)/2),root.querySelector('.view'));
  var centerPage=root.querySelector('.view').getBoundingClientRect();
  drag={id:e.pointerId,r:r,original:original,def:def,openingId:selectedOpeningId,x:e.clientX,y:e.clientY,moved:false,
   centerX:centerPage.left+center.x,centerY:centerPage.top+center.y,
   angle:Math.atan2(e.clientY-centerPage.top-center.y,e.clientX-centerPage.left-center.x)};
  active3DGrip=drag;
  btn.dataset.active='true';layer.setPointerCapture(e.pointerId);
  show(def,r,pointOnScreen(def.point,root.querySelector('.view')));
 });
 layer.addEventListener('pointermove',function(e){
  if(!drag||drag.id!==e.pointerId)return;
  var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)<3&&!drag.moved)return;
  e.preventDefault();e.stopPropagation();drag.moved=true;
  var delta=drag.def.kind==='rotate'?
   (Math.atan2(e.clientY-drag.centerY,e.clientX-drag.centerX)-drag.angle)*180/Math.PI:
   drag.def.kind==='opening-motion'?-dy*.85:
   grip3DDragMeters(drag.original,drag.def,dx,dy);
  if(delta==null)return;
  var next=apply3DGripCandidate(drag.original,drag.def.kind,delta,drag.openingId);
  if(!next){if(hint)hint.textContent='Límite paramétrico · sin cambios';return;}
  Object.assign(drag.r,next);
  redraw();
  var p=pointOnScreen(drag.def.point,root.querySelector('.view'));
  show(drag.def,drag.r,p);
 });
 function finish(e){
  if(!drag||drag.id!==e.pointerId)return;
  var state=drag;hint?.remove();hint=null;
  if(layer.hasPointerCapture(e.pointerId))layer.releasePointerCapture(e.pointerId);
  if(e.type==='pointercancel'){
   Object.assign(state.r,state.original);
  }else if(!state.moved){
   var delta=numeric3DGripAdjustment(state.original,state.def.kind,state.openingId);
   if(delta!=null){
    var next=apply3DGripCandidate(state.original,state.def.kind,delta,state.openingId);
    if(next)Object.assign(state.r,next);
    else text('Valor rechazado: la pieza o el vano no cabe en su elemento anfitrión');
   }
  }
  cleanup();redraw();renderProps();
  if(e.type==='pointerup')text('Bloque 3D paramétrico actualizado · geometría y vano regenerados');
  e.preventDefault();e.stopPropagation();
 }
 layer.addEventListener('pointerup',finish);
 layer.addEventListener('pointercancel',finish);
 layer.addEventListener('lostpointercapture',function(){if(drag){drag=null;active3DGrip=null;hint?.remove();hint=null;render3DGrips();}});
 root.addEventListener('keydown',function(e){
  if(!drag||e.key!=='Escape')return;
  e.preventDefault();e.stopPropagation();
  Object.assign(drag.r,drag.original);
  var id=drag.id;cleanup();if(layer.hasPointerCapture(id))layer.releasePointerCapture(id);
  redraw();renderProps();text('Edición con pinzamiento cancelada');
 },true);
}

/* Texturas originales y fotos JPG por cara, independientes de geometría. */
function cad3dMaterialMarkup(){
 return '<aside class="cad3dMaterialsPanel" id="cad3dMaterialsPanel" aria-label="Texturas de muros" hidden>'+
 '<div class="cad3dMaterialsHeader"><strong>▦ MATERIALES / TEXTURAS</strong><button type="button" data-mat-dock title="Acoplar Materiales debajo de Layers" aria-pressed="false">⇥</button><button type="button" data-mat-close title="Cerrar">×</button></div>'+
 '<div class="cad3dMaterialSizes" role="group" aria-label="Tamaño de paleta de materiales">'+
 '<button type="button" data-mat-size="small">Pequeña</button>'+
 '<button type="button" data-mat-size="medium">Mediana</button>'+
 '<button type="button" data-mat-size="large">Grande</button>'+
 '<small class="cad3dMaterialResizeTip">↘ Arrastrá la esquina</small></div>'+
 '<label class="cad3dMaterialCategory">Familia <select data-mat-category>'+
 '<option value="Todos">Todos los materiales</option>'+
 [...new Set(CAD3D_MATERIALS.map(function(m){return m[2];}))].map(function(v){return '<option value="'+escapeHtml(v)+'">'+escapeHtml(v)+'</option>';}).join('')+
 '<option value="Propios">Materiales creados</option></select></label>'+
 
 '<details class="cad3dMaterialEditor"><summary>＋ Crear material · Mezclar color y relieve</summary>'+
 '<div class="cad3dMaterialEditorBody">'+
 '<canvas class="cad3dMaterialLivePreview" data-mat-livepreview width="320" height="78" aria-label="Vista previa de color y textura"></canvas>'+
 '<label>Nombre <input type="text" maxlength="70" data-mat-newname placeholder="Mi material nuevo"></label>'+
 '<div class="cad3dMaterialColorField"><span>Color de mezcla</span><input type="hidden" data-mat-color value="#ffffff">'+
 '<button type="button" data-mat-color-toggle aria-expanded="false"><span data-mat-color-swatch></span><span data-mat-color-value>#FFFFFF</span></button>'+
 '<div class="cad3dMaterialColorPicker" hidden><div data-mat-color-draft></div>'+
 ['R','G','B'].map(function(ch,i){return '<label class="cad3dRgbRow">'+ch+'<input type="range" min="0" max="255" step="1" data-mat-rgb="'+i+'" aria-label="'+ch+'"><output data-mat-rgb-value="'+i+'">255</output></label>';}).join('')+
 '<label>HEX <input type="text" data-mat-hex maxlength="7" aria-label="Color hexadecimal" value="#ffffff"></label>'+
 '<div class="cad3dColorActions"><button type="button" data-mat-color-apply>Elegir color y cerrar</button><button type="button" data-mat-color-cancel>Cancelar</button></div></div></div>'+
 '<label>Mezclar color <input type="range" data-mat-mix min="0" max="100" step="5" value="0"><output data-mat-mix-value>0%</output></label>'+
 '<label>Tipo de relieve <select data-mat-bump-mode><option value="auto">Automático</option><option value="fine">Grano fino</option><option value="coarse">Revoque rugoso</option><option value="smooth">Liso</option></select></label>'+
 '<label>Relieve suave <input type="range" data-mat-bump min="0" max="8" step=".5" value="1"><output data-mat-bump-value>1 mm</output></label>'+
 '<label>Rugosidad <input type="range" data-mat-roughness min="5" max="100" step="5" value="85"><output data-mat-roughness-value>85%</output></label>'+
 '<small>El tinte se mezcla con la textura sin reemplazarla. El relieve es visual (bump mapping), no altera muros ni medidas.</small>'+
 '<div class="cad3dMaterialActions"><button type="button" data-mat-create>＋ Crear material</button>'+
 '<button type="button" class="cad3dMatSave" data-mat-save>Guardar material</button>'+
 '<output data-mat-editor-status role="status"></output></div>'+
 '</div></details>'+
 '<output class="cad3dMaterialStatus" role="status"></output>'+
 '<div class="cad3dMaterialsGrid"></div>'+
 '<div class="cad3dMaterialsControls"><button class="btn" type="button" data-mat-upload>＋ Importar JPG / PNG</button>'+
 '<input data-mat-input type="file" hidden accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp">'+
 '<button class="btn" type="button" data-mat-paint>Pintar: OFF</button></div>'+
 '<div class="cad3dMaterialsControls"><label>Ancho (m)<input data-mat-width type="number" min=".05" max="100" step=".1" value="1"></label>'+
 '<label>Alto (m)<input data-mat-height type="number" min=".05" max="100" step=".1" value="1"></label>'+
 '<label>Giro (°)<input data-mat-angle type="number" min="-360" max="360" step="15" value="0"></label></div>'+
 '<div class="cad3dMaterialsControls"><label><input data-mat-repeat type="checkbox" checked> Repetir JPG</label>'+
 '<button class="btn" type="button" data-mat-clear>Quitar textura de cara</button></div>'+
 '<small>Seleccioná un material y hacé clic en una cara del muro. Con Repetir, el JPG se escala según ancho y alto en metros; sin Repetir se ajusta a toda la cara. Cambiá escala y giro para actualizar la última cara pintada.</small>'+
 '</aside>';
}
function cad3dHasMaterial(id){
 return CAD3D_MATERIALS.some(function(v){return v[0]===id;})||Object.prototype.hasOwnProperty.call(cad3dCustomMaterials,id);
}
function cad3dMaterialMsg(value){
 var el=root?.querySelector('.cad3dMaterialStatus');if(el)el.textContent=value;
 var editorStatus=root?.querySelector('[data-mat-editor-status]');if(editorStatus)editorStatus.textContent=value;
}
function cad3dRevealMaterialDock(panel){
 var side=panel?.closest('.side.sidebar');
 if(!side||panel.hidden||!panel.classList.contains('cad3dMaterialsDocked'))return;
 var p=panel.getBoundingClientRect(),b=side.getBoundingClientRect();
 side.scrollTop+=p.top-b.top-side.clientTop-4;
 panel.scrollTop=0;
}
function cad3dShowMaterials(open){
 var panel=root?.querySelector('.cad3dMaterialsPanel');if(!panel)return;
 open=typeof open==='boolean'?open:panel.hidden;
 if(!open)cad3dCloseMaterialColor(panel);
 panel.hidden=!open;
 root.querySelector('.cad3dMaterialLaunch')?.setAttribute('aria-expanded',String(open));
 cad3dSyncCompactBars();
 if(open){cad3dMaterialRender();if(!panel.classList.contains('cad3dMaterialsDocked')){cad3dPaletteConstrain(panel);cad3dBringPaletteFront(panel);}else requestAnimationFrame(function(){cad3dRevealMaterialDock(panel);});}
}
function cad3dMaterialCanvas(id){
 if(cad3dTextureCanvases[id])return cad3dTextureCanvases[id];
 if(cad3dCustomMaterials[id]){
  if(!cad3dCustomMaterials[id].loading)cad3dDecodeCustomMaterial(id);
  return null;
 }
 if(!CAD3D_MATERIALS.some(function(m){return m[0]===id;}))return null;
 var c=document.createElement('canvas');c.width=c.height=512;
 var g=c.getContext('2d');
 var colors={
  brick:'#ab604b','brick-white':'#d7d1c5',plaster:'#e9e3d8',stucco:'#dcd4c3',
  concrete:'#afb1ae','concrete-form':'#a4a8a8','concrete-polished':'#c0c3bd',
  microcement:'#bab7ad',stone:'#b6aba0',travertine:'#d8c9aa',slate:'#59636d',
  marble:'#e3e0d7',granite:'#929999',limestone:'#c9c0a9',
  wood:'#a27753','wood-oak':'#b88c60','wood-walnut':'#76523c',
  'wood-parquet':'#bf9a70','wood-light':'#dfc59b',deck:'#866a4c',bamboo:'#c0a477',
  ceramic:'#c28c6d',porcelain:'#c6c6bf',terrazzo:'#bdb7ad',
  'tile-cement':'#afaba0','tile-stone':'#8c8c7c',
  grass:'#628b42','grass-dry':'#ae9c65',soil:'#745a43',
  sand:'#d5bd8c',gravel:'#92908a',asphalt:'#555b5e',white:'#ffffff'
 };
 g.fillStyle=CAD3D_SOLID_COLORS[id]||colors[id]||'#cccccc';g.fillRect(0,0,512,512);
 if(cad3dIsSolidColor(id)){cad3dTextureCanvases[id]=c;return c;}
 var seed=17;for(var q=0;q<id.length;q++)seed+=id.charCodeAt(q)*(q+1)*491;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 function speckles(count,scale,bright,dark){
  for(var i=0;i<count;i++){
   g.fillStyle=rand()>.5?bright:dark;
   var sz=(.4+rand()*scale);g.fillRect(rand()*512,rand()*512,sz,sz);
  }
 }
 var brick=id.includes('brick'),tile=['stone','travertine','slate','limestone','ceramic','porcelain','tile-cement','tile-stone'].includes(id);
 if(brick||tile){
  var bh=brick?41:id==='ceramic'?88:id==='porcelain'?145:id==='slate'?59:78;
  var bw=brick?126:id==='porcelain'?145:id==='ceramic'?112:152;
  for(var row=0,y=0;y<512;y+=bh,row++){
   for(var x=-bw;x<512+bw;x+=bw){
    var xx=x+(row%2&&id!=='porcelain'?bw/2:0)+3;
    g.fillStyle=rand()>.5?'rgba(255,255,255,.09)':'rgba(0,0,0,.065)';
    g.fillRect(xx,y+3,bw-6,bh-6);
    g.strokeStyle=brick?'rgba(80,71,63,.36)':'rgba(65,60,54,.23)';
    g.lineWidth=2;g.strokeRect(xx,y+3,bw-6,bh-6);
    for(var n=0;n<13;n++){
     g.fillStyle=rand()>.5?'rgba(255,255,255,.09)':'rgba(0,0,0,.09)';
     g.fillRect(xx+rand()*(bw-7),y+rand()*(bh-4),1+rand()*7,1+rand()*3);
    }
   }
  }
 }else if(id==='wood'||id.startsWith('wood-')||id==='deck'||id==='bamboo'){
  var plank=id==='wood-parquet'?80:id==='deck'?65:id==='bamboo'?36:70;
  for(var x=0,k=0;x<512;x+=plank,k++){
   g.fillStyle=k%2?'rgba(255,255,255,.085)':'rgba(36,20,13,.08)';
   g.fillRect(x,0,plank,512);
   g.strokeStyle='rgba(55,34,18,.35)';g.lineWidth=2;g.beginPath();g.moveTo(x,0);g.lineTo(x,512);g.stroke();
   if(id!=='wood'&&id!=='deck')for(var y=0;y<512;y+=170){
    var yy=y+(k%2)*80;g.beginPath();g.moveTo(x,yy);g.lineTo(x+plank,yy);g.stroke();
   }
   for(var n=0;n<22;n++){
    var xx=x+rand()*plank;
    g.strokeStyle=rand()>.5?'rgba(59,35,19,.13)':'rgba(245,215,154,.10)';
    g.lineWidth=.7+rand();g.beginPath();g.moveTo(xx,0);g.bezierCurveTo(xx+5,120,xx-6,290,xx,512);g.stroke();
   }
  }
  if(id==='wood-parquet'){
   g.strokeStyle='rgba(50,28,16,.34)';g.lineWidth=3;
   for(var i=-512;i<1050;i+=106){g.beginPath();g.moveTo(i,0);g.lineTo(i+512,512);g.stroke();}
  }
 }else if(id==='concrete-form'){
  g.strokeStyle='rgba(65,74,77,.34)';g.lineWidth=3;
  for(var y=0;y<512;y+=100){g.beginPath();g.moveTo(0,y);g.lineTo(512,y);g.stroke();}
  for(var x=70;x<512;x+=185)for(var y=65;y<512;y+=105){
   g.fillStyle='rgba(60,68,72,.22)';g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fill();
  }
 }else if(id==='marble'){
  for(var j=0;j<17;j++){
   g.strokeStyle=rand()>.5?'rgba(85,93,97,.16)':'rgba(184,159,133,.24)';
   g.lineWidth=.6+rand()*2;
   var x=rand()*512,y=rand()*512;
   g.beginPath();g.moveTo(x-100,y-100);
   g.bezierCurveTo(x+40,y+180,x+60,y-80,x+320,y+300);g.stroke();
  }
 }else if(id==='terrazzo'||id==='granite'||id==='gravel'||id==='asphalt'){
  for(var i=0;i<3500;i++){
   g.fillStyle=rand()>.52?'rgba(255,255,255,.20)':'rgba(0,0,0,.17)';
   var rr=(id==='terrazzo'||id==='gravel')?1+rand()*7:1+rand()*2;
   g.beginPath();g.ellipse(rand()*512,rand()*512,rr,rr*.6,rand()*3,0,Math.PI*2);g.fill();
  }
 }else if(id==='grass'||id==='grass-dry'){
  for(var i=0;i<11000;i++){
   g.strokeStyle=rand()>.5?'rgba(16,74,24,.24)':'rgba(233,221,117,.22)';
   var x=rand()*512,y=rand()*512;g.lineWidth=.5+rand();
   g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()*4-2,y-rand()*9);g.stroke();
  }
 }else if(id==='tile-cement'){
  g.strokeStyle='rgba(60,57,53,.27)';g.lineWidth=2;
  for(var xy=0;xy<512;xy+=92){
   g.beginPath();g.moveTo(xy,0);g.lineTo(xy,512);g.moveTo(0,xy);g.lineTo(512,xy);g.stroke();
  }
 }
 if(id!=='white')speckles(id.includes('grass')?1600:2200,2.8,'rgba(255,255,255,.06)','rgba(0,0,0,.048)');
 cad3dTextureCanvases[id]=c;return c;
}
function cad3dDecodeCustomMaterial(id){
 var item=cad3dCustomMaterials[id];if(!item||item.loading||cad3dTextureCanvases[id])return;
 item.loading=true;
 var img=new Image();
 img.onload=function(){
  var c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  cad3dTextureCanvases[id]=c;delete item.loading;cad3dMaterialRender();if(modelRoot)redraw();
 };
 img.onerror=function(){delete item.loading;cad3dMaterialMsg('Imagen no válida: '+item.name);};
 img.src=item.image;
}
function cad3dGetMaterialTexture(id,repeat,properties){
 if(!T)return null;
 var mix=clamp(finite(properties?.mix,0),0,100)/100;
 var tint=/^#[0-9a-f]{6}$/i.test(properties?.tint||'')?properties.tint:'#ffffff';
 var key=id+'/'+(repeat?'tile':'cover')+'/'+(mix?mix+':'+tint:'original');
 if(cad3dTextureCache[key])return cad3dTextureCache[key];
 var source=cad3dMaterialCanvas(id);if(!source)return null;
 if(mix){
  var mixed=document.createElement('canvas');mixed.width=source.width;mixed.height=source.height;
  var ctx=mixed.getContext('2d');
  ctx.drawImage(source,0,0);
  ctx.globalAlpha=mix;ctx.fillStyle=tint;ctx.fillRect(0,0,mixed.width,mixed.height);
  ctx.globalAlpha=1;source=mixed;
 }
 var tex=new T.CanvasTexture(source);tex.colorSpace=T.SRGBColorSpace;
 tex.wrapS=tex.wrapT=repeat?T.RepeatWrapping:T.ClampToEdgeWrapping;
 tex.anisotropy=Math.min(8,renderer?.capabilities?.getMaxAnisotropy?.()||4);
 tex.needsUpdate=true;cad3dTextureCache[key]=tex;return tex;
}
function cad3dGetBumpTexture(id,repeat,mode){
 mode=cad3dBumpMode(mode);if(mode==='smooth'||!T)return null;
 if(mode==='auto'&&!cad3dIsSolidColor(id))return cad3dGetMaterialTexture(id,repeat,null);
 if(mode==='auto')mode='fine';
 var key='bump/'+mode+'/'+(repeat?'tile':'cover');
 if(cad3dTextureCache[key])return cad3dTextureCache[key];
 var c=document.createElement('canvas');c.width=c.height=256;
 var ctx=c.getContext('2d'),im=ctx.createImageData(256,256),seed=1739;
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 var n=mode==='coarse'?32:128,grid=Array.from({length:n*n},rnd);
 for(var y=0;y<256;y++)for(var x=0;x<256;x++){
  var u=x*n/256,v=y*n/256,ix=Math.floor(u),iy=Math.floor(v),fx=u-ix,fy=v-iy;
  fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
  var a=grid[iy*n+ix],b=grid[iy*n+(ix+1)%n],d=grid[((iy+1)%n)*n+ix],e=grid[((iy+1)%n)*n+(ix+1)%n];
  var z=Math.round(128+(a*(1-fx)*(1-fy)+b*fx*(1-fy)+d*(1-fx)*fy+e*fx*fy-.5)*180),p=(y*256+x)*4;
  im.data[p]=im.data[p+1]=im.data[p+2]=z;im.data[p+3]=255;
 }
 ctx.putImageData(im,0,0);var tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=repeat?T.RepeatWrapping:T.ClampToEdgeWrapping;tex.needsUpdate=true;cad3dTextureCache[key]=tex;return tex;
}
function cad3dMaterialRender(){
 if(!root)return;
 var panel=root.querySelector('.cad3dMaterialsPanel');if(!panel)return;
 var all=CAD3D_MATERIALS.concat(Object.keys(cad3dCustomMaterials).map(function(id){return [id,cad3dCustomMaterials[id].name,'Propios'];}));
 all=all.filter(function(m){return cad3dMaterialCategory==='Todos'||m[2]===cad3dMaterialCategory;});
 panel.querySelector('[data-mat-category]').value=cad3dMaterialCategory;
 panel.querySelector('[data-mat-save]').textContent=cad3dCustomMaterials[cad3dMaterialId]?'Guardar cambios':'Guardar como material propio';
 var editor=panel.querySelector('.cad3dMaterialEditor'),editing=editor.dataset.editId===cad3dMaterialId&&cad3dCustomMaterials[cad3dMaterialId];
 editor.querySelector('summary').textContent=editing?'✎ Editar material · '+editing.name:'＋ Crear material · Mezclar color y relieve';
 panel.querySelector('.cad3dMaterialsGrid').innerHTML=all.map(function(m){
  return '<div class="cad3dMaterialTile"><button type="button" class="cad3dMaterialCard" aria-pressed="'+(m[0]===cad3dMaterialId)+'" data-mat-id="'+escapeHtml(m[0])+'"><canvas width="150" height="60" data-mat-preview="'+escapeHtml(m[0])+'"></canvas>'+escapeHtml(m[1])+'</button>'+
   (cad3dCustomMaterials[m[0]]?'<button type="button" data-mat-edit="'+escapeHtml(m[0])+'" title="Editar '+escapeHtml(m[1])+'">✎ Editar material</button>':'')+'</div>';
 }).join('');
 panel.querySelectorAll('[data-mat-preview]').forEach(function(canvas){
  var src=cad3dMaterialCanvas(canvas.dataset.matPreview);
  if(src){
   var ctx=canvas.getContext('2d'),saved=cad3dCustomMaterials[canvas.dataset.matPreview];
   ctx.drawImage(src,0,0,canvas.width,canvas.height);
   if(saved&&saved.mix&&/^#[0-9a-f]{6}$/i.test(saved.tint||'')){ctx.globalAlpha=clamp(finite(saved.mix,0),0,100)/100;ctx.fillStyle=saved.tint;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.globalAlpha=1;}
  }
 });
 panel.querySelector('[data-mat-width]').value=cad3dMaterialBrush.scaleX;
 panel.querySelector('[data-mat-height]').value=cad3dMaterialBrush.scaleY;
 panel.querySelector('[data-mat-angle]').value=cad3dMaterialBrush.rotation;
 panel.querySelector('[data-mat-repeat]').checked=cad3dMaterialBrush.repeat;
 panel.querySelector('[data-mat-color]').value=cad3dMaterialBrush.tint;
 panel.querySelector('[data-mat-color-swatch]').style.backgroundColor=cad3dMaterialBrush.tint;
 panel.querySelector('[data-mat-color-value]').textContent=cad3dMaterialBrush.tint.toUpperCase();
 panel.querySelector('[data-mat-mix]').value=cad3dMaterialBrush.mix;
 panel.querySelector('[data-mat-bump]').value=cad3dMaterialBrush.bump;
 panel.querySelector('[data-mat-bump-mode]').value=cad3dBumpMode(cad3dMaterialBrush.bumpMode);
 panel.querySelector('[data-mat-roughness]').value=cad3dMaterialBrush.roughness;
 panel.querySelector('[data-mat-mix-value]').textContent=cad3dMaterialBrush.mix+'%';
 panel.querySelector('[data-mat-bump-value]').textContent=cad3dMaterialBrush.bump+' mm';
 panel.querySelector('[data-mat-roughness-value]').textContent=cad3dMaterialBrush.roughness+'%';
 var preview=panel.querySelector('[data-mat-livepreview]'),ctx=preview?.getContext('2d');
 if(ctx){
  ctx.clearRect(0,0,preview.width,preview.height);
  var source=cad3dMaterialCanvas(cad3dMaterialId);
  if(source){
   ctx.drawImage(source,0,0,preview.width,preview.height);
   ctx.fillStyle=cad3dMaterialBrush.tint;ctx.globalAlpha=cad3dMaterialBrush.mix/100;
   ctx.fillRect(0,0,preview.width,preview.height);ctx.globalAlpha=1;
  }
 }
 panel.querySelector('[data-mat-paint]').textContent='Pintar: '+(cad3dMaterialPaint?'ON':'OFF');
 root.querySelector('.view')?.classList.toggle('cad3dMaterialPaint',cad3dMaterialPaint);
}
function cad3dAddWallTextures(record,base,g,cx,cy,cz){
 if(!record.faceMaterials||!g.groups?.length)return;
 var points=g.getAttribute('position'),norm=g.getAttribute('normal'),index=g.index;
 g.groups.forEach(function(group){
  var face=CAD3D_WALL_FACE_KEYS[group.materialIndex],value=record.faceMaterials[face];
  if(!value||!cad3dHasMaterial(value.id))return;
  var map=cad3dGetMaterialTexture(value.id,value.repeat!==false,value);if(!map)return;
  var relief=clamp(finite(value.bump,1),0,8)/1000; // virtual millimetres
  var bumpTexture=relief>0?cad3dGetBumpTexture(value.id,value.repeat!==false,value.bumpMode):null;
  var xyz=[],uv=[],angle=finite(value.rotation,0)*Math.PI/180;
  var scX=clamp(finite(value.scaleX,1),.05,100),scY=clamp(finite(value.scaleY,1),.05,100);
  for(var n=group.start;n<group.start+group.count;n++){
   var at=index?index.getX(n):n,x=points.getX(at),y=points.getY(at),z=points.getZ(at);
   xyz.push(x+norm.getX(at)*.0015,y+norm.getY(at)*.0015,z+norm.getZ(at)*.0015);
   var u,v,w,h;
   if(face==='front'||face==='back'){u=x+cx+record.w/2;v=z+cz;w=record.w;h=record.h;}
   else if(face==='left'||face==='right'){u=y+cy+record.d/2;v=z+cz;w=record.d;h=record.h;}
   else{u=x+cx+record.w/2;v=y+cy+record.d/2;w=record.w;h=record.d;}
   u/=value.repeat!==false?scX:Math.max(.01,w);
   v/=value.repeat!==false?scY:Math.max(.01,h);
   var p=value.repeat!==false?0:.5,dx=u-p,dy=v-p;
   uv.push(p+dx*Math.cos(angle)-dy*Math.sin(angle),p+dx*Math.sin(angle)+dy*Math.cos(angle));
  }
  var geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  var paint=new T.Mesh(geo,new T.MeshStandardMaterial({
   map:map,color:0xffffff,roughness:clamp(finite(value.roughness,85),5,100)/100,metalness:0,
   bumpMap:bumpTexture,bumpScale:relief,
   side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }));
  paint.userData.owner=record.id;paint.userData.cadWallTexture=true;paint.userData.cadWallFace=face;
  paint.castShadow=false;paint.receiveShadow=sunSettings.enabled&&sunSettings.onFaces;
  base.add(paint);
 });
}
function cad3dApplyMaterialClick(e){
 if(!renderer||!T||!modelRoot)return text('Texturas disponibles en WebGL');
 var b=renderer.domElement.getBoundingClientRect();
 raycaster.setFromCamera(new T.Vector2(2*(e.clientX-b.left)/b.width-1,-2*(e.clientY-b.top)/b.height+1),camera);
 // Raycast only actual wall faces, avoiding glass, grips, helpers and foreground models.
 var mesh=[];modelRoot.traverse(function(m){
  if(m.isMesh&&m.visible!==false&&(m.userData.cadWallPart||m.userData.cadWallTexture))mesh.push(m);
 });
 modelRoot.updateMatrixWorld(true);
 var hit=raycaster.intersectObjects(mesh,false)[0];
 if(!hit){cad3dMaterialMsg('No se encontró una cara de muro en ese punto. Probá sobre la superficie sólida.');return text('Clic sobre una cara visible de un muro');}
 var record=records.find(function(r){return r.id===hit.object.userData.owner&&(r.type==='wall'||r.type==='slab')&&editableRecord(r);});
 if(!record||(!hit.object.userData.cadWallPart&&!hit.object.userData.cadWallTexture))
  return text('Seleccioná una cara de muro o losa (no una puerta ni ventana)');
 var face=hit.object.userData.cadWallFace;
 if(!face){
  var n=hit.face.normal,axis=Math.abs(n.x)>Math.abs(n.y)&&Math.abs(n.x)>Math.abs(n.z)?'x':Math.abs(n.y)>Math.abs(n.z)?'y':'z';
  face=axis==='x'?(n.x>=0?'right':'left'):axis==='y'?(n.y>=0?'front':'back'):(n.z>=0?'top':'bottom');
 }
 record.faceMaterials=record.faceMaterials||{};
 record.faceMaterials[face]=Object.assign({id:cad3dMaterialId},cad3dMaterialBrush);
 cad3dLastPaintFace={id:record.id,face:face};selected=[record.id];selectedOpeningId=null;
 redraw();renderProps();cad3dMaterialMsg('Textura aplicada: '+face+' de '+(record.type==='slab'?'losa':'muro')+' '+record.id);
 text('Textura aplicada · '+face+' · '+(record.type==='slab'?'losa':'muro')+' '+record.id);
}
function cad3dCloseMaterialColor(panel){
 var picker=panel?.querySelector('.cad3dMaterialColorPicker');
 if(!picker||picker.hidden)return false;
 picker.hidden=true;panel.querySelector('[data-mat-color-toggle]').setAttribute('aria-expanded','false');return true;
}
function cad3dSetupMaterialColor(panel){
 var picker=panel.querySelector('.cad3dMaterialColorPicker'),toggle=panel.querySelector('[data-mat-color-toggle]'),hex=picker.querySelector('[data-mat-hex]'),value=panel.querySelector('[data-mat-color]'),rgb=Array.from(picker.querySelectorAll('[data-mat-rgb]'));
 function paintDraft(color){
  if(!/^#[0-9a-f]{6}$/i.test(color))return false;
  hex.value=color.toUpperCase();picker.querySelector('[data-mat-color-draft]').style.backgroundColor=color;
  rgb.forEach(function(el,i){el.value=parseInt(color.slice(1+2*i,3+2*i),16);picker.querySelector('[data-mat-rgb-value="'+i+'"]').textContent=el.value;});
  return true;
 }
 toggle.addEventListener('click',function(){
  if(cad3dCloseMaterialColor(panel))return;
  paintDraft(value.value);picker.hidden=false;toggle.setAttribute('aria-expanded','true');
 });
 rgb.forEach(function(el){el.addEventListener('input',function(){paintDraft('#'+rgb.map(function(x){return Number(x.value).toString(16).padStart(2,'0');}).join(''));});});
 hex.addEventListener('input',function(){if(/^#?[0-9a-f]{6}$/i.test(hex.value))paintDraft('#'+hex.value.replace(/^#/,''));});
 function apply(refocus){
  var color='#'+hex.value.trim().replace(/^#/,'');
  if(!/^#[0-9a-f]{6}$/i.test(color)){cad3dMaterialMsg('Ingresá seis dígitos hexadecimales válidos.');return;}
  cad3dCloseMaterialColor(panel);value.value=color.toLowerCase();value.dispatchEvent(new Event('change',{bubbles:true}));if(refocus!==false)toggle.focus({preventScroll:true});return true;
 }
 picker.querySelector('[data-mat-color-apply]').addEventListener('click',apply);
 picker.querySelector('[data-mat-color-cancel]').addEventListener('click',function(){cad3dCloseMaterialColor(panel);toggle.focus({preventScroll:true});});
 hex.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();e.stopPropagation();apply();}});
 root.addEventListener('click',function(e){if(!picker.hidden&&!e.target.closest('.cad3dMaterialColorField')&&!e.target.closest('[data-mat-create],[data-mat-save]'))cad3dCloseMaterialColor(panel);});
 // Commit a valid open color draft before creating/updating a material.
 panel.addEventListener('click',function(e){if(!picker.hidden&&e.target.closest('[data-mat-create],[data-mat-save]')){if(!apply(false)){e.preventDefault();e.stopPropagation();}}},true);
}
function cad3dCommitMaterial(p,update){
 var field=p.querySelector('[data-mat-newname]'),name=field.value.trim().slice(0,70);
 var custom=update?cad3dCustomMaterials[cad3dMaterialId]:null;
 var brush={tint:p.querySelector('[data-mat-color]').value,mix:clamp(finite(p.querySelector('[data-mat-mix]').value,0),0,100),
  bump:clamp(finite(p.querySelector('[data-mat-bump]').value,1),0,8),roughness:clamp(finite(p.querySelector('[data-mat-roughness]').value,85),5,100),
  bumpMode:cad3dBumpMode(p.querySelector('[data-mat-bump-mode]').value)};
 try{
  var id=cad3dMaterialId;
  if(custom){
   Object.assign(custom,brush);if(name)custom.name=name;name=custom.name;
   // A saved library material is shared by all faces using its ID; retain per-face UV settings.
   var affected=false;
   records.forEach(function(record){Object.values(record.faceMaterials||{}).forEach(function(face){if(face&&face.id===id){Object.assign(face,brush);affected=true;}});});
   if(affected)redraw();
  }else{
   if(Object.keys(cad3dCustomMaterials).length>=24){cad3dMaterialMsg('Límite de 24 materiales propios por archivo');return false;}
   var source=cad3dMaterialCanvas(cad3dMaterialId);
   if(!source||!source.width||!source.height){cad3dMaterialMsg('La textura todavía no está lista. Seleccioná un material base y volvé a intentar.');return false;}
   var out=document.createElement('canvas'),ratio=Math.min(1,768/Math.max(source.width,source.height));
   out.width=Math.max(1,Math.round(source.width*ratio));out.height=Math.max(1,Math.round(source.height*ratio));
   out.getContext('2d').drawImage(source,0,0,out.width,out.height);
   var image=out.toDataURL('image/jpeg',.8);
   if(!image.startsWith('data:image/'))throw new Error('No se pudo generar la textura');
   do{id='user-'+(++cad3dMaterialCounter);}while(cad3dCustomMaterials[id]);
   name=name||'Material '+cad3dMaterialCounter;
   cad3dCustomMaterials[id]=Object.assign({name:name,image:image},brush);
   cad3dTextureCanvases[id]=out;
  }
  Object.assign(cad3dMaterialBrush,brush);
  cad3dMaterialId=id;cad3dMaterialCategory='Propios';field.value='';
  cad3dMaterialRender();cad3dHistoryCapture();
  var editor=p.querySelector('.cad3dMaterialEditor');delete editor.dataset.editId;editor.open=false;
  cad3dMaterialMsg('Material «'+name+'» '+(custom?'actualizado':'creado')+' · disponible en Materiales creados');
  var card=p.querySelector('[data-mat-id="'+id+'"]');
  if(card)card.scrollIntoView({block:'nearest',inline:'nearest'});
  cad3dMaterialPaint=true;cad3dEndZoom();
  if(placing)setPlacement(null);cad3dNavigationTool='select';root.querySelector('.view')?.classList.remove('cad3dPanning');cad3dSyncCompactBars();
  cad3dMaterialRender();
  return true;
 }catch(error){
  console.error('CAD3D material save',error);cad3dMaterialMsg('Error al guardar el material: '+String(error.message||error));return false;
 }
}
function cad3dLoadMaterialBrush(id){
 cad3dMaterialId=id;
  var saved=cad3dCustomMaterials[cad3dMaterialId];
  if(!saved){cad3dMaterialBrush.tint=CAD3D_SOLID_COLORS[cad3dMaterialId]||'#ffffff';cad3dMaterialBrush.mix=0;cad3dMaterialBrush.bumpMode='auto';cad3dMaterialBrush.bump=1;cad3dMaterialBrush.roughness=85;}
  if(saved){
   cad3dMaterialBrush.tint=/^#[a-f0-9]{6}$/i.test(saved.tint||'')?saved.tint:'#ffffff';
   cad3dMaterialBrush.mix=clamp(finite(saved.mix,0),0,100);
   cad3dMaterialBrush.bump=clamp(finite(saved.bump,1),0,8);cad3dMaterialBrush.bumpMode=cad3dBumpMode(saved.bumpMode);
   cad3dMaterialBrush.roughness=clamp(finite(saved.roughness,85),5,100);
  }

}
function cad3dBeginMaterialEdit(p,id){
 var saved=cad3dCustomMaterials[id];if(!saved)return false;
 cad3dCloseMaterialColor(p);cad3dLoadMaterialBrush(id);cad3dMaterialPaint=false;
 var editor=p.querySelector('.cad3dMaterialEditor');
 editor.dataset.editId=id;p.querySelector('[data-mat-newname]').value=saved.name;
 editor.open=true;cad3dMaterialRender();cad3dMaterialMsg('Editando «'+saved.name+'». Guardá los cambios para actualizarlo.');
 editor.scrollIntoView({block:'nearest',inline:'nearest'});
 return true;
}
function cad3dMaterialSetup(){
 var p=root.querySelector('.cad3dMaterialsPanel');
 if(!p)return;
 cad3dSetupMaterialColor(p);
 var dockButton=p.querySelector('[data-mat-dock]');
 dockButton?.addEventListener('click',function(e){e.stopPropagation();cad3dMaterialsSetDocked(!p.classList.contains('cad3dMaterialsDocked'));});
 // The seventh cube and MATERIALS command use cad3dShowMaterials; delegated click handler above.
 p.querySelector('[data-mat-close]').addEventListener('click',function(){cad3dShowMaterials(false);});
 p.querySelector('[data-mat-upload]').addEventListener('click',function(){p.querySelector('[data-mat-input]').click();});
 p.querySelector('[data-mat-input]').addEventListener('change',async function(){
  var file=this.files?.[0];this.value='';if(!file)return;
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>8*1024*1024)return cad3dMaterialMsg('Solo JPG/PNG/WebP de hasta 8 MB');
  if(Object.keys(cad3dCustomMaterials).length>=24)return cad3dMaterialMsg('Límite de 24 imágenes por modelo');
  try{
   var bitmap=await createImageBitmap(file);
   var k=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));
   var c=document.createElement('canvas');
   c.width=Math.max(1,Math.round(bitmap.width*k));c.height=Math.max(1,Math.round(bitmap.height*k));
   c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close?.();
   var id='user-'+(++cad3dMaterialCounter);
   cad3dCustomMaterials[id]={name:file.name.slice(0,70),image:c.toDataURL('image/jpeg',.78)};
   cad3dTextureCanvases[id]=c;cad3dMaterialId=id;cad3dMaterialPaint=true;cad3dEndZoom();
   root.querySelector('.view')?.classList.remove('cad3dPanning');
   if(placing)setPlacement(null);cad3dNavigationTool='select';cad3dSyncCompactBars();
   cad3dMaterialRender();cad3dHistoryCapture();cad3dMaterialMsg('JPG listo. Ajustá ancho/alto y clic en el muro.');
  }catch(error){cad3dMaterialMsg('No se pudo abrir el JPG: '+String(error.message||error));}
 });
 p.querySelector('[data-mat-category]').addEventListener('change',function(){
  cad3dMaterialCategory=this.value;cad3dMaterialRender();
 });
 p.querySelector('.cad3dMaterialsGrid').addEventListener('click',function(e){
  var edit=e.target.closest('[data-mat-edit]');
  if(edit){e.preventDefault();e.stopPropagation();cad3dBeginMaterialEdit(p,edit.dataset.matEdit);return;}
  var button=e.target.closest('[data-mat-id]');if(!button)return;
  var editor=p.querySelector('.cad3dMaterialEditor');delete editor.dataset.editId;
  p.querySelector('[data-mat-newname]').value='';
  cad3dCloseMaterialColor(p);cad3dLoadMaterialBrush(button.dataset.matId);cad3dMaterialPaint=true;cad3dEndZoom();
  root.querySelector('.view')?.classList.remove('cad3dPanning');
  if(placing)setPlacement(null);
  cad3dNavigationTool='select';cad3dSyncCompactBars();
  cad3dMaterialRender();cad3dMaterialMsg('Pincel listo: clic sobre muro, piso o losa para aplicar '+button.textContent.trim());
 });
 p.querySelector('.cad3dMaterialEditor').addEventListener('toggle',function(){
  if(!this.open&&this.dataset.editId){var id=this.dataset.editId;delete this.dataset.editId;cad3dCloseMaterialColor(p);if(cad3dCustomMaterials[id])cad3dLoadMaterialBrush(id);p.querySelector('[data-mat-newname]').value='';cad3dMaterialRender();}
 });
 p.querySelector('[data-mat-create]').addEventListener('click',function(e){e.preventDefault();e.stopPropagation();cad3dCommitMaterial(p,false);});
 p.querySelector('[data-mat-save]').addEventListener('click',function(e){e.preventDefault();e.stopPropagation();cad3dCommitMaterial(p,true);});
 p.querySelectorAll('[data-mat-color],[data-mat-mix],[data-mat-bump],[data-mat-roughness],[data-mat-bump-mode]').forEach(function(el){
  el.addEventListener('change',function(){
   cad3dMaterialBrush.tint=p.querySelector('[data-mat-color]').value;
   cad3dMaterialBrush.mix=el.hasAttribute('data-mat-color')&&cad3dIsSolidColor(cad3dMaterialId)?100:clamp(finite(p.querySelector('[data-mat-mix]').value,0),0,100);
   cad3dMaterialBrush.bumpMode=cad3dBumpMode(p.querySelector('[data-mat-bump-mode]').value);
   cad3dMaterialBrush.bump=clamp(finite(p.querySelector('[data-mat-bump]').value,1),0,8);
   cad3dMaterialBrush.roughness=clamp(finite(p.querySelector('[data-mat-roughness]').value,85),5,100);
   var sel=cad3dLastPaintFace,rec=records.find(function(r){return r.id===sel?.id;});
   var face=rec?.faceMaterials?.[sel?.face];
   if(face&&face.id===cad3dMaterialId&&!p.querySelector('.cad3dMaterialEditor').dataset.editId){
    Object.assign(face,{tint:cad3dMaterialBrush.tint,mix:cad3dMaterialBrush.mix,
     bump:cad3dMaterialBrush.bump,roughness:cad3dMaterialBrush.roughness,bumpMode:cad3dMaterialBrush.bumpMode});
    redraw();
    cad3dMaterialMsg('Color, mezcla y relieve actualizados en la cara pintada');
   }
   cad3dMaterialRender();
  });
 });
 p.querySelector('[data-mat-paint]').addEventListener('click',function(){
  cad3dMaterialPaint=!cad3dMaterialPaint;
  if(cad3dMaterialPaint){cad3dEndZoom();if(placing)setPlacement(null);cad3dNavigationTool='select';root.querySelector('.view')?.classList.remove('cad3dPanning');cad3dSyncCompactBars();}
  cad3dMaterialRender();
 });
 p.querySelector('[data-mat-clear]').addEventListener('click',function(){
  var face=cad3dLastPaintFace,wall=records.find(function(r){return r.id===face?.id;});
  if(!wall?.faceMaterials?.[face.face])return cad3dMaterialMsg('Elegí primero una cara pintada');
  delete wall.faceMaterials[face.face];redraw();cad3dMaterialMsg('Textura quitada de la cara');
 });
 p.querySelectorAll('[data-mat-width],[data-mat-height],[data-mat-angle],[data-mat-repeat]').forEach(function(el){
  el.addEventListener('change',function(){
   cad3dMaterialBrush=Object.assign({},cad3dMaterialBrush,{
    scaleX:clamp(finite(p.querySelector('[data-mat-width]').value,1),.05,100),
    scaleY:clamp(finite(p.querySelector('[data-mat-height]').value,1),.05,100),
    rotation:clamp(finite(p.querySelector('[data-mat-angle]').value,0),-360,360),
    repeat:p.querySelector('[data-mat-repeat]').checked
   });
   var face=cad3dLastPaintFace,wall=records.find(function(r){return r.id===face?.id;});
   var mat=wall?.faceMaterials?.[face.face];
   if(mat&&mat.id===cad3dMaterialId){
    Object.assign(mat,cad3dMaterialBrush);redraw();
    cad3dMaterialMsg('Escala / rotación JPG actualizadas en la cara pintada');
   }
   cad3dMaterialRender();
  });
 });
 p.querySelectorAll('[data-mat-size]').forEach(function(btn){
  btn.addEventListener('click',function(){
   var sizes={small:[295,455],medium:[370,670],large:[530,780]},d=sizes[this.dataset.matSize];
   if(!d)return;
   p.style.width=Math.max(275,Math.min(d[0],root.clientWidth-16))+'px';
   p.style.height=Math.max(240,Math.min(d[1],root.clientHeight-16))+'px';
   cad3dPaletteConstrain(p);cad3dPaletteRemember('materials',p);
  });
 });
 var sizeObserver=new ResizeObserver(function(){
  if(p.hidden||p.classList.contains('cad3dMaterialsDocked'))return;
  cad3dPaletteRemember('materials',p);
 });
 sizeObserver.observe(p);
 var head=p.querySelector('.cad3dMaterialsHeader');
 if(cad3dPaletteRestore('materials',p)){var was=p.hidden;p.hidden=false;cad3dPaletteConstrain(p);p.hidden=was;}
 head.addEventListener('pointerdown',function(e){
  if(e.button!==0||e.target.closest('button,input,select'))return;
  e.preventDefault();e.stopPropagation();
  var start=e.pointerId,initial=p.getBoundingClientRect(),offsetX=e.clientX-initial.left,offsetY=e.clientY-initial.top;
  var fromDock=p.classList.contains('cad3dMaterialsDocked'),moved=false,lastX=e.clientX,lastY=e.clientY;
  function move(ev){
   if(ev.pointerId!==start)return;
   lastX=ev.clientX;lastY=ev.clientY;
   if(!moved){
    if(Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<4)return;
    moved=true;
    if(fromDock)cad3dMaterialsSetDocked(false,{rect:initial});
   }
   var rr=root.getBoundingClientRect();
   p.style.left=clamp(ev.clientX-rr.left-offsetX,8,Math.max(8,root.clientWidth-p.offsetWidth-8))+'px';
   p.style.top=clamp(ev.clientY-rr.top-offsetY,8,Math.max(8,root.clientHeight-p.offsetHeight-8))+'px';
   p.dataset.userPositioned='true';
   cad3dArchDockCandidate(cad3dMaterialsDockNear(ev.clientX,ev.clientY,p));
  }
  function finish(ev,canDock){
   if(ev.pointerId!==start)return;
   window.removeEventListener('pointermove',move,true);
   window.removeEventListener('pointerup',end,true);
   window.removeEventListener('pointercancel',cancel,true);
   window.removeEventListener('blur',blur,true);
   if(moved&&canDock&&cad3dMaterialsDockNear(lastX,lastY,p))cad3dMaterialsSetDocked(true);
   else if(!p.classList.contains('cad3dMaterialsDocked')){
    cad3dPaletteConstrain(p);cad3dPaletteRemember('materials',p);
   }
   cad3dArchDockCandidate(false);
  }
  function end(ev){finish(ev,true);}
  function cancel(ev){finish(ev,false);}
  function blur(){finish({pointerId:start},false);}
  window.addEventListener('pointermove',move,true);
  window.addEventListener('pointerup',end,true);
  window.addEventListener('pointercancel',cancel,true);
  window.addEventListener('blur',blur,true);
 });
 var shouldDock=false;
 try{shouldDock=localStorage.getItem(cad3dMaterialsDockKey)==='yes';}catch(_e){}
 if(shouldDock)cad3dMaterialsSetDocked(true);
 cad3dMaterialRender();
}

function boxGeom(w,d,h){var g=new T.BoxGeometry(w,d,h);g.translate(0,0,h/2);return g;}
function addMesh(g,color,id,parent,x,y,z){
 var m=new T.Mesh(g,new T.MeshStandardMaterial({color:color,roughness:.8,metalness:.04,side:T.DoubleSide}));
 m.userData.owner=id;if(x!==undefined)m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=sunSettings.onFaces;parent.add(m);return m;
}
/* Partition the wall elevation or slab plan at the edges of its rectangular openings. */
/* Render-time ornamental glazing: pane divisions are local to each movable leaf.
   Geometry is not baked into the record; resizing and opening motion regenerate it. */
function cad3DGlazingPattern(opening,door){
 var id=String(opening.styleId||'').toLowerCase();
 if(/^bl-carp(?:2)?-/.test(id)&&/grid/.test(id))return {cols:/black/.test(id)?2:1,rows:/glazed/.test(id)?4:3};
 if(/gothic|lancet|rose|arched-style|mediterranean/.test(id))return {cols:/twin/.test(id)?2:1,rows:2,pointed:true};
 if(/tudor|diamond/.test(id))return {cols:4,rows:5,diamond:true};
 if(/georgian-twelve|twelve-pane|french-12/.test(id))return {cols:2,rows:6};
 if(/georgian-six|six-pane|colonial-six/.test(id))return {cols:2,rows:3};
 if(/colonial-nine/.test(id))return {cols:3,rows:3};
 if(/industrial-steel|japanese-shoji/.test(id))return {cols:4,rows:/shoji/.test(id)?5:4};
 if(/art-deco/.test(id))return {cols:3,rows:3,diamond:true};
 if(/neoclassical|renaissance|victorian|classic|french/.test(id))return {cols:2,rows:3};
 if(/modern-ribbon/.test(id))return {cols:1,rows:3};
 return null;
}
function cad3DCarpentryFinish(id){
 id=String(id||'');
 if(!/^bl-carp(?:2)?-/.test(id))return null;
 return /black/.test(id)?{frame:0x273139,leaf:0x354047}: /bronze/.test(id)?{frame:0x796047,leaf:0x947555}:
 /walnut/.test(id)?{frame:0x64452f,leaf:0x875c40}: /teak/.test(id)?{frame:0x765032,leaf:0xa8794c}: /oak/.test(id)?{frame:0x9f8057,leaf:0xc5a171}:{frame:0xe1e2df,leaf:0xf0efeb};
}
function cad3DPaneBars(carpPart,opening,door,x,leafW,z,leafH,motion){
 var p=cad3DGlazingPattern(opening,door);
 if(!p)return;
 var half=Math.max(.025,leafW-.11)/2,innerH=Math.max(.06,leafH-.14);
 var cols=Math.max(1,p.cols),rows=Math.max(1,p.rows),bar=Math.min(.022,leafW/35);
 var finish=cad3DCarpentryFinish(opening.styleId),base=z+.07,depth=.073,tint=finish?finish.frame:/industrial|steel|tudor/.test(opening.styleId||'')?0x384651:0xc8bdb0;
 for(var col=1;col<cols;col++){
  carpPart(bar,depth,innerH,x-half+col*(2*half)/cols,0,base,tint,0,motion);
 }
 for(var row=1;row<rows;row++){
  carpPart(2*half,depth,bar,x,0,base+row*innerH/rows,tint,0,motion);
 }
 if(p.pointed){
  // Raised, stepped lancet tracery in the top glazing zone. The host void remains rectangular.
  var steps=7,peak=base+innerH*.96,shoulder=base+innerH*.63;
  for(var side=-1;side<=1;side+=2)for(var j=0;j<steps;j++){
   var a=j/steps,b=(j+1)/steps;
   var xc=x+side*half*(a+b)/2;
   var height=shoulder+(peak-shoulder)*(1-(a+b)/2);
   carpPart(Math.max(bar,half/steps+.004),depth,bar,xc,0,height,tint,0,motion);
  }
 }
 if(p.diamond){
  var rings=Math.min(3,cols),cx=x;
  for(var k=0;k<rings;k++){
   var rad=Math.min(half*.35,innerH*.12);
   var offset=(k-(rings-1)/2)*half*.65;
   carpPart(bar,depth,rad*2,cx+offset,0,base+innerH*.55,tint,0,motion);
  }
 }
}
/* Curved openings: matching 96-edge ellipse, wall infill, annular frame and glass.
   Descriptors are plain local elevation polygons, extruded across the actual wall depth. */
function cad3dEllipseLoop(w,h,z=0){
 return Array.from({length:96},(_,i)=>[w/2*Math.cos(i*Math.PI/48),z+h/2+h/2*Math.sin(i*Math.PI/48)]);
}
function cad3dCurvedOpeningParts(part,o,thickness,wallColor){
 const opening=o.source,x=(o.left+o.right)/2,w=o.right-o.left,h=o.top-o.bottom,z=o.bottom;
 const rx=w/2,ry=h/2,frame=Math.min(.065,w*.13,h*.13);
 // Fill the four corners of the rectangular bounding cut with solid wall.
 // Arc samples are identical to the circular frame perimeter.
 for(let q=0;q<4;q++){
  const a=q*Math.PI/2,b=a+Math.PI/2,corner=[Math.cos(a+Math.PI/4)>0?rx:-rx,ry+(Math.sin(a+Math.PI/4)>0?ry:-ry)];
  const loop=[corner];
  for(let i=0;i<=24;i++){const t=a+(b-a)*i/24;loop.push([rx*Math.cos(t),ry+ry*Math.sin(t)]);}
  part(w,thickness,h,x,0,z,wallColor,0,undefined,undefined,{outer:loop,holes:[]});
 }
 const color=/black/.test(opening.styleId)?0x273139:/bronze/.test(opening.styleId)?0x947555:0xe1e2df;
 const outer=cad3dEllipseLoop(w,h),inner=cad3dEllipseLoop(w-2*frame,h-2*frame,frame);
 part(w,thickness+.04,h,x,0,z,color,0,opening.id,undefined,{outer,holes:[inner]});
 part(w-2*frame,.014,h-2*frame,x,0,z,0x4d8297,0,opening.id,undefined,{outer:inner,holes:[]});
}
function cad3dElevationExtrusion(desc,depth){
 function pathInto(path,loop){path.moveTo(loop[0][0],loop[0][1]);for(let i=1;i<loop.length;i++)path.lineTo(loop[i][0],loop[i][1]);path.closePath();return path;}
 const shape=pathInto(new T.Shape(),desc.outer);
 for(const hole of desc.holes)shape.holes.push(pathInto(new T.Path(),hole.slice().reverse()));
 const g=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:false});
 g.rotateX(Math.PI/2);g.translate(0,depth/2,0);g.computeVertexNormals();return g;
}
function architectureParts(r,part){
 var wall=r.type==='wall',length=r.w,span=wall?r.h:r.d,base=wall?0:-span/2,top=base+span;
 var thickness=wall?r.d:r.h,slope=wall?0:Math.tan((r.pitch||0)*Math.PI/180);
 var cuts=(r.openings||[]).map(function(o){
  var bottom=wall?o.sill:o.offsetY-o.d/2,upper=wall?o.sill+o.h:o.offsetY+o.d/2;
  return {source:o,left:clamp(o.offset-o.w/2,-length/2,length/2),right:clamp(o.offset+o.w/2,-length/2,length/2),
   bottom:clamp(bottom,base,top),top:clamp(upper,base,top)};
 }).filter(function(o){return o.right-o.left>.01&&o.top-o.bottom>.01;});
 var xs=[-length/2,length/2],ys=[base,top];
 cuts.forEach(function(o){xs.push(o.left,o.right);ys.push(o.bottom,o.top);});
 xs=[...new Set(xs)].sort(function(a,b){return a-b;});ys=[...new Set(ys)].sort(function(a,b){return a-b;});
 var color=wall?0xaab0b5:r.slabKind==='roof'?0x89939a:0xb5bdc3;
 for(var i=0;i<xs.length-1;i++)for(var j=0;j<ys.length-1;j++){
  var x0=xs[i],x1=xs[i+1],y0=ys[j],y1=ys[j+1],x=(x0+x1)/2,y=(y0+y1)/2;
  if(cuts.some(function(o){return x>o.left&&x<o.right&&y>o.bottom&&y<o.top;}))continue;
  if(wall)part(x1-x0,thickness,y1-y0,x,0,y0,color,0);
  else part(x1-x0,y1-y0,thickness,x,y,0,color,slope);
 }
 if(!wall)return;
 cuts.forEach(function(o){
  var opening=o.source;
  function carpPart(w,d,h,x,y,z,color,slope,motion){part(w,d,h,x,y,z,color,slope,opening.id,motion);}
  if(opening.kind==='opening'||opening.styleId==='open-door')return;
  if(opening.kind==='window'&&/^bl-curved-(?:round|oval)-/.test(opening.styleId||'')){cad3dCurvedOpeningParts(part,o,thickness,0xaab0b5);return;}
  var x=(o.left+o.right)/2,w=o.right-o.left,h=o.top-o.bottom,z=o.bottom;
  var frame=Math.min(.055,w/4,h/4);
  var cfg=typeof cad3DOpeningConfig==='function'?cad3DOpeningConfig(opening):
   {operation:'fixed',leaves:1,hinge:'left',swing:'in',openAngle:0,openPercent:0};
  var leaves=Math.max(1,Math.min(6,cfg.leaves||1));
  var innerW=Math.max(.06,w-2*frame),leafW=innerW/leaves,leafH=Math.max(.06,h-2*frame);
  var left=o.left+frame,door=opening.kind==='door';
  var finish=cad3DCarpentryFinish(opening.styleId),color=finish?finish.leaf:door?0x88745e:0x528a9b;
  // The fixed perimeter frame belongs to both doors and windows.
  // Keep it separate from leaf motion so opening/closing never removes the jambs.
  var frameColor=finish?finish.frame:door?0xb4bec5:0xa9bec7;
  var frameDepth=thickness+.04;
  carpPart(w,frameDepth,frame,x,0,z+h-frame,frameColor,0);
  if(!door)carpPart(w,frameDepth,frame,x,0,z,frameColor,0);
  // Full-height side jambs are intentionally present on doors, too.
  carpPart(frame,frameDepth,h-frame,o.left+frame/2,0,z,frameColor,0);
  carpPart(frame,frameDepth,h-frame,o.right-frame/2,0,z,frameColor,0);
  for(var leaf=0;leaf<leaves;leaf++){
   var x0=left+leaf*leafW,x1=x0+leafW,leafCenter=(x0+x1)/2;
   var motion=typeof cad3DLeafMotion==='function'?
    cad3DLeafMotion(cfg,leaf,leaves,x0,x1,z+frame,leafH):null;
   if(door){
    var glazed=/french|terrace|neoclassical|victorian|gothic|art-deco|glazed|arched-style/.test(opening.styleId||'');
    if(glazed){
     // Actual transparent pane inside a perimeter leaf: no opaque backing panel.
     var dw=Math.max(.03,leafW-.013),bar=Math.min(.075,dw*.18,leafH*.15),bottom=Math.min(.18,leafH*.18);
     carpPart(bar,.055,leafH,leafCenter-dw/2+bar/2,0,z+frame,color,0,motion);
     carpPart(bar,.055,leafH,leafCenter+dw/2-bar/2,0,z+frame,color,0,motion);
     carpPart(Math.max(.01,dw-2*bar),.055,bottom,leafCenter,0,z+frame,color,0,motion);
     carpPart(Math.max(.01,dw-2*bar),.055,bar,leafCenter,0,z+frame+leafH-bar,color,0,motion);
     carpPart(Math.max(.01,dw-2*bar),.014,Math.max(.01,leafH-bottom-bar),leafCenter,0,z+frame+bottom,0x4d8297,0,motion);
    }else {
     carpPart(Math.max(.03,leafW-.013),.047,leafH,leafCenter,0,z+frame,color,0,motion);
     if(finish){
      var reliefW=Math.max(.02,leafW-.12),reliefH=Math.max(.04,leafH-.18);
      if(/fluted/.test(opening.styleId)){for(var flute=1;flute<=9;flute++)carpPart(Math.min(.018,reliefW/15),.012,reliefH,leafCenter-reliefW/2+flute*reliefW/10,-.029,z+frame+.09,finish.frame,0,motion);}
      else if(/shaker/.test(opening.styleId)){var rails=3,rail=Math.min(.065,reliefW*.16,reliefH*.12);for(var j=0;j<rails;j++)carpPart(reliefW,.018,rail,leafCenter,-.032,z+frame+.09+j*(reliefH-rail)/(rails-1),finish.frame,0,motion);for(var side of [-1,1])carpPart(rail,.018,reliefH,leafCenter+side*(reliefW-rail)/2,-.032,z+frame+.09,finish.frame,0,motion);}
      else if(/slat|louver/.test(opening.styleId)){var slats=/louver/.test(opening.styleId)?20:12;for(var j=0;j<slats;j++){var pitch=reliefH/slats;carpPart(reliefW,.016,Math.min(.024,pitch*.34),leafCenter,-.032,z+frame+.09+j*pitch+pitch*.3,finish.frame,0,motion);}}
      else if(/panel/.test(opening.styleId)){var panels=/walnut/.test(opening.styleId)?3:2;for(var panelIndex=0;panelIndex<panels;panelIndex++)carpPart(reliefW,.014,Math.max(.02,reliefH/panels-.035),leafCenter,-.030,z+frame+.09+panelIndex*reliefH/panels,finish.frame,0,motion);}
     }
    }
    cad3DPaneBars(carpPart,opening,true,leafCenter,leafW,z+frame,leafH,motion);
    // A bar on each leaf makes its angle and opening direction legible in 3D.
    if(cfg.operation!=='fixed')carpPart(.024,.065,.08,leafCenter+(cfg.hinge==='left'?leafW*.30:-leafW*.30),
     -.045,z+leafH*.52,0xc5ccd1,0,motion);
   }else{
    // Per-leaf sash and glazing all inherit the same hinge/sliding transformation.
    // Window sash is an actual perimeter frame, not an opaque solid sheet.
    // Transparent glass is a separate mesh that does not cast an opaque shadow.
    var sashWidth=Math.max(.04,leafW-.018),sashBar=Math.min(.055,leafW*.16),sashHeight=leafH;
    carpPart(sashBar,.075,sashHeight,leafCenter-sashWidth/2+sashBar/2,0,z+frame,finish?finish.leaf:0xa0b7c1,0,motion);
    carpPart(sashBar,.075,sashHeight,leafCenter+sashWidth/2-sashBar/2,0,z+frame,finish?finish.leaf:0xa0b7c1,0,motion);
    carpPart(sashWidth,.075,sashBar,leafCenter,0,z+frame,finish?finish.leaf:0xa0b7c1,0,motion);
    carpPart(sashWidth,.075,sashBar,leafCenter,0,z+frame+sashHeight-sashBar,finish?finish.leaf:0xa0b7c1,0,motion);
    carpPart(Math.max(.02,sashWidth-2*sashBar),.014,Math.max(.04,leafH-2*sashBar),
     leafCenter,0,z+frame+sashBar,0x4d8297,0,motion);
    cad3DPaneBars(carpPart,opening,false,leafCenter,leafW,z+frame,leafH,motion);
   }
  }
 });
}
/* Build a true miter at two-wall L corners rather than overlapping capped boxes.
   Join is derived at render time: original parametric endpoints, spans and
   door/window opening offsets remain editable and unchanged. */
function wallJoinOffsets(wall){
 if(wall.type!=='wall')return {start:null,end:null};
 var theta=(wall.rot||0)*Math.PI/180,u={x:Math.cos(theta),y:Math.sin(theta)};
 var normal={x:-u.y,y:u.x},half=(wall.w||0)/2;
 var ends=[
  {key:'start',point:{x:wall.x-u.x*half,y:wall.y-u.y*half}},
  {key:'end',point:{x:wall.x+u.x*half,y:wall.y+u.y*half}}
 ];
 var result={start:null,end:null};
 ends.forEach(function(end){
  var matches=[];
  records.forEach(function(other){
   if(other===wall||other.type!=='wall'||other.id===wall.id||Math.abs((other.z||0)-(wall.z||0))>.025)return;
   var a=(other.rot||0)*Math.PI/180,d={x:Math.cos(a),y:Math.sin(a)},h=(other.w||0)/2;
   [{key:'start',point:{x:other.x-d.x*h,y:other.y-d.y*h}},
    {key:'end',point:{x:other.x+d.x*h,y:other.y+d.y*h}}].forEach(function(p){
    if(Math.hypot(end.point.x-p.point.x,end.point.y-p.point.y)<.025)
     matches.push({other:other,at:p.key,dir:d});
   });
  });
  // If an endpoint hits the middle of a continuous wall, trim the branch
  // against the host's near face rather than allowing its cap to protrude.
  // The host stays continuous (T junction, no alteration to its openings).
  if(matches.length===0){
   var branch=[];
   records.forEach(function(host){
    if(host===wall||host.type!=='wall'||host.id===wall.id||Math.abs((host.z||0)-(wall.z||0))>.025)return;
    var a=(host.rot||0)*Math.PI/180,hu={x:Math.cos(a),y:Math.sin(a)},hn={x:-hu.y,y:hu.x};
    var dx=end.point.x-host.x,dy=end.point.y-host.y;
    var along=dx*hu.x+dy*hu.y,dist=dx*hn.x+dy*hn.y;
    if(Math.abs(along)>host.w/2-Math.max(host.d,wall.d)*.6||Math.abs(dist)>.025)return;
    var toward=end.key==='end'?{x:-u.x,y:-u.y}:u;
    var side=toward.x*hn.x+toward.y*hn.y,incidence=u.x*hn.x+u.y*hn.y;
    if(Math.abs(incidence)<.25||Math.abs(side)<.25)return;
    var trim=Math.sign(side)*(host.d/2)/incidence;
    if(Math.abs(trim)>wall.w*.4)return;
    branch.push({minus:trim,plus:trim});
   });
   if(branch.length===1)result[end.key]=branch[0];
   return;
  }
  // Only unambiguous two-wall endpoint connections receive an L miter.
  if(matches.length!==1)return;
  var next=matches[0],v=next.dir;
  // For the connected path the other wall must run away from an end point,
  // or toward a start point; flip its travel direction when needed.
  if((end.key==='end'&&next.at==='end')||(end.key==='start'&&next.at==='start'))
   v={x:-v.x,y:-v.y};
  var cross=u.x*v.y-u.y*v.x;
  if(Math.abs(cross)<.15)return; // collinear: no visible miter required
  var otherNormal={x:-v.y,y:v.x},ratio=next.other.d/wall.d;
  if(!Number.isFinite(ratio)||ratio<=0)return;
  // Solve intersection of equal-side offset lines in world XY.
  var compute=function(localY){
   var nx=otherNormal.x*localY*ratio-normal.x*localY;
   var ny=otherNormal.y*localY*ratio-normal.y*localY;
   return (nx*v.y-ny*v.x)/cross;
  };
  var lo=compute(-wall.d/2),hi=compute(wall.d/2);
  if(!Number.isFinite(lo+hi)||Math.max(Math.abs(lo),Math.abs(hi))>Math.max(wall.d,next.other.d)*2.5)return;
  result[end.key]={minus:lo,plus:hi};
 });
 return result;
}
function applyWallMiter(g,r,partWidth,partCenter,join){
 var start=join.start&&Math.abs(partCenter-partWidth/2+r.w/2)<.0001;
 var end=join.end&&Math.abs(partCenter+partWidth/2-r.w/2)<.0001;
 if(!start&&!end)return;
 var positions=g.getAttribute('position');
 for(var i=0;i<positions.count;i++){
  var px=positions.getX(i),py=positions.getY(i);
  var v=start&&Math.abs(px+partWidth/2)<.00001?join.start:
   end&&Math.abs(px-partWidth/2)<.00001?join.end:null;
  if(v)positions.setX(i,px+(py<0?v.minus:v.plus));
 }
 positions.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
}
/* Native parametric stair and railing geometry. Beta can disable insertion, never data. */
function cad3dStairSpec(r){
 var n=clamp(Math.round(finite(r.stepCount,16)),cad3dStairLayout(r)==='straight'?3:6,48);
 return {n:n,run:Math.max(.2,finite(r.w,4)),width:Math.max(.30,finite(r.d,1)),
  rise:Math.max(.015,finite(r.h,2.8))/n,going:Math.max(.2,finite(r.w,4))/n};
}
/* Independently configurable railing components; old records retain their original defaults. */
function cad3dRailParts(r){
 var style=r.railStyle||r.style||'metal';
 function n(k,d,min,max){return clamp(finite(r[k],d),min,max);}
 return {railTop:r.railTop!==false,railPosts:r.railPosts!==false,
  railTopShape:r.railTopShape==='square'?'square':'round',
  railTopDiameter:n('railTopDiameter',r.type==='railing'?finite(r.d,.064):style==='wood'?.084:.064,.015,.20),
  railPostDiameter:n('railPostDiameter',style==='wood'?.052:.04,.012,.15),
  railTubeCount:Math.round(n('railTubeCount',style==='metal'?1:0,0,12)),
  railTubeDiameter:n('railTubeDiameter',.03,.008,.12),
  railCableCount:Math.round(n('railCableCount',style==='cable'?5:0,0,16)),
  railCableDiameter:n('railCableDiameter',.012,.003,.04),
  railToe:r.railToe===true,railToeHeight:n('railToeHeight',.10,.02,.30),
  railToeThickness:n('railToeThickness',.015,.003,.08)};
}
function cad3dRailLevel(parts,kind,index){
 var t=parts.railTubeCount,c=parts.railCableCount;
 if(t&&c)return (kind==='tube'?index:index+t)/(t+c+1);
 if(kind==='tube')return t===1?.56:index/(t+1);
 return index/(c+1);
}
function cad3dRailCopyParts(to,from){
 var parts=cad3dRailParts(from);
 Object.keys(parts).forEach(function(k){delete to[k];if(Object.prototype.hasOwnProperty.call(from,k))to[k]=parts[k];});
}
function cad3dRailStrip(group,id,a,b,thick,height,color){
 var dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],run=Math.hypot(dx,dy),len=Math.hypot(run,dz);
 if(len<.002)return;
 var mesh=addMesh(new T.BoxGeometry(len,thick,height),color,id,group,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
 mesh.rotation.order='ZYX';mesh.rotation.z=Math.atan2(dy,dx);mesh.rotation.y=-Math.atan2(dz,run);
}
function cad3dRailTop(group,id,a,b,parts,color){
 if(!parts.railTop)return;
 if(parts.railTopShape==='square')cad3dRailStrip(group,id,a,b,parts.railTopDiameter,parts.railTopDiameter,color);
 else cad3dRailLine(group,id,a,b,parts.railTopDiameter/2,color);
}
function cad3dRailLine(group,id,a,b,radius,color){
 var start=new T.Vector3(a[0],a[1],a[2]),end=new T.Vector3(b[0],b[1],b[2]);
 var dir=end.clone().sub(start),length=dir.length();if(length<.002)return;
 var mesh=addMesh(new T.CylinderGeometry(radius,radius,length,8,1),color,id,group);
 mesh.position.copy(start.add(end).multiplyScalar(.5));
 mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
}
/* BIM sub-parts of a stair: every mesh built after `from` children index gets the tag (flight, landing, railing). */
function cad3dTagBimPart(group,from,part,extra){
 for(var i=from;i<group.children.length;i++)group.children[i].traverse(function(m){if(!m.isMesh||m.userData.bimPart)return;m.userData.bimPart=part;if(extra)Object.assign(m.userData,extra);});
}
function cad3dRailGeometry(id,parent,spec){var mark=parent.children.length;var out=cad3dRailGeometryCore(id,parent,spec);cad3dTagBimPart(parent,mark,'railing');return out;}
function cad3dRailGeometryCore(id,parent,spec){
 var length=Math.max(.20,finite(spec.length,3)),side=finite(spec.y,0),h=Math.max(.55,finite(spec.height,.95));
 var rise=finite(spec.rise,0),count=clamp(Math.ceil(length/clamp(finite(spec.spacing,1),.35,3)),1,48);
 var style=['metal','wood','glass','cable','picket'].includes(spec.style)?spec.style:'metal',parts=cad3dRailParts(spec.parts||spec);
 var color=style==='wood'?0x947252:style==='glass'?0xbfc7ce:0x9da9b2;
 var baseZ=typeof spec.baseZ==='function'?spec.baseZ:function(t){return t*rise;};
 var topBaseZ=typeof spec.topBaseZ==='function'?spec.topBaseZ:baseZ;
 function pt(t,z){return [-length/2+length*t,side,baseZ(t)+z];}
 function topPt(t,z){return [-length/2+length*t,side,topBaseZ(t)+z];}
 if(parts.railPosts)for(var i=0;i<=count;i++)cad3dRailLine(parent,id,pt(i/count,0),topPt(i/count,h),parts.railPostDiameter/2,color);
 for(var i=0;i<count;i++){
  var a=topPt(i/count,h),b=topPt((i+1)/count,h);
  cad3dRailTop(parent,id,a,b,parts,color);
  for(var j=1;j<=parts.railTubeCount;j++){var z=h*cad3dRailLevel(parts,'tube',j);cad3dRailLine(parent,id,topPt(i/count,z),topPt((i+1)/count,z),parts.railTubeDiameter/2,color);}
  for(var j=1;j<=parts.railCableCount;j++){var z=h*cad3dRailLevel(parts,'cable',j);cad3dRailLine(parent,id,topPt(i/count,z),topPt((i+1)/count,z),parts.railCableDiameter/2,color);}
  if(parts.railToe)cad3dRailStrip(parent,id,topPt(i/count,parts.railToeHeight/2),topPt((i+1)/count,parts.railToeHeight/2),parts.railToeThickness,parts.railToeHeight,color);
  if(style==='picket'){
   var bars=Math.max(1,Math.ceil(length/count/.105));for(var j=1;j<bars;j++){var t=(i+j/bars)/count;cad3dRailLine(parent,id,pt(t,.04),topPt(t,h),.009,color);}
  }else if(style==='glass'){
   var p0=pt(i/count,0),p1=pt((i+1)/count,0);
   var dx=p1[0]-p0[0],dz=p1[2]-p0[2],seg=Math.hypot(dx,dz);
   var glass=new T.Mesh(new T.BoxGeometry(Math.max(.03,seg-.055),.015,Math.max(.25,h-.12)),
    new T.MeshStandardMaterial({color:0x8dbbcf,metalness:.02,roughness:.10,transparent:true,opacity:.35,depthWrite:false,side:T.DoubleSide}));
   glass.userData.owner=id;glass.userData.cadGlass=true;
   glass.position.set((p0[0]+p1[0])/2,side,(p0[2]+p1[2])/2+h/2);
   glass.rotation.y=-Math.atan2(dz,dx);glass.castShadow=false;glass.receiveShadow=false;parent.add(glass);
  }
 }
}
function cad3dStairConstruction(r){return ['solid','waist','open'].includes(r.stairBuild)?r.stairBuild:'solid';}
function cad3dTreadThickness(r,st){return clamp(finite(r.treadThickness,.05),.015,Math.max(.015,Math.min(.30,st.rise)));}
/* Two-flight stairs. w is total flight run, excluding landing; d is clear width.
   The first flight retains the same insertion direction as the straight stair. */
function cad3dStairLayout(r){return ['l','u','t','landing','spiral','curved'].includes(r.stairLayout)?r.stairLayout:'straight';}
function cad3dStairRadial(r){return ['spiral','curved'].includes(cad3dStairLayout(r));}
function cad3dRadialStairPlan(r){
 var n=clamp(Math.round(finite(r.stepCount,16)),6,48),width=Math.max(.30,finite(r.d,1)),rise=Math.max(.015,finite(r.h,2.8))/n;
 var inner=clamp(finite(r.innerRadius,cad3dStairLayout(r)==='spiral'?.10:1.0),.06,20);
 var degrees=clamp(finite(r.turnAngle,cad3dStairLayout(r)==='spiral'?360:90),30,720),sweep=degrees*Math.PI/180*(r.clockwise?-1:1);
 return {n,width,rise,inner,outer:inner+width,sweep,going:Math.abs(sweep)*(inner+width/2)/n};
}
function cad3dRadialStepPoly(p,i){
 var a=p.sweep*i/p.n,b=p.sweep*(i+1)/p.n,segments=Math.max(3,Math.ceil(Math.abs(b-a)*32/Math.PI)),pts=[];
 for(var j=0;j<=segments;j++){var t=a+(b-a)*j/segments;pts.push([p.outer*Math.cos(t),p.outer*Math.sin(t)]);}
 for(var j=segments;j>=0;j--){var t=a+(b-a)*j/segments;pts.push([p.inner*Math.cos(t),p.inner*Math.sin(t)]);}
 return pts;
}
function cad3dRadialStepBottom(r,p,i){var top=(i+1)*p.rise;return Math.max(0,top-clamp(finite(r.treadThickness,.05),.015,Math.max(.015,p.rise)));}
function cad3dRadialRailPoints(r,p,side){
 var radius=side==='left'?p.outer-.045:p.inner+.045;
 var count=Math.max(2,Math.min(240,Math.ceil(Math.abs(p.sweep)*radius/.10))),h=clamp(finite(r.railHeight,.95),.60,1.35),pts=[];
 for(var i=0;i<=count;i++){var t=i/count,a=p.sweep*t;pts.push([radius*Math.cos(a),radius*Math.sin(a),p.rise+(p.n-1)*p.rise*t+h]);}
 return pts;
}
function cad3dBuildRadialStair(r,group){
 var p=cad3dRadialStairPlan(r),color=String(r.styleId||'').includes('wood')?0x947354:0xaab0b5;
 for(var i=0;i<p.n;i++){
 var pts=cad3dRadialStepPoly(p,i),shape=new T.Shape();shape.moveTo(pts[0][0],pts[0][1]);pts.slice(1).forEach(v=>shape.lineTo(v[0],v[1]));shape.closePath();
 var top=(i+1)*p.rise,base=cad3dRadialStepBottom(r,p,i);
 var g=new T.ExtrudeGeometry(shape,{depth:top-base,steps:1,bevelEnabled:false});addMesh(g,color,r.id,group,0,0,base);
 }
 if(cad3dStairLayout(r)==='spiral'){
 var pole=new T.CylinderGeometry(p.inner,p.inner,p.n*p.rise,24);pole.rotateX(Math.PI/2);pole.translate(0,0,p.n*p.rise/2);addMesh(pole,0x626f79,r.id,group);
 }
 cad3dTagBimPart(group,0,'flight',{bimFlight:0});var railMark=group.children.length;
 ['left','right'].forEach(function(side){
 if(r.rails!=='both'&&r.rails!==side)return;
 var rail=cad3dRadialRailPoints(r,p,side),style=r.railStyle||'metal',col=style==='wood'?0x947252:0x9da9b2,parts=cad3dRailParts(r),rh=clamp(finite(r.railHeight,.95),.60,1.35);
 function shifted(v,offset){var a=v.slice();a[2]-=offset;return a;}
 for(var j=1;j<rail.length;j++){
  cad3dRailTop(group,r.id,rail[j-1],rail[j],parts,col);
  for(var k=1;k<=parts.railTubeCount;k++){var offset=rh*(1-cad3dRailLevel(parts,'tube',k));cad3dRailLine(group,r.id,shifted(rail[j-1],offset),shifted(rail[j],offset),parts.railTubeDiameter/2,col);}
  for(var k=1;k<=parts.railCableCount;k++){var offset=rh*(1-cad3dRailLevel(parts,'cable',k));cad3dRailLine(group,r.id,shifted(rail[j-1],offset),shifted(rail[j],offset),parts.railCableDiameter/2,col);}
  if(parts.railToe){var offset=rh-parts.railToeHeight/2;cad3dRailStrip(group,r.id,shifted(rail[j-1],offset),shifted(rail[j],offset),parts.railToeThickness,parts.railToeHeight,col);}
  if(style==='picket'){var a=rail[j].slice(),b=a.slice();b[2]=Math.min(p.n,Math.max(1,Math.floor(j/(rail.length-1)*p.n)+1))*p.rise+.04;cad3dRailLine(group,r.id,a,b,.009,col);}
 }
 var radius=Math.hypot(rail[0][0],rail[0][1]),posts=Math.max(1,Math.min(96,Math.ceil(Math.abs(p.sweep)*radius/clamp(finite(r.postSpacing,1),.35,3))));
 if(parts.railPosts)for(var j=0;j<=posts;j++){
 var t=j/posts,a=p.sweep*t,x=radius*Math.cos(a),y=radius*Math.sin(a),base=Math.min(p.n,Math.max(1,Math.floor(t*p.n)+1))*p.rise,top=p.rise+(p.n-1)*p.rise*t+clamp(finite(r.railHeight,.95),.60,1.35);
 cad3dRailLine(group,r.id,[x,y,base],[x,y,top],parts.railPostDiameter/2,col);
 }
 });
 cad3dTagBimPart(group,railMark,'railing');
}

function cad3dFallbackRadialStair(projection,r){
 var p=cad3dRadialStairPlan(r),stroke=selected.includes(r.id)?'#efc978':'#5a7585';
 function project(v,z){var q=cad3dStairLocalWorld(r,v[0],v[1],z);return projection(q.x,q.y,q.z);}
 for(var i=0;i<p.n;i++){
 var pts=cad3dRadialStepPoly(p,i),top=(i+1)*p.rise,base=cad3dRadialStepBottom(r,p,i);
 pts.forEach(function(v,j){var w=pts[(j+1)%pts.length];fallbackPolygon([project(v,base),project(w,base),project(w,top),project(v,top)],'#425a68',stroke,.65);});
 fallbackPolygon(pts.map(v=>project(v,top)),'#a5abb1',stroke,.85);
 }
 ['left','right'].forEach(function(side){if(r.rails!=='both'&&r.rails!==side)return;var pts=cad3dRadialRailPoints(r,p,side);fallbackCtx.beginPath();pts.forEach(function(v,i){var q=project(v,v[2]);if(i)fallbackCtx.lineTo(q.x,q.y);else fallbackCtx.moveTo(q.x,q.y);});fallbackCtx.strokeStyle='#b5bdc3';fallbackCtx.lineWidth=2;fallbackCtx.stroke();});
}

function cad3dStairLayoutPlan(r){
 var st=cad3dStairSpec(r),layout=cad3dStairLayout(r);
 if(layout==='straight'||cad3dStairRadial(r))return null;
 var n1=Math.floor(st.n/2),n2=st.n-n1,run1=n1*st.going,run2=n2*st.going,width=st.width;
 var depth=clamp(finite(r.landingDepth,width),width,Math.max(width,5)),gap=clamp(finite(r.stairGap,.12),0,2);
 if(layout==='l'||layout==='t')depth=width; // square corner landing ensures flush adjoining flights
 var x0=-st.run/2,end=x0+run1,z=n1*st.rise;
 var flight1={x:x0+run1/2,y:0,z:0,rot:0,w:run1,n:n1,h:z};
 if(layout==='t'||layout==='landing'){
 var p={x:end+depth/2,y:0,w:depth,d:width,z:z},flights=[flight1],rails=[];
 if(layout==='t'){
  flights.push({x:end+width/2,y:width/2+run2/2,z:z,rot:90,w:run2,n:n2,h:n2*st.rise},{x:end+width/2,y:-width/2-run2/2,z:z,rot:-90,w:run2,n:n2,h:n2*st.rise});
  rails.push({side:'left',a:[end+width-.055,-width/2],b:[end+width-.055,width/2]});
 }else{
  flights.push({x:end+depth+run2/2,y:0,z:z,rot:0,w:run2,n:n2,h:n2*st.rise});
  [-1,1].forEach(function(sign){rails.push({side:sign<0?'left':'right',a:[end,sign*(width/2-.055)],b:[end+depth,sign*(width/2-.055)]});});
 }
 return {flights:flights,landing:p,rails:rails};
 }
 var flight2=layout==='l'?{x:end+width/2,y:width/2+run2/2,z:z,rot:90,w:run2,n:n2,h:n2*st.rise}:
  {x:end-run2/2,y:width+gap,z:z,rot:180,w:run2,n:n2,h:n2*st.rise};
 var landing={x:end+depth/2,y:layout==='l'?0:(width+gap)/2,w:depth,d:layout==='l'?width:2*width+gap,z:z};
 // Only outer exposed landing edges; never close the walkable flight entrances.
 var inset=Math.min(.055,width*.15),rails=layout==='l'?[
  {side:'left',a:[end,-width/2+inset],b:[end+width-inset,-width/2+inset]},
  {side:'left',a:[end+width-inset,-width/2+inset],b:[end+width-inset,width/2]},
 ]:[
  {side:'left',a:[end,-width/2+inset],b:[end+depth-inset,-width/2+inset]},
  {side:'left',a:[end+depth-inset,-width/2+inset],b:[end+depth-inset,1.5*width+gap-inset]},
  {side:'left',a:[end+depth-inset,1.5*width+gap-inset],b:[end,1.5*width+gap-inset]},
  {side:'right',a:[end,width/2],b:[end,width/2+gap]}
 ];
 return {flights:[flight1,flight2],landing:landing,rails:rails};
}
function cad3dStairFlightRecord(r,f){
 return Object.assign({},r,{stairLayout:'straight',w:f.w,h:f.h,stepCount:f.n,rot:0,x:0,y:0,z:0});
}
function cad3dStairLandingThickness(r,p){return cad3dStairConstruction(r)==='solid'?p.z:Math.min(p.z,clamp(finite(r.waistThickness,.18),.08,.40));}
function cad3dStairLocalWorld(r,x,y,z){var a=(r.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return {x:r.x+x*c-y*s,y:r.y+x*s+y*c,z:(r.z||0)+z};}
function cad3dBuildTurnedStair(r,group,plan){
 plan.flights.forEach(function(f,fi){var flight=new T.Group();flight.position.set(f.x,f.y,f.z);flight.rotation.z=f.rot*Math.PI/180;group.add(flight);cad3dBuildStair(cad3dStairFlightRecord(r,f),flight);flight.traverse(function(m){if(m.isMesh&&m.userData.bimPart==='flight')m.userData.bimFlight=fi;});});
 var p=plan.landing,t=cad3dStairLandingThickness(r,p);
 addMesh(boxGeom(p.w,p.d,t),0xaab0b5,r.id,group,p.x,p.y,p.z-t).userData.bimPart='landing';
 plan.rails.forEach(function(e){if(r.rails!=='both'&&r.rails!==e.side)return;
 var dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],len=Math.hypot(dx,dy);if(len<.20)return;
 var rail=new T.Group();rail.position.set((e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2,p.z);rail.rotation.z=Math.atan2(dy,dx);group.add(rail);
 cad3dRailGeometry(r.id,rail,{length:len,height:clamp(finite(r.railHeight,.95),.60,1.35),spacing:r.postSpacing,style:r.railStyle,parts:r});
 });
}
function cad3dBuildStair(r,group){
 if(cad3dStairRadial(r)){cad3dBuildRadialStair(r,group);return;}
 var plan=cad3dStairLayoutPlan(r);if(plan){cad3dBuildTurnedStair(r,group,plan);return;}
 var st=cad3dStairSpec(r),style=String(r.styleId||'');
 var body=style.includes('wood')?0x947354:style==='stair-wide'?0xa5a7a0:0xaab0b5;
 var construction=cad3dStairConstruction(r),thickness=cad3dTreadThickness(r,st),waist=clamp(finite(r.waistThickness,.18),.08,.40);
 for(var i=0;i<st.n;i++){
  var height=(i+1)*st.rise,x=-st.run/2+st.going*(i+.5);
  if(construction==='open'){
   addMesh(boxGeom(st.going,st.width,thickness),body,r.id,group,x,0,height-thickness);
  }else if(construction==='waist'){
   var g=boxGeom(st.going,st.width,height),p=g.getAttribute('position');
   for(var j=0;j<p.count;j++)if(p.getZ(j)<1e-6){
    var t=clamp((p.getX(j)+st.going/2)/st.going,0,1);
    p.setZ(j,Math.max(0,Math.min(height-.015,(i+t)*st.rise-waist)));
   }
   g.computeVertexNormals();addMesh(g,body,r.id,group,x,0,0);
  }else addMesh(boxGeom(st.going+.001,st.width,height),body,r.id,group,x,0,0);
 }
 if(construction==='open'){
  var rise=(st.n-1)*st.rise,run=(st.n-1)*st.going,beamDepth=.12,beamWidth=Math.min(.10,st.width*.15);
  [-1,1].forEach(function(sign){
   var beam=addMesh(new T.BoxGeometry(Math.hypot(run,rise),beamWidth,beamDepth),0x626f79,r.id,group,
    0,sign*st.width*.33,(st.n+1)*st.rise/2-thickness-beamDepth/2);
   beam.rotation.y=-Math.atan2(rise,run);
  });
 }
 cad3dTagBimPart(group,0,'flight',{bimFlight:0});
 if(!['left','right','both'].includes(r.rails))return;
 var sides=r.rails==='both'?[-1,1]:[r.rails==='left'?-1:1];
 sides.forEach(function(sign){
  var n=st.n;
  cad3dRailGeometry(r.id,group,{length:st.run,y:sign*(st.width/2-.055),height:clamp(finite(r.railHeight,.95),.60,1.35),
   spacing:clamp(finite(r.postSpacing,1),.35,3),style:r.railStyle||'metal',parts:r,
   baseZ:function(t){return Math.min(st.n,Math.max(1,Math.ceil(t*n)))*st.rise;},
   topBaseZ:function(t){return st.rise+(st.n-1)*st.rise*t;}});
 });
}
function cad3dBuildRailing(r,group){
 cad3dRailGeometry(r.id,group,{length:r.w,y:0,height:r.h,spacing:r.postSpacing,
  rise:r.railRise,style:r.railStyle,diameter:r.d,parts:r});
}
function buildObject(r){
 var group=new T.Group();group.userData.owner=r.id;group.position.set(r.x||0,r.y||0,r.z||0);group.rotation.z=(r.rot||0)*Math.PI/180;
 if(r.type==='box')addMesh(boxGeom(r.w,r.d,r.h),0x9ea9b4,r.id,group);
 if(r.type==='stair')cad3dBuildStair(r,group);
 if(r.type==='railing')cad3dBuildRailing(r,group);
 if(r.type==='block3d')buildCAD3DBlock(r,group);
 if(r.type==='imported3d'){
  cad3dBuildImportedMesh(r,group);
  group.userData.importMeshSource=r.meshVertices;
  group.userData.importMeshKey=cad3dImportMeshKey(r);
 }
 if(r.type==='profile2d')cad3dBuildProfile(r,group);
 var wallJoin=r.type==='wall'?wallJoinOffsets(r):null;
 if(r.type==='slab'&&r.slabPolyHoles?.length)cad3dBuildSlabWithHoles(r,group);
 else if(r.type==='wall'||r.type==='slab')architectureParts(r,function(w,d,h,x,y,z,color,slope,openingId,motion,shape){
  var g=shape?cad3dElevationExtrusion(shape,d):boxGeom(w,d,h);
  if(wallJoin&&openingId==null)applyWallMiter(g,r,w,x,wallJoin);
  if(slope){
   var p=g.getAttribute('position');
   for(var i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+(p.getX(i)+x)*slope);
   g.computeVertexNormals();
  }
  // Rotate around the actual hinge/pivot. The host wall and void stay fixed.
  if(motion){
   g.translate(x-motion.pivotX,y-motion.pivotY,z-motion.pivotZ);
   if(motion.axis==='x')g.rotateX(motion.angle||0);else g.rotateZ(motion.angle||0);
   g.translate(motion.pivotX+(motion.shiftX||0),motion.pivotY+(motion.shiftY||0),motion.pivotZ+(motion.shiftZ||0));
   x=y=z=0;
  }
  var component=addMesh(g,color,r.id,group,x,y,z);
  if((r.type==='wall'||r.type==='slab')&&openingId==null){
   component.userData.cadWallPart=true;
   if(!shape)cad3dAddWallTextures(r,component,g,x,y,z);
  }
  if(openingId!=null)component.userData.openingId=openingId;
  if(openingId!=null&&color===0x4d8297){
   component.userData.cadGlass=true;
   component.material.transparent=true;component.material.opacity=.28;
   component.material.depthWrite=false;component.material.metalness=.05;
   component.material.roughness=.12;
   component.castShadow=false;component.receiveShadow=false;
  }
 });
 if(r.type==='sphere'){var sphere=new T.SphereGeometry(r.radius,28,18);sphere.translate(0,0,r.radius);addMesh(sphere,0xb0b7c0,r.id,group);}
 if(r.type==='cylinder'||r.type==='cone'){
  var cone=new T.CylinderGeometry(r.type==='cone'?0:r.radius,r.radius,r.h,32);
  cone.rotateX(Math.PI/2);cone.translate(0,0,r.h/2);addMesh(cone,0x8fa9bc,r.id,group);
 }
 if(r.type==='boolean'&&Array.isArray(r.triangles)){var geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(r.triangles,3));geometry.computeVertexNormals();addMesh(geometry,0x8fa8bc,r.id,group);}
 return group;
}
function disposeMeshes(group){
 group.traverse(function(o){if(o.isMesh||o.isLine||o.isPoints||o.userData?.cadSketch){
  if(o.userData?.cad3dSharedGeometry){cad3dReleaseImportedGeometry(o.userData.cad3dSharedGeometry);delete o.userData.cad3dSharedGeometry;}
  else if(o.geometry)o.geometry.dispose();
  var materials=Array.isArray(o.material)?o.material:[o.material];
  materials.forEach(function(m){if(!m)return;if(m.map&&m.map.isCanvasTexture&&!o.userData?.cadWallTexture)m.map.dispose();m.dispose();});
 }});
}
function visitMeshes(visitor){
 var group=modelRoot||new T.Group();
 if(!modelRoot)records.filter(visibleRecord).forEach(function(record){group.add(buildObject(record));});
 group.updateMatrixWorld(true);
 try{group.traverse(function(mesh){if(mesh.isMesh&&!mesh.userData.cadWallTexture)visitor(mesh);});}
 finally{if(!modelRoot)disposeMeshes(group);}
}

/* Snapshots store only CAD3D document state. Cameras, UI focus and render caches are excluded. */
var cad3dHistoryMeshIds=new WeakMap(),cad3dHistoryMeshes=new Map(),cad3dHistoryMeshSerial=0;
function cad3dHistoryMeshRef(mesh){
 var id=cad3dHistoryMeshIds.get(mesh);
 if(!id){id=++cad3dHistoryMeshSerial;cad3dHistoryMeshIds.set(mesh,id);}
 cad3dHistoryMeshes.set(id,mesh);return {cadMeshRef:id};
}
function cad3dHistoryMeshPrune(){
 var keep=new Set();cad3dHistory.entries.forEach(function(json){for(var match of json.matchAll(/"cadMeshRef":(\d+)/g))keep.add(Number(match[1]));});
 cad3dHistoryMeshes.forEach(function(mesh,id){if(!keep.has(id))cad3dHistoryMeshes.delete(id);});
}
function cad3dHistoryJSON(){
 var materials={};
 Object.keys(cad3dCustomMaterials).forEach(function(id){
  var m=cad3dCustomMaterials[id];if(!m)return;
  materials[id]={name:m.name||'',image:m.image||'',tint:m.tint||'#ffffff',
   mix:finite(m.mix,0),bump:finite(m.bump,1),roughness:finite(m.roughness,85)};
 });
 return JSON.stringify({records:records,layers:layers,currentLayer:currentLayer,
  serial:serial,underlay:underlay,materials:materials},function(k,v){return k==='meshVertices'&&Array.isArray(v)?cad3dHistoryMeshRef(v):v;});
}
function cad3dHistoryButtons(){
 if(!root)return;
 var undo=root.querySelector('[data-history="undo"]'),redo=root.querySelector('[data-history="redo"]');
 if(undo){undo.disabled=cad3dHistory.index<=0;undo.title='Deshacer 3D · Ctrl+Z / Cmd+Z ('+Math.max(0,cad3dHistory.index)+' disponibles)';}
 if(redo){redo.disabled=cad3dHistory.index>=cad3dHistory.entries.length-1;}
}
function cad3dHistoryStart(){
 if(cad3dHistory.index>=0)return;
 var json=cad3dHistoryJSON();
 cad3dHistory.entries=[json];cad3dHistory.index=0;cad3dHistory.chars=json.length;
 cad3dHistoryButtons();
}
function cad3dHistoryCapture(){
 if(cad3dHistory.replaying||cad3dHistory.suspended||active3DGrip)return;
 try{cad3dSectionsModelChanged();}catch(_e){}
 if(cad3dHistory.index<0)cad3dHistoryStart();
 var json;
 try{json=cad3dHistoryJSON();}catch(e){console.warn('CAD3D history snapshot error',e);return;}
 if(json===cad3dHistory.entries[cad3dHistory.index])return;
 if(json.length>cad3dHistory.charBudget){
  cad3dHistoryMeshPrune();text('Modelo grande: historial 3D no disponible para este cambio');
  return;
 }
 // Drop redo only after a genuinely new editing operation.
 if(cad3dHistory.index<cad3dHistory.entries.length-1){
  cad3dHistory.entries.splice(cad3dHistory.index+1);
  cad3dHistory.chars=cad3dHistory.entries.reduce(function(n,s){return n+s.length;},0);
 }
 cad3dHistory.entries.push(json);cad3dHistory.chars+=json.length;
 cad3dHistory.index=cad3dHistory.entries.length-1;
 while(cad3dHistory.entries.length>2&&(cad3dHistory.entries.length>cad3dHistory.limit||cad3dHistory.chars>cad3dHistory.charBudget)){
  cad3dHistory.chars-=cad3dHistory.entries.shift().length;cad3dHistory.index--;
 }
 cad3dHistoryMeshPrune();
 cad3dHistoryButtons();
}
function cad3dHistoryRestore(index){
 if(index<0||index>=cad3dHistory.entries.length||index===cad3dHistory.index)return false;
 var state;
 try{state=JSON.parse(cad3dHistory.entries[index],function(k,v){if(k==='meshVertices'&&v?.cadMeshRef){var mesh=cad3dHistoryMeshes.get(v.cadMeshRef);if(!mesh)throw Error('Malla histórica no disponible');return mesh;}return v;});}catch(e){text('No se pudo recuperar el estado 3D');return false;}
 cad3dHistory.replaying=true;
 try{
  setPlacement(null);cad3dMaterialPaint=false;selectedOpeningId=null;dragging=null;
  records=state.records;layers=state.layers;currentLayer=state.currentLayer;
  serial=state.serial;underlay=state.underlay;
  cad3dCustomMaterials=state.materials||{};
  // Cached textures must never leak newer images into an older restored state.
  Object.keys(cad3dTextureCache).forEach(function(key){cad3dTextureCache[key]?.dispose?.();});
  cad3dTextureCache={};
  Object.keys(cad3dTextureCanvases).forEach(function(key){if(key.startsWith('user-'))delete cad3dTextureCanvases[key];});
  selected=selected.filter(function(id){return records.some(function(r){return r.id===id&&editableRecord(r);});});
  cad3dLastPaintFace=null;
  cad3dHistory.index=index;
  renderLayerPanel();cad3dMaterialRender();drawUnderlay();
  redraw();renderProps();cad3dHistoryButtons();
  text('CAD3D · '+(index<cad3dHistory.entries.length-1?'Cambio deshecho · Ctrl+Y rehace':'Cambio rehecho'));
  return true;
 }finally{cad3dHistory.replaying=false;}
}
function cad3dUndo(){cad3dHistoryStart();if(!cad3dHistoryRestore(cad3dHistory.index-1))text('No hay más cambios 3D para deshacer');}
function cad3dRedo(){cad3dHistoryStart();if(!cad3dHistoryRestore(cad3dHistory.index+1))text('No hay más cambios 3D para rehacer');}


// Section planes: non-destructive clipping in world coordinates, independent of CAD2D.
var cad3dSection={enabled:false,axis:'x',offset:0,reverse:false,showPlane:true};
var cad3dSectionPlane=null,cad3dSectionGuide=null;
function cad3dSectionNormal(){
 var n={x:[1,0,0],y:[0,1,0],z:[0,0,1]}[cad3dSection.axis]||[1,0,0];
 return n.map(function(v){return cad3dSection.reverse?-v:v;});
}
function cad3dSectionApply(){
 if(!root)return;
 var panel=root.querySelector('.cad3dSectionPanel');
 if(panel){
  panel.querySelector('[data-section-enable]').checked=cad3dSection.enabled;
  panel.querySelector('[data-section-axis]').value=cad3dSection.axis;
  panel.querySelector('[data-section-offset]').value=String(cad3dSection.offset);
  panel.querySelector('[data-section-number]').value=String(cad3dSection.offset);
  panel.querySelector('[data-section-reverse]').setAttribute('aria-pressed',String(cad3dSection.reverse));
  panel.querySelector('[data-section-visible]').checked=cad3dSection.showPlane;
 }
 if(!T||!scene||!renderer)return;
 if(!cad3dSectionPlane)cad3dSectionPlane=new T.Plane();
 var n=cad3dSectionNormal();
 // Plane passes through the chosen coordinate; reversing changes only its normal.
 var origin=cad3dSection.axis==='x'?[cad3dSection.offset,0,0]:cad3dSection.axis==='y'?[0,cad3dSection.offset,0]:[0,0,cad3dSection.offset];
 cad3dSectionPlane.setFromNormalAndCoplanarPoint(new T.Vector3(n[0],n[1],n[2]),new T.Vector3(origin[0],origin[1],origin[2]));
 renderer.localClippingEnabled=true;
 if(modelRoot)modelRoot.traverse(function(o){
  if(!o.isMesh||!o.material)return;
  (Array.isArray(o.material)?o.material:[o.material]).forEach(function(m){
   m.clippingPlanes=cad3dSection.enabled?[cad3dSectionPlane]:null;
   m.clipShadows=cad3dSection.enabled;
  });
 });
 if(cad3dSectionGuide){
  scene.remove(cad3dSectionGuide);
  cad3dSectionGuide.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});
  cad3dSectionGuide=null;
 }
 if(cad3dSection.enabled&&cad3dSection.showPlane){
  var bounds=cad3dBounds(),span=Math.max(7,Math.min(120,bounds.span*1.15)),g=new T.Group();
  var outline=new T.LineLoop(new T.BufferGeometry().setFromPoints([
   new T.Vector3(-span/2,-span/2,0),new T.Vector3(span/2,-span/2,0),
   new T.Vector3(span/2,span/2,0),new T.Vector3(-span/2,span/2,0)
  ]),new T.LineBasicMaterial({color:0xf2aa38,depthTest:false}));
  g.add(outline);
  var sheet=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshBasicMaterial({color:0xf4a32c,transparent:true,opacity:.065,depthWrite:false,side:T.DoubleSide,depthTest:false}));
  g.add(sheet);
  var arrow=new T.ArrowHelper(new T.Vector3(n[0],n[1],n[2]),new T.Vector3(0,0,0),Math.min(1.5,span*.15),0xf2aa38,.28,.16);
  g.add(arrow);
  if(cad3dSection.axis==='x'){g.rotation.y=Math.PI/2;g.position.x=cad3dSection.offset;}
  else if(cad3dSection.axis==='y'){g.rotation.x=-Math.PI/2;g.position.y=cad3dSection.offset;}
  else g.position.z=cad3dSection.offset;
  // Arrow is world-oriented and must not inherit plane rotation.
  g.add(arrow);
  arrow.position.set(0,0,0);
  // Arrow's world direction is converted to the local plane coordinate frame.
  arrow.quaternion.premultiply(g.quaternion.clone().invert());
  g.renderOrder=140;g.traverse(function(o){o.renderOrder=140;});
  scene.add(g);cad3dSectionGuide=g;
 }
 try{localStorage.setItem('blackline-cad3d-section-v1',JSON.stringify(cad3dSection));}catch(_e){}
}

/* Blackline native CAD3D light sources. No V-Ray components or assets are redistributed. */
var cad3dLights=[],cad3dLightObjects=[],cad3dLightSequence=1;
var cad3dLightOverlay=null,cad3dLightDrag=null,cad3dLightSymbols=true;
function cad3dLightNormalize(v){
 if(!v||!['point','spot','linear','ceiling','globe','distant','panel'].includes(v.type)||![v.x,v.y,v.z].every(Number.isFinite))return null;
 var bounded=(x,d,a,b)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:d));
 var id=Number(v.id);if(!Number.isSafeInteger(id)||id<1)return null;
 return {id:id,type:v.type,name:String(v.name||'Luz').slice(0,60),enabled:v.enabled!==false,
 x:bounded(v.x,0,-1000000,1000000),y:bounded(v.y,0,-1000000,1000000),z:bounded(v.z,0,-1000000,1000000),
 power:bounded(v.power,12,0,80),color:/^#[0-9a-f]{6}$/i.test(v.color||'')?v.color:'#fff2dd',
 range:bounded(v.range,10,1,100),angleDeg:bounded(v.angleDeg,Number.isFinite(v.angle)?v.angle*180/Math.PI:30,3,90),
 azimuth:bounded(v.azimuth,0,-360,360),elevation:bounded(v.elevation,-75,-90,90),length:bounded(v.length,1.2,.1,12),shadow:!!v.shadow};
}
function cad3dLightDirection(v){
 var az=v.azimuth*Math.PI/180,el=v.elevation*Math.PI/180;
 return [Math.cos(el)*Math.cos(az),Math.cos(el)*Math.sin(az),Math.sin(el)];
}
function cad3dLightDefault(kind,id,b){
 var names={point:'Luz puntual',spot:'Foco',linear:'Luz lineal',ceiling:'Cenital',globe:'Globo',distant:'Direccional',panel:'Panel cenital'};
 if(!Object.prototype.hasOwnProperty.call(names,kind))return null;
 var overhead=['ceiling','panel','linear'].includes(kind);
 return cad3dLightNormalize({id:id,type:kind,name:names[kind]+' '+id,enabled:true,x:b.x,y:b.y,
 z:overhead?(b.empty?2.7:b.z+b.height/2-.05):Math.max(2.4,b.z),
 power:kind==='distant'?2:kind==='linear'||kind==='panel'?22:kind==='spot'||kind==='ceiling'?14:12,
 color:'#fff2dd',range:10,angleDeg:kind==='ceiling'?45:30,azimuth:0,elevation:overhead?-90:-75,length:1.2,shadow:false});
}
function cad3dLightRestore(saved){
 var seen=new Set();cad3dLights=(Array.isArray(saved)?saved:[]).slice(0,48).map(cad3dLightNormalize).filter(v=>v&&!seen.has(v.id)&&seen.add(v.id));
 cad3dLightSequence=cad3dLights.reduce((n,v)=>Math.max(n,v.id),0)+1;
}
function cad3dLightCreate(kind){
 if(cad3dLights.length>=48)return text('Límite de 48 luces');
 var v=cad3dLightDefault(kind,cad3dLightSequence,cad3dBounds(true));if(!v)return;
 cad3dLightSequence++;cad3dLights.push(v);cad3dLightsSave();cad3dLightsUpdateScene();cad3dLightPaletteRender();
 var panel=root.querySelector('.cad3dLightsPanel');panel.querySelector('[data-light-select]').value=String(v.id);cad3dLightPaletteRender();panel.scrollIntoView?.({block:'nearest'});
}
function cad3dLightsSave(){
 try{localStorage.setItem('blackline-cad3d-light-sources-v1',JSON.stringify(cad3dLights));}catch(_e){}
}
function cad3dLightsUpdateScene(){
 if(!scene||!T)return;
 cad3dLightObjects.forEach(function(o){scene.remove(o);if(o.target)scene.remove(o.target);o.shadow?.dispose?.();o.dispose?.();});
 cad3dLightObjects=[];
 cad3dLights.filter(function(v){return v.enabled!==false;}).forEach(function(v){
  var color=new T.Color(v.color||'#fff2df'),power=Math.max(0,Math.min(80,Number(v.power)||0));
  var at=new T.Vector3(v.x,v.y,v.z);
  if(v.type==='distant'){
   var sun=new T.DirectionalLight(color,power),dir=cad3dLightDirection(v);sun.position.copy(at);sun.target.position.copy(at).add(new T.Vector3(...dir));sun.castShadow=!!v.shadow;sun.userData.lightId=v.id;scene.add(sun,sun.target);cad3dLightObjects.push(sun);
  }else if(v.type==='spot'||v.type==='ceiling'||v.type==='panel'){
   var samples=v.type==='panel'?4:1;
   for(var j=0;j<samples;j++){
   var spot=new T.SpotLight(color,power/samples);
   spot.position.copy(at);if(samples===4){spot.position.x+=(j%2-.5)*v.length/2;spot.position.y+=(Math.floor(j/2)-.5)*v.length/2;}
   spot.angle=v.angleDeg*Math.PI/180;
   spot.penumbra=.28;spot.decay=2;spot.distance=Math.max(1,Number(v.range)||12);
   var dir=cad3dLightDirection(v);
   spot.target.position.copy(spot.position).add(new T.Vector3(...dir).multiplyScalar(3));
   spot.castShadow=!!v.shadow&&samples===1;
   if(spot.castShadow){spot.shadow.mapSize.set(512,512);spot.shadow.bias=-.0005;}
   spot.userData.lightId=v.id;scene.add(spot,spot.target);cad3dLightObjects.push(spot);}
  }else if(v.type==='linear'){
   // Three.js core does not support tube-area lights: short distributed point sources approximate the emitting length.
   var count=5,length=Math.max(.1,Math.min(12,Number(v.length)||1.2)),az2=(Number(v.azimuth)||0)*Math.PI/180;
   for(var i=0;i<count;i++){
    var p=new T.PointLight(color,power/count,Math.max(1,Number(v.range)||8),2);
    p.position.copy(at).add(new T.Vector3(Math.cos(az2),Math.sin(az2),0).multiplyScalar((i/(count-1)-.5)*length));
    p.castShadow=false;p.userData.lightId=v.id;scene.add(p);cad3dLightObjects.push(p);
   }
  }else{
   var point=new T.PointLight(color,power,Math.max(1,Number(v.range)||10),2);
   point.position.copy(at);point.castShadow=!!v.shadow;
   if(point.castShadow){point.shadow.mapSize.set(512,512);point.shadow.bias=-.0005;}
   point.userData.lightId=v.id;scene.add(point);cad3dLightObjects.push(point);
  }
 });
}
/* Editor-only DOM light symbols: not included in exported images. */
function cad3dLightMove(v,pos){
 var delta=new T.Vector3(pos.x-v.x,pos.y-v.y,pos.z-v.z);
 v.x=pos.x;v.y=pos.y;v.z=pos.z;
 cad3dLightObjects.forEach(function(o){if(o.userData.lightId!==v.id)return;o.position.add(delta);if(o.target)o.target.position.add(delta);});
 if(renderer)renderer.shadowMap.needsUpdate=true;
 var panel=root.querySelector('.cad3dLightsPanel');
 ['x','y','z'].forEach(function(k){panel.querySelector('[data-light-field="'+k+'"]').value=String(Math.round(v[k]*1000)/1000);});
}
function cad3dLightGlyphs(){
 if(!cad3dLightOverlay||!camera||!T||!root)return;
 var layer=cad3dLightOverlay,view=layer.parentElement;
 layer.hidden=!cad3dLightSymbols||!!placing||cad3dMaterialPaint||cad3dZoomActive||cad3dNavigationTool!=='select';
 if(layer.hidden)return;
 var id=root.querySelector('[data-light-select]').value,w=view.clientWidth,h=view.clientHeight;
 function project(v){var q=v.clone().project(camera);return {x:(q.x+1)*w/2,y:(1-q.y)*h/2,z:q.z};}
 var items=[];
 cad3dLights.forEach(function(v){
  var origin=new T.Vector3(v.x,v.y,v.z),a=project(origin);
  if(!Number.isFinite(a.x+a.y+a.z)||a.z< -1||a.z>1||a.x<0||a.x>w||a.y<0||a.y>h)return;
  var active=String(v.id)===id,icon=({spot:'◉',ceiling:'⊙',linear:'▰',panel:'▦',distant:'➜',globe:'●'})[v.type]||'☀';
  items.push({v:v,x:a.x,y:a.y,axis:'free',label:icon,title:v.name+' · Arrastrar libremente',active:active});
  if(!active)return;
  var unit=camera.isOrthographicCamera?(camera.top-camera.bottom)/Math.max(1,h):2*origin.distanceTo(camera.position)*Math.tan(camera.fov*Math.PI/360)/Math.max(1,h);
  [['x','#f36d69'],['y','#69d28a'],['z','#67aaff']].forEach(function(k){
   var q=origin.clone(),meters=Math.max(.001,unit*56);q[k[0]]+=meters;
   var b=project(q),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
   if(len<7||!Number.isFinite(len))return;
   items.push({v:v,x:b.x,y:b.y,axis:k[0],label:k[0].toUpperCase(),title:'Mover luz en '+k[0].toUpperCase(),color:k[1],active:true,dx:dx,dy:dy,meters:meters});
  });
 });
 var signature=items.map(function(i){return [i.v.id,i.v.enabled,i.axis,i.x.toFixed(1),i.y.toFixed(1),i.active,i.title,i.label].join(':');}).join('|');
 if(layer.dataset.signature===signature)return;
 layer.dataset.signature=signature;layer.replaceChildren();
 items.forEach(function(i){
  if(i.axis!=='free'){
   var line=document.createElement('span');line.className='cad3dLightAxis';line.style.cssText='left:'+(i.x-i.dx)+'px;top:'+(i.y-i.dy)+'px;width:'+Math.hypot(i.dx,i.dy)+'px;background:'+i.color+';transform:rotate('+Math.atan2(i.dy,i.dx)+'rad)';layer.appendChild(line);
  }
  var b=document.createElement('button');b.type='button';b.className='cad3dLightGlyph';b.dataset.lightId=String(i.v.id);b.dataset.axis=i.axis;b.dataset.active=String(i.active);b.dataset.off=String(i.v.enabled===false);
  b.style.left=i.x+'px';b.style.top=i.y+'px';if(i.color)b.style.color=i.color;
  b.textContent=i.label;b.title=i.title;b.setAttribute('aria-label',i.title);b._lightAxis=i;layer.appendChild(b);
 });
}
function cad3dLightBind(){
 if(cad3dLightOverlay)return;
 var layer=document.createElement('div');layer.className='cad3dLightGizmos';root.querySelector('.view').appendChild(layer);cad3dLightOverlay=layer;
 layer.addEventListener('pointerdown',function(e){
  var b=e.target.closest('[data-light-id]');if(!b||e.button!==0||!camera||!raycaster||dragging||cad3dLightDrag||e.altKey||e.ctrlKey||e.metaKey)return;
  var v=cad3dLights.find(function(o){return String(o.id)===b.dataset.lightId;});if(!v)return;
  var start=new T.Vector3(v.x,v.y,v.z),plane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()),start),hit=new T.Vector3();
  rayAt(e);if(b.dataset.axis==='free'&&!raycaster.ray.intersectPlane(plane,hit))return;
  e.preventDefault();e.stopPropagation();hideObjectContextMenu();
  root.querySelector('[data-light-select]').value=String(v.id);cad3dLightPaletteRender();
  cad3dLightDrag={id:e.pointerId,v:v,start:start,plane:plane,hit:hit,axis:b.dataset.axis,vector:b._lightAxis,x:e.clientX,y:e.clientY};
  layer.setPointerCapture(e.pointerId);
 });
 layer.addEventListener('pointermove',function(e){
  var d=cad3dLightDrag;if(!d||d.id!==e.pointerId)return;
  var pos=d.start.clone();
  if(d.axis==='free'){var hit=new T.Vector3();rayAt(e);if(!raycaster.ray.intersectPlane(d.plane,hit))return;pos.add(hit.sub(d.hit));}
  else{var a=d.vector;pos[d.axis]+=((e.clientX-d.x)*a.dx+(e.clientY-d.y)*a.dy)/(a.dx*a.dx+a.dy*a.dy)*a.meters;}
  if(Number.isFinite(pos.x+pos.y+pos.z)){cad3dLightMove(d.v,pos);cad3dLightGlyphs();}
 });
 function end(e){var d=cad3dLightDrag;if(!d||d.id!==e.pointerId)return;cad3dLightDrag=null;if(e.type==='pointercancel')cad3dLightMove(d.v,d.start);cad3dLightsSave();cad3dLightGlyphs();}
 layer.addEventListener('pointerup',end);layer.addEventListener('pointercancel',end);layer.addEventListener('lostpointercapture',end);
}
function cad3dLightPaletteRender(){
 if(!root)return;
 var panel=root.querySelector('.cad3dLightsPanel');if(!panel)return;
 var select=panel.querySelector('[data-light-select]'),old=select.value;
 select.innerHTML=cad3dLights.map(function(v){return '<option value="'+v.id+'">'+escapeHtml(v.name)+'</option>';}).join('');
 var light=cad3dLights.find(function(v){return String(v.id)===old;})||cad3dLights[0];
 if(light)select.value=String(light.id);
 panel.querySelectorAll('[data-light-field]').forEach(function(el){
  el.disabled=!light;
  if(light)el.type==='checkbox'?el.checked=!!light[el.dataset.lightField]:el.value=String(light[el.dataset.lightField]??'');
 });
 panel.querySelector('[data-light-edit]').hidden=!light;
 panel.querySelector('[data-light-remove]').disabled=!light;
 panel.querySelector('[data-light-count]').textContent=cad3dLights.length+' luces';
}
function cad3dLightSetup(){
 var panel=root.querySelector('.cad3dLightsPanel');if(!panel)return;
 try{
  var saved=JSON.parse(localStorage.getItem('blackline-cad3d-light-sources-v1')||'[]');
  cad3dLightRestore(saved);
 }catch(_e){}
 function refresh(){cad3dLightsSave();cad3dLightsUpdateScene();cad3dLightPaletteRender();}
 panel.querySelector('[data-light-add]').addEventListener('click',function(){cad3dLightCreate(panel.querySelector('[data-light-newtype]').value);});
 panel.querySelector('[data-light-copy]').addEventListener('click',function(){
  var v=cad3dLights.find(o=>String(o.id)===panel.querySelector('[data-light-select]').value);
  if(!v||cad3dLights.length>=48)return;
  var copy=cad3dLightNormalize(Object.assign({},v,{id:cad3dLightSequence++,name:v.name+' copia',x:v.x+.5}));
  cad3dLights.push(copy);refresh();panel.querySelector('[data-light-select]').value=String(copy.id);cad3dLightPaletteRender();
 });
 panel.querySelector('[data-light-select]').addEventListener('change',cad3dLightPaletteRender);
 panel.querySelector('[data-light-symbols]').addEventListener('change',function(){cad3dLightSymbols=this.checked;cad3dLightGlyphs();});
 panel.querySelector('[data-light-remove]').addEventListener('click',function(){
  var id=panel.querySelector('[data-light-select]').value;
  cad3dLights=cad3dLights.filter(function(v){return String(v.id)!==id;});refresh();
 });
 panel.querySelectorAll('[data-light-field]').forEach(function(el){
  el.addEventListener('input',function(){
   var id=panel.querySelector('[data-light-select]').value,v=cad3dLights.find(function(o){return String(o.id)===id;});
   if(!v)return;
   var key=this.dataset.lightField;
   if(this.type==='number'&&(this.value.trim()===''||!Number.isFinite(Number(this.value))))return;
   var next=cad3dLightNormalize(Object.assign({},v,{[key]:this.type==='checkbox'?this.checked:this.type==='number'?Number(this.value):this.value}));if(!next)return;Object.assign(v,next);
   // Keep the active input mounted while editing coordinates, power and colors.
   cad3dLightsSave();cad3dLightsUpdateScene();
   if(key==='name'){
    var option=panel.querySelector('[data-light-select] option:checked');
    if(option)option.textContent=v.name;
   }
  });
 });
 refresh();
}

/* Corte 3D → dibujo 2D: interseca cada triángulo de los sólidos visibles con el plano de sección,
   encadena los segmentos en contornos y los envía al 2D como polilíneas comunes con relleno de corte
   y cotas de nivel. El 2D recibe líneas editables: no queda vinculado al modelo. */
function cad3dSectionCut(){
 var axis=cad3dSection.axis,n=cad3dSectionNormal(),off=Number(cad3dSection.offset)||0;
 var unit={x:[1,0,0],y:[0,1,0],z:[0,0,1]}[axis],c=(n[0]*unit[0]+n[1]*unit[1]+n[2]*unit[2])*off+1e-7;
 var up=axis==='z'?[0,1,0]:[0,0,1],right=axis==='z'?[1,0,0]:[n[1]*up[2]-n[2]*up[1],n[2]*up[0]-n[0]*up[2],n[0]*up[1]-n[1]*up[0]];
 var meshes=[],budget=3000000,used=0;
 modelRoot.updateMatrixWorld(true);
 modelRoot.traverseVisible(function(o){if(o.isMesh&&o.geometry&&o.geometry.attributes&&o.geometry.attributes.position)meshes.push(o);});
 var out=[],m4=new T.Matrix4(),inst=new T.Matrix4(),v=new T.Vector3();
 meshes.forEach(function(o){
  var mats=Array.isArray(o.material)?o.material:[o.material];
  if(mats.every(function(m){return m&&m.transparent&&m.opacity<.05;}))return;
  var glass=!!(o.userData&&o.userData.cadGlass),openKey=null;
  for(var pa=o;pa&&pa!==modelRoot;pa=pa.parent)if(pa.userData&&pa.userData.openingId!=null){openKey=String(pa.userData.owner??'')+':'+pa.userData.openingId;break;}
  var pos=o.geometry.attributes.position,idx=o.geometry.index,tri=idx?idx.count/3:pos.count/3;
  var copies=o.isInstancedMesh?o.count:1,segs=[];
  for(var k=0;k<copies;k++){
   if(used>budget)break;
   if(o.isInstancedMesh){o.getMatrixAt(k,inst);m4.multiplyMatrices(o.matrixWorld,inst);}else m4.copy(o.matrixWorld);
   var e=m4.elements,W=new Float64Array(pos.count*3);
   for(var i=0;i<pos.count;i++){var x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);W[i*3]=e[0]*x+e[4]*y+e[8]*z+e[12];W[i*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];W[i*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14];}
   for(var t=0;t<tri;t++){
    used++;var ia=idx?idx.getX(t*3):t*3,ib=idx?idx.getX(t*3+1):t*3+1,ic=idx?idx.getX(t*3+2):t*3+2,ids=[ia,ib,ic],d=[0,0,0],pts=[];
    for(var q=0;q<3;q++){var j=ids[q]*3;d[q]=n[0]*W[j]+n[1]*W[j+1]+n[2]*W[j+2]-c;}
    if((d[0]>0&&d[1]>0&&d[2]>0)||(d[0]<0&&d[1]<0&&d[2]<0))continue;
    for(var q2=0;q2<3;q2++){var r=(q2+1)%3,da=d[q2],db=d[r];if((da<0)!==(db<0)){var tt=da/(da-db),ja=ids[q2]*3,jb=ids[r]*3;
      var px=W[ja]+(W[jb]-W[ja])*tt,py=W[ja+1]+(W[jb+1]-W[ja+1])*tt,pz=W[ja+2]+(W[jb+2]-W[ja+2])*tt;
      pts.push([px*right[0]+py*right[1]+pz*right[2],px*up[0]+py*up[1]+pz*up[2]]);}}
    if(pts.length===2&&Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])>1e-7)segs.push(pts);
   }
  }
  if(segs.length)out.push({glass:glass,opening:openKey,segs:segs});
 });
 return {axis:axis,offset:off,parts:out,truncated:used>budget};
}
/* Lo que se ve más allá del corte: aristas del modelo del lado conservado, con líneas ocultas eliminadas
 * comparando contra un mapa de profundidad (cámara ortogonal sobre el plano, mirando hacia el modelo). */
function cad3dSectionBeyond(){
 var axis=cad3dSection.axis,n=cad3dSectionNormal(),off=Number(cad3dSection.offset)||0;
 var unit={x:[1,0,0],y:[0,1,0],z:[0,0,1]}[axis],c=(n[0]*unit[0]+n[1]*unit[1]+n[2]*unit[2])*off;
 var up=axis==='z'?[0,1,0]:[0,0,1],right=axis==='z'?[1,0,0]:[n[1]*up[2]-n[2]*up[1],n[2]*up[0]-n[0]*up[2],n[0]*up[1]-n[1]*up[0]];
 var dot=function(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];};
 modelRoot.updateMatrixWorld(true);
 var box=new T.Box3().setFromObject(modelRoot);if(box.isEmpty())return [];
 var minH=Infinity,maxH=-Infinity,minV=Infinity,maxV=-Infinity,maxD=0;
 [box.min.x,box.max.x].forEach(function(x){[box.min.y,box.max.y].forEach(function(y){[box.min.z,box.max.z].forEach(function(z){
  var p=[x,y,z],h=dot(p,right),v=dot(p,up),d=dot(p,n)-c;minH=Math.min(minH,h);maxH=Math.max(maxH,h);minV=Math.min(minV,v);maxV=Math.max(maxV,v);maxD=Math.max(maxD,d);});});});
 if(maxD<=0.01)return [];
 var pad=.05;minH-=pad;maxH+=pad;minV-=pad;maxV+=pad;
 var spanH=maxH-minH,spanV=maxV-minV,res=Math.min(2048/Math.max(spanH,spanV),400),W=Math.max(16,Math.ceil(spanH*res)),Hh=Math.max(16,Math.ceil(spanV*res));
 res=Math.min(W/spanH,Hh/spanV);
 // Cámara ortogonal: ejes (right, up, -n), sobre el plano, mirando hacia +n.
 var near=-.001,far=maxD+1;
 var cam=new T.OrthographicCamera(minH,maxH,maxV,minV,near,far);
 var m=new T.Matrix4().makeBasis(new T.Vector3(right[0],right[1],right[2]),new T.Vector3(up[0],up[1],up[2]),new T.Vector3(-n[0],-n[1],-n[2]));
 m.setPosition(n[0]*c,n[1]*c,n[2]*c);cam.matrixAutoUpdate=false;cam.matrix.copy(m);cam.matrixWorld.copy(m);cam.matrixWorldInverse.copy(m).invert();cam.updateProjectionMatrix();
 var rt=new T.WebGLRenderTarget(W,Hh,{type:T.UnsignedByteType,format:T.RGBAFormat,depthBuffer:true});
 var plane=new T.Plane(new T.Vector3(n[0],n[1],n[2]),-c);
 var mat=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide,clippingPlanes:[plane]});
 // Sólo los sólidos tapan: se ocultan líneas, puntos, carteles y vidrios durante el mapa de profundidad.
 var hidden=[];modelRoot.traverse(function(o){if(o.visible&&(o.isLine||o.isLineSegments||o.isPoints||o.isSprite||(o.isMesh&&o.userData&&o.userData.cadGlass)))hidden.push(o);});
 hidden.forEach(function(o){o.visible=false;});
 var tmp=new T.Scene(),parent=modelRoot.parent,prevRT=renderer.getRenderTarget(),prevClip=renderer.localClippingEnabled,prevColor=new T.Color(),prevAlpha=renderer.getClearAlpha();renderer.getClearColor(prevColor);
 var px=new Uint8Array(W*Hh*4);
 try{
  tmp.overrideMaterial=mat;tmp.add(modelRoot);renderer.localClippingEnabled=true;renderer.setRenderTarget(rt);renderer.setClearColor(0xffffff,1);renderer.clear();
  renderer.render(tmp,cam);renderer.readRenderTargetPixels(rt,0,0,W,Hh,px);
 }finally{
  renderer.setRenderTarget(prevRT);renderer.setClearColor(prevColor,prevAlpha);renderer.localClippingEnabled=prevClip;
  if(parent)parent.add(modelRoot);hidden.forEach(function(o){o.visible=true;});rt.dispose();mat.dispose();
 }
 // Profundidad (m desde el plano) por píxel; fondo = infinito.
 var K=255/256,F0=K/16777216,F1=K/65536,F2=K/256,F3=K,depth=new Float32Array(W*Hh);
 for(var i=0;i<W*Hh;i++){var r=px[i*4],g=px[i*4+1],b=px[i*4+2],al=px[i*4+3];
  if(r===255&&g===255&&b===255&&al===255){depth[i]=Infinity;continue;}
  var z=(r*F0+g*F1+b*F2+al*F3)/255;depth[i]=near+z*(far-near);}
 var tol=Math.max(.015,2/res),out=[],budget=1500000,used=0,ev=new T.Vector3(),m4=new T.Matrix4(),inst=new T.Matrix4();
 var sampleVis=function(h,v,d){var x=Math.floor((h-minH)*res),y=Math.floor((v-minV)*res);var best=-Infinity;
  for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++){var xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=W||yy>=Hh)continue;var D=depth[yy*W+xx];if(D>best)best=D;}
  return best>=d-tol;};
 var edgeCache=new Map();
 modelRoot.traverseVisible(function(o){
  if(!o.isMesh||!o.geometry||(o.userData&&o.userData.cadGlass)||used>budget)return;
  var eg=edgeCache.get(o.geometry);if(!eg){eg=new T.EdgesGeometry(o.geometry,25);edgeCache.set(o.geometry,eg);}
  var pos=eg.attributes.position,copies=o.isInstancedMesh?o.count:1;
  for(var k=0;k<copies;k++){
   if(o.isInstancedMesh){o.getMatrixAt(k,inst);m4.multiplyMatrices(o.matrixWorld,inst);}else m4.copy(o.matrixWorld);
   for(var j=0;j<pos.count;j+=2){
    ev.fromBufferAttribute(pos,j).applyMatrix4(m4);var A=[ev.x,ev.y,ev.z];ev.fromBufferAttribute(pos,j+1).applyMatrix4(m4);var B=[ev.x,ev.y,ev.z];
    var da=dot(A,n)-c,db=dot(B,n)-c;if(da<.01&&db<.01)continue;
    if(da<0||db<0){var t=da/(da-db),Q=[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t];if(da<0){A=Q;da=0;}else{B=Q;db=0;}}
    var ha=dot(A,right),va=dot(A,up),hb=dot(B,right),vb=dot(B,up),Lpx=Math.hypot(hb-ha,vb-va)*res;
    if(Lpx<.5)continue;var steps=Math.min(4000,Math.max(2,Math.ceil(Lpx)));used+=steps;
    var run=null;
    for(var q=0;q<=steps;q++){var tt=q/steps,h=ha+(hb-ha)*tt,v=va+(vb-va)*tt,d=da+(db-da)*tt,vis=sampleVis(h,v,d);
     if(vis){if(!run)run=[h,v];run.e=[h,v];}
     else if(run){if(Math.hypot(run.e[0]-run[0],run.e[1]-run[1])>1/res)out.push([[run[0],run[1]],run.e]);run=null;}}
    if(run&&Math.hypot(run.e[0]-run[0],run.e[1]-run[1])>1/res)out.push([[run[0],run[1]],run.e]);
   }
  }
 });
 edgeCache.forEach(function(g){g.dispose();});
 return out;
}
function cad3dChainSegments(segs){
 var key=function(p){return Math.round(p[0]*1e5)+','+Math.round(p[1]*1e5);},map=new Map(),used=new Uint8Array(segs.length),chains=[];
 segs.forEach(function(s,i){[0,1].forEach(function(e){var k=key(s[e]);if(!map.has(k))map.set(k,[]);map.get(k).push(i);});});
 for(var i=0;i<segs.length;i++){
  if(used[i])continue;used[i]=1;var chain=[segs[i][0],segs[i][1]];
  for(var dir=0;dir<2;dir++){
   for(var guard=0;guard<200000;guard++){
    var end=dir===0?chain[chain.length-1]:chain[0],list=map.get(key(end))||[],next=-1;
    for(var a=0;a<list.length;a++)if(!used[list[a]]){next=list[a];break;}
    if(next<0)break;used[next]=1;var s=segs[next],other=key(s[0])===key(end)?s[1]:s[0];
    if(dir===0)chain.push(other);else chain.unshift(other);
   }
  }
  var closed=chain.length>3&&key(chain[0])===key(chain[chain.length-1]);if(closed)chain.pop();
  // Quitar vértices alineados (las caras trianguladas parten los lados en tramos).
  var clean=[];for(var p=0;p<chain.length;p++){
   var A=chain[(p-1+chain.length)%chain.length],B=chain[p],C=chain[(p+1)%chain.length];
   if((!closed&&(p===0||p===chain.length-1)))
    {clean.push(B);continue;}
   var cr=(B[0]-A[0])*(C[1]-B[1])-(B[1]-A[1])*(C[0]-B[0]),la=Math.hypot(B[0]-A[0],B[1]-A[1]),lb=Math.hypot(C[0]-B[0],C[1]-B[1]);
   if(Math.abs(cr)>1e-7*Math.max(1e-9,la*lb)&&la>1e-6)clean.push(B);
  }
  if(clean.length>=2)chains.push({pts:clean,closed:closed&&clean.length>=3});
 }
 return chains;
}
function cad3dPolyArea(pts){var a=0;for(var i=0;i<pts.length;i++){var p=pts[i],q=pts[(i+1)%pts.length];a+=p[0]*q[1]-q[0]*p[1];}return a/2;}
function cad3dPointInPoly(pt,pts){var inside=false;for(var i=0,j=pts.length-1;i<pts.length;j=i++){var a=pts[i],b=pts[j];if(((a[1]>pt[1])!==(b[1]>pt[1]))&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
/* Corte vivo: cada corte enviado al 2D lleva su definición (eje, posición, sentido). Volver a enviar el mismo corte,
   o ACTUALIZARCORTES, lo regenera en su lugar en vez de duplicarlo. opts.section permite regenerar sin tocar el corte activo. */
function cad3dSectionKey(s){return String(s.axis)+':'+(Number(s.offset)||0).toFixed(3)+':'+(s.reverse?1:0);}
function cad3dSectionTo2D(opts){
 opts=opts||{};
 if(opts.section){
  var saved={axis:cad3dSection.axis,offset:cad3dSection.offset,reverse:cad3dSection.reverse};
  cad3dSection.axis=['x','y','z'].includes(opts.section.axis)?opts.section.axis:'x';cad3dSection.offset=Number(opts.section.offset)||0;cad3dSection.reverse=!!opts.section.reverse;
  try{return cad3dSectionTo2DNow(opts);}finally{cad3dSection.axis=saved.axis;cad3dSection.offset=saved.offset;cad3dSection.reverse=saved.reverse;}
 }
 return cad3dSectionTo2DNow(opts);
}
function cad3dSectionTo2DNow(opts){
 var bridge=window.BlacklineCAD3DBridge;
 if(!bridge||typeof bridge.addSection!=='function')return text('Puente con el 2D no disponible: recargá la página');
 if(!T||!modelRoot||!records.length)return text('No hay modelo 3D para cortar');
 var cut;try{cut=cad3dSectionCut();}catch(e){return text('No se pudo calcular el corte: '+(e.message||e));}
 var loops=[];
 cut.parts.forEach(function(part){
  var chains=cad3dChainSegments(part.segs),closed=chains.filter(function(c){return c.closed;});
  closed.forEach(function(c){c.area=Math.abs(cad3dPolyArea(c.pts));});
  closed.sort(function(a,b){return b.area-a.area;});
  closed.forEach(function(c,i){if(c.parent)return;c.holes=[];for(var j=i+1;j<closed.length;j++){var h=closed[j];if(!h.parent&&cad3dPointInPoly(h.pts[0],c.pts)){h.parent=c;c.holes.push(h.pts);}}});
  chains.forEach(function(c){loops.push({pts:c.pts,closed:c.closed,kind:part.glass?'glass':'cut',fill:!part.glass&&c.closed&&!c.parent,holes:c.holes||[],opening:part.opening});});
 });
 // Aberturas cortadas (puertas, ventanas): extensión de marco + hoja + vidrio, para acotar antepecho y altura.
 var openMap=new Map();
 loops.forEach(function(l){if(!l.opening)return;var b=openMap.get(l.opening)||{h0:Infinity,h1:-Infinity,z0:Infinity,z1:-Infinity};
  l.pts.forEach(function(q){b.h0=Math.min(b.h0,q[0]);b.h1=Math.max(b.h1,q[0]);b.z0=Math.min(b.z0,q[1]);b.z1=Math.max(b.z1,q[1]);});openMap.set(l.opening,b);});
 var openings=[...openMap.values()].filter(function(b){return b.z1-b.z0>.05;}).slice(0,200)
  .map(function(b){return {h0:b.h0,h1:b.h1,z0:Math.round(b.z0*100)/100,z1:Math.round(b.z1*100)/100};});

 if(!loops.length)return text('El plano de sección no corta ningún sólido visible: movelo o usá «Situar en el modelo»');
 // Vista más allá del corte (líneas finas, sin las ocultas).
 var beyond=[];try{if(cut.axis!=='z')beyond=cad3dChainSegments(cad3dSectionBeyond());}catch(e){beyond=[];}
 beyond.forEach(function(ch){loops.push({pts:ch.pts,closed:ch.closed,kind:'beyond',fill:false,holes:[]});});
 // Niveles: bordes horizontales del corte (pisos, losas, techos).
 var levelMap=new Map();
 if(cut.axis!=='z')loops.forEach(function(l){if(l.kind!=='cut'||!l.closed||l.opening)return;for(var i=0;i<l.pts.length;i++){var a=l.pts[i],b=l.pts[(i+1)%l.pts.length],len=Math.abs(b[0]-a[0]);
  if(Math.abs(b[1]-a[1])<1e-4&&len>=.05){var z=Math.round(a[1]*100)/100;levelMap.set(z,(levelMap.get(z)||0)+len);}}});
 var levels=[...levelMap].filter(function(e){return e[1]>=.1;}).map(function(e){return e[0];}).sort(function(a,b){return a-b;});
 levels=levels.filter(function(z,i){return i===0||z-levels[i-1]>.03;}).slice(0,16);
 // Los bordes de antepecho y dintel pertenecen a las aberturas: no son niveles del edificio.
 levels=levels.filter(function(z,i,all){return i===0||i===all.length-1||!openings.some(function(o){return Math.abs(z-o.z0)<.04||Math.abs(z-o.z1)<.04;});});
 var name=cut.axis==='x'?'CORTE X = ':cut.axis==='y'?'CORTE Y = ':'PLANTA DE CORTE Z = ';
 var title=name+cut.offset.toFixed(2).replace('.',',')+' m';
 loops.forEach(function(l){delete l.opening;});
 var meta={key:cad3dSectionKey(cad3dSection),axis:cad3dSection.axis,offset:Number(cad3dSection.offset)||0,reverse:!!cad3dSection.reverse};
 var res=bridge.addSection({title:title,axis:cut.axis,loops:loops,levels:levels,openings:cut.axis==='z'?[]:openings,toLayout:!!(opts&&opts.toLayout),section:meta});
 if(opts&&opts.quiet)return res;
 text((res&&res.replaced?'Corte actualizado en su lugar · ':'')+(res&&res.count?res.count+' objetos 2D · ':'')+title+' enviado al plano 2D (polilíneas editables, relleno y cotas de nivel)'+(cut.truncated?' · modelo muy grande: corte parcial':''));
 return res;
}
/* ACTUALIZARCORTES: regenera en el 2D todos los cortes que vinieron del 3D, con el modelo actual. */
function cad3dSectionsRefresh(auto){
 var bridge=window.BlacklineCAD3DBridge;
 var list=bridge&&typeof bridge.listSections==='function'?bridge.listSections():[];
 var sched=!!(bridge&&typeof bridge.hasLiveSchedule==='function'&&bridge.hasLiveSchedule());
 if(!list.length&&!sched){if(!auto)text('No hay cortes ni planillas del 3D en el 2D para actualizar');return 0;}
 if(!T||!modelRoot||!records.length){if(!auto)text('Abrí el modelo 3D para actualizar los cortes');return 0;}
 var n=0;list.forEach(function(s){var r=cad3dSectionTo2D({section:s,quiet:true});if(r&&r.count)n++;});
 var sOk=sched&&cad3dScheduleTo2D({quiet:true});
 text((list.length?n+' de '+list.length+' cortes':'')+(list.length&&sched?' y ':'')+(sched?(sOk?'planilla de aberturas':'planilla sin aberturas'):'')+' actualizados en el 2D'+(auto?' (automático)':''));
 cad3dSectionsStale=false;return n;
}
var cad3dSectionsStale=false,cad3dSectionsAutoTimer=0,cad3dSectionsAuto=false;
try{cad3dSectionsAuto=localStorage.getItem('blackline-cad3d-live-sections-v1')==='on';}catch(_e){}
function cad3dSectionsModelChanged(){
 var bridge=window.BlacklineCAD3DBridge;
 if(!bridge||typeof bridge.listSections!=='function'||!(bridge.listSections().length||(bridge.hasLiveSchedule&&bridge.hasLiveSchedule())))return;
 if(cad3dSectionsAuto){clearTimeout(cad3dSectionsAutoTimer);cad3dSectionsAutoTimer=setTimeout(function(){cad3dSectionsRefresh(true);},1200);return;}
 if(!cad3dSectionsStale){cad3dSectionsStale=true;text('El modelo cambió: cortes y planillas del 2D quedaron desactualizados · ACTUALIZARCORTES');}
}
/* Planilla de aberturas del modelo 3D (puertas y ventanas en muros y losas), enviada al 2D con alto y antepecho. */
function cad3dBimLevelValue(name,elevation){
 const level=String(name??'').trim();
 if(!level||level.length>80||/[\u0000-\u001f]/.test(level))throw Error('BIMLEVEL: invalid level name');
 if(elevation==null||String(elevation).trim()===''||!Number.isFinite(Number(elevation))||Math.abs(Number(elevation))>10000)throw Error('BIMLEVEL: invalid elevation (m)');
 return {name:level,elevation:Number(elevation)};
}
function cad3dAssignBimLevel(){
 const chosen=records.filter(r=>selected.includes(r.id)&&editableRecord(r));
 if(!chosen.length)return text('BIMLEVEL: select editable objects');
 const name=window.prompt('Building level name (e.g. Ground floor, Level 1)',chosen[0].bimLevel?.name||'Ground floor');if(name===null)return;
 const elevation=window.prompt('Level elevation in metres (metadata; objects will not move)',String(chosen[0].bimLevel?.elevation??chosen[0].z??0));if(elevation===null)return;
 try{const level=cad3dBimLevelValue(name,elevation);if(records.some(r=>!chosen.includes(r)&&r.bimLevel?.name===level.name&&r.bimLevel.elevation!==level.elevation))throw Error('BIMLEVEL: this name already has a different elevation');
 cad3dHistoryStart();for(const r of chosen)r.bimLevel={...level};cad3dHistoryCapture();renderProps();text('BIMLEVEL · '+chosen.length+' objects assigned to '+level.name+' · '+level.elevation+' m');
 }catch(e){text(e.message);}
}
/* BIM wall assembly metadata, based on the existing nominal mass calculator.
 * Layer thicknesses must equal the wall thickness. No automatic geometric splitting. */
/* Structural BIM tools use the existing editable BOX geometry, not a duplicate solid engine. */
function cad3dBimStructureSpec(kind,values){
 const defaults={Column:[.3,.3,3],Beam:[4,.25,.45],Footing:[1.2,1.2,.4]};
 if(!Object.prototype.hasOwnProperty.call(defaults,kind)||!Array.isArray(values)||values.length!==6||values.some(v=>typeof v!=='number'||!Number.isFinite(v)))throw Error('BIM structure: invalid parameters');
 const [w,d,h,x,y,z]=values;
 if([w,d,h].some(v=>v<.01||v>1000)||[x,y,z].some(v=>Math.abs(v)>10000))throw Error('BIM structure: dimensions or position out of range');
 return {type:'box',bimClass:kind,name:kind,w,d,h,x,y,z};
}
function cad3dCreateBimStructure(kind){
 const defaults={Column:[.3,.3,3],Beam:[4,.25,.45],Footing:[1.2,1.2,.4]};
 if(!Object.prototype.hasOwnProperty.call(defaults,kind))return;
 if(records.length>=1000)return text('BIM structure: model limit reached');
 if(!editableRecord({layerId:currentLayer}))return text('BIM structure: current layer is not editable');
 const input=window.prompt(kind+' — length X, width Y, height Z, center X, center Y, base Z (metres; separate with semicolons)',[...defaults[kind],0,0,0].join('; '));
 if(input===null)return;
 try{
  const values=input.split(';').map(v=>v.trim()===''?NaN:Number(v.trim().replace(',','.')));
  const spec=cad3dBimStructureSpec(kind,values);
  cad3dHistoryStart();const r=Object.assign(newRecord('box'),spec);records.push(r);selected=[r.id];selectedOpeningId=null;redraw();renderProps();cad3dHistoryCapture();text('BIM · '+kind+' created · edit dimensions in Properties');
 }catch(e){text(e.message);}
}
function cad3dBimWallLayers(input,thickness){
 if(!Number.isFinite(thickness)||thickness<=0||thickness>1000||!Array.isArray(input)||!input.length||input.length>16)throw Error('BIMWALL: invalid wall assembly');
 const layers=input.map(l=>{
  const material=String(l?.material??'').trim(),t=l?.thickness;
  if(!material||material.length>80||/[\u0000-\u001f]/.test(material)||typeof t!=='number'||!Number.isFinite(t)||t<.001||t>thickness)throw Error('BIMWALL: invalid material or layer thickness');
  return {material,thickness:t};
 });
 if(Math.abs(layers.reduce((sum,l)=>sum+l.thickness,0)-thickness)>1e-6)throw Error('BIMWALL: layers must total wall thickness');
 return layers;
}
function cad3dBimWallQuantities(r){
 if(r.type!=='wall')return null;
 const gross=r.w*r.h;
 if(!Number.isFinite(gross)||gross<=0||!Number.isFinite(r.d)||r.d<=0)return {status:'invalid wall dimensions',grossArea:null,netArea:null,netVolume:null,layers:[]};
 const mass=cad3dMassProperties(r);
 if(!Number.isFinite(mass.volume))return {status:'invalid opening or geometry',grossArea:gross,netArea:null,netVolume:null,layers:[]};
 const net=mass.volume/r.d;let layers=[];
 if(r.bimWallLayers){try{layers=cad3dBimWallLayers(r.bimWallLayers,r.d).map(l=>({...l,netVolume:net*l.thickness}));}catch(_){return {status:'layer thickness mismatch',grossArea:gross,netArea:net,netVolume:mass.volume,layers:[]};}}
 return {status:layers.length?'nominal assembly':'nominal wall',grossArea:gross,netArea:net,netVolume:mass.volume,layers};
}
/* Convert a geometrically exact rectangular vertical extrusion to a native BIM wall.
   Never flatten or replace an irregular solid with its bounding box. */
function cad3dPlanWallConversion(r){
 if(!r||!['box','profile2d','slab'].includes(r.type))return null;
 if(r.type==='slab'&&(r.pitch||r.openings?.length||r.slabPolyHoles?.length))return null;
 let w=r.w,d=r.d,h=r.h,x=r.x||0,y=r.y||0,rot=r.rot||0;
 if(r.type==='profile2d'){
  if(!r.profileClosed||!(r.extrudedHeight>0)||!Array.isArray(r.profilePoints))return null;
  let p=r.profilePoints.map(v=>v.slice());
  if(p.length===5&&Math.hypot(p[0][0]-p[4][0],p[0][1]-p[4][1])<1e-7)p.pop();
  if(p.length!==4||!p.every(v=>v.length===2&&v.every(Number.isFinite)))return null;
  let e=p.map((v,i)=>[p[(i+1)%4][0]-v[0],p[(i+1)%4][1]-v[1]]),l=e.map(v=>Math.hypot(...v));
  if(l.some(v=>v<.01)||Math.abs(l[0]-l[2])>1e-6||Math.abs(l[1]-l[3])>1e-6)return null;
  if(e.some((v,i)=>Math.abs(v[0]*e[(i+1)%4][0]+v[1]*e[(i+1)%4][1])>1e-7*l[i]*l[(i+1)%4]))return null;
  if(Math.hypot(e[0][0]+e[2][0],e[0][1]+e[2][1])>1e-6||Math.hypot(e[1][0]+e[3][0],e[1][1]+e[3][1])>1e-6)return null;
  let center=p.reduce((a,v)=>[a[0]+v[0]/4,a[1]+v[1]/4],[0,0]),ang=rot*Math.PI/180;
  x+=center[0]*Math.cos(ang)-center[1]*Math.sin(ang);y+=center[0]*Math.sin(ang)+center[1]*Math.cos(ang);
  w=l[0];d=l[1];h=r.extrudedHeight;rot+=Math.atan2(e[0][1],e[0][0])*180/Math.PI;
 }
 if(![w,d,h,x,y,rot,r.z||0].every(Number.isFinite)||Math.min(w,d,h)<.01)return null;
 if(d>w){[w,d]=[d,w];rot+=90;}
 return {type:'wall',w,d,h,x,y,z:r.z||0,rot,styleId:'',openings:[],name:'Wall',bimClass:undefined};
}
function cad3dConvertSelectionToWall(){
 const chosen=records.filter(r=>selected.includes(r.id)&&editableRecord(r));
 if(!chosen.length||chosen.length!==selected.length)return text('WALLFROM: seleccioná extrusiones editables');
 const plans=chosen.map(cad3dPlanWallConversion);
 if(plans.some(p=>!p))return text('WALLFROM: requiere prismas rectangulares verticales sin huecos; no se modifica un sólido irregular');
 cad3dHistoryStart();chosen.forEach((r,i)=>{
  Object.assign(r,plans[i]);for(const k of ['profilePoints','profileClosed','extrudedHeight','slabKind','pitch','slabPolyHoles','bimClass','ifcGuid','ifcNativeProps'])delete r[k];
 });
 selectedOpeningId=null;redraw();renderProps();text('WALLFROM · '+chosen.length+' muros BIM nativos · puertas y ventanas paramétricas habilitadas');
}
function cad3dEditBimWall(){
 const chosen=records.filter(r=>selected.includes(r.id)&&editableRecord(r)&&r.type==='wall');
 if(!chosen.length)return text('BIMWALL: select editable walls');
 if(chosen.some(r=>Math.abs(r.d-chosen[0].d)>1e-6))return text('BIMWALL: selected walls must share the same thickness');
 const initial=chosen[0].bimWallLayers||[{material:'Masonry',thickness:chosen[0].d}];
 const answer=window.prompt('Wall assembly, outside to inside. Material:thickness in metres; separate layers with semicolons. Empty clears assembly. Wall thickness: '+chosen[0].d+' m',initial.map(l=>l.material+':'+l.thickness).join('; '));
 if(answer===null)return;
 try{
  const parsed=answer.trim()?answer.split(';').map(x=>{const i=x.lastIndexOf(':');if(i<1||!x.slice(i+1).trim())throw Error('BIMWALL: use Material:thickness');return {material:x.slice(0,i),thickness:Number(x.slice(i+1))};}):null;
  const layers=parsed?cad3dBimWallLayers(parsed,chosen[0].d):null;
  cad3dHistoryStart();for(const r of chosen){if(layers)r.bimWallLayers=layers.map(l=>({...l}));else delete r.bimWallLayers;}
  cad3dHistoryCapture();renderProps();text('BIMWALL · '+chosen.length+' walls · '+(layers?layers.length+' material layers':'assembly cleared')+' · geometry unchanged');
 }catch(e){text(e.message);}
}
function cad3dBimQTO(){
 const walls=records.filter(r=>r.type==='wall'&&visibleRecord(r));
 if(!walls.length)return text('BIMQTO: no visible walls');
 const rows=[['Wall ID','Level','Status','Material','Thickness (m)','Gross wall area (m2)','Net wall area (m2)','Net volume (m3)','Layer volume (m3)']];
 for(const r of walls){const q=cad3dBimWallQuantities(r),base=[r.id,r.bimLevel?.name||'',q.status];
  rows.push([...base,'',r.d,q.grossArea,q.netArea,q.netVolume,'']);
  for(const l of q.layers)rows.push([...base,l.material,l.thickness,'','','',l.netVolume]);
 }
 download('CAD2D3D-wall-quantities.csv',cad3dReportCSV(rows),'text/csv;charset=utf-8');
 text('BIMQTO · '+walls.length+' walls · nominal quantities, openings deducted; no junction adjustments');
}
// Hosted wall opening reference: horizontal midpoint on the wall axis, at sill elevation.
// Plan-projected areas; vertical thickness is the stored slab extrusion.
function cad3dBimSlabQuantities(r){
 if(r.type!=='slab')return null;
 const invalid={status:'invalid slab dimensions or openings',grossArea:null,netArea:null,netVolume:null,layers:[]};
 if(![r.w,r.d,r.h].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(r.pitch??0)||Math.abs(r.pitch??0)>45)return invalid;
 const gross=r.w*r.d;
 if(!Number.isFinite(gross))return invalid;
 const mass=cad3dMassProperties(r);
 if(!Number.isFinite(mass.volume))return {...invalid,grossArea:gross};
 return {status:'slab projected area; vertical thickness',grossArea:gross,netArea:mass.volume/r.h,netVolume:mass.volume,layers:[]};
}
function cad3dBimOpeningPosition(r,o){
 if(r.type==='slab'){
  if(![r.x,r.y,r.z,r.rot??0,r.pitch??0,r.w,r.d,r.h,o.offset,o.offsetY,o.w,o.d].every(Number.isFinite)||
     Math.abs(r.pitch??0)>45||r.w<=0||r.d<=0||r.h<=0||o.w<=0||o.d<=0||
     Math.abs(o.offset)+o.w/2>r.w/2+1e-6||Math.abs(o.offsetY)+o.d/2>r.d/2+1e-6)return {x:null,y:null,z:null};
  const a=(r.rot??0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const x=r.x+c*o.offset-s*o.offsetY,y=r.y+s*o.offset+c*o.offsetY,z=r.z+Math.tan((r.pitch??0)*Math.PI/180)*o.offset;
  return [x,y,z].every(Number.isFinite)?{x,y,z}:{x:null,y:null,z:null};
 }
 if(r.type!=='wall'||![r.x,r.y,r.z,r.rot??0,r.w,r.h,o.offset,o.w,o.h,o.sill].every(Number.isFinite)||
    r.w<=0||r.h<=0||o.w<=0||o.h<=0||o.sill<0||Math.abs(o.offset)+o.w/2>r.w/2+1e-6||o.sill+o.h>r.h+1e-6)return {x:null,y:null,z:null};
 const a=(r.rot??0)*Math.PI/180;
 const x=r.x+Math.cos(a)*o.offset,y=r.y+Math.sin(a)*o.offset,z=r.z+o.sill;
 return [x,y,z].every(Number.isFinite)?{x,y,z}:{x:null,y:null,z:null};
}
// Polygon cuts use their true plan centroid, not the bounding-box midpoint.
function cad3dBimPolygonCut(r,p,index){
 const id='3D:'+r.id+':polygon-cut:'+index;
 const empty={id,x:null,y:null,z:null,width:null,depth:null,height:null,grossArea:null,netArea:null,netVolume:null,quantityStatus:'invalid polygon cut'};
 if(r.type!=='slab'||![r.x,r.y,r.z,r.rot??0,r.pitch??0,r.w,r.d,r.h].every(Number.isFinite)||
    r.w<=0||r.d<=0||r.h<=0||Math.abs(r.pitch??0)>45||!cad3dPolyValid(p,r))return empty;
 let cross=0,mx=0,my=0;
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],v=a[0]*b[1]-b[0]*a[1];cross+=v;mx+=(a[0]+b[0])*v;my+=(a[1]+b[1])*v;
 }
 const area=Math.abs(cross)/2,u=mx/(3*cross),v=my/(3*cross),a=(r.rot??0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const x=r.x+c*u-s*v,y=r.y+s*u+c*v,z=r.z+Math.tan((r.pitch??0)*Math.PI/180)*u;
 const bounds=cad3dSlabCutBounds(p);
 if(!bounds||![area,x,y,z].every(Number.isFinite))return empty;
 return {...empty,x,y,z,width:bounds.w,depth:bounds.d,height:r.h,cutArea:area,cutVolume:area*r.h,quantityStatus:'polygon cut; local bounds; centroid on underside'};
}
function cad3dBimInventory(format='csv'){
 const types={wall:'Wall',slab:'Slab',stair:'Stair',railing:'Railing',column:'Column',beam:'Beam',roof:'Roof',door:'Door',window:'Window',furniture:'Furniture'};
 const n=v=>Number.isFinite(v)?v:null, out=[];
 for(const r of records){
  const layer=layerForRecord(r),cls=r.type==='box'&&r.bimClass?r.bimClass:r.type==='slab'&&r.slabKind==='roof'?'Roof':r.type==='imported3d'&&r.ifcClass?r.ifcClass:types[r.type]||'Other';
  const id='3D:'+r.id, q=cad3dBimWallQuantities(r)||cad3dBimSlabQuantities(r), structural=r.type==='box'&&r.bimClass?cad3dMassProperties(r):null;
  out.push({grossArea:q?.grossArea??null,netArea:q?.netArea??null,netVolume:q?.netVolume??structural?.volume??null,quantityStatus:q?.status||(structural?.volume!=null?'rectangular solid':''),wallLayers:q?.layers||[],id,source2D:r.bimSource2D||'',host:'',class:cls,nativeType:r.type,name:String(r.name||r.type),layer:layer?.name||'',level:r.bimLevel?.name||'',levelElevation:n(r.bimLevel?.elevation),material:String(r.materialId||''),style:String(r.styleId||''),x:n(r.x),y:n(r.y),z:n(r.z),width:n(r.w),depth:n(r.d),height:n(r.h),sill:null,openingCount:(r.openings||[]).length+(r.slabPolyHoles||[]).length});
  for(const o of r.openings||[]){out.push({id:id+':opening:'+o.id,source2D:o.bimSource2D||'',host:id,class:o.kind==='door'?'Door':o.kind==='window'?'Window':'Opening',nativeType:o.kind||'opening',name:String(o.kind||'opening'),layer:layer?.name||'',level:r.bimLevel?.name||'',levelElevation:n(r.bimLevel?.elevation),material:'',style:String(o.styleId||''),...cad3dBimOpeningPosition(r,o),width:n(o.w),depth:r.type==='slab'?n(o.d):null,height:r.type==='slab'?n(r.h):n(o.h),sill:n(o.sill),openingCount:0});}
  if(r.type==='slab')for(const [i,p] of (r.slabPolyHoles||[]).entries()){
   const cut=cad3dBimPolygonCut(r,p,i);
   out.push({host:id,class:'Opening',nativeType:'polygon-cut',name:'Polygon cut '+(i+1),layer:layer?.name||'',level:r.bimLevel?.name||'',levelElevation:n(r.bimLevel?.elevation),material:'',style:'',sill:null,openingCount:0,...cut});
  }
 }
 if(!out.length)return text('BIM3D · No hay elementos en el modelo');
 const keys=['id','host','class','nativeType','name','layer','level','levelElevation','material','style','x','y','z','width','depth','height','sill','openingCount','grossArea','netArea','netVolume','quantityStatus','cutArea','cutVolume','source2D'];
 const content=format==='json'?JSON.stringify({schema:'blackline-bim-inventory-v1',unit:'m',source:'3D',note:'Native dimensions; walls have nominal net quantities excluding openings but not junctions. Hosted wall openings use wall-axis midpoint at sill elevation; rectangular slab openings use plan center on the underside. Slab areas are plan-projected; thickness is vertical. Polygon cuts are individually listed with plan-centroid coordinates, local bounding dimensions and removed area/volume in separate cut fields; IDs are positional within each host and not persistent across reordering. Not IFC.',elements:out},null,2):cad3dReportCSV([keys,...out.map(row=>keys.map(k=>row[k]??''))]);
 const blob=new Blob([content],{type:format==='json'?'application/json':'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='CAD2D3D-BIM-3D.'+format;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);text('BIM3D · '+out.length+' registros exportados; MASSPROP para volúmenes y superficies');
}

function cad3dScheduleTo2D(opts){
 opts=opts||{};
 var bridge=window.BlacklineCAD3DBridge;
 if(!bridge||typeof bridge.addSchedule!=='function')return text('Puente con el 2D no disponible: recargá la página');
 var items=[];
 records.forEach(function(r){(r.openings||[]).forEach(function(o){
  if(o.kind!=='door'&&o.kind!=='window')return;
  var st=archStyle(o.kind,o.styleId);
  items.push({t:o.kind==='door'?'P':'V',w:Number(o.w)||0,h:Number(o.h)||Number(o.d)||0,sill:o.kind==='window'?Number(o.sill)||0:0,desc:st&&st.name?st.name:(o.kind==='door'?'Puerta':'Ventana')});
 });});
 if(!items.length){if(!opts.quiet)text('El modelo no tiene puertas ni ventanas para la planilla');return null;}
 var res=bridge.addSchedule({items:items});
 if(opts.quiet)return res;
 text((res&&res.replaced?'Planilla actualizada en su lugar · ':'')+(res&&res.count?res.count:items.length)+' abertura(s) enviadas al plano 2D como planilla (cerrá el 3D para verla)');
 return res;
}
function cad3dSectionSetup(){
 var p=root.querySelector('.cad3dSectionPanel');if(!p)return;
 try{var v=JSON.parse(localStorage.getItem('blackline-cad3d-section-v1')||'null');
  if(v&&['x','y','z'].includes(v.axis)){cad3dSection={enabled:!!v.enabled,axis:v.axis,offset:Math.max(-500,Math.min(500,Number(v.offset)||0)),reverse:!!v.reverse,showPlane:v.showPlane!==false};}
 }catch(_e){}
 function update(){cad3dSectionApply();}
 p.querySelector('[data-section-enable]').addEventListener('change',function(){cad3dSection.enabled=this.checked;update();});
 p.querySelector('[data-section-axis]').addEventListener('change',function(){
  cad3dSection.axis=this.value;cad3dSection.offset=0;update();
 });
 p.querySelector('[data-section-offset]').addEventListener('input',function(){cad3dSection.offset=Number(this.value);update();});
 p.querySelector('[data-section-number]').addEventListener('change',function(){cad3dSection.offset=Math.max(-500,Math.min(500,Number(this.value)||0));update();});
 p.querySelector('[data-section-reverse]').addEventListener('click',function(){cad3dSection.reverse=!cad3dSection.reverse;update();});
 p.querySelector('[data-section-visible]').addEventListener('change',function(){cad3dSection.showPlane=this.checked;update();});
 p.querySelector('[data-section-to2d]').addEventListener('click',function(){cad3dSectionTo2D();});
 p.querySelector('[data-section-tolayout]').addEventListener('click',function(){cad3dSectionTo2D({toLayout:true});});
 p.querySelector('[data-section-refresh]').addEventListener('click',function(){cad3dSectionsRefresh(false);});
 var live=p.querySelector('[data-section-live]');live.checked=cad3dSectionsAuto;live.addEventListener('change',function(){cad3dSectionsAuto=this.checked;try{localStorage.setItem('blackline-cad3d-live-sections-v1',this.checked?'on':'off');}catch(_e){}if(this.checked)cad3dSectionsRefresh(true);});
 p.querySelector('[data-schedule-to2d]').addEventListener('click',function(){cad3dScheduleTo2D();});
 p.querySelector('[data-bim-inventory]').addEventListener('click',function(){cad3dBimInventory('csv');});
 p.querySelector('[data-section-center]').addEventListener('click',function(){
  var b=cad3dBounds();cad3dSection.offset=cad3dSection.axis==='x'?b.x:cad3dSection.axis==='y'?b.y:b.z;update();
 });
 update();
}

/* Keep imported GPU geometry when only position or another record changes. */
function cad3dImportMeshKey(r){return [r.w,r.d,r.h,r.materialColor||''].join('|');}
var cad3dHeavyViewport=false;
function redraw(){
 cad3dHistoryCapture();
 if(fallbackCanvas){cad3dPrunePhotoTextures([]);fallbackDraw();render3DGrips();cad3dRenderPlanWalls();return;}
 if(!modelRoot){cad3dPrunePhotoTextures([]);return;}
 var existing=new Map(),visible=records.filter(visibleRecord),triangles=0;
 modelRoot.children.slice().forEach(function(group){
  if(group.userData.importMeshSource)existing.set(group.userData.owner,group);
 });
 var reused=new Map();
 visible.forEach(function(r){
  if(r.type!=='imported3d')return;
  triangles+=(r.meshVertices?.length||0)/9;
  var g=existing.get(r.id);
  if(g&&g.userData.importMeshSource===r.meshVertices&&g.userData.importMeshKey===cad3dImportMeshKey(r)){
   modelRoot.remove(g);g.position.set(r.x||0,r.y||0,r.z||0);g.rotation.z=(r.rot||0)*Math.PI/180;reused.set(r.id,g);
  }
 });
 cad3dHeavyViewport=triangles>45000||visible.length>350;
 disposeMeshes(modelRoot);
 modelRoot.clear();visible.forEach(function(record){modelRoot.add(reused.get(record.id)||buildObject(record));});
 cad3dPrunePhotoTextures(visible);
 modelRoot.updateMatrixWorld(true);applyRenderStyle();highlight();applySunSettings();cad3dSectionApply();render3DGrips();cad3dRenderPlanWalls();
}
function highlight(){
 if(fallbackCanvas){fallbackDraw();return;}
 if(!modelRoot)return;
 modelRoot.children.forEach(function(g){
  var active=selected.includes(g.userData.owner);
  g.traverse(function(o){
   if(o.isMesh&&o.material.emissive)o.material.emissive.setHex(active&&(selectedOpeningId==null||o.userData.openingId===selectedOpeningId)?0x183848:0x000000);
   if(o.userData.cadProfileOutline){
    var wire=isCad3DWireframe(renderStyle);
    o.material.color.setHex(wire?0xffffff:active?0xffcb52:0x82c6df);o.material.toneMapped=!wire;
   }
   if(o.userData.cadProfileFace){o.material.colorWrite=!isCad3DWireframe(renderStyle);o.material.opacity=active?.18:.018;o.material.color.setHex(active?0xffce68:0x78c7e8);}
   if(o.userData.cadProfileHandles)o.visible=active;
  });
 });
}
function newRecord(type){
 var n=records.length;
 return {id:serial++,type:type,layerId:currentLayer,x:(n%4)*1.65-2.5,y:Math.floor(n/4)*2.6-1,z:0,
 rot:0,w:type==='wall'?4:2,d:type==='wall'?.22:2,h:type==='wall'?2.8:type==='slab'?.20:2,radius:1,pitch:0,slabKind:'floor',openings:[]};
}
function styleOptions(kind,id){
 return '<option value=""'+(!ARCH_STYLES[kind].some(function(st){return st.id===id;})?' selected':'')+'>Custom</option>'+
  ARCH_STYLES[kind].map(function(st){return '<option value="'+st.id+'"'+(st.id===id?' selected':'')+'>'+st.name+'</option>';}).join('');
}
function renderProps(){
 if(!root)return;var p=root.querySelector('.props');
 if(typeof render3DGrips==='function')render3DGrips();
 if(!selected.length){p.innerHTML='<p>Seleccioná un objeto para editar sus medidas en metros.</p><div class="detail">BIM Structure <button type="button" class="btn" data-bim-create="Column">Column</button> <button type="button" class="btn" data-bim-create="Beam">Beam</button> <button type="button" class="btn" data-bim-create="Footing">Footing</button></div>';return;}
 if(selected.length!==1){var pair=records.filter(r=>selected.includes(r.id));p.innerHTML='<p>'+selected.length+' objetos seleccionados.</p>'+(pair.length===2&&pair.some(r=>r.type==='slab')&&pair.some(r=>r.type==='profile2d')?'<button class="btn" data-slab-poly-cut>Perforar losa con polilínea</button>':'<p>SUBTRACT: losa primero, sólido cortante después. UNION / INTERSECT: dos BOX sin rotación.</p>');return;}
 var r=records.find(function(v){return v.id===selected[0];});if(!r){p.innerHTML='';return;}
 var focus=(r.openings||[]).find(function(o){return o.id===selectedOpeningId;});
 var html=focus?'<strong>'+escapeHtml(focus.kind.toUpperCase()+' #'+focus.id)+'</strong><button type="button" class="btn" data-back-wall="1">← Wall properties</button>':
 '<strong>'+escapeHtml(r.type.toUpperCase()+' #'+r.id)+'</strong>'+
  '<label>Layer <select data-object-layer>'+layerOptions(r.layerId||'0')+'</select></label>';
 if(!focus&&(['box','slab'].includes(r.type)||r.type==='profile2d'&&r.extrudedHeight>0))html+='<div class="detail"><button class="btn" type="button" data-convert-wall>Convert to Wall 3D</button></div>';
 if(!focus&&r.bimClass)html+='<div class="detail">BIM class: '+escapeHtml(r.bimClass)+'</div>';
 if(!focus)html+='<div class="detail">BIM level: '+escapeHtml(r.bimLevel?.name||'Unassigned')+' <button type="button" class="btn" data-bim-level>Assign level</button></div>';
 if(!focus&&r.type!=='profile2d'||!focus&&r.extrudedHeight>0)html+=cad3dBimPropsHTML(r);
 if(r.type==='wall'&&!focus){const q=cad3dBimWallQuantities(r);html+='<div class="detail">BIM wall · '+escapeHtml(q.status)+(Number.isFinite(q.netArea)?' · '+q.netArea.toFixed(2)+' m² net':'')+' <button type="button" class="btn" data-bim-wall>Wall assembly</button> <button type="button" class="btn" data-bim-qto>Quantities CSV</button></div>';}
 if(r.type==='slab'&&!focus)html+=cad3dSlabCutHTML(r);
 var host=['wall','slab','stair','railing'].includes(r.type);
 if(host&&!focus)html+='<label>Style <select data-object-style>'+styleOptions(r.type,r.styleId)+'</select></label>';
 if(!focus&&r.type==='profile2d')html+='<div class="detail">2D PROFILE: '+escapeHtml(r.name||'Profile')+
  ' · '+(r.profileClosed?'Closed':'Open')+' · '+(r.profilePoints||[]).length+' vertices'+
  (r.extrudedHeight?' · extruded '+r.extrudedHeight+' m':'')+'</div>';
 if(!focus&&r.type==='block3d')html+='<div class="detail">3D Block: '+escapeHtml(r.cutoutSpec?.name||r.detailSpec?.name||CAD3D_COMPONENTS[r.blockId]?.name||r.blockId)+'</div>';
 if(!focus&&r.type==='imported3d')html+='<div class="detail"><strong>Imported model:</strong> '+escapeHtml(r.name||'3D mesh')+
 ' · '+Math.floor((r.meshVertices||[]).length/9)+' triangles</div>'+
 '<label>Model color <input type="color" data-object-color value="'+(r.materialColor||'#b6bdc0')+'"></label>';
 // Height appears FIRST in Properties, where it is immediately visible for editing.
 var heightEditable=['wall','slab','box','block3d','imported3d','profile2d','cylinder','cone','stair','railing'].includes(r.type);
 var keys=focus?[]:(heightEditable?['h']:[]);
 if(!focus)keys.push('x','y','z');
 if(!focus&&r.type!=='boolean')keys.push('rot');
 if(!focus&&['box','wall','slab','block3d','imported3d','stair','railing'].includes(r.type)){if(r.type!=='stair'||!cad3dStairRadial(r))keys.push('w');keys.push('d');}
 if(!focus&&r.type==='slab')keys.push('pitch');
 if(!focus&&['sphere','cone','cylinder'].includes(r.type))keys.push('radius');
 var labels={x:'X (m)',y:'Y (m)',z:'Z (m)',rot:'Rotation (°)',w:['wall','stair','railing'].includes(r.type)?'Length (m)':'Width (m)',d:r.type==='wall'?'Thickness (m)':r.type==='stair'?'Ancho de escalera (m)':r.type==='railing'?'Diámetro pasamanos (m)':'Depth (m)',h:r.type==='slab'?'Slab thickness (m)':r.type==='stair'?'Desnivel total (m)':r.type==='railing'?'Altura de baranda (m)':r.type==='profile2d'?'Extrusion height (m)':'Height (m)',pitch:'Roof slope (°)',radius:'Radius (m)'};
 keys.forEach(function(k){
  var primary=k==='h';
  html+='<label'+(primary?' class="cad3dHeightProperty"':'')+'>'+labels[k]+
   '<input type="number" step="any"'+(primary?' min="'+(r.type==='profile2d'?0:.01)+'"':'')+
   ' data-key="'+k+'" value="'+escapeHtml(r[k]??0)+'"></label>';
 });
 if(!focus&&(r.type==='stair'||r.type==='railing')){
  var options=function(current,arr){return arr.map(function(v){
   return '<option value="'+v[0]+'"'+(current===v[0]?' selected':'')+'>'+v[1]+'</option>';
  }).join('');};
  html+='<div class="cad3dStairStats"><strong>ARQUITECTURA PARAMÉTRICA · BETA</strong>';
  if(r.type==='stair'){
   var stSpec=cad3dStairRadial(r)?cad3dRadialStairPlan(r):cad3dStairSpec(r),n=stSpec.n;
   html+='<p>'+n+' peldaños · huella '+stSpec.going.toFixed(3)+' m · contrahuella '+stSpec.rise.toFixed(3)+' m · 2C + H: '+(2*stSpec.rise+stSpec.going).toFixed(3)+' m</p>'+ 
    '<label>Forma <select data-arch-param="stairLayout">'+options(cad3dStairLayout(r),[['straight','Recta'],['landing','Recta con descanso'],['l','L con descanso'],['u','U con descanso'],['t','T bifurcada'],['spiral','Caracol'],['curved','Curva / semicircular']])+'</select></label>'+(cad3dStairLayout(r)==='u'?'<label>Profundidad descanso (m) <input data-arch-param="landingDepth" type="number" step=".05" value="'+Math.max(stSpec.width,finite(r.landingDepth,stSpec.width))+'"></label><label>Separación entre tramos (m) <input data-arch-param="stairGap" type="number" min="0" max="2" step=".05" value="'+clamp(finite(r.stairGap,.12),0,2)+'"></label>':'')+
    (cad3dStairRadial(r)?'<label>Radio interior (m) <input type="number" data-arch-param="innerRadius" min=".06" max="20" step=".05" value="'+stSpec.inner+'"></label><label>Giro (°) <input type="number" data-arch-param="turnAngle" min="30" max="720" step="15" value="'+Math.abs(stSpec.sweep*180/Math.PI).toFixed(1)+'"></label><label>Sentido <select data-arch-param="clockwise">'+options(r.clockwise?'yes':'no',[['no','Antihorario'],['yes','Horario']])+'</select></label><small>Peldaños radiales independientes; verificar estructura y altura libre.</small>':(cad3dStairLayout(r)==='landing'?'<label>Profundidad descanso (m) <input type="number" data-arch-param="landingDepth" step=".05" value="'+Math.max(stSpec.width,finite(r.landingDepth,stSpec.width))+'"></label>':'')+'<label>Construcción <select data-arch-param="stairBuild">'+options(cad3dStairConstruction(r),[['solid','Maciza'],['waist','Losa inclinada'],['open','Huellas abiertas con zancas']])+'</select></label>')+
    '<label>Espesor de huella (m) <input data-arch-param="treadThickness" type="number" min=".015" max=".30" step=".005" value="'+cad3dTreadThickness(r,stSpec).toFixed(3)+'"></label>'+
    '<label>Espesor vertical de losa (m) <input data-arch-param="waistThickness" type="number" min=".08" max=".40" step=".01" value="'+clamp(finite(r.waistThickness,.18),.08,.40)+'"></label>'+
    (!cad3dStairRadial(r)?'<label>Huella (m) <input type="number" data-arch-param="going" min=".05" max="2" step=".005" value="'+stSpec.going.toFixed(3)+'"></label>':'')+'<label>Contrahuella (m) <input type="number" data-arch-param="stepRise" min=".02" max="1" step=".005" value="'+stSpec.rise.toFixed(3)+'"></label>'+
    '<label>Peldaños <input data-arch-param="stepCount" type="number" min="3" max="48" step="1" value="'+n+'"></label>'+
    '<label>Barandas <select data-arch-param="rails">'+options(r.rails,[['none','Sin barandas'],['left','Izquierda'],['right','Derecha'],['both','Ambos lados']])+'</select></label>'+
    '<label>Altura del pasamanos (m) <input data-arch-param="railHeight" type="number" min=".6" max="1.35" step=".05" value="'+escapeHtml(r.railHeight??.95)+'"></label>';
  }else{
   html+='<label>Desnivel entre extremos (m) <input data-arch-param="railRise" type="number" min="-10" max="10" step=".05" value="'+escapeHtml(r.railRise??0)+'"></label>';
  }
  html+='<label>Material de baranda <select data-arch-param="railStyle">'+options(r.railStyle,[['metal','Metal'],['wood','Madera'],['glass','Vidrio'],['cable','Cables horizontales'],['picket','Barrotes verticales']])+'</select></label>'+
   '<label>Separación entre postes (m) <input data-arch-param="postSpacing" type="number" min=".35" max="3" step=".05" value="'+escapeHtml(r.postSpacing??1)+'"></label>'+
   cad3dRailPartsHTML(r)+
   '<button type="button" class="btn" data-save-arch-preset>Guardar como componente reutilizable</button>'+
   '<small>Prototipo visual. Comprobar la normativa local antes de construir.</small></div>';
 }
 if(host&&r.openings.length){
  html+='<div class="detail"><strong>PARAMETRIC OPENINGS</strong>';
  r.openings.filter(function(o){return !focus||o.id===focus.id;}).forEach(function(o,i){
   html+='<div class="detail"><button type="button" class="btn" data-select-opening-id="'+o.id+'">'+escapeHtml(o.kind.toUpperCase())+' '+(i+1)+' · Edit</button>';
   var fields=r.type==='wall'?[['offset','Offset X'],['w','Width'],['h','Height'],['sill','Sill']]:
    [['offset','Offset X'],['offsetY','Offset Y'],['w','Width'],['d','Depth']];
   fields.forEach(function(k){
    html+='<label>'+k[1]+'<input type="number" step="any" data-opening="'+o.id+'" data-attr="'+k[0]+'" value="'+escapeHtml(o[k[0]])+'"></label>';
   });
   {
    var available=o.kind==='opening'?ARCH_STYLES.opening.filter(function(st){return st.host===r.type;}):r.type==='wall'?ARCH_STYLES[o.kind]:[];
    if(available.length)html+='<label>'+(o.kind==='opening'?'Opening style':'Model')+' <select data-opening-style="'+o.id+'">'+available.map(function(st){return '<option value="'+st.id+'"'+(st.id===o.styleId?' selected':'')+'>'+escapeHtml(st.name)+'</option>';}).join('')+'</select></label>';
   }
   if(r.type==='wall'&&o.kind!=='opening'&&!/^bl-curved-(?:round|oval)-/.test(o.styleId||'')){
    var fallback={operation:'fixed',leaves:1,hinge:'left',swing:'in',openAngle:0,openPercent:0};
    var cfg=typeof cad3DOpeningConfig==='function'?cad3DOpeningConfig(o):fallback;
    var operations=o.kind==='door'?
     [['fixed','Fija / fixed'],['hinged','Batiente / hinged'],['sliding','Corrediza / sliding'],['folding','Plegadiza / folding'],['pivot','Pivotante / pivot'],['sectional','Seccional / garage']]:
     [['fixed','Fija / fixed'],['casement','Batiente / casement'],['sliding','Corrediza / sliding'],['awning','Basculante superior / awning'],
      ['hopper','Basculante inferior / hopper'],['tilt-turn','Oscilobatiente / tilt-turn']];
    function optValue(key,v){return String(cfg[key])===String(v)?' selected':'';}
    html+='<div class="detail"><strong>3D DYNAMIC OPENING</strong>'+
     '<label>Opening system <select data-opening-param="'+o.id+'" data-param="operation">'+
     operations.map(function(a){return '<option value="'+a[0]+'"'+optValue('operation',a[0])+'>'+a[1]+'</option>';}).join('')+'</select></label>'+
     '<label>Leaves <select data-opening-param="'+o.id+'" data-param="leaves">'+
     [1,2,3,4,5,6].map(function(n){return '<option value="'+n+'"'+optValue('leaves',n)+'>'+n+' leaf'+(n===1?'':'s')+'</option>';}).join('')+'</select></label>'+
     '<label>Hinge side <select data-opening-param="'+o.id+'" data-param="hinge">'+
     [['left','Left'],['right','Right']].map(function(a){return '<option value="'+a[0]+'"'+optValue('hinge',a[0])+'>'+a[1]+'</option>';}).join('')+'</select></label>'+
     '<label>Opening direction <select data-opening-param="'+o.id+'" data-param="swing">'+
     [['in','Inward'],['out','Outward']].map(function(a){return '<option value="'+a[0]+'"'+optValue('swing',a[0])+'>'+a[1]+'</option>';}).join('')+'</select></label>';
    var horizontal=cfg.operation==='sliding'||cfg.operation==='sectional';
    if(cfg.operation==='fixed')html+='<small>Fixed glazing · choose an operable system to open this sash.</small></div>';
    else{
     var prop=horizontal?'openPercent':'openAngle',max=horizontal?100:120;
     html+='<label>'+(horizontal?'Opening (%)':'Opening angle (°)')+
      '<input type="range" min="0" max="'+max+'" step="1" data-opening-param="'+o.id+'" data-param="'+prop+
      '" value="'+cfg[prop]+'"><output data-opening-value="'+o.id+'">'+cfg[prop]+(horizontal?'%':'°')+'</output></label>'+
      '<div class="detail"><button class="btn" type="button" data-opening-motion="'+o.id+'" data-motion="open">Open</button> '+
      '<button class="btn" type="button" data-opening-motion="'+o.id+'" data-motion="close">Close</button></div></div>';
    }
   }
   html+='<button class="btn" type="button" data-remove-opening="'+o.id+'">Remove opening</button></div>';
  });html+='</div>';
 }
 if(!focus)html+='<div class="detail"><button class="btn" type="button" data-focus-object="'+r.id+'">Zoom to object</button> '+
 '<button class="btn" type="button" data-duplicate-object="'+r.id+'">Duplicate</button> '+
 '<button class="btn" type="button" data-remove-object="'+r.id+'">Delete object</button></div>';
 if(!focus){const metrics=cad3dPropertyDetails(r,cad3dMassProperties(r));html+='<div class="detail"><strong>PROPIEDADES GEOMÉTRICAS</strong>'+metrics.map(([k,v])=>'<p>'+escapeHtml(k)+': '+escapeHtml(v)+'</p>').join('')+'</div>';}
 p.innerHTML=html;
}
function cad3dRailPartsHTML(r){
 var p=cad3dRailParts(r);
 function toggle(k,label){return '<label>'+label+' <select data-arch-param="'+k+'"><option value="yes"'+(p[k]?' selected':'')+'>Sí</option><option value="no"'+(!p[k]?' selected':'')+'>No</option></select></label>';}
 function num(k,label,min,max,step){return '<label>'+label+' <input type="number" data-arch-param="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+p[k]+'"></label>';}
 return '<strong>COMPONENTES DE BARANDA</strong>'+toggle('railTop','Pasamanos superior')+
 '<label>Sección del pasamanos <select data-arch-param="railTopShape"><option value="round"'+(p.railTopShape==='round'?' selected':'')+'>Redonda</option><option value="square"'+(p.railTopShape==='square'?' selected':'')+'>Cuadrada</option></select></label>'+
 num('railTopDiameter','Sección / diámetro superior (m)',.015,.20,.005)+toggle('railPosts','Postes')+num('railPostDiameter','Diámetro postes (m)',.012,.15,.005)+
 num('railTubeCount','Cantidad de caños horizontales',0,12,1)+num('railTubeDiameter','Diámetro caños (m)',.008,.12,.002)+
 num('railCableCount','Cantidad de tensores / cables',0,16,1)+num('railCableDiameter','Diámetro tensores (m)',.003,.04,.001)+
 toggle('railToe','Cubrepié / rodapié')+num('railToeHeight','Altura cubrepié (m)',.02,.30,.005)+num('railToeThickness','Espesor cubrepié (m)',.003,.08,.002);
}
function change(e){
 var input=e.target;
 if(input.matches('[data-bim-class],[data-bim-prop]')){
  var br=records.find(function(v){return selected.includes(v.id);});if(!br||!editableRecord(br))return;
  cad3dHistoryStart();var ok=cad3dSetBimField(br,input);cad3dHistoryCapture();renderProps();
  return text(ok?'Datos BIM actualizados · se exportan en IFC':'Valor BIM no válido');
 }
 if(!input.matches('input[data-key],input[data-opening],select[data-object-style],select[data-object-layer],select[data-opening-style],[data-opening-param],[data-arch-param],input[data-object-color],input[data-slab-cut]'))return;
 var r=records.find(function(v){return selected.includes(v.id);});if(!r||!editableRecord(r))return;
 if(input.matches('input[data-slab-cut]')){
  if(r.type!=='slab'||selected.length!==1)return;
  var v=input.value.trim()===''?NaN:Number(input.value),holes=cad3dSlabCutEditPlan(r,Number(input.dataset.slabCut),input.dataset.cutParam,v);
  if(!holes){renderProps();text('Corte inválido: debe quedar dentro de la losa y separado de otros vanos.');return;}
  cad3dHistoryStart();r.slabPolyHoles=holes;redraw();renderProps();text('Corte paramétrico actualizado · Ctrl+Z deshace');return;
 }
 if(input.matches('[data-arch-param]')){
  if(!['stair','railing'].includes(r.type))return;
  var key=input.dataset.archParam;
  if(Object.prototype.hasOwnProperty.call(cad3dRailParts(r),key)){
   if(['railTop','railPosts','railToe'].includes(key))r[key]=input.value==='yes';
   else if(key==='railTopShape')r[key]=input.value==='square'?'square':'round';
   else{if(input.value.trim()===''||!Number.isFinite(Number(input.value)))return;r[key]=Number(input.value);r[key]=cad3dRailParts(r)[key];}
  }else if(key==='railStyle'&&['metal','wood','glass','cable','picket'].includes(input.value))r.railStyle=input.value;
  else if(key==='rails'&&r.type==='stair'&&['none','left','right','both'].includes(input.value))r.rails=input.value;
  else if(key==='stairLayout'&&r.type==='stair'&&['straight','l','u','t','landing','spiral','curved'].includes(input.value)){r.stairLayout=input.value;if(input.value!=='straight')r.stepCount=Math.max(6,finite(r.stepCount,16));}
  else if(key==='innerRadius'&&r.type==='stair')r.innerRadius=clamp(finite(Number(input.value),.1),.06,20);
  else if(key==='turnAngle'&&r.type==='stair')r.turnAngle=clamp(finite(Number(input.value),360),30,720);
  else if(key==='clockwise'&&r.type==='stair')r.clockwise=input.value==='yes';
  else if(key==='landingDepth'&&r.type==='stair')r.landingDepth=clamp(finite(Number(input.value),r.d),Math.max(.30,r.d),Math.max(r.d,5));
  else if(key==='stairGap'&&r.type==='stair')r.stairGap=clamp(finite(Number(input.value),.12),0,2);
  else if(key==='stairBuild'&&r.type==='stair'&&['solid','waist','open'].includes(input.value))r.stairBuild=input.value;
  else if(key==='treadThickness'&&r.type==='stair')r.treadThickness=clamp(finite(Number(input.value),.05),.015,.30);
  else if(key==='waistThickness'&&r.type==='stair')r.waistThickness=clamp(finite(Number(input.value),.18),.08,.40);
  else if(key==='going'&&r.type==='stair'&&!cad3dStairRadial(r))r.w=clamp(finite(Number(input.value),.26),.05,2)*cad3dStairSpec(r).n;
  else if(key==='stepRise'&&r.type==='stair')r.h=clamp(finite(Number(input.value),.175),.02,1)*cad3dStairSpec(r).n;
  else if(key==='stepCount'&&r.type==='stair')r.stepCount=clamp(Math.round(finite(Number(input.value),16)),cad3dStairLayout(r)==='straight'?3:6,48);
  else if(key==='railHeight'&&r.type==='stair')r.railHeight=clamp(finite(Number(input.value),.95),.6,1.35);
  else if(key==='postSpacing')r.postSpacing=clamp(finite(Number(input.value),1),.35,3);
  else if(key==='railRise'&&r.type==='railing')r.railRise=clamp(finite(Number(input.value),0),-10,10);
  else return;
  // Retain the originating stair preset so changing dimensions does not change its finish.
 if(r.type!=='stair')r.styleId='';redraw();renderProps();text('Geometría paramétrica actualizada');return;
 }
 if(input.matches('[data-object-color]')){
  if(r.type!=='imported3d'||!/^#[0-9a-f]{6}$/i.test(input.value))return;
  r.materialColor=input.value;redraw();renderProps();text('Color del modelo actualizado');return;
 }
 if(input.matches('[data-opening-param]')){
  var op=(r.openings||[]).find(function(v){return v.id===Number(input.dataset.openingParam);});
  if(!op||!['door','window'].includes(op.kind))return;
  if(/^bl-curved-(?:round|oval)-/.test(op.styleId||'')){renderProps();text('Ventana curva de paño fijo');return;}
  var key=input.dataset.param,allowed=['operation','leaves','hinge','swing','openAngle','openPercent'];
  if(!allowed.includes(key))return;
  var v=(key==='leaves'||key==='openAngle'||key==='openPercent')?Number(input.value):input.value;
  if(key==='leaves')v=clamp(Math.round(v),1,6);
  if(key==='openAngle')v=clamp(v,0,120);
  if(key==='openPercent')v=clamp(v,0,100);
  if(key==='operation'){
   var permitted=op.kind==='door'?['fixed','hinged','sliding','folding','pivot','sectional']:
    ['fixed','casement','sliding','awning','hopper','tilt-turn'];
   if(!permitted.includes(v))return;
  }
  if(key==='hinge'&&!['left','right'].includes(v))return;
  if(key==='swing'&&!['in','out'].includes(v))return;
  op[key]=v;
  redraw();renderProps();text('Apertura 3D paramétrica actualizada');return;
 }
 if(input.matches('select[data-opening-style]')){
  var opening=(r.openings||[]).find(function(o){return o.id===Number(input.dataset.openingStyle);});
  var style=opening&&(ARCH_STYLES[opening.kind]||[]).find(function(st){return st.id===input.value;});
  if(!opening||!style)return;
  var candidate=Object.assign({},opening,{styleId:style.id,w:style.w});
  if(r.type==='wall'){candidate.h=style.h;candidate.sill=Math.min(style.sill,Math.max(0,r.h-style.h));}
  else {candidate.w=style.w;candidate.d=style.d;}
  if(!openingFitsCADHost(r,candidate,opening.id)){renderProps();text('El modelo elegido no entra en el muro o se superpone a otro vano');return;}
  if(opening.kind==='door'||opening.kind==='window')Object.assign(candidate,cad3DOpeningDefaults(opening.kind,style.id));
  cad3dHistoryStart();Object.assign(opening,candidate);selectedOpeningId=opening.id;redraw();renderProps();text('Modelo de carpintería actualizado');return;
 }
 if(input.matches('select[data-object-layer]')){
  if(layers.some(function(l){return l.id===input.value&&!l.frozen&&l.visible&&!l.locked;}))r.layerId=input.value;
  else{renderProps();return text('Capa de destino no editable');}
  if(!editableRecord(r))selected=[];
  redraw();renderProps();text('Capa del objeto actualizada');return;
 }
 if(input.matches('select[data-object-style]')){
  var st=ARCH_STYLES[r.type].find(function(s){return s.id===input.value;});
  if(st&&r.type==='wall'&&(r.openings||[]).some(o=>!openingFitsCADHost({...r,h:st.h,d:st.d},o,o.id))){renderProps();text('El estilo de muro no admite los vanos existentes');return;}
  r.styleId=st?.id||'';
  if(st){
   r.h=st.h;
   if(r.type==='wall')r.d=st.d;
   else if(['stair','railing'].includes(r.type)){
    r.w=st.w;r.d=st.d;
    if(r.type==='stair')Object.assign(r,{stepCount:st.stepCount,rails:st.rails,railStyle:st.railStyle,railHeight:st.railHeight,postSpacing:st.postSpacing||1,stairBuild:cad3dStairConstruction(st),stairLayout:cad3dStairLayout(st),innerRadius:st.innerRadius,turnAngle:st.turnAngle,clockwise:!!st.clockwise,landingDepth:st.landingDepth??st.d,stairGap:st.stairGap??.12,treadThickness:st.treadThickness??.05,waistThickness:st.waistThickness??.18});
    else Object.assign(r,{railStyle:st.railStyle,postSpacing:st.postSpacing,railRise:st.railRise});
    cad3dRailCopyParts(r,st);
   }else{r.pitch=st.pitch;r.slabKind=st.slabKind;}
  }
  redraw();renderProps();text('Estilo actualizado · geometría regenerada');return;
 }
 var val=Number(input.value);if(!Number.isFinite(val))return text('Valor inválido');
 if(input.dataset.opening){
  var o=(r.openings||[]).find(function(v){return v.id===Number(input.dataset.opening);});if(!o)return;
  var key=input.dataset.attr;
  if(key==='w'||key==='h'||key==='d')val=clamp(val,.05,1000);
  else if(key==='sill')val=clamp(val,0,1000);
  else val=clamp(val,-10000,10000);
  var proposal=Object.assign({},o,{[key]:val});
  if(o.kind==='window'&&/^bl-curved-round-/.test(o.styleId||'')&&['w','h'].includes(key))proposal.w=proposal.h=val;
  if(!openingFitsCADHost(r,proposal,o.id)){renderProps();text('La abertura no entra en el muro o se superpone a otra');return;}
  cad3dHistoryStart();Object.assign(o,proposal);
 }else{
  var name=input.dataset.key;
  if(['w','d','radius'].includes(name))val=clamp(val,.01,1000);
  if(name==='h'){
   val=clamp(val,r.type==='profile2d'?0:.01,1000);
   if(r.type==='profile2d'){
    if(val>0&&(!r.profileClosed||!Array.isArray(r.profilePoints)||r.profilePoints.length<3)){
     text('Solo podés dar altura a un perfil 2D cerrado');renderProps();return;
    }
    r.extrudedHeight=val;
   }
   if(r.type==='wall'&&Array.isArray(r.openings)&&r.openings.some(function(o){
    return (o.sill||0)+(o.h||0)>val+1e-6;
   })){
    text('Altura insuficiente: una puerta o ventana supera la nueva altura del muro');renderProps();return;
   }
   if((r.type==='wall'||r.type==='slab')&&r.styleId)r.styleId='';
  }
  else if(name==='rot')val=clamp(val,-3600,3600);
  else if(name==='pitch')val=clamp(val,-45,45);
  else val=clamp(val,-10000,10000);
  if(r.type==='wall'&&name==='w'&&(r.openings||[]).some(o=>!openingFitsCADHost({...r,w:val},o,o.id))){renderProps();text('Longitud insuficiente: conservar todos los vanos dentro del muro');return;}
  if(r.type==='slab'&&r.slabPolyHoles?.length&&['w','d'].includes(name)&&!cad3dSlabHolesValid(Object.assign({},r,{[name]:val}))){renderProps();text('La nueva medida dejaría un corte fuera de la losa.');return;}
  r[name]=val;
 }
 redraw();renderProps();text('Parámetros actualizados · geometría 3D regenerada');
}
/* CAD3D_EDIT_ENHANCEMENTS_V1: duplicate, locate and recolor imported geometry. */
function cad3dCloneObject(id){
 var source=records.find(function(r){return r.id===id&&editableRecord(r);});if(!source)return;
 var copy=cad3dCloneRecord(source);copy.id=serial++;delete copy.bimSource2D;copy.openings?.forEach(o=>delete o.bimSource2D);delete copy.ifcGuid;if(copy.ifcNativeProps)delete copy.ifcNativeProps.NativeId;copy.x=(source.x||0)+.65;copy.y=(source.y||0)+.65;
 // Ensure architectural openings receive unique object-local identifiers.
 if(copy.openings)copy.openings.forEach(function(o){o.id=serial++;});
 records.push(copy);selected=[copy.id];selectedOpeningId=null;
 redraw();renderProps();text('Objeto duplicado · podés moverlo y editarlo de forma independiente');
}
function cad3dFocusObject(id){
 var r=records.find(function(item){return item.id===id;});if(!r)return;
 if(!target){text('La cámara 3D todavía no está lista');return;}
 target.set(r.x||0,r.y||0,(r.z||0)+(r.h||1)*.5);
 orbit.dist=Math.max(2.5,Math.hypot(r.w||1,r.d||1,r.h||1)*2.8);
 if(viewMode==='walk')viewMode='perspective';
 applyViewCamera();text('Cámara centrada en '+(r.name||r.type));
}
function clickProps(e){
 if(e.target.closest('[data-slab-poly-cut]')){cad3dCutSlabPolyline();return;}
 var create=e.target.closest('[data-add-slab-cut]');if(create){
  var host=records.find(v=>selected.length===1&&v.id===selected[0]&&v.type==='slab'&&editableRecord(v)),box=create.closest('[data-slab-cut-create]');if(!host||!box)return;
  var field=k=>box.querySelector('[data-cut-new="'+k+'"]')?.value??'',num=k=>field(k).trim()===''?NaN:Number(field(k));
  var holes=cad3dSlabCutShapePlan(host,field('shape'),num('x'),num('y'),num('w'),num('d'),num('angle'));
  if(!holes){text('Corte inválido: revisá dimensiones, posición y separación de vanos.');return;}
  cad3dHistoryStart();host.slabPolyHoles=holes;redraw();renderProps();text('Perforación paramétrica pasante creada · Ctrl+Z deshace');return;
 }
 var cut=e.target.closest('[data-remove-slab-poly]');if(cut){var r=records.find(v=>selected.length===1&&v.id===selected[0]&&v.type==='slab'&&editableRecord(v));var i=Number(cut.dataset.removeSlabPoly);if(r&&r.slabPolyHoles&&Number.isInteger(i)&&i>=0&&i<r.slabPolyHoles.length){cad3dHistoryStart();r.slabPolyHoles.splice(i,1);redraw();renderProps();text('Corte eliminado · losa regenerada');}return;}
 if(e.target.closest('[data-save-arch-preset]')){
  var component=records.find(function(x){return selected.length===1&&selected[0]===x.id;});
  if(component&&['stair','railing'].includes(component.type))cad3dSaveStairPreset(component);
  return;
 }
 var duplicate=e.target.closest('[data-duplicate-object]');
 if(duplicate){cad3dCloneObject(Number(duplicate.dataset.duplicateObject));return;}
 var focusObject=e.target.closest('[data-focus-object]');
 if(focusObject){cad3dFocusObject(Number(focusObject.dataset.focusObject));return;}
 var motion=e.target.closest('[data-opening-motion]');
 if(motion){
  var host=records.find(function(r){return selected.length===1&&r.id===selected[0]&&editableRecord(r);});
  var op=(host?.openings||[]).find(function(o){return o.id===Number(motion.dataset.openingMotion);});
  if(!op)return;
  var cfg=cad3DOpeningConfig(op),horizontal=['sliding','sectional'].includes(cfg.operation);
  if(cfg.operation==='fixed')return text('Paño fijo: elegí batiente, corrediza o basculante para abrirlo');
  op[horizontal?'openPercent':'openAngle']=motion.dataset.motion==='close'?0:horizontal?100:90;
  redraw();renderProps();text('Carpintería '+(motion.dataset.motion==='close'?'cerrada':'abierta')+' en 3D');return;
 }
 var chosen=e.target.closest('[data-select-opening-id]');
 if(chosen){selectedOpeningId=Number(chosen.dataset.selectOpeningId);renderProps();highlight();return;}
 var bimCreate=e.target.closest('[data-bim-create]');if(bimCreate){cad3dCreateBimStructure(bimCreate.dataset.bimCreate);return;}
 if(e.target.closest('[data-bim-level]')){cad3dAssignBimLevel();return;}
 if(e.target.closest('[data-convert-wall]')){cad3dConvertSelectionToWall();return;}
 if(e.target.closest('[data-bim-wall]')){cad3dEditBimWall();return;}
 if(e.target.closest('[data-bim-qto]')){cad3dBimQTO();return;}
 if(e.target.closest('[data-back-wall]')){selectedOpeningId=null;renderProps();highlight();return;}
 var o=e.target.closest('[data-remove-opening]');if(o){
  var host=records.find(function(r){return selected.includes(r.id)&&(r.type==='wall'||r.type==='slab')&&editableRecord(r);});if(!host)return;
  cad3dHistoryStart();host.openings=host.openings.filter(function(x){return x.id!==Number(o.dataset.removeOpening);});selectedOpeningId=null;
  redraw();renderProps();text('Abertura desvinculada y vano cerrado');return;
 }
 var del=e.target.closest('[data-remove-object]');if(del){
  records=records.filter(function(r){return r.id!==Number(del.dataset.removeObject);});
  selected=[];selectedOpeningId=null;redraw();renderProps();text('Objeto eliminado');
 }
}
/* Exact axis-aligned box boolean prototype: partition at all six cutting planes.
   It is intentionally limited to two unrotated boxes, not a general CSG solver. */
/* Extrusion of native solid footprints. Free-form profile extrusion requires a dedicated profile engine. */
/* Native BOX face push/pull: dimension changes keep the opposite face stationary.
   The signed distance is measured along the clicked outward normal in metres. */
function cad3dPushPullBoxFace(rec,normal,distance){
 if(!rec||rec.type!=='box'||!Number.isFinite(distance)||!normal)return false;
 var axis=Math.abs(normal.x)>.9?'x':Math.abs(normal.y)>.9?'y':Math.abs(normal.z)>.9?'z':null;
 if(!axis)return false;
 var sign=Math.sign(normal[axis]);if(!sign)return false;
 var key=axis==='x'?'w':axis==='y'?'d':'h',newSize=rec[key]+distance;
 if(newSize<.01||newSize>1000)return false;
 if(axis==='z'){if(sign<0)rec.z-=distance;}
 else{
  var angle=(rec.rot||0)*Math.PI/180,shift=sign*distance*.5;
  rec.x+=shift*(axis==='x'?Math.cos(angle):-Math.sin(angle));
  rec.y+=shift*(axis==='x'?Math.sin(angle):Math.cos(angle));
 }
 rec[key]=newSize;return true;
}
function cad3dExtrudeFaceAt(e){
 if(!renderer||!modelRoot||!T)return text('Extrude Face requiere WebGL activo');
 var input=root.querySelector('.cad3dExtrudeHeight'),distance=Number(input&&input.value);
 if(!Number.isFinite(distance)||distance===0||Math.abs(distance)>1000)return text('Ingresá distancia distinta de 0 en Height (m), entre -1000 y 1000');
 var bounds=renderer.domElement.getBoundingClientRect();
 var cursor=new T.Vector2((e.clientX-bounds.left)/bounds.width*2-1,-(e.clientY-bounds.top)/bounds.height*2+1);
 raycaster.setFromCamera(cursor,camera);
 var meshes=[];
 modelRoot.traverse(function(o){if(o.isMesh&&o.userData.owner!=null)meshes.push(o);});
 var hits=raycaster.intersectObjects(meshes,false);
 for(var i=0;i<hits.length;i++){
  var hit=hits[i],rec=records.find(r=>r.id===hit.object.userData.owner);
  if(!rec||!editableRecord(rec))continue;
  if(rec.type!=='box'){text('Extrude Face: solamente caras de BOX; seleccioná otra cara');return;}
  if(!cad3dPushPullBoxFace(rec,hit.face&&hit.face.normal,distance)){
   text('No se puede extruir esa cara con esta distancia');return;
  }
  selected=[rec.id];selectedOpeningId=null;redraw();renderProps();
  text('Extrude Face aplicado · '+(distance>0?'+':'')+distance.toFixed(2)+' m');return;
 }
 text('Extrude Face: hacé clic sobre una cara de un BOX');
}
function cad3dExtrudeSelection(){
 if(selected.length!==1){text('Extrude: seleccioná un perfil cerrado, BOX o losa 3D');return false;}
 var rec=records.find(function(r){return r.id===selected[0]&&editableRecord(r);});
 if(!rec||!['box','slab','profile2d'].includes(rec.type)){text('Extrude: seleccioná un BOX, SLAB o perfil cerrado');return false;}
 var input=root.querySelector('.cad3dExtrudeHeight');
 var height=Number(input&&input.value);
 if(!Number.isFinite(height)||height<.01||height>1000){text('Ingresá una altura entre 0,01 y 1000 metros');return false;}
 if(rec.type==='profile2d'){
  if(!rec.profileClosed||!Array.isArray(rec.profilePoints)||rec.profilePoints.length<3){text('Extrude requiere un perfil cerrado con al menos 3 vértices');return false;}
  rec.extrudedHeight=height;rec.h=height;redraw();renderProps();text('Perfil extrudado · '+height.toFixed(2)+' m');return true;
 }
 if(rec.type==='slab'){
  if((rec.openings||[]).length||rec.slabPolyHoles?.length){text('La losa tiene aberturas: ajustá el espesor desde Propiedades');return false;}
  rec.type='box';rec.pitch=0;rec.styleId='';
 }
 rec.h=height;
 redraw();renderProps();text('Extrude aplicado · altura '+height.toFixed(2)+' m');
 return true;
}
/* Native slab subtraction: preserve architectural record instead of flattening to mesh.
   Through-cuts only; reject partial depth, edge cuts and unsupported cutters. */
function cad3dSlabSubtractPlan(slab,cutter){
 var p,h;
 if(cutter.type==='box'||cutter.type==='slab'){
  if(cutter.type==='slab'&&(cutter.pitch||cutter.openings?.length||cutter.slabPolyHoles?.length))return {error:'El sólido cortante debe ser un prisma sin huecos ni pendiente.'};
  p=cad3dSlabOuter(cutter);h=cutter.h;
 }else if(cutter.type==='cylinder'){
  p=Array.from({length:32},function(_,i){var a=2*Math.PI*i/32;return [cutter.radius*Math.cos(a),cutter.radius*Math.sin(a)];});h=cutter.h;
 }else if(cutter.type==='profile2d'&&cutter.profileClosed&&cutter.extrudedHeight>0){
  p=(cutter.profilePoints||[]).map(v=>v.slice());h=cutter.extrudedHeight;
 }else return {error:'SUBTRACT de losa admite BOX, CYLINDER y perfil cerrado extrudado.'};
 if(!Number.isFinite(h)||h<=0||!Number.isFinite(cutter.z)||!p.length)return {error:'Sólido cortante inválido.'};
 var a=(cutter.rot||0)*Math.PI/180,b=(slab.rot||0)*Math.PI/180,c=Math.cos(a),d=Math.sin(a),u=Math.cos(b),v=Math.sin(b);
 p=p.map(function(pt){var x=cutter.x+pt[0]*c-pt[1]*d-slab.x,y=cutter.y+pt[0]*d+pt[1]*c-slab.y;return [x*u+y*v,-x*v+y*u];});
 if(p.length>3&&Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1])<1e-7)p.pop();
 if((slab.slabPolyHoles||[]).length>=32)return {error:'Límite de 32 cortes poligonales por losa.'};
 var proposal=Object.assign({},slab,{slabPolyHoles:(slab.slabPolyHoles||[]).concat([p])});
 if(!cad3dSlabHolesValid(proposal))return {error:'El sólido debe quedar dentro de la losa, sin tocar su borde ni otros huecos.'};
 var slope=Math.tan((slab.pitch||0)*Math.PI/180),z=p.map(v=>slab.z+v[0]*slope);
 if(cutter.z>Math.min(...z)+1e-7||cutter.z+h<Math.max(...z)+slab.h-1e-7)return {error:'El sólido cortante debe atravesar todo el espesor de la losa. Ajustá Z y altura.'};
 return {holes:proposal.slabPolyHoles};
}
function cad3dSubtractSlab(slab,cutter){
 var result=cad3dSlabSubtractPlan(slab,cutter);
 if(result.error){text(result.error);return;}
 cad3dHistoryStart();slab.slabPolyHoles=result.holes;records=records.filter(r=>r.id!==cutter.id);
 selected=[slab.id];selectedOpeningId=null;redraw();renderProps();text('SUBTRACT · losa perforada, propiedades conservadas · Ctrl+Z deshace');
}

/* Local tessellated solid operations; native architectural records stay intact. */
function cad3dSolidKernel(){
 if(!T||!window.CAD3DSolidOps)throw Error('Motor de sólidos 3D no disponible');
 return window.CAD3DSolidOps;
}
function cad3dProfileSimple(p){
 if(!Array.isArray(p)||p.length<3||p.length>128||!p.every(v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite))||Math.abs(cad3dPolyArea(p))<1e-8)return false;
 for(var i=0;i<p.length;i++){
  if(Math.hypot(p[i][0]-p[(i+1)%p.length][0],p[i][1]-p[(i+1)%p.length][1])<1e-7)return false;
  for(var j=i+1;j<p.length;j++){if(j===i+1||i===0&&j===p.length-1)continue;if(cad3dPolyIntersect(p[i],p[(i+1)%p.length],p[j],p[(j+1)%p.length]))return false;}
 }return true;
}
function cad3dSolidTriangles(r){
 var g=null;
 if(r.type==='box')g=boxGeom(r.w,r.d,r.h);
 else if(r.type==='sphere'){g=new T.SphereGeometry(r.radius,20,12);g.translate(0,0,r.radius);}
 else if(['cylinder','cone'].includes(r.type)){g=new T.CylinderGeometry(r.type==='cone'?0:r.radius,r.radius,r.h,32);g.rotateX(Math.PI/2);g.translate(0,0,r.h/2);}
 else if(r.type==='profile2d'&&r.profileClosed&&r.extrudedHeight>0&&cad3dProfileSimple(r.profilePoints)){
  var p=r.profilePoints,shape=new T.Shape();shape.moveTo(p[0][0],p[0][1]);p.slice(1).forEach(v=>shape.lineTo(v[0],v[1]));shape.closePath();g=new T.ExtrudeGeometry(shape,{depth:r.extrudedHeight,steps:1,bevelEnabled:false});
 }else if(r.type==='boolean'&&Array.isArray(r.triangles)&&r.triangles.length){g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(r.triangles,3));}
 else throw Error('Sólidos compatibles: BOX, SPHERE, CYLINDER, CONE, perfil extrudado y malla resultante. Muros y losas conservan sus propias herramientas.');
 try{
  var m=new T.Matrix4().makeRotationZ((r.rot||0)*Math.PI/180);m.setPosition(r.x||0,r.y||0,r.z||0);
  var out=[],p=g.getAttribute('position'),idx=g.index,v=new T.Vector3(),n=idx?idx.count:p.count;
  if(n*3>120000||n%3)throw Error('Malla demasiado grande o inválida');
  for(var i=0;i<n;i++){v.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(m);out.push(v.x,v.y,v.z);}
  return out;
 }finally{g.dispose()}
}
function cad3dSolidBounds(t){
 var min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(var i=0;i<t.length;i++){var k=i%3;min[k]=Math.min(min[k],t[i]);max[k]=Math.max(max[k],t[i]);}
 return {min,max};
}
function cad3dMakeSolid(t,source,name){
 var v=Math.abs(cad3dSolidKernel().volume(t));
 if(!t.length||t.length%9||t.length>120000||!t.every(Number.isFinite)||v<1e-9)throw Error('El resultado no contiene volumen válido');
 var b=cad3dSolidBounds(t),x=(b.min[0]+b.max[0])/2,y=(b.min[1]+b.max[1])/2,z=b.min[2];
 return {type:'boolean',name,layerId:source.layerId||'0',x,y,z,rot:0,w:Math.max(.01,b.max[0]-b.min[0]),d:Math.max(.01,b.max[1]-b.min[1]),h:Math.max(.01,b.max[2]-z),triangles:t.map((v,i)=>v-[x,y,z][i%3])};
}
function cad3dCommitSolids(remove,results,message){
 cad3dHistoryStart();records=records.filter(r=>!remove.includes(r.id));
 results.forEach(r=>{r.id=serial++;records.push(r)});selected=results.map(r=>r.id);selectedOpeningId=null;setPlacement(null);redraw();renderProps();text(message+' · Ctrl+Z deshace');return true;
}
function cad3dRevolveSelection(){
 try{
  var kernel=cad3dSolidKernel(),r=records.find(v=>selected.length===1&&v.id===selected[0]&&editableRecord(v));
  if(!r||r.type!=='profile2d'||!r.profileClosed||r.extrudedHeight||!cad3dProfileSimple(r.profilePoints))throw Error('REVOLVE: seleccioná un perfil cerrado simple sin extruir (hasta 128 vértices). X local = radio, Y local = altura.');
  var p=r.profilePoints.map(v=>v.slice()),minX=Math.min(...p.map(v=>v[0])),minY=Math.min(...p.map(v=>v[1]));
  var axis=window.prompt('Eje de revolución: X local del perfil (m). Por defecto el borde izquierdo.',String(minX));if(axis===null)return false;if(!axis.trim()||!Number.isFinite(Number(axis))||Number(axis)>minX+1e-7||Math.abs(Number(axis))>1000)throw Error('El eje no debe atravesar el perfil');
  var raw=window.prompt('Ángulo de revolución (grados):','360');if(raw===null)return false;var ang=Number(raw);if(!(ang>0&&ang<=360))throw Error('Ángulo entre 0 y 360 grados');
  p=p.map(v=>[Math.max(0,v[0]-Number(axis)),v[1]-minY]);if(cad3dPolyArea(p)<0)p.reverse();
  var faces=T.ShapeUtils.triangulateShape(p.map(v=>new T.Vector2(v[0],v[1])),[]);
  var t=kernel.revolve(p,ang,faces),a=(r.rot||0)*Math.PI/180,co=Math.cos(a),si=Math.sin(a),x=r.x+Number(axis)*co-minY*si,y=r.y+Number(axis)*si+minY*co;
  for(var i=0;i<t.length;i+=3){var u=t[i],v=t[i+1];t[i]=x+u*co-v*si;t[i+1]=y+u*si+v*co;t[i+2]+=r.z||0;}
  return cad3dCommitSolids([r.id],[cad3dMakeSolid(t,r,'Revolve '+ang+'°')],'REVOLVE · sólido generado');
 }catch(e){text(e.message);return false}
}
function cad3dAdvancedProfileWorld(r){
 var a=(r.rot||0)*Math.PI/180,c=Math.cos(a),si=Math.sin(a);
 return r.profilePoints.map(p=>[(r.x||0)+p[0]*c-p[1]*si,(r.y||0)+p[0]*si+p[1]*c]);
}
function cad3dLoftSelection(){
 try{
  var k=cad3dSolidKernel(),rs=selected.map(id=>records.find(r=>r.id===id&&editableRecord(r)));
  if(rs.length<2||rs.length>32||rs.some(r=>!r||r.type!=='profile2d'||!r.profileClosed||r.extrudedHeight||!cad3dProfileSimple(r.profilePoints)))throw Error('LOFT: seleccioná 2 a 32 perfiles cerrados sin extruir (Shift + clic).');
  var zs=rs.map(r=>r.z||0);
  if(new Set(zs).size!==zs.length)zs=zs.map((z,i)=>i);
  var raw=window.prompt('LOFT: alturas en metros, separadas por punto y coma, en orden de selección:',zs.join('; '));
  if(raw===null)return false;
  var parts=raw.split(';').map(x=>x.trim().replace(',','.'));
  if(parts.length!==rs.length||parts.some(x=>!x||!Number.isFinite(Number(x))||Math.abs(Number(x))>1000))throw Error('Ingresá una altura válida por perfil.');
  var t=k.loft(rs.map((r,i)=>({p:cad3dAdvancedProfileWorld(r),z:Number(parts[i])})));
  return cad3dCommitSolids([], [cad3dMakeSolid(t,rs[0],'Loft')],'LOFT · sólido generado; perfiles originales conservados');
 }catch(e){text(e.message);return false}
}
function cad3dSweepSelection(){
 try{
  var k=cad3dSolidKernel(),rs=selected.map(id=>records.find(r=>r.id===id&&editableRecord(r)));
  if(rs.length!==2||rs.some(r=>!r||r.type!=='profile2d'||r.extrudedHeight))throw Error('SWEEP: seleccioná un perfil cerrado y una línea horizontal (Shift + clic).');
  var p=rs.find(r=>r.profileClosed),path=rs.find(r=>!r.profileClosed);
  if(!p||!path||!cad3dProfileSimple(p.profilePoints)||path.profilePoints.length!==2)throw Error('SWEEP inicial: perfil convexo cerrado y trayectoria recta.');
  var t=k.sweep(p.profilePoints,cad3dAdvancedProfileWorld(path).map(v=>[v[0],v[1],path.z||0]));
  return cad3dCommitSolids([], [cad3dMakeSolid(t,p,'Sweep')],'SWEEP · sólido generado; sección local perpendicular a la trayectoria');
 }catch(e){text(e.message);return false}
}
function cad3dMeshBoolean(kind,a,b,remove){
 try{
  var k=cad3dSolidKernel(),A=cad3dSolidTriangles(a),B=cad3dSolidTriangles(b),t=k.boolean(A,B,kind);
  var av=Math.abs(k.volume(A)),bv=Math.abs(k.volume(B)),v=Math.abs(k.volume(t)),tol=Math.max(1e-8,av*1e-5,bv*1e-5);
  if(kind==='subtract'&&(v>=av-tol||v<=tol))throw Error('La sustracción no deja un volumen nuevo válido; no se modificaron los objetos');
  if(kind==='intersect'&&v>Math.min(av,bv)+tol||kind==='union'&&(v<Math.max(av,bv)-tol||v>av+bv+tol))throw Error('Validación de volumen fallida; objetos conservados');
  return cad3dCommitSolids(remove,[cad3dMakeSolid(t,a,kind.toUpperCase())],kind.toUpperCase()+' · resultado de malla');
 }catch(e){text(e.message);return false}
}
function cad3dVoidSelection(){
 if(selected.length!==2)return text('VOIDEXTRUDE: seleccioná el sólido base y luego el perfil cerrado (Shift + clic)');
 var a=records.find(r=>r.id===selected[0]),p=records.find(r=>r.id===selected[1]);
 if(!a||!p||!editableRecord(a)||!editableRecord(p)||p.type!=='profile2d'||!p.profileClosed||!cad3dProfileSimple(p.profilePoints))return text('Seleccioná un sólido y un perfil cerrado editable');
 var h=Number(root.querySelector('.cad3dExtrudeHeight')?.value);
 if(!Number.isFinite(h)||Math.abs(h)<.01||Math.abs(h)>1000)return text('Ingresá una profundidad entre 0,01 y 1000 m (positiva o negativa)');
 var cutter=Object.assign({},p,{z:(p.z||0)+Math.min(0,h),h:Math.abs(h),extrudedHeight:Math.abs(h)});
 if(a.type==='slab'){cad3dSubtractSlab(a,cutter);return;}
 return cad3dMeshBoolean('subtract',a,cutter,[a.id,p.id]);
}
function cad3dEdgeSelection(mode,value){
 try{
  const kernel=cad3dSolidKernel(),chosen=records.filter(r=>selected.includes(r.id)&&editableRecord(r));
  if(!chosen.length||chosen.length!==selected.length||chosen.some(r=>r.type!=='box'||r.bimClass))throw Error('Seleccioná uno o varios BOX editables no estructurales. Esta versión modifica las 12 aristas.');
  const label=mode==='fillet'?'FILLETEDGE':'CHAMFEREDGE';
  const raw=value==null?window.prompt(label+' · '+(mode==='fillet'?'radio':'distancia')+' en metros (12 aristas):','0.05'):String(value);
  if(raw===null)return false;
  const t=Number(raw.replace(',','.'));if(!raw.trim()||!Number.isFinite(t))throw Error('Medida inválida');
  // Validate every result before committing the complete selection.
  const results=chosen.map(r=>{
   const mesh=kernel.boxEdges(r.w,r.d,r.h,t,mode),a=(r.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
   for(let i=0;i<mesh.length;i+=3){const x=mesh[i],y=mesh[i+1];mesh[i]=(r.x||0)+x*c-y*s;mesh[i+1]=(r.y||0)+x*s+y*c;mesh[i+2]+=r.z||0;}
   return cad3dMakeSolid(mesh,r,label+' '+t+' m');
  });
  return cad3dCommitSolids(chosen.map(r=>r.id),results,label+' · sólido cerrado generado');
 }catch(e){text(e.message);return false;}
}
function cad3dMoveXYZ(dx,dy,dz){
 const chosen=records.filter(r=>selected.includes(r.id)&&editableRecord(r));
 if(!chosen.length||chosen.length!==selected.length||![dx,dy,dz].every(v=>Number.isFinite(v)&&Math.abs(v)<=10000))return text('3DMOVE: seleccioná objetos editables e ingresá desplazamientos XYZ válidos');
 const positions=chosen.map(r=>[(r.x||0)+dx,(r.y||0)+dy,(r.z||0)+dz]);
 if(positions.some(p=>p.some(v=>!Number.isFinite(v)||Math.abs(v)>10000)))return text('3DMOVE: posición fuera de rango');
 cad3dHistoryStart();chosen.forEach((r,i)=>{[r.x,r.y,r.z]=positions[i];});
 redraw();renderProps();text('3DMOVE · desplazamiento XYZ aplicado · Ctrl+Z deshace');
 return true;
}
function cad3dMirrorSelection(axis,coordinate,copy){
 try{
  const chosen=records.filter(r=>selected.includes(r.id)&&editableRecord(r));
  if(!chosen.length||chosen.length!==selected.length||chosen.some(r=>!['box','sphere','cylinder','cone','profile2d','boolean'].includes(r.type)||r.bimClass))throw Error('MIRROR3D: seleccioná sólidos editables no BIM');
  const idx=['x','y','z'].indexOf(axis);if(idx<0||!Number.isFinite(coordinate)||Math.abs(coordinate)>10000)throw Error('Plano de simetría inválido');
  const results=chosen.map(r=>{
   const t=cad3dSolidTriangles(r);for(let i=idx;i<t.length;i+=3)t[i]=2*coordinate-t[i];
   // Reflection reverses handedness; reverse each triangle to retain outward normals.
   for(let i=0;i<t.length;i+=9)for(let k=0;k<3;k++)[t[i+3+k],t[i+6+k]]=[t[i+6+k],t[i+3+k]];
   return cad3dMakeSolid(t,r,'Mirror '+axis.toUpperCase());
  });
  return cad3dCommitSolids(copy?[]:chosen.map(r=>r.id),results,'MIRROR3D · sólido reflejado');
 }catch(e){text(e.message);return false;}
}
function cad3dShellSelection(){
 try{
  const k=cad3dSolidKernel(),r=records.find(v=>selected.length===1&&v.id===selected[0]&&editableRecord(v));
  if(!r||r.type!=='box')throw Error('SHELL: seleccioná una caja BOX editable. Esta versión vacía cajas por su cara superior.');
  const raw=window.prompt('SHELL · espesor uniforme de paredes y fondo (m):','0.15');if(raw===null)return false;
  const t=Number(raw.replace(',','.'));if(!raw.trim()||!Number.isFinite(t))throw Error('Espesor inválido');
  const mesh=k.boxShell(r.w,r.d,r.h,t),angle=(r.rot||0)*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
  for(let i=0;i<mesh.length;i+=3){const x=mesh[i],y=mesh[i+1];mesh[i]=r.x+x*co-y*si;mesh[i+1]=r.y+x*si+y*co;mesh[i+2]+=r.z||0;}
  return cad3dCommitSolids([r.id],[cad3dMakeSolid(mesh,r,'Shell '+t+' m')],'SHELL · caja vaciada con fondo sólido');
 }catch(e){text(e.message);return false}
}
function cad3dSliceSelection(){
 try{
  var k=cad3dSolidKernel(),r=records.find(v=>selected.length===1&&v.id===selected[0]&&editableRecord(v));
  if(!r)throw Error('SLICE: seleccioná un sólido editable');
  var t=cad3dSolidTriangles(r),b=cad3dSolidBounds(t),raw=window.prompt('Eje normal al plano de corte (X, Y o Z):','Z');if(raw===null)return false;
  var axis=['X','Y','Z'].indexOf(raw.trim().toUpperCase());if(axis<0)throw Error('Eje inválido');
  var q=window.prompt('Coordenada mundial del plano de corte (m):',String((b.min[axis]+b.max[axis])/2));if(q===null)return false;
  var cut=Number(q);if(!q.trim()||!Number.isFinite(cut)||cut<=b.min[axis]+1e-6||cut>=b.max[axis]-1e-6)throw Error('El plano debe atravesar el sólido');
  var pad=Math.max(1,...b.max.map((v,i)=>v-b.min[i])),lo=b.min.map(v=>v-pad),hi=b.max.map(v=>v+pad),lowEnd=hi.slice(),highStart=lo.slice();lowEnd[axis]=cut;highStart[axis]=cut;
  function cutter(l,h){return cad3dSolidTriangles({type:'box',x:(l[0]+h[0])/2,y:(l[1]+h[1])/2,z:l[2],w:h[0]-l[0],d:h[1]-l[1],h:h[2]-l[2],rot:0})}
  var one=k.boolean(t,cutter(lo,lowEnd),'intersect'),two=k.boolean(t,cutter(highStart,hi),'intersect'),vol=Math.abs(k.volume(t)),sum=Math.abs(k.volume(one))+Math.abs(k.volume(two));
  if(Math.abs(vol-sum)>Math.max(1e-7,vol*1e-4))throw Error('No se conserva el volumen; corte cancelado');
  return cad3dCommitSolids([r.id],[cad3dMakeSolid(one,r,'Slice A'),cad3dMakeSolid(two,r,'Slice B')],'SLICE · dos sólidos independientes');
 }catch(e){text(e.message);return false}
}

function booleanBox(kind){
 if(selected.length!==2){text('Booleanas: seleccioná el objeto base y después el sólido cortante con Shift + clic');return;}
 var a=records.find(function(r){return r.id===selected[0];}),b=records.find(function(r){return r.id===selected[1];});
 if(!a||!b||!editableRecord(a)||!editableRecord(b)){text('Seleccioná dos objetos editables.');return;}
 if(kind==='subtract'&&a.type==='slab'){cad3dSubtractSlab(a,b);return;}
 if(kind==='subtract'&&b.type==='slab'&&a.type!=='box'){text('Seleccioná primero la losa y después el sólido cortante.');return;}
 if(a.type!=='box'||b.type!=='box'||a.rot||b.rot){cad3dMeshBoolean(kind,a,b,[a.id,b.id]);return;}
 var bounds=function(r){return [r.x-r.w/2,r.x+r.w/2,r.y-r.d/2,r.y+r.d/2,r.z,r.z+r.h];};
 var A=bounds(a),B=bounds(b),sortUnique=function(v){return v.sort(function(a,b){return a-b;}).filter(function(x,i,s){return !i||Math.abs(x-s[i-1])>1e-9;});};
 var X=sortUnique([A[0],A[1],B[0],B[1]]),Y=sortUnique([A[2],A[3],B[2],B[3]]),Z=sortUnique([A[4],A[5],B[4],B[5]]),occupied={};
 var inside=function(b,x,y,z){return x>b[0]&&x<b[1]&&y>b[2]&&y<b[3]&&z>b[4]&&z<b[5];};
 var key=function(i,j,k){return i+','+j+','+k;};
 for(var i=0;i<X.length-1;i++)for(var j=0;j<Y.length-1;j++)for(var k=0;k<Z.length-1;k++){
  var x=(X[i]+X[i+1])/2,y=(Y[j]+Y[j+1])/2,z=(Z[k]+Z[k+1])/2;
  var ia=inside(A,x,y,z),ib=inside(B,x,y,z);
  if(kind==='union'?(ia||ib):kind==='subtract'?(ia&&!ib):(ia&&ib))occupied[key(i,j,k)]=true;
 }
 var triangles=[];
 var face=function(v0,v1,v2,v3){triangles.push.apply(triangles,v0.concat(v1,v2,v0,v2,v3));};
 for(i=0;i<X.length-1;i++)for(j=0;j<Y.length-1;j++)for(k=0;k<Z.length-1;k++){
  if(!occupied[key(i,j,k)])continue;
  var x0=X[i],x1=X[i+1],y0=Y[j],y1=Y[j+1],z0=Z[k],z1=Z[k+1];
  if(!occupied[key(i-1,j,k)])face([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]);
  if(!occupied[key(i+1,j,k)])face([x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]);
  if(!occupied[key(i,j-1,k)])face([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]);
  if(!occupied[key(i,j+1,k)])face([x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0]);
  if(!occupied[key(i,j,k-1)])face([x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[x1,y0,z0]);
  if(!occupied[key(i,j,k+1)])face([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]);
 }
 if(!triangles.length){text('Operación booleana sin volumen resultante');return;}
 records=records.filter(function(r){return r.id!==a.id&&r.id!==b.id;});
 var result={id:serial++,type:'boolean',layerId:a.layerId||'0',x:0,y:0,z:0,rot:0,triangles:triangles};
 records.push(result);selected=[result.id];redraw();renderProps();text('BOOLEAN '+kind.toUpperCase()+' · resultado 3D generado');
}

/* View-only sketch presentation: mesh geometry and parameters are never changed.
   PNG reflects WebGL's occlusion. Vector SVG is a projected edge drawing and
   may include obscured edges, intentionally disclosed in the toolbar status. */
const CAD3D_VISUAL_STYLES={
 wire2d:'2D Wireframe',wire3d:'3D Wireframe',hidden:'Hidden',
 shaded:'Shaded','shaded-edges':'Solid + Edges',realistic:'Realistic',
 monochrome:'Monochrome',xray:'X-Ray',sketch:'Croquis técnico',
 'sketch-pencil':'Croquis lápiz','sketch-ink':'Croquis tinta','sketch-marker':'Croquis marcador',
 'sketch-watercolor':'Croquis acuarela','sketch-mono':'Croquis monocromo','sketch-blueprint':'Croquis blueprint',
 'sketch-charcoal':'Carbón arquitectónico','sketch-sepia':'Plumilla sepia','sketch-bluewash':'Lavado azul','sketch-presentation':'Croquis presentación',
 'sketch-engraving':'Grabado lineal','sketch-urban':'Croquis urbano rápido','sketch-graphic':'Lámina gráfica roja y azul','sketch-comic':'Tinta de historieta',
 'sketch-sunlit':'Interior soleado','sketch-pencil-soft':'Lápiz suave','sketch-pencil-bold':'Grafito intenso','sketch-blue-engraving':'Grabado azul','sketch-red-ochre':'Rojo y ocre',
 'sketch-comic-teal':'Historieta turquesa','sketch-ink-light':'Tinta fina','sketch-concept':'Croquis conceptual','sketch-watercolor-warm':'Acuarela cálida','sketch-watercolor-cool':'Acuarela fría',
 'sketch-monochrome-contrast':'Grabado monocromo','sketch-technical-red':'Plano tinta roja','sketch-vintage-print':'Impresión vintage','sketch-sunset':'Atardecer ilustrado','sketch-white-model':'Maqueta blanca'
};
const CAD3D_SKETCH_PRESETS={
 sketch:{bg:0xf3f1e8,ground:0xe6e4da,fill:0xf7f4eb,edge:0x333b3c,alpha:.9},
 'sketch-pencil':{bg:0xf2f0e7,ground:0xe3e1da,fill:0xf2efe8,edge:0x64696b,alpha:.78},
 'sketch-ink':{bg:0xfaf9f3,ground:0xf0eee8,fill:0xfaf9f4,edge:0x202629,alpha:1},
 'sketch-marker':{bg:0xf0eee5,ground:0xe5e1d7,fill:0xd2d2cb,edge:0x4e6269,alpha:.76},
 'sketch-watercolor':{bg:0xf5f1e9,ground:0xe5e3de,fill:0xdadcd7,edge:0x667a7f,alpha:.66},
 'sketch-mono':{bg:0xf2f2f0,ground:0xe5e5e1,fill:0xe9e9e5,edge:0x424546,alpha:.88},
 'sketch-blueprint':{bg:0x344e66,ground:0x647f92,fill:0x8ca6b5,edge:0xe4f2fa,alpha:.92},
 'sketch-charcoal':{bg:0xe9e7df,ground:0xdad7cd,fill:0xcac9c3,edge:0x303235,alpha:.90},
 'sketch-sepia':{bg:0xf5ead3,ground:0xe7dac2,fill:0xf0e4cb,edge:0x70553d,alpha:.95},
 'sketch-bluewash':{bg:0xf0f5f6,ground:0xd9e5e8,fill:0xc2d7df,edge:0x455b70,alpha:.82},
 'sketch-presentation':{bg:0xfcfaf3,ground:0xe8e7de,fill:0xd7ddd5,edge:0x344953,alpha:.80},
 'sketch-engraving':{bg:0xfff8e5,ground:0xeee5cf,fill:0xf5e9d5,edge:0x233c57,alpha:.98,hatch:true,hatchColor:0x31455e,hatchDensity:1.7},
 'sketch-urban':{bg:0xfffdf8,ground:0xf5f0e7,fill:0xfaf7ef,edge:0x323838,alpha:.79,hatch:true,hatchColor:0x697075,hatchDensity:.75},
 'sketch-graphic':{bg:0xfff8e9,ground:0xf4e6cf,fill:0xf3c4aa,edge:0x1f4b78,alpha:.95,hatch:true,hatchColor:0x1a557f,hatchDensity:1},
 'sketch-comic':{bg:0xfff9ed,ground:0xe6e0d3,fill:0xbed5d3,edge:0x25323a,alpha:1,hatch:true,hatchColor:0x48565d,hatchDensity:1.25},
 'sketch-sunlit':{bg:0xfffbef,ground:0xece4d4,fill:0xe7e6db,edge:0x3d4b54,alpha:.78},
 'sketch-pencil-soft':{bg:0xf9f8f2,ground:0xeceae4,fill:0xf2f0e8,edge:0x969490,alpha:.58},
 'sketch-pencil-bold':{bg:0xf4f1e8,ground:0xe5e1d9,fill:0xe8e5db,edge:0x39383a,alpha:1,hatch:true,hatchColor:0x55545a,hatchDensity:.7},
 'sketch-blue-engraving':{bg:0xfff4da,ground:0xeee0be,fill:0xf6ecd1,edge:0x153d64,alpha:1,hatch:true,hatchColor:0x244a6f,hatchDensity:2.15},
 'sketch-red-ochre':{bg:0xfff7e4,ground:0xf2dfc7,fill:0xda7454,edge:0x392d35,alpha:.94,hatch:true,hatchColor:0x883b35,hatchDensity:.85},
 'sketch-comic-teal':{bg:0xf5edd9,ground:0xe5decb,fill:0x8fb7b7,edge:0x1f303c,alpha:1,hatch:true,hatchColor:0x213d49,hatchDensity:1.6},
 'sketch-ink-light':{bg:0xfffefa,ground:0xf4f1ed,fill:0xfaf9f3,edge:0x525b62,alpha:.62},
 'sketch-concept':{bg:0xfaf7f2,ground:0xe9e6e0,fill:0xe9ebe7,edge:0x4e6373,alpha:.82},
 'sketch-watercolor-warm':{bg:0xfff8e9,ground:0xe9dfc8,fill:0xe1cdb3,edge:0x856758,alpha:.62},
 'sketch-watercolor-cool':{bg:0xf4f9f5,ground:0xdce9e5,fill:0xb5cdcb,edge:0x46767c,alpha:.64},
 'sketch-monochrome-contrast':{bg:0xffffff,ground:0xddddda,fill:0xb2b2af,edge:0x1a1a1a,alpha:1,hatch:true,hatchColor:0x4e4e4e,hatchDensity:1.2},
 'sketch-technical-red':{bg:0xfffaf3,ground:0xf2eae3,fill:0xf4d4ce,edge:0x983d45,alpha:.92},
 'sketch-vintage-print':{bg:0xf1e7cc,ground:0xe7d8b9,fill:0xb8bdab,edge:0x353f36,alpha:.92,hatch:true,hatchColor:0x565c4f,hatchDensity:1.2},
 'sketch-sunset':{bg:0xfce9d0,ground:0xeacdad,fill:0xc5b0a5,edge:0x594a58,alpha:.78},
 'sketch-white-model':{bg:0xfcfcfc,ground:0xeeeeee,fill:0xf9f9f8,edge:0x7b838a,alpha:.7}
};
function isCad3DSketch(mode){return Object.prototype.hasOwnProperty.call(CAD3D_SKETCH_PRESETS,mode);}

function renderStyleControls(){
 if(!root)return;
 cad3dSyncCompactBars();
 root.querySelectorAll('[data-render-style]').forEach(function(button){
  button.setAttribute('aria-pressed',String(button.dataset.renderStyle===renderStyle));
 });
 var launcher=root.querySelector('.styleLaunch');
 if(launcher){launcher.innerHTML='<span class="styleColorCube" aria-hidden="true"></span><span>Visual Style</span>';
  launcher.title='Visual Style · '+(CAD3D_VISUAL_STYLES[renderStyle]||'Shaded');
  launcher.setAttribute('aria-label',launcher.title);
 }
 var sketchButton=root.querySelector('[data-action="sketch"]');
 if(sketchButton)sketchButton.classList.toggle('sketchActive',isCad3DSketch(renderStyle));
 root.querySelector('.view')?.classList.toggle('sketchView',isCad3DSketch(renderStyle));
 root.querySelector('.view')?.classList.toggle('wireframeView',isCad3DWireframe(renderStyle));
}
/* Lightweight, deterministic hatch strokes drawn on visible box faces.
   Presentation-only THREE.LineSegments. CAD model geometry and opening records remain untouched. */
function cad3DSketchHatch(mesh,preset){
 if(!preset?.hatch||!mesh.geometry?.isBufferGeometry)return;
 var base=mesh.userData.cadBaseColor;
 // Avoid a dense crosshatch on glass, mullions, handles and tiny mechanical details.
 if(![0xaab0b5,0xb5bdc3,0x89939a,0x9ea9b4,0x8fa9bc].includes(base))return;
 var g=mesh.geometry;
 if(!g.boundingBox)g.computeBoundingBox();
 var box=g.boundingBox,min=box.min,max=box.max;
 var dx=max.x-min.x,dy=max.y-min.y,dz=max.z-min.z;
 if(dx<.15||dz<.14||dy<.045)return;
 var spacing=.20/Math.max(.4,preset.hatchDensity||1);
 var pairs=[],limit=90,eps=.0025;
 function stroke(ax,ay,az,bx,by,bz){
  if(pairs.length/6>=limit)return;
  pairs.push(ax,ay,az,bx,by,bz);
 }
 // The two Y-facing elevations: diagonal segments clipped to the face rectangle.
 // Reuse identical strokes in local mesh coordinates for stable orbiting and export.
 var rise=.19,slope=.46;
 for(var side=0;side<2;side++){
  var yy=side?max.y+eps:min.y-eps;
  for(var x=min.x-dz/slope;x<max.x;x+=spacing){
   var xa=Math.max(min.x,x),xb=Math.min(max.x,x+dz/slope);
   if(xb<=xa)continue;
   var za=min.z+(xa-x)*slope,zb=min.z+(xb-x)*slope;
   if(zb<min.z||za>max.z)continue;
   stroke(xa,yy,Math.min(max.z,Math.max(min.z,za)),xb,yy,Math.min(max.z,Math.max(min.z,zb)));
  }
 }
 // A light secondary hatch on the short returns improves legibility of wall thickness.
 if(dy>.12&&dz>.4){
  for(var sideX=0;sideX<2;sideX++){
   var xx=sideX?max.x+eps:min.x-eps;
   for(var z=min.z+spacing;z<max.z&&pairs.length/6<limit;z+=spacing){
    stroke(xx,min.y-eps,z,xx,max.y+eps,Math.min(max.z,z+dy*.22));
   }
  }
 }
 if(!pairs.length)return;
 var linesGeom=new T.BufferGeometry();
 linesGeom.setAttribute('position',new T.Float32BufferAttribute(pairs,3));
 var lines=new T.LineSegments(linesGeom,new T.LineBasicMaterial({
  color:preset.hatchColor||preset.edge,transparent:true,opacity:.35,
  depthTest:true,depthWrite:false
 }));
 lines.userData.cadSketch=true;lines.renderOrder=6;
 mesh.add(lines);
}
function applyRenderStyle(){
 renderStyleControls();
 if(!T)return;
 var sketch=CAD3D_SKETCH_PRESETS[renderStyle]||null;
 var wire=isCad3DWireframe(renderStyle);
 if(gridHelper)gridHelper.visible=cad3dShowsGrid();
 if(axesHelper)axesHelper.visible=!sketch&&!wire&&renderStyle!=='hidden';
 if(underlayGroup)underlayGroup.children.forEach(function(line){cad3dStyleUnderlay(line.material);});
 apply3DEnvironment();
 if(!modelRoot)return;
 var plainLines=wire||renderStyle==='hidden';
 var withEdges=!!sketch||plainLines||['shaded-edges','monochrome'].includes(renderStyle);
 modelRoot.traverse(function(m){
  if(!m.isMesh||!m.material||!m.geometry||m.userData.cadProfileFace)return;
   if(m.userData.cadWallTexture){
    m.visible=!['wire2d','wire3d','hidden'].includes(renderStyle);
    m.castShadow=false;m.receiveShadow=sunSettings.enabled&&sunSettings.onFaces;
    return;
   }
  if(m.parent?.userData.importMeshSource){
   if(m.userData.importStyle===renderStyle)return;
   m.userData.importStyle=renderStyle;
  }
  if(m.userData.cadBaseColor===undefined)m.userData.cadBaseColor=m.material.color.getHex();
  m.children.filter(function(ch){return ch.userData?.cadSketch;}).forEach(function(ch){
   m.remove(ch);ch.geometry.dispose();ch.material.dispose();
  });
  var mat=m.material,base=m.userData.cadBaseColor;
  // Preserve immutable original material properties across all style transitions.
  // Transparent 2.5D people/trees must never turn into opaque rectangles.
  if(!m.userData.cadOriginalMaterial){
   m.userData.cadOriginalMaterial={
    transparent:!!mat.transparent,opacity:mat.opacity,depthWrite:mat.depthWrite,
    alphaTest:mat.alphaTest||0,roughness:mat.roughness,metalness:mat.metalness,
    isCutout:!!(m.userData.cadCutout||(mat.map&&mat.map.isCanvasTexture))
   };
  }
  var original=m.userData.cadOriginalMaterial;
  var cutout=original.isCutout,glass=!!m.userData.cadGlass;
  var color=sketch?sketch.fill:renderStyle==='monochrome'?0xe8e8e3:
   renderStyle==='realistic'?(base===0xaab0b5?0xb9b7af:base===0x8b725e?0xa07852:base):base;
  // Cutout imagery retains its intended colors even in sketch and monochrome modes.
  mat.color.setHex(cutout?base:color);
  mat.colorWrite=!plainLines;
  mat.depthTest=true;
  mat.transparent=glass||renderStyle==='xray'||(original.transparent&&!cutout);
  mat.opacity=renderStyle==='xray'?(cutout?.5:.23):glass?.28:original.opacity;
  mat.alphaTest=cutout?(original.alphaTest>0?original.alphaTest:.45):original.alphaTest;
  // Hidden-line mode uses an invisible depth prepass for proper edge occlusion.
  mat.depthWrite=plainLines?renderStyle==='hidden'&&!glass&&!cutout:
   !glass&&renderStyle!=='xray'&&(cutout||original.depthWrite);
  // Only the untextured generic CAD finish receives the legacy realistic-style preset.
  // Glass, textured materials and explicit physical finishes retain their authored values.
  var genericFinish=!glass&&!cutout&&!mat.map&&!mat.roughnessMap&&!mat.metalnessMap&&original.roughness===.8&&original.metalness===.04;
  if('roughness' in mat)mat.roughness=renderStyle==='realistic'&&genericFinish?.54:original.roughness;
  if('metalness' in mat)mat.metalness=renderStyle==='realistic'&&genericFinish?.10:original.metalness;
  m.castShadow=!glass&&!plainLines;
  m.receiveShadow=!glass&&sunSettings.enabled&&sunSettings.onFaces&&!plainLines;
  mat.needsUpdate=true;
  if(withEdges&&(!cutout||wire)){
   var edge=new T.EdgesGeometry(m.geometry,wire?1:22);
   var colorEdge=wire?0xffffff:sketch?sketch.edge:renderStyle==='shaded-edges'?0x394954:0x43535e;
   var line=new T.LineSegments(edge,new T.LineBasicMaterial({
    color:colorEdge,depthTest:!wire,depthWrite:false,toneMapped:!wire,
    transparent:!!sketch||renderStyle==='shaded-edges',opacity:sketch?sketch.alpha:renderStyle==='shaded-edges'?.68:1
   }));
   line.userData.cadSketch=true;line.renderOrder=5;m.add(line);
   if(sketch?.hatch)cad3DSketchHatch(m,sketch);
   // Mark geometric vertices in plan view.
   // These points are presentation-only, never editable drawing records.
   if(renderStyle==='wire2d'){
    var positions=edge.getAttribute('position'),coords=[],seen=new Set();
    for(var vi=0;vi<positions.count&&seen.size<1200;vi++){
     var vx=positions.getX(vi),vy=positions.getY(vi),vz=positions.getZ(vi);
     var k=Math.round(vx*10000)+','+Math.round(vy*10000)+','+Math.round(vz*10000);
     if(seen.has(k))continue;
     seen.add(k);coords.push(vx,vy,vz);
    }
    if(coords.length){
     var dots=new T.BufferGeometry();
     dots.setAttribute('position',new T.Float32BufferAttribute(coords,3));
     var points=new T.Points(dots,new T.PointsMaterial({
      color:0xffffff,size:3.2,sizeAttenuation:false,depthTest:false,depthWrite:false,toneMapped:false
     }));
     points.userData.cadSketch=true;points.renderOrder=6;m.add(points);
    }
   }
  }
 });
}
function setVisualStyle(mode){
 if(!Object.prototype.hasOwnProperty.call(CAD3D_VISUAL_STYLES,mode))return false;
 renderStyle=mode;
 if(isCad3DSketch(mode)){sunSettings.enabled=true;sunSettings.onGround=true;sunSettings.onFaces=true;}
 if(renderer){applyRenderStyle();highlight();}
 else renderStyleControls();
 if(isCad3DSketch(mode))applySunSettings();
 if(mode==='wire2d')setViewPreset('top');
 else cad3dRenderPlanWalls();
 if(renderer)renderer.shadowMap.needsUpdate=true;
 apply3DEnvironment();
 text(mode==='wire2d'?'2D Wireframe · Planta ortogonal · líneas blancas sobre negro':
  'Visual Style: '+CAD3D_VISUAL_STYLES[mode]+' · geometría conservada');
 return true;
}
function setSketchStyle(mode){
 setVisualStyle(isCad3DSketch(mode)?mode:'shaded-edges');
}

function saveViewSettings(){
 var menu=root.querySelector('.viewSavePanel');
 var size=menu.querySelector('[data-save-size]').value;
 var dpi=Number(menu.querySelector('[data-save-dpi]').value)||300;
 var dims={hd:[1920,1080],'2k':[2560,1440],'4k':[3840,2160],
  a4:[297,210],a3:[420,297],a2:[594,420]};
 var w,h;
 if(size==='viewport'){
  var source=renderer?.domElement||fallbackCanvas;
  w=source?.width||1280;h=source?.height||720;
 }else if(['a4','a3','a2'].includes(size)){
  w=Math.round(dims[size][0]*dpi/25.4);
  h=Math.round(dims[size][1]*dpi/25.4);
 }else if(dims[size]){w=dims[size][0];h=dims[size][1];}
 else{w=Number(menu.querySelector('[data-save-width]').value);h=Number(menu.querySelector('[data-save-height]').value);}
 return {size:size,dpi:dpi,w:Math.round(w),h:Math.round(h),
  format:menu.querySelector('[data-save-format]').value};
}
function updateSaveViewSettings(){
 var menu=root.querySelector('.viewSavePanel'),settings=saveViewSettings();
 if(settings.size!=='custom'&&Number.isFinite(settings.w)&&Number.isFinite(settings.h)){
  menu.querySelector('[data-save-width]').value=settings.w;
  menu.querySelector('[data-save-height]').value=settings.h;
 }
 var pixels=settings.w*settings.h,valid=Number.isInteger(settings.w)&&Number.isInteger(settings.h)&&
  settings.w>=128&&settings.h>=128&&settings.w<=8192&&settings.h<=8192&&pixels<=24000000;
 menu.querySelector('.saveViewInfo').textContent=valid?
  settings.w+' × '+settings.h+' px · '+(pixels/1000000).toFixed(2)+' MP · '+settings.dpi+' DPI':
  'Resolución inválida: máximo 8192 px por lado y 24 megapíxeles';
 menu.querySelector('[data-save-go]').disabled=!valid;
}
function cad3dPDFfromJPEG(jpegDataUrl,w,h,dpi){
 var binary=atob(jpegDataUrl.split(',')[1]);
 var jpg=new Uint8Array(binary.length);for(var k=0;k<binary.length;k++)jpg[k]=binary.charCodeAt(k);
 var enc=new TextEncoder(),chunks=[],offset=0,xref=[0];
 function append(value){var bytes=typeof value==='string'?enc.encode(value):value;chunks.push(bytes);offset+=bytes.length;}
 function object(n,header,stream){
  xref[n]=offset;append(n+' 0 obj\n'+header);
  if(stream){append('\nstream\n');append(stream);append('\nendstream');}
  append('\nendobj\n');
 }
 var pw=(w*72/dpi).toFixed(3),ph=(h*72/dpi).toFixed(3);
 append('%PDF-1.4\n');
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+
  '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
 object(4,'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+
  ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>',jpg);
 var cmds=enc.encode('q\n'+pw+' 0 0 '+ph+' 0 0 cm\n/Im0 Do\nQ\n');
 object(5,'<< /Length '+cmds.length+' >>',cmds);
 var xrefAt=offset;append('xref\n0 6\n0000000000 65535 f \n');
 for(var n=1;n<=5;n++)append(String(xref[n]).padStart(10,'0')+' 00000 n \n');
 append('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xrefAt+'\n%%EOF');
 return new Blob(chunks,{type:'application/pdf'});
}
async function saveCAD3DView(){
 var o=saveViewSettings(),pixels=o.w*o.h;
 if(!Number.isInteger(o.w)||!Number.isInteger(o.h)||o.w<128||o.h<128||o.w>8192||o.h>8192||pixels>24000000){
  text('Elegí un tamaño entre 128 y 8192 píxeles por lado (máximo 24 MP)');return;
 }
 if(!renderer&&!fallbackCanvas)return text('El visor 3D aún no está disponible');
 var view=root.querySelector('.view'),filename='blackline-cad3d-'+(activeView||'vista')+'-'+o.w+'x'+o.h;
 var out=document.createElement('canvas');out.width=o.w;out.height=o.h;
 var ctx=out.getContext('2d');if(!ctx)return text('No se pudo preparar la exportación');
 var source=renderer?.domElement||fallbackCanvas;
 var oldW=source.width,oldH=source.height,oldPixelRatio=renderer?.getPixelRatio();
 var oldAspect=camera?.aspect,oldLeft=camera?.left,oldRight=camera?.right,oldTop=camera?.top,oldBottom=camera?.bottom;
 try{
  if(renderer){
   // Temporarily render at requested pixel size, restore in finally.
   var max=renderer.capabilities.maxTextureSize;
   if(o.w>max||o.h>max)throw Error('La GPU admite como máximo '+max+' px por lado');
   renderer.setPixelRatio(1);renderer.setSize(o.w,o.h,false);
   if(camera.isPerspectiveCamera)camera.aspect=o.w/o.h;
   else if(camera.isOrthographicCamera){
    var centerX=(oldLeft+oldRight)/2,halfHeight=(oldTop-oldBottom)/2;
    var halfWidth=halfHeight*o.w/o.h;
    camera.left=centerX-halfWidth;camera.right=centerX+halfWidth;
   }
   camera.updateProjectionMatrix();renderer.render(scene,camera);
   ctx.drawImage(renderer.domElement,0,0,o.w,o.h);
  }else{
   // Compatibility renderer is raster; upscaling cannot add detail.
   fallbackDraw();ctx.drawImage(fallbackCanvas,0,0,o.w,o.h);
  }
  if(o.format==='pdf'){
   var pdf=cad3dPDFfromJPEG(out.toDataURL('image/jpeg',.93),o.w,o.h,o.dpi);
   var pdfUrl=URL.createObjectURL(pdf),pdfLink=document.createElement('a');
   pdfLink.href=pdfUrl;pdfLink.download=filename+'.pdf';
   document.body.appendChild(pdfLink);pdfLink.click();pdfLink.remove();
   setTimeout(function(){URL.revokeObjectURL(pdfUrl);},1200);
  }else{
   var type=o.format==='jpg'?'image/jpeg':'image/png';
   var url=out.toDataURL(type,.94),a=document.createElement('a');
   if(url==='data:,')throw Error('No se pudo generar la imagen');
   a.href=url;a.download=filename+'.'+o.format;document.body.appendChild(a);a.click();a.remove();
  }
  text('Vista exportada '+o.w+' × '+o.h+' px · '+o.format.toUpperCase()+
   (renderer?'':' · Vista de compatibilidad ampliada'));
  root.querySelector('.viewSavePanel').hidden=true;
 }catch(err){text('No se pudo guardar la vista: '+(err.message||err));}
 finally{
  if(renderer){
   renderer.setPixelRatio(oldPixelRatio);renderer.setSize(view.clientWidth,view.clientHeight,false);
   camera.aspect=oldAspect;
   if(camera.isOrthographicCamera){camera.left=oldLeft;camera.right=oldRight;camera.top=oldTop;camera.bottom=oldBottom;}
   camera.updateProjectionMatrix();renderer.render(scene,camera);
  }
 }
}
function exportViewPNG(){
 var canvas=renderer?.domElement||fallbackCanvas;
 if(!canvas)return text('Primero abrí el visor 3D');
 try{
  if(renderer)renderer.render(scene,camera);
  else fallbackDraw();
  var url=canvas.toDataURL('image/png');
  if(!url||url==='data:,')throw Error('El navegador no pudo capturar el visor');
  var a=document.createElement('a');a.href=url;a.download='blackline-cad3d-'+(root.querySelector('.cad3dViewSelect')?.value||'vista')+(isCad3DSketch(renderStyle)?'-croquis':'')+'.png';
  document.body.appendChild(a);a.click();a.remove();
  text('Vista '+(isCad3DSketch(renderStyle)?'tipo croquis ':'')+'exportada a PNG');
 }catch(e){text('No se pudo exportar PNG: '+(e.message||e));}
}
function exportSketchSVG(){
 if(!T)return text('El motor de geometría 3D todavía no está disponible');
 if(!records.length&&!underlay?.segments?.length)return text('No hay geometría para crear el croquis');
 var rect=(renderer?.domElement||fallbackCanvas).getBoundingClientRect();
 var w=Math.max(300,Math.round(rect.width)),h=Math.max(220,Math.round(rect.height));
 var fallbackProject=fallbackCanvas&&fallbackProjector();
 camera?.updateMatrixWorld();
 var lines=[],limit=28000;
 var proj=function(p){
  if(fallbackProject){
   var q=fallbackProject(p.x,p.y,p.z);
   return {x:q.x*w/rect.width,y:q.y*h/rect.height,z:0};
  }
  var v=p.clone().project(camera);return {x:(v.x+1)*.5*w,y:(1-v.y)*.5*h,z:v.z};
 };
 var add=function(a,b){
  if(lines.length>=limit)return;
  if(a.z<-1||a.z>1||b.z<-1||b.z>1)return;
  if(!Number.isFinite(a.x+a.y+b.x+b.y))return;
  lines.push('<path d="M'+a.x.toFixed(2)+' '+a.y.toFixed(2)+' L'+b.x.toFixed(2)+' '+b.y.toFixed(2)+'"/>');
 };
 var work=new T.Vector3();
 visitMeshes(function(mesh){
  if(lines.length>=limit)return;
  var g=new T.EdgesGeometry(mesh.geometry,25),pos=g.getAttribute('position');
  for(var i=0;i+1<pos.count&&lines.length<limit;i+=2){
   var a=work.fromBufferAttribute(pos,i).clone().applyMatrix4(mesh.matrixWorld),b=work.fromBufferAttribute(pos,i+1).clone().applyMatrix4(mesh.matrixWorld);
   add(proj(a),proj(b));
  }
  g.dispose();
 });
 if(underlay?.segments){
  var point=new T.Vector3();
  underlay.segments.forEach(function(v){
   if(lines.length>=limit)return;
   var z=Number.isFinite(underlay.elevation)?underlay.elevation:0;
   add(proj(point.set(v[0],v[1],z).clone()),proj(point.set(v[2],v[3],z).clone()));
  });
 }
 if(!lines.length)return text('La vista actual no contiene líneas visibles para SVG');
 var svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+
 '<rect width="100%" height="100%" fill="#f8f6ee"/>'+
 '<g fill="none" stroke="#282e30" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">'+lines.join('')+'</g></svg>';
 download('blackline-cad3d-'+(root.querySelector('.cad3dViewSelect')?.value||'vista')+'-croquis.svg',svg,'image/svg+xml;charset=utf-8');
 text('Croquis SVG vectorial exportado · proyección de aristas, puede incluir líneas ocultas');
}

/* Native 3D navigation: responsive orientation cube, no external graphics or model mutations. */
var cubeNavigationFaces=[
 {key:'right',label:'RIGHT',normal:[1,0,0],tone:'#36576d',v:[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]},
 {key:'left',label:'LEFT',normal:[-1,0,0],tone:'#304b5e',v:[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]]},
 {key:'front',label:'FRONT',normal:[0,-1,0],tone:'#435f71',v:[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]},
 {key:'back',label:'BACK',normal:[0,1,0],tone:'#324d60',v:[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]},
 {key:'top',label:'TOP',normal:[0,0,1],tone:'#617b8d',v:[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]},
 {key:'bottom',label:'BOTTOM',normal:[0,0,-1],tone:'#263c4d',v:[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]]}
];
function renderNavigationCube(){
 if(!root)return;
 var svg=root.querySelector('.cubeScene');
 if(!svg)return;
 var az=orbit.az,el=orbit.el,ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
 function project(v){
  return {x:50+26*(-sa*v[0]+ca*v[1]),y:50-26*(-se*ca*v[0]-se*sa*v[1]+ce*v[2])};
 }
 function xy(v){var p=project(v);return p.x.toFixed(2)+','+p.y.toFixed(2);}
 function vector(v){return v.join(',');}
 var toward=[ce*ca,ce*sa,se];
 var faces=cubeNavigationFaces.map(function(f){
  return Object.assign({},f,{depth:f.normal[0]*toward[0]+f.normal[1]*toward[1]+f.normal[2]*toward[2]});
 }).filter(function(f){return f.depth>.025;}).sort(function(a,b){return a.depth-b.depth;});
 var markup='',edges=new Map(),corners=new Map();
 faces.forEach(function(f){
  var c=[0,0,0];
  f.v.forEach(function(v){c[0]+=v[0]/4;c[1]+=v[1]/4;c[2]+=v[2]/4;});
  var center=project(c);
  markup+='<g class="cubeFaceZone" data-view-preset="'+f.key+'" aria-pressed="'+String(activeView===f.key)+'" role="button">'+
   '<title>'+f.label+' view</title><polygon class="cubePlane" style="--cube-tint:'+f.tone+'" points="'+f.v.map(xy).join(' ')+'"/>'+
   '<text class="cubeFaceLabel" x="'+center.x.toFixed(2)+'" y="'+center.y.toFixed(2)+'">'+f.label+'</text></g>';
  f.v.forEach(function(v,i){
   var other=f.v[(i+1)%4],vs=[vector(v),vector(other)].sort(),key=vs.join('|');
   edges.set(key,{a:v,b:other,mid:[(v[0]+other[0])/2,(v[1]+other[1])/2,(v[2]+other[2])/2]});
   corners.set(vector(v),v);
  });
 });
 edges.forEach(function(e){
  var a=project(e.a),b=project(e.b);
  markup+='<line class="cubeEdgeZone" x1="'+a.x.toFixed(2)+'" y1="'+a.y.toFixed(2)+'" x2="'+b.x.toFixed(2)+'" y2="'+b.y.toFixed(2)+'" data-view-vector="'+vector(e.mid)+'"><title>Diagonal edge view</title></line>';
 });
 corners.forEach(function(v){
  var p=project(v);
  markup+='<circle class="cubeCornerZone" cx="'+p.x.toFixed(2)+'" cy="'+p.y.toFixed(2)+'" r="3.4" data-view-vector="'+vector(v)+'"><title>Isometric corner view</title></circle>';
 });
 svg.innerHTML=markup;
}
function orientToCubeVector(value){
 var v=String(value).split(',').map(Number);
 if(v.length!==3||v.some(function(n){return !Number.isFinite(n);}))return;
 var horizontal=Math.hypot(v[0],v[1]);
 if(!horizontal&&!v[2])return;
 orbit.az=horizontal<1e-5?0:Math.atan2(v[1],v[0]);
 orbit.el=Math.atan2(v[2],horizontal);
 viewMode='ortho';activeView='orbit';
 syncViewControls();applyViewCamera();
 root.querySelector('.placementGuide').hidden=true;
 text('Vista axonométrica · Cubo 3D');
}
function bindNavigationCube(cube){
 if(!cube)return;
 var drag=null;
 cube.addEventListener('pointerdown',function(e){
  if(e.button!==0||drag)return;
  var hit=e.target.closest('[data-view-preset],[data-view-vector]');
  e.preventDefault();e.stopPropagation();
  cube.focus({preventScroll:true});
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,
   moved:false,preset:hit?.dataset.viewPreset||null,vector:hit?.dataset.viewVector||null};
  cube.setPointerCapture(e.pointerId);
 });
 cube.addEventListener('pointermove',function(e){
  if(!drag||drag.id!==e.pointerId)return;
  var dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true;
  drag.lastX=e.clientX;drag.lastY=e.clientY;
  if(drag.moved){
   e.preventDefault();e.stopPropagation();
   cube.dataset.dragging='true';orbitCameraBy(dx,dy);
  }
 });
 function end(e){
  if(!drag||drag.id!==e.pointerId)return;
  var d=drag;drag=null;delete cube.dataset.dragging;
  if(cube.hasPointerCapture(e.pointerId))cube.releasePointerCapture(e.pointerId);
  if(e.type==='pointerup'&&!d.moved){
   if(d.preset)setViewPreset(d.preset);
   else if(d.vector)orientToCubeVector(d.vector);
  }
 }
 cube.addEventListener('pointerup',end);
 cube.addEventListener('pointercancel',end);
 cube.addEventListener('lostpointercapture',function(){drag=null;delete cube.dataset.dragging;});
 cube.addEventListener('keydown',function(e){
  var arrows={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]};
  if(arrows[e.key]){e.preventDefault();e.stopPropagation();orbitCameraBy(arrows[e.key][0],arrows[e.key][1]);}
  else if(e.key==='Home'){e.preventDefault();setViewPreset('iso');}
 });
}

function orbitCameraBy(dx,dy){
 if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
 if(viewMode!=='perspective')viewMode='perspective';
 orbit.az-=dx*.010;
 orbit.el=clamp(orbit.el+dy*.010,-1.49,1.49);
 activeView='perspective';
 syncViewControls();
 applyViewCamera();
}
function bindOrbitBall(ball){
 if(!ball)return;
 var drag=null;
 ball.addEventListener('pointerdown',function(e){
  if(e.button!==0||drag)return;
  e.preventDefault();e.stopPropagation();
  var rect=ball.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  var mode=Math.hypot(e.clientX-cx,e.clientY-cy)<17?'pan':'orbit';
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,mode:mode};
  ball.dataset.dragging='true';ball.dataset.dragMode=mode;ball.setPointerCapture(e.pointerId);
 });
 ball.addEventListener('pointermove',function(e){
  if(!drag||drag.id!==e.pointerId)return;
  e.preventDefault();e.stopPropagation();
  var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  drag.x=e.clientX;drag.y=e.clientY;
  if(drag.mode==='pan'){panView(dx,dy,root.querySelector('.view'));applyViewCamera();}
  else orbitCameraBy(dx,dy);
 });
 function finish(e){
  if(!drag||drag.id!==e.pointerId)return;
  drag=null;delete ball.dataset.dragging;delete ball.dataset.dragMode;
 }
 ball.addEventListener('pointerup',finish);
 ball.addEventListener('pointercancel',finish);
 ball.addEventListener('lostpointercapture',function(){drag=null;delete ball.dataset.dragging;delete ball.dataset.dragMode;});
 ball.addEventListener('wheel',function(e){
  if(viewMode==='walk')return;
  e.preventDefault();e.stopPropagation();
  orbit.dist=clamp(orbit.dist*Math.exp(e.deltaY*.001),1.4,450);applyViewCamera();
 },{passive:false});
 ball.addEventListener('keydown',function(e){
  var vectors={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]};
  if(!vectors[e.key])return;
  e.preventDefault();e.stopPropagation();orbitCameraBy(...vectors[e.key]);
 });
}
function syncViewControls(){
 var selector=root.querySelector('.cad3dViewSelect');
 if(selector)selector.value=activeView;
 root.querySelectorAll('[data-view-preset]').forEach(function(button){
  button.setAttribute('aria-pressed',String(button.dataset.viewPreset===activeView));
 });
}
function setViewPreset(key){
 var v=viewPresets.find(function(p){return p[0]===key;});
 if(!v)return;
 activeView=v[0];viewMode=v[2];orbit.az=v[3];orbit.el=v[4];
 if(viewMode==='walk')target.z=1.65;
 syncViewControls();applyViewCamera();
 if(key==='top')fit3DModel();
 root.querySelector('.placementGuide').hidden=true;
 text(v[1]+' · '+(viewMode==='walk'?'W/A/S/D caminar · rueda avanzar / retroceder':'Botón central: paneo · Mayús + central: órbita'));
}
function checkVisibleShadows(){
 var output=root.querySelector('.shadowFeedback');
 function report(message){output.textContent=message;text(message);}
 if(!renderer||!sunLight||!modelRoot)return report('WebGL unavailable: cannot verify actual cast shadows in compatibility preview.');
 if(!records.some(visibleRecord))return report('Add a Wall or Box before checking shadows.');
 var sunWasEnabled=sunSettings.enabled,lightWasCasting=sunLight.castShadow;
 try{
  // The diagnostic is a temporary comparison, not a persistent lighting edit.
  if(!sunWasEnabled){sunSettings.enabled=true;applySunSettings();}
  var source=renderer.domElement;
  var testCanvas=document.createElement('canvas'),w=160,h=100;
  testCanvas.width=w;testCanvas.height=h;
  var ctx=testCanvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('2D sample canvas unavailable');
  function capture(){
   renderer.shadowMap.needsUpdate=true;
   renderer.render(scene,camera);
   ctx.clearRect(0,0,w,h);ctx.drawImage(source,0,0,w,h);
   return ctx.getImageData(0,0,w,h).data;
  }
  sunLight.castShadow=false;
  var without=capture();
  sunLight.castShadow=true;
  var withShadows=capture();
  var changed=0,difference=0;
  for(var i=0;i<without.length;i+=4){
   var d=Math.abs(without[i]-withShadows[i])+Math.abs(without[i+1]-withShadows[i+1])+Math.abs(without[i+2]-withShadows[i+2]);
   if(d>24)changed++;
   difference+=d;
  }
  report(changed>25?'Visible cast shadows confirmed: '+changed+' changed pixels in sample.':
   'No visible cast shadow detected. Use Iso/3D view, turn On ground and On faces, and select Morning.');
 }catch(err){report('Shadow image comparison unavailable: '+String(err?.message||err));}
 finally{
  try{
   if(sunSettings.enabled!==sunWasEnabled){sunSettings.enabled=sunWasEnabled;applySunSettings();}
  }finally{
   sunLight.castShadow=lightWasCasting;
   renderer.shadowMap.needsUpdate=true;
   renderer.render(scene,camera);
  }
 }
}
function verify3DSolids(){
 var supported=new Set(['box','sphere','cylinder','cone','wall','slab','boolean','stair','railing']);
 var invalid=records.filter(function(r){
  if(!supported.has(r.type))return true;
  var dims=r.type==='sphere'?[r.radius]:r.type==='cylinder'||r.type==='cone'?[r.radius,r.h]:r.type==='boolean'?[]:[r.w,r.d,r.h];
  return dims.some(function(v){return !Number.isFinite(v)||v<=0;});
 });
 var meshCount=0,geometryValid=true;
 if(T&&modelRoot)modelRoot.traverse(function(o){if(o.isMesh){meshCount++;var p=o.geometry?.getAttribute('position');if(!p||p.count<3)geometryValid=false;}});
 var ok=!invalid.length&&geometryValid&&(records.length===0||!T||!modelRoot||meshCount>0);
 var message=records.length===0?'No 3D objects yet. Create a Box, Wall or Sphere.':
 (ok?'3D geometry OK: '+records.length+' object(s)'+(T&&modelRoot?' · '+meshCount+' mesh(es)':' · compatibility preview mode'):
 '3D geometry warning: '+invalid.length+' invalid record(s), '+meshCount+' mesh(es).');
 root.querySelector('.solidCheck').textContent=message;text(message);return ok;
}
function updateDynamicReadout(e){
 var el=root?.querySelector('.dynReadout');if(!el)return;
 if(!draftModes.dyn||!placing||root.hidden){el.removeAttribute('data-show');return;}
 var point=groundAt(e);if(!point){el.removeAttribute('data-show');return;}
 var length=firstPoint?' · L '+Math.hypot(point.x-firstPoint.x,point.y-firstPoint.y).toFixed(2)+' m':'';
 if(firstPoint&&cad3dIsRectangle(placing)){
  point=assistedPoint(point,root.querySelector('.view'));
  var w=Math.abs(point.x-firstPoint.x),d=Math.abs(point.y-firstPoint.y);
  length=' · Largo '+w.toFixed(2)+' m · Ancho '+d.toFixed(2)+' m · '+(w*d).toFixed(2)+' m²';
 }
 el.textContent='X '+point.x.toFixed(2)+' · Y '+point.y.toFixed(2)+' m'+length;
 var rect=root.querySelector('.view').getBoundingClientRect();
 el.style.left=clamp(e.clientX-rect.left+16,8,Math.max(8,rect.width-el.offsetWidth-12))+'px';
 el.style.top=clamp(e.clientY-rect.top+16,8,Math.max(8,rect.height-34))+'px';
 el.dataset.show='true';
}

/* MASSPROP / LIST 3D — read-only geometric quantities, in model metres.
   Analytic primitives and validated simple prisms; architectural gross/net
   quantities are separated from solid totals because mitres may change them. */
function cad3dMassProperties(r){
 const positive=(...v)=>v.every(x=>Number.isFinite(x)&&x>0);
 const validPosition=[r.x??0,r.y??0,r.z??0,r.rot??0].every(Number.isFinite);
 const unsupported=reason=>({volume:null,surface:null,center:null,kind:'unsupported',reason});
 if(!validPosition)return unsupported('Posición inválida');
 let volume,surface,center=[0,0,0],kind='solid',reason='';
 const w=r.w,d=r.d,h=r.h,R=r.radius;
 if(r.type==='box'&&positive(w,d,h)){
  volume=w*d*h;surface=2*(w*d+w*h+d*h);center[2]=h/2;
 }else if(r.type==='sphere'&&positive(R)){
  volume=4*Math.PI*R**3/3;surface=4*Math.PI*R**2;center[2]=R;
 }else if(r.type==='cylinder'&&positive(R,h)){
  volume=Math.PI*R**2*h;surface=2*Math.PI*R*(R+h);center[2]=h/2;
 }else if(r.type==='cone'&&positive(R,h)){
  volume=Math.PI*R**2*h/3;surface=Math.PI*R*(R+Math.hypot(R,h));center[2]=h/4;
 }else if(r.type==='profile2d'&&r.profileClosed&&positive(r.extrudedHeight)&&cad3dProfileSimple(r.profilePoints)){
  const p=r.profilePoints;let cross=0,cx=0,cy=0,perimeter=0;
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],v=a[0]*b[1]-b[0]*a[1];cross+=v;cx+=(a[0]+b[0])*v;cy+=(a[1]+b[1])*v;perimeter+=Math.hypot(b[0]-a[0],b[1]-a[1])}
  const area=Math.abs(cross)/2;volume=area*r.extrudedHeight;surface=2*area+perimeter*r.extrudedHeight;center=[cx/(3*cross),cy/(3*cross),r.extrudedHeight/2];
 }else if(r.type==='slab'&&positive(w,d,h)&&((r.pitch||0)!==0||r.slabPolyHoles?.length)){
  // The slab mesh is a vertical extrusion of its plan, then sheared in Z.
  // Exact moments of the stored polygon loops; no triangle sampling needed.
  if(!Number.isFinite(r.pitch??0)||Math.abs(r.pitch||0)>45||!cad3dSlabHolesValid(r))return unsupported('Losa o perforación inválida');
  const slope=Math.tan((r.pitch||0)*Math.PI/180);
  let area=w*d,mx=0,my=0,perimeter=2*(w+d);
  for(const loop of cad3dSlabHoles(r)){
   let cross=0,cx=0,cy=0;
   for(let i=0;i<loop.length;i++){
    const a=loop[i],b=loop[(i+1)%loop.length],v=a[0]*b[1]-b[0]*a[1];
    cross+=v;cx+=(a[0]+b[0])*v;cy+=(a[1]+b[1])*v;
    perimeter+=Math.hypot(b[0]-a[0],b[1]-a[1]);
   }
   const cut=Math.abs(cross)/2;if(!(cut>0))return unsupported('Perforación sin área');
   area-=cut;mx-=cut*cx/(3*cross);my-=cut*cy/(3*cross);
  }
  if(!(area>0))return unsupported('Losa sin área neta');
  const x=mx/area,y=my/area;
  volume=area*h;surface=2*area*Math.hypot(1,slope)+perimeter*h;center=[x,y,h/2+slope*x];
  reason='Losa según contorno almacenado y espesor vertical; incluye caras de los huecos. Curvas poligonales aproximadas.';
 }else if((r.type==='wall'||r.type==='slab')&&positive(w,d,h)){
  const wall=r.type==='wall';
  if((r.openings||[]).length>150)return unsupported('Demasiados vanos para cálculo nominal');
  let span=wall?h:d,thickness=wall?d:h,base=wall?0:-span/2;
  const cuts=[],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  for(const o of r.openings||[]){
   const dims=wall?[o.w,o.h]:[o.w,o.d];
   if(!positive(...dims)||![o.offset,wall?o.sill:o.offsetY].every(Number.isFinite))return unsupported('Vano inválido');
   const lo=wall?o.sill:o.offsetY-o.d/2,hi=wall?o.sill+o.h:o.offsetY+o.d/2;
   const x0=clamp(o.offset-o.w/2,-w/2,w/2),x1=clamp(o.offset+o.w/2,-w/2,w/2),y0=clamp(lo,base,base+span),y1=clamp(hi,base,base+span);
   if(x1-x0>.01&&y1-y0>.01)cuts.push([x0,x1,y0,y1]);
  }
  // Union of clipped rectangular openings, not a sum: overlaps counted once.
  const xs=[...new Set(cuts.flatMap(c=>[c[0],c[1]]))].sort((a,b)=>a-b);
  let removed=0;
  for(let i=1;i<xs.length;i++){
   const x=(xs[i-1]+xs[i])/2;
   const intervals=cuts.filter(c=>c[0]<x&&x<c[1]).map(c=>[c[2],c[3]]).sort((a,b)=>a[0]-b[0]);
   let covered=0,lo=null,hi=null;
   for(const [a,b] of intervals){if(lo===null){lo=a;hi=b}else if(a<=hi)hi=Math.max(hi,b);else{covered+=hi-lo;lo=a;hi=b}}
   if(lo!==null)covered+=hi-lo;removed+=covered*(xs[i]-xs[i-1]);
  }
  if(wall){
   const curved=(r.openings||[]).filter(o=>o.kind==='window'&&/^bl-curved-(?:round|oval)-/.test(o.styleId||''));
   for(const o of curved){
    if(Math.abs(o.offset)+o.w/2>w/2||o.sill<0||o.sill+o.h>h||(r.openings||[]).some(v=>v!==o&&Math.abs(v.offset-o.offset)<(v.w+o.w)/2&&Math.max(v.sill,o.sill)<Math.min(v.sill+v.h,o.sill+o.h)))return unsupported('Vano curvo inválido o superpuesto');
    const ratio=96*Math.sin(2*Math.PI/96)/8;removed-=o.w*o.h*(1-ratio);
   }
  }
  volume=Math.max(0,w*span-removed)*thickness;
  if(wall){kind='nominal';reason='Muro neto nominal, sin carpinterías ni ajustes de encuentros';surface=null;center=null}
  else if(cuts.length){kind='nominal';reason='Losa neta nominal con vanos rectangulares';surface=null;center=null}
  else {surface=2*(w*d+w*h+d*h);center[2]=h/2}
 }else return unsupported('Tipo no calculable de forma fiable o dimensiones inválidas');
 if(!Number.isFinite(volume)||volume<0||surface!==null&&(!Number.isFinite(surface)||surface<0))return unsupported('Resultado fuera de rango');
 if(center){const a=(r.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),[x,y,z]=center;center=[(r.x||0)+x*c-y*s,(r.y||0)+x*s+y*c,(r.z||0)+z]}
 return {volume,surface,center,kind,reason};
}
function cad3dPropertyDetails(r,p){
 const layer=layerForRecord(r),fmt=n=>Number.isFinite(n)?n.toFixed(4):'—',rows=[];
 const add=(k,v)=>rows.push([k,String(v)]);
 add('Estado de capa',layer.frozen?'Congelada':!layer.visible?'Oculta':layer.locked?'Bloqueada':'Visible / editable');
 if(layer.color)add('Color de capa (indicador)',layer.color);
 if(r.materialColor)add('Color de objeto',r.materialColor);
 if(r.materialId)add('Material',r.materialId);
 if(r.styleId)add('Estilo',r.styleId);
 if(r.type==='sphere'||r.type==='cylinder'||r.type==='cone')add('Diámetro',fmt(2*r.radius)+' m');
 if(r.type==='wall'||r.type==='slab')add('Vanos',(r.openings?.length||0)+(r.type==='slab'?(r.slabPolyHoles?.length||0):0));
 if(r.type==='profile2d')add('Vértices de perfil',r.profilePoints?.length||0);
 if(r.type==='imported3d')add('Triángulos',Math.floor((r.meshVertices?.length||0)/9));
 if(p.volume!==null)add(p.kind==='nominal'?'Volumen nominal':'Volumen',fmt(p.volume)+' m³');
 if(p.surface!==null)add('Superficie exterior',fmt(p.surface)+' m²');
 if(p.center)add('Centroide XYZ',p.center.map(fmt).join(' · ')+' m');
 if(p.reason)add('Alcance del cálculo',p.reason);
 return rows;
}
function cad3dReportCSV(rows){
 const esc=v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s)&&!/^[-+]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[-+]?\d+)?$/i.test(s.trim()))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 return '\uFEFF'+rows.map(row=>row.map(esc).join(';')).join('\r\n');
}
function cad3dMassReport(){
 if(!root)return;
 const ids=new Set(selected),chosen=records.filter(r=>ids.has(r.id)&&visibleRecord(r));
 if(!chosen.length)return text('MASSPROP / LIST · Seleccioná los objetos 3D a consultar');
 root.querySelector('[data-mass-report]')?.remove();
 const d=document.createElement('dialog');d.setAttribute('data-mass-report','');d.setAttribute('aria-label','Propiedades físicas 3D');
 d.style.cssText='width:min(590px,92vw);max-height:80vh;overflow:auto;background:#1d2933;color:#eaf5fc;border:1px solid #536879;border-radius:6px;padding:14px';
 d.innerHTML='<div style="display:flex;align-items:center;gap:8px"><strong style="flex:1">MASSPROP / LIST · PROPIEDADES 3D</strong><button type="button" class="btn" data-export>TXT</button><button type="button" class="btn" data-export-csv>CSV</button><button type="button" class="btn" data-close>×</button></div><pre style="white-space:pre-wrap;overflow-wrap:anywhere"></pre>';
 const fmt=n=>Number.isFinite(n)?n.toFixed(4):'No calculable';
 let solid=0,nominal=0,solidCount=0,nominalCount=0,unsupportedCount=0,area=0,areaCount=0;
 const csvRows=[['ID','Tipo','Capa','X (m)','Y (m)','Z (m)','Rotación (°)','Ancho (m)','Profundidad (m)','Altura (m)','Radio (m)','Volumen sólido (m³)','Volumen nominal (m³)','Superficie exterior (m²)','Centroide X (m)','Centroide Y (m)','Centroide Z (m)','Alcance del cálculo']];
 const lines=chosen.map(r=>{
  const p=cad3dMassProperties(r),layer=layerForRecord(r);const num=n=>Number.isFinite(n)?n:'';
  const boxDims=['box','wall','slab','stair','railing','block3d','imported3d'].includes(r.type),radial=['sphere','cylinder','cone'].includes(r.type);
  csvRows.push([r.id,r.type,layer.name,num(r.x),num(r.y),num(r.z),num(r.rot??0),boxDims?num(r.w):'',boxDims?num(r.d):'',r.type==='sphere'?num(2*r.radius):r.type==='profile2d'?num(r.extrudedHeight):r.type==='boolean'?'':num(r.h),radial?num(r.radius):'',p.kind==='solid'?num(p.volume):'',p.kind==='nominal'?num(p.volume):'',num(p.surface),...(p.center||['','','']),p.reason||p.kind]);
  const out=['#'+r.id+' · '+r.type.toUpperCase()+' · Capa: '+(layer?.name||'0'),'Posición XYZ (m): '+[r.x,r.y,r.z].map(fmt).join(' · '),'Rotación: '+fmt(r.rot||0)+'°'];
  if(r.type==='sphere')out.push('Radio (m): '+fmt(r.radius));
  else if(['cylinder','cone'].includes(r.type))out.push('Radio / altura (m): '+fmt(r.radius)+' / '+fmt(r.h));
  else out.push('Dimensiones de registro (m): '+[r.w,r.d,r.h].map(fmt).join(' × '));
  if(p.kind==='solid'){solid+=p.volume;solidCount++;if(Number.isFinite(p.surface)){area+=p.surface;areaCount++}}
  else if(p.kind==='nominal'){nominal+=p.volume;nominalCount++}
  else unsupportedCount++;
  for(const [key,value] of cad3dPropertyDetails(r,p))out.push(key+': '+value);
  return out.join('\n');
 });
 const report=['Objetos seleccionados: '+chosen.length,'Suma de volúmenes de sólidos ('+solidCount+'): '+fmt(solid)+' m³','Suma de superficies exteriores ('+areaCount+'): '+fmt(area)+' m²','Volumen arquitectónico nominal ('+nominalCount+'): '+fmt(nominal)+' m³','Sin cálculo fiable: '+unsupportedCount,'Las sumas no descuentan intersecciones entre objetos. No se calcula masa sin densidad. Los sólidos analíticos usan dimensiones de diseño, no la discretización gráfica.','',...lines.map(s=>s+'\n──────────────────────────────')].join('\n');
 d.querySelector('pre').textContent=report;
 d.querySelector('[data-export]').onclick=()=>download('CAD2D3D-MASSPROP.txt',report,'text/plain;charset=utf-8');
 d.querySelector('[data-export-csv]').onclick=()=>download('CAD2D3D-MASSPROP.csv',cad3dReportCSV(csvRows),'text/csv;charset=utf-8');
 d.querySelector('[data-close]').onclick=()=>d.close();
 d.addEventListener('close',()=>d.remove());root.append(d);d.showModal();text('MASSPROP · '+chosen.length+' objetos consultados');
}
/* INTERFERE: read-only collision detection for supported analytic primitives.
   Other types are explicitly excluded; never treat a bounding box as proof. */
function cad3dInterferenceShape(r,wallJoin=null){
 const valid=(...v)=>v.every(Number.isFinite),positive=(...v)=>valid(...v)&&v.every(x=>x>0);
 const x=r.x??0,y=r.y??0,z=r.z??0,rot=r.rot??0;
 if(!valid(x,y,z,rot))return null;
 if(r.type==='sphere'&&positive(r.radius)){
  const R=r.radius;return {id:r.id,kind:'sphere',x,y,z:z+R,R,minX:x-R,maxX:x+R,minY:y-R,maxY:y+R,minZ:z,maxZ:z+2*R};
 }
 if(r.type==='cylinder'&&positive(r.radius,r.h)){
  const R=r.radius;return {id:r.id,kind:'cylinder',x,y,z:z+r.h/2,R,hz:r.h/2,minX:x-R,maxX:x+R,minY:y-R,maxY:y+R,minZ:z,maxZ:z+r.h};
 }
 // Only walls whose actual miter/trim resolver confirms unchanged ends.
 const solidWall=r.type==='wall'&&wallJoin&&wallJoin.start===null&&wallJoin.end===null;
 if(!(r.type==='box'||solidWall||r.type==='slab'&&!r.pitch&&!r.openings?.length&&!r.slabPolyHoles?.length)||!positive(r.w,r.d,r.h))return null;
 const a=rot*Math.PI/180,c=Math.cos(a),sn=Math.sin(a),u=[c,sn],v=[-sn,c],hx=r.w/2,hy=r.d/2;
 const dx=Math.abs(c)*hx+Math.abs(sn)*hy,dy=Math.abs(sn)*hx+Math.abs(c)*hy;
 const outer={id:r.id,kind:'box',x,y,z:z+r.h/2,u,v,hx,hy,hz:r.h/2,minX:x-dx,maxX:x+dx,minY:y-dy,maxY:y+dy,minZ:z,maxZ:z+r.h};
 if(!solidWall||!r.openings?.length)return outer;
 // Match architectureParts' masonry partition; exclude frames and moving leaves.
 // Invalid or unusually complex hosts stay explicitly unsupported.
 if(!Array.isArray(r.openings)||r.openings.length>12)return null;
 const cuts=[];for(const o of r.openings){
  if(!o||![o.offset,o.w,o.h,o.sill].every(Number.isFinite)||o.w<=.01||o.h<=.01||o.sill<0||o.sill+o.h>r.h||Math.abs(o.offset)+o.w/2>hx)return null;
  cuts.push({l:o.offset-o.w/2,r:o.offset+o.w/2,b:o.sill,t:o.sill+o.h});
 }
 const xs=[...new Set([-hx,hx,...cuts.flatMap(o=>[o.l,o.r])])].sort((a,b)=>a-b),zs=[...new Set([0,r.h,...cuts.flatMap(o=>[o.b,o.t])])].sort((a,b)=>a-b),parts=[];
 for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
  const cx=(xs[i]+xs[i-1])/2,cz=(zs[j]+zs[j-1])/2;
  if(cuts.some(o=>cx>o.l&&cx<o.r&&cz>o.b&&cz<o.t))continue;
  const part=cad3dInterferenceShape({type:'box',id:r.id,x:x+c*cx,y:y+sn*cx,z:z+zs[j-1],rot,w:xs[i]-xs[i-1],d:r.d,h:zs[j]-zs[j-1]});
  if(!part)return null;parts.push(part);
 }
 return {...outer,kind:'compound',parts};
}
function cad3dInterferencePair(a,b,eps=1e-8){
 if(Math.min(a.maxX,b.maxX)-Math.max(a.minX,b.minX)<=eps||Math.min(a.maxY,b.maxY)-Math.max(a.minY,b.minY)<=eps||Math.min(a.maxZ,b.maxZ)-Math.max(a.minZ,b.minZ)<=eps)return false;
 if(a.kind==='compound')return a.parts.some(p=>cad3dInterferencePair(p,b,eps));
 if(b.kind==='compound')return b.parts.some(p=>cad3dInterferencePair(a,p,eps));
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 if(a.kind==='sphere'&&b.kind==='sphere')return Math.hypot(dx,dy,dz)<a.R+b.R-eps;
 if(a.kind==='cylinder'&&b.kind==='cylinder')return Math.hypot(dx,dy)<a.R+b.R-eps;
 if(a.kind==='cylinder'||b.kind==='cylinder'){
  const cyl=a.kind==='cylinder'?a:b,other=cyl===a?b:a,X=cyl.x-other.x,Y=cyl.y-other.y;
  if(other.kind==='sphere'){
   const radial=Math.max(0,Math.hypot(X,Y)-cyl.R),vertical=Math.max(0,Math.abs(cyl.z-other.z)-cyl.hz);
   return Math.hypot(radial,vertical)<other.R-eps;
  }
  const qx=Math.max(0,Math.abs(X*other.u[0]+Y*other.u[1])-other.hx),qy=Math.max(0,Math.abs(X*other.v[0]+Y*other.v[1])-other.hy);
  return Math.hypot(qx,qy)<cyl.R-eps;
 }
 if(a.kind==='box'&&b.kind==='box'){
  const dot=(p,q)=>p[0]*q[0]+p[1]*q[1];
  for(const axis of [a.u,a.v,b.u,b.v]){
   const ra=a.hx*Math.abs(dot(a.u,axis))+a.hy*Math.abs(dot(a.v,axis)),rb=b.hx*Math.abs(dot(b.u,axis))+b.hy*Math.abs(dot(b.v,axis));
   if(ra+rb-Math.abs(dx*axis[0]+dy*axis[1])<=eps)return false;
  }
  return true;
 }
 const box=a.kind==='box'?a:b,sphere=a.kind==='sphere'?a:b,X=sphere.x-box.x,Y=sphere.y-box.y,Z=sphere.z-box.z;
 const qx=Math.max(0,Math.abs(X*box.u[0]+Y*box.u[1])-box.hx),qy=Math.max(0,Math.abs(X*box.v[0]+Y*box.v[1])-box.hy),qz=Math.max(0,Math.abs(Z)-box.hz);
 return Math.hypot(qx,qy,qz)<sphere.R-eps;
}
function cad3dInterferenceScan(input,selectedIds,scope,limit=200000,resolveWallJoin=null){
 const shapes=[],unsupported=[],ids=new Set(selectedIds);
 for(const r of input){const join=r.type==='wall'&&resolveWallJoin?resolveWallJoin(r):null;const s=cad3dInterferenceShape(r,join);if(s)shapes.push(s);else unsupported.push({id:r.id,type:r.type})}
 shapes.sort((a,b)=>a.minX-b.minX);
 const pairs=[];let tested=0,work=0,found=0,truncated=false;
 outer:for(let i=0;i<shapes.length;i++){
  const a=shapes[i];
  for(let j=i+1;j<shapes.length;j++){
   const b=shapes[j];if(b.minX>=a.maxX-1e-8)break;
   if(++tested>limit){truncated=true;break outer}
   if(scope==='selection'&&(!ids.has(a.id)||!ids.has(b.id)))continue;
   if(scope==='against'&&!ids.has(a.id)&&!ids.has(b.id))continue;
   const cost=Math.max(1,a.parts?.length??1)*Math.max(1,b.parts?.length??1);
   if(work+cost>limit){truncated=true;break outer}work+=cost;
   if(cad3dInterferencePair(a,b)){found++;if(pairs.length<300)pairs.push([a.id,b.id])}
  }
 }
 return {pairs,found,tested:Math.min(tested,limit),truncated,unsupported,supported:shapes.length};
}
function cad3dInterferenceReport(){
 if(!root)return;
 if(root.querySelector('[data-interfere-report]'))return;
 const d=document.createElement('dialog');d.setAttribute('data-interfere-report','');
 d.style.cssText='width:min(590px,92vw);max-height:80vh;overflow:auto;background:#1d2933;color:#eaf5fc;border:1px solid #536879;border-radius:6px;padding:14px';
 d.innerHTML='<div style="display:flex;align-items:center;gap:8px"><strong style="flex:1">INTERFERE · Interferencias 3D</strong><button type="button" class="btn" data-close>×</button></div><p>Comprueba prismas, esferas, cilindros verticales, losas horizontales sin huecos y cuerpos de muros sin ajustes de encuentros, con hasta 12 vanos rectangulares válidos, según sus geometrías analíticas nominales (sin carpinterías). El contacto sin penetración no se considera interferencia.</p><label>Alcance <select data-scope><option value="all">Modelo visible</option><option value="selection">Entre objetos seleccionados</option><option value="against">Selección contra modelo visible</option></select></label><div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button type="button" class="btn" data-scan>Analizar</button><button type="button" class="btn" data-select disabled>Seleccionar interferencias listadas</button><button type="button" class="btn" data-export disabled>TXT</button></div><pre style="white-space:pre-wrap;overflow-wrap:anywhere"></pre>';
 let result=null,report='';
 const output=d.querySelector('pre'),select=d.querySelector('[data-select]'),exp=d.querySelector('[data-export]'),scope=d.querySelector('[data-scope]');
 d.querySelector('[data-scan]').onclick=()=>{
  if(scope.value!=='all'&&!selected.length){output.textContent='Seleccioná objetos antes de usar este alcance.';return}
  result=cad3dInterferenceScan(records.filter(visibleRecord),selected,scope.value,200000,wallJoinOffsets);
  report=['Interferencias confirmadas: '+result.found,'Objetos compatibles: '+result.supported,'Pares examinados en barrido X: '+result.tested,'Objetos visibles no evaluados: '+result.unsupported.length,result.truncated?'ANÁLISIS PARCIAL: alcanzado el presupuesto de comparaciones.':'Barrido de objetos compatibles completado.',result.found>result.pairs.length?'Detalle limitado a '+result.pairs.length+' pares.':'','PARES:',...result.pairs.map(p=>'#'+p[0]+' ↔ #'+p[1]),'','NO EVALUADOS:',...result.unsupported.slice(0,150).map(x=>'#'+x.id+' · '+x.type),result.unsupported.length>150?'Listado de no evaluados limitado a 150.':'','No se verificaron carpinterías, muros con vanos inválidos o complejos o ajustes de encuentros, escaleras, conos, mallas o sólidos booleanos. Las penetraciones pueden ser uniones constructivas intencionales. La ausencia de resultados no certifica un modelo libre de interferencias.'].filter(Boolean).join('\n');
  output.textContent=report;select.disabled=!result.pairs.length;exp.disabled=false;
 };
 scope.onchange=()=>{result=null;report='';output.textContent='';select.disabled=true;exp.disabled=true};
 select.onclick=()=>{if(!result)return;const ids=new Set(result.pairs.flat());selected=records.filter(r=>ids.has(r.id)&&editableRecord(r)).map(r=>r.id);highlight();renderProps();render3DGrips();d.close();text('INTERFERE · '+selected.length+' objetos editables seleccionados')};
 exp.onclick=()=>{if(report)download('CAD2D3D-INTERFERE.txt',report,'text/plain;charset=utf-8')};
 d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove());root.append(d);d.showModal();
}

// Independent 3D copies, with a bounded transaction and no mutation of source records.
function cad3dArrayPlan(sources,mode,args){
 if(!Array.isArray(sources)||!sources.length||sources.some(r=>!r||!['box','sphere','cylinder','cone','profile2d','boolean'].includes(r.type)||r.bimClass||r.bimClassOverride||r.bimSource2D||r.ifcGuid||r.ifcNativeProps||r.openings?.length))throw Error('ARRAY3D: seleccioná geometrías simples editables, sin vínculos BIM.');
 if(args.some(v=>!Number.isFinite(v)))throw Error('ARRAY3D: parámetros numéricos inválidos');
 const offsets=[];
 if(mode==='rect'){
  if(args.length!==6)throw Error('Uso: ARRAY3D nx ny nz dx dy dz (m)');
  const [nx,ny,nz,dx,dy,dz]=args;
  if(![nx,ny,nz].every(v=>Number.isInteger(v)&&v>=1&&v<=256)||nx*ny*nz<2||(nx*ny*nz-1)*sources.length>256||[dx,dy,dz].some((v,i)=>Math.abs(v)>10000||([nx,ny,nz][i]>1&&v===0)))throw Error('ARRAY3D: cantidades o separaciones inválidas (máx. 256 copias)');
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(i||j||k)offsets.push([i*dx,j*dy,k*dz]);
 }else if(mode==='polar'){
  if(args.length!==4)throw Error('Uso: ARRAYPOLAR3D n ángulo cx cy (m)');
  const [n,angle,cx,cy]=args;
  if(!Number.isInteger(n)||n<2||(n-1)*sources.length>256||Math.abs(angle)>360||angle===0||Math.abs(cx)>10000||Math.abs(cy)>10000)throw Error('ARRAYPOLAR3D: parámetros inválidos (máx. 256 copias)');
  const step=angle/(Math.abs(angle)===360?n:n-1);
  for(let i=1;i<n;i++)offsets.push([i*step,cx,cy]);
 }else throw Error('Tipo de matriz inválido');
 const result=[];
 let meshBudget=0;
 for(const off of offsets)for(const r of sources){
  const x=r.x??0,y=r.y??0,z=r.z??0,rot=r.rot??0;
  if(![x,y,z,rot].every(Number.isFinite))throw Error('ARRAY3D: posición de origen inválida');
  let next;
  if(mode==='rect')next=[x+off[0],y+off[1],z+off[2],rot];
  else {const [deg,cx,cy]=off,a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);next=[cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c,z,((rot+deg)%360+360)%360];}
  if(next.some(v=>!Number.isFinite(v))||next.slice(0,3).some(v=>Math.abs(v)>10000))throw Error('ARRAY3D: posición fuera de rango; no se modificó el modelo');
  meshBudget+=(r.triangles?.length||0)+(r.profilePoints?.length||0)*9;
  if(meshBudget>1200000)throw Error('ARRAY3D: la matriz excede el límite de geometría');
  result.push({source:r,x:next[0],y:next[1],z:next[2],rot:next[3]});
 }
 return result;
}
function cad3dArraySelection(mode,args){
 try{
  const sources=selected.map(id=>records.find(r=>r.id===id&&editableRecord(r)));
  const plan=cad3dArrayPlan(sources,mode,args);
  const copies=plan.map(p=>{
   const copy=cad3dCloneRecord(p.source);
   Object.assign(copy,{x:p.x,y:p.y,z:p.z,rot:p.rot});
   delete copy.id;
   return copy;
  });
  return cad3dCommitSolids([],copies,(mode==='rect'?'ARRAY3D':'ARRAYPOLAR3D')+' · '+copies.length+' copias independientes');
 }catch(e){text(e.message);return false;}
}

// Native faceted solids, using the same validated mesh records as SLICE and REVOLVE.
function cad3dNewPrimitiveMesh(kind,args){
 const dims=kind==='TORUS'?2:3;
 if(!Array.isArray(args)||args.length!==dims+3||args.some(v=>!Number.isFinite(v)))throw Error(kind+': invalid parameters');
 const size=args.slice(0,dims),origin=args.slice(dims);
 if(size.some(v=>v<.01||v>1000)||origin.some(v=>Math.abs(v)>10000))throw Error(kind+': dimensions or coordinates out of range');
 const t=[],emit=(a,b,c)=>t.push(...a,...b,...c);
 if(kind==='TORUS'){
  const [R,r]=size;if(R<=r)throw Error('TORUS: major radius must exceed tube radius');
  const nu=64,nv=32,point=(i,j)=>{const u=2*Math.PI*(i%nu)/nu,v=2*Math.PI*(j%nv)/nv;return [(R+r*Math.cos(v))*Math.cos(u),(R+r*Math.cos(v))*Math.sin(u),r*Math.sin(v)]};
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);emit(a,b,c);emit(a,c,d);}
 }else if(kind==='WEDGE'||kind==='PYRAMID'){
  const [w,d,h]=size;
  const vertices=[[-w/2,-d/2,0],[w/2,-d/2,0],[w/2,d/2,0],[-w/2,d/2,0]];
  let faces;
  if(kind==='WEDGE'){vertices.push([-w/2,-d/2,h],[-w/2,d/2,h]);faces=[[0,3,2,1],[0,1,4],[3,5,2],[0,4,5,3],[1,2,5,4]];}
  else{vertices.push([0,0,h]);faces=[[0,3,2,1],[0,1,4],[1,2,4],[2,3,4],[3,0,4]];}
  for(const face of faces)for(let j=1;j<face.length-1;j++)emit(vertices[face[0]],vertices[face[j]],vertices[face[j+1]]);
 }else throw Error('Unknown primitive');
 return t.map((v,i)=>v+origin[i%3]);
}
function cad3dNumericParameters(raw,n){
 const p=String(raw).trim().split(/[;\s]+/);
 if(p.length!==n||p.some(v=>!/^[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(v)))throw Error('Enter '+n+' numeric parameters separated by semicolons or spaces');
 return p.map(v=>Number(v.replace(',','.')));
}
function cad3dCreateNewPrimitive(kind,raw){
 try{
  if(records.length>=1000||!editableRecord({layerId:currentLayer}))throw Error('Activate an editable layer; model limit 1000 objects');
  const torus=kind==='TORUS',hint=torus?'major radius; tube radius; center X; Y; Z (m)':'width X; depth Y; height; center X; Y; base Z (m)';
  if(!raw){raw=window.prompt(kind+' · '+hint,torus?'1; 0.25; 0; 0; 0':'2; 2; 2; 0; 0; 0');if(raw===null)return false;}
  const t=cad3dUcsMapMesh(cad3dNewPrimitiveMesh(kind,cad3dNumericParameters(raw,torus?5:6)),cad3dUcsWorld(),cad3dUcs);if(t.some(v=>Math.abs(v)>10000))throw Error('Solid outside model bounds');
  return cad3dCommitSolids([], [cad3dMakeSolid(t,{layerId:currentLayer},kind)],kind+' · solid created');
 }catch(e){text(e.message);return false;}
}
function cad3dTransformMesh(t,mode,args){
 if(!Array.isArray(t)||!t.length||t.length%9||!t.every(Number.isFinite))throw Error('Invalid solid mesh');
 if(!args.every(Number.isFinite))throw Error('Invalid transform');
 if(mode==='scale'){
  if(args.length!==6)throw Error('3DSCALE: sx sy sz bx by bz');
  const [sx,sy,sz,bx,by,bz]=args,f=[sx,sy,sz],b=[bx,by,bz];
  if(f.some(v=>v<=0||v>100)||b.some(v=>Math.abs(v)>10000))throw Error('Scale factors must be positive, up to 100');
  return t.map((v,i)=>b[i%3]+(v-b[i%3])*f[i%3]);
 }
 if(mode==='rotate'){
  if(args.length!==5||![0,1,2].includes(args[0]))throw Error('3DROTATE: axis angle bx by bz');
  const [axis,deg,bx,by,bz]=args,b=[bx,by,bz],i=(axis+1)%3,j=(axis+2)%3,c=Math.cos(deg*Math.PI/180),si=Math.sin(deg*Math.PI/180);
  if(Math.abs(deg)>36000||b.some(v=>Math.abs(v)>10000))throw Error('Rotation parameters out of range');
  const out=t.slice();for(let k=0;k<t.length;k+=3){const u=t[k+i]-b[i],v=t[k+j]-b[j];out[k+i]=b[i]+u*c-v*si;out[k+j]=b[j]+u*si+v*c;}return out;
 }
 throw Error('Unknown transformation');
}
function cad3dTransformSelection(mode,raw){
 try{
  const chosen=records.filter(r=>selected.includes(r.id)&&editableRecord(r));
  if(!chosen.length||chosen.length!==selected.length||chosen.some(r=>r.bimClass||r.bimClassOverride||r.bimLevel||r.bimSource2D||r.ifcGuid||r.ifcNativeProps||r.openings?.length||!['box','sphere','cylinder','cone','profile2d','boolean'].includes(r.type)))throw Error('Select editable non-BIM solids; native BIM objects keep their geometry and links');
  const rotate=mode==='rotate',label=rotate?'3DROTATE':'3DSCALE';
  if(!raw){raw=window.prompt(label+(rotate?' · X/Y/Z axis; angle; base X; Y; Z':' · scale X; Y; Z; base X; Y; Z'),rotate?'Z; 90; 0; 0; 0':'2; 2; 2; 0; 0; 0');if(raw===null)return false;}
  let args;
  if(rotate){const m=raw.trim().match(/^([XYZ])[;\s]+(.+)$/i);if(!m)throw Error('3DROTATE: X/Y/Z angle bx by bz');args=['XYZ'.indexOf(m[1].toUpperCase()),...cad3dNumericParameters(m[2],4)];}
  else args=cad3dNumericParameters(raw,6);
  const results=chosen.map(r=>{const t=cad3dUcsMapMesh(cad3dTransformMesh(cad3dUcsMapMesh(cad3dSolidTriangles(r),cad3dUcs,cad3dUcsWorld()),mode,args),cad3dUcsWorld(),cad3dUcs);if(t.some(v=>!Number.isFinite(v)||Math.abs(v)>10000))throw Error('Result outside model bounds');const next=cad3dMakeSolid(t,r,r.name||label);for(const k of ['materialId','materialColor','color'])if(r[k]!=null)next[k]=r[k];return next;});
  return cad3dCommitSolids(chosen.map(r=>r.id),results,label+' · transformed solid mesh');
 }catch(e){text(e.message);return false;}
}
function cad3dBimRecordClass(r){
 return String(r.bimClassOverride||r.bimClass||r.ifcClass||(r.type==='slab'&&r.slabKind==='roof'?'Roof':r.type||'Other')).trim();
}
function cad3dBimSelectBy(field,raw){
 const key=r=>field==='level'?String(r.bimLevel?.name||''):cad3dBimRecordClass(r);
 const eligible=records.filter(r=>editableRecord(r));
 const values=[...new Set(eligible.map(key).filter(Boolean))].sort();
 if(!values.length)return text('No editable '+field+' values in this model');
 if(!raw){raw=window.prompt('BIMSELECT'+field.toUpperCase()+' · '+values.join(' / '),values[0]);if(raw===null)return;}
 const matches=eligible.filter(r=>key(r).toLowerCase()===raw.trim().toLowerCase());
 if(!matches.length)return text('No matching objects; selection unchanged');
 setPlacement(null);selected=matches.map(r=>r.id);selectedOpeningId=null;highlight();renderProps();text(matches.length+' objects selected · '+raw);
}
function cad3dBimLevelRows(list){
 const levels=new Map();
 for(const r of list){const name=r.bimLevel?.name||'Unassigned',elevation=r.bimLevel?.elevation??null,k=JSON.stringify([name,elevation]);if(!levels.has(k))levels.set(k,{name,elevation,objects:0,openings:0});const row=levels.get(k);row.objects++;row.openings+=(r.openings||[]).length+(r.slabPolyHoles||[]).length;}
 return [...levels.values()].sort((a,b)=>(a.elevation??Infinity)-(b.elevation??Infinity)||a.name.localeCompare(b.name));
}
function cad3dBimLevelsReport(){
 const levels=cad3dBimLevelRows(records);
 if(!levels.length)return text('BIMLEVELS: no objects');
 download('CAD2D3D-BIM-levels.csv',cad3dReportCSV([['Level','Elevation (m)','Objects','Hosted openings'],...levels.map(r=>[r.name,r.elevation??'',r.objects,r.openings])]),'text/csv;charset=utf-8');
 text('BIMLEVELS · '+levels.length+' level groups exported');
}


// Session-local UCS: orthonormal right-handed frame in world coordinates.
function cad3dUcsWorld(){return {origin:[0,0,0],axes:[[1,0,0],[0,1,0],[0,0,1]]};}
var cad3dUcs=cad3dUcsWorld(),cad3dUcsPrevious=cad3dUcsWorld(),cad3dUcsNames=new Map(),cad3dUcsIcon=true;
function cad3dUcsDot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0);}
function cad3dUcsCross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function cad3dUcsUnit(a){const n=Math.hypot(...a);if(!Number.isFinite(n)||n<1e-9)throw Error('UCS: points must be distinct and non-collinear');return a.map(v=>v/n);}
function cad3dUcsFrame(o,p,q){
 if([o,p,q].some(v=>!Array.isArray(v)||v.length!==3||v.some(n=>!Number.isFinite(n)||Math.abs(n)>10000)))throw Error('UCS: invalid coordinates');
 const x=cad3dUcsUnit(p.map((v,i)=>v-o[i])),z=cad3dUcsUnit(cad3dUcsCross(x,q.map((v,i)=>v-o[i]))),y=cad3dUcsCross(z,x);
 return {origin:o.slice(),axes:[x,y,z]};
}
function cad3dUcsToWorld(p,f=cad3dUcs,vector=false){return [0,1,2].map(i=>(vector?0:f.origin[i])+f.axes.reduce((sum,a,j)=>sum+a[i]*p[j],0));}
function cad3dUcsToLocal(p,f=cad3dUcs,vector=false){const d=p.map((v,i)=>v-(vector?0:f.origin[i]));return f.axes.map(a=>cad3dUcsDot(a,d));}
function cad3dUcsMapMesh(t,from,to){const out=[];for(let i=0;i<t.length;i+=3)out.push(...cad3dUcsToWorld(cad3dUcsToLocal(t.slice(i,i+3),from),to));return out;}
function cad3dUcsRotateFrame(f,axis,angle){
 if(![0,1,2].includes(axis)||!Number.isFinite(angle)||Math.abs(angle)>36000)throw Error('UCS: invalid rotation');
 const j=(axis+1)%3,k=(axis+2)%3,c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180),axes=f.axes.map(a=>a.slice());
 axes[j]=f.axes[j].map((v,i)=>v*c+f.axes[k][i]*s);axes[k]=f.axes[k].map((v,i)=>v*c-f.axes[j][i]*s);
 return {origin:f.origin.slice(),axes};
}
function cad3dUcsRayPlane(o,d,f=cad3dUcs){const den=cad3dUcsDot(d,f.axes[2]);if(Math.abs(den)<1e-8)return null;const t=cad3dUcsDot(f.origin.map((v,i)=>v-o[i]),f.axes[2])/den;return t<0?null:o.map((v,i)=>v+d[i]*t);}
function cad3dUcsSet(f){if(placing)setPlacement(null);cad3dUcsPrevious=cad3dUcs;cad3dUcs=f;cad3dDrawUcsIcon();text('UCS · origin '+f.origin.map(v=>v.toFixed(3)).join(', ')+' m · coordinate transforms use local axes');}
function cad3dUcsCommand(raw){
 try{
  if(!raw){raw=window.prompt('UCS: World / Previous / Origin x y z / X angle / Y angle / Z angle / 3point (9 WCS coordinates) / Save name / Restore name','World');if(raw===null)return;}
  const m=raw.trim().match(/^(\S+)(?:\s+(.+))?$/),op=m?.[1].toUpperCase();let arg=m?.[2]||'';
  if(!arg&&['O','ORIGIN','X','Y','Z','3','3POINT','SAVE','RESTORE'].includes(op)){arg=window.prompt('UCS '+op,({O:'0 0 0',ORIGIN:'0 0 0',X:'90',Y:'90',Z:'90','3':'0 0 0 1 0 0 0 1 0','3POINT':'0 0 0 1 0 0 0 1 0',SAVE:'New UCS',RESTORE:[...cad3dUcsNames.keys()][0]||''})[op]);if(arg===null)return;}
  if(op==='W'||op==='WORLD')return cad3dUcsSet(cad3dUcsWorld());
  if(op==='P'||op==='PREVIOUS')return cad3dUcsSet(cad3dUcsPrevious);
  if(op==='O'||op==='ORIGIN'){const origin=cad3dNumericParameters(arg,3);if(origin.some(v=>!Number.isFinite(v)||Math.abs(v)>10000))throw Error('UCS origin outside model bounds');return cad3dUcsSet({origin,axes:cad3dUcs.axes.map(a=>a.slice())});}
  if(['X','Y','Z'].includes(op))return cad3dUcsSet(cad3dUcsRotateFrame(cad3dUcs,'XYZ'.indexOf(op),cad3dNumericParameters(arg,1)[0]));
  if(op==='3'||op==='3POINT'){const p=cad3dNumericParameters(arg,9);return cad3dUcsSet(cad3dUcsFrame(p.slice(0,3),p.slice(3,6),p.slice(6,9)));}
  if(op==='SAVE'){if(!arg.trim()||arg.length>80||cad3dUcsNames.size>=100&&!cad3dUcsNames.has(arg.toUpperCase()))throw Error('UCS: invalid name or limit reached');cad3dUcsNames.set(arg.toUpperCase(),cad3dUcs);return text('UCS saved for this session · '+arg);}
  if(op==='RESTORE'){const f=cad3dUcsNames.get(arg.toUpperCase());if(!f)throw Error('Unknown named UCS');return cad3dUcsSet(f);}
  if(op==='LIST')return text('Named UCS (session): '+([...cad3dUcsNames.keys()].join(', ')||'none'));
  throw Error('UCS: World / Previous / Origin / X / Y / Z / 3point / Save / Restore / List');
 }catch(e){text(e.message);return false;}
}
function cad3dDrawUcsIcon(){
 if(!root||(!camera&&!fallbackCanvas))return;
 const view=root.querySelector('.view');if(!view)return;
 let svg=view.querySelector('.cad3dUcsAxes');if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','cad3dUcsAxes');svg.setAttribute('aria-hidden','true');svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4';view.append(svg);}
 if(!cad3dUcsIcon){svg.style.display='none';return;}
 svg.style.display='block';const w=view.clientWidth,h=view.clientHeight;if(!w||!h)return;svg.setAttribute('viewBox','0 0 '+w+' '+h);
 const size=Math.max(.05,worldPerPixel(view)*35),project=p=>pointOnScreen({x:p[0],y:p[1],z:p[2]},view),o=project(cad3dUcs.origin);
 const ends=cad3dUcs.axes.map(a=>project(cad3dUcs.origin.map((v,i)=>v+a[i]*size)));
 if(![o,...ends].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))){svg.replaceChildren();return;}
 svg.innerHTML=ends.map((p,i)=>'<path d="M'+o.x+' '+o.y+' L'+p.x+' '+p.y+'" stroke="'+['#e15a50','#61c878','#629df0'][i]+'" stroke-width="2" fill="none"/><text x="'+(p.x+3)+'" y="'+(p.y-3)+'" font-size="12" fill="'+['#e15a50','#61c878','#629df0'][i]+'">'+['X','Y','Z'][i]+'</text>').join('');
}
function cad3dUcsMove(raw){
 try{
  if(!raw){if(!selected.length)return text('3DMOVE: select editable objects first');setPlacement('move3d');return text('3DMOVE · select base and destination on UCS plane, or type X,Y,Z then @dx,dy,dz');}
  const axis=raw.trim().match(/^([XYZ])\s+(.+)$/i),comma=raw.trim().match(/^([-+]?(?:\d+(?:\.\d*)?|\.\d+)),\s*([-+]?(?:\d+(?:\.\d*)?|\.\d+)),\s*([-+]?(?:\d+(?:\.\d*)?|\.\d+))$/);
  const local=axis?[0,1,2].map(i=>i==='XYZ'.indexOf(axis[1].toUpperCase())?cad3dNumericParameters(axis[2],1)[0]:0):comma?comma.slice(1).map(Number):cad3dNumericParameters(raw,3);
  const delta=cad3dUcsToWorld(local,cad3dUcs,true);
  const ok=cad3dMoveXYZ(...delta);if(ok===true&&placing==='move3d')setPlacement(null);return ok;
 }catch(e){text(e.message);return false;}
}
function cad3dUcsMovePoint(p){
 if(!firstPoint){firstPoint=p;text('3DMOVE · destination in UCS or @dx,dy,dz');return;}
 const ok=cad3dMoveXYZ(p.x-firstPoint.x,p.y-firstPoint.y,p.z-firstPoint.z);if(ok===true)setPlacement(null);
}
function cad3dUcsPointInput(raw,base,f=cad3dUcs){
 const relative=raw.startsWith('@'),tokens=raw.replace(/^@/,'').split(',').map(v=>v.trim());
 if(tokens.length!==3||tokens.some(v=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)))return null;
 if(relative&&!base)throw Error('Specify base point first');
 const q=cad3dUcsToWorld(tokens.map(Number),f,relative).map((v,i)=>v+(relative?[base.x,base.y,base.z][i]:0));
 if(q.some(v=>!Number.isFinite(v)||Math.abs(v)>10000))throw Error('Point outside model bounds');
 return {x:q[0],y:q[1],z:q[2]};
}

function run3DCommand(){
 var input=root.querySelector('#cad3dCommand'),raw=input.value.trim().replace(/^\._?(?=[A-Za-z]|3D)|^_(?=[A-Za-z]|3D)/i,'');input.value='';
 if(window.BlacklineShortcutMenu?.command(raw,text))return;
 if(raw&&!placing&&/^[A-Z][A-Z0-9]*(?:\s+[A-Z]+)?$/i.test(raw)&&!/^SHORTCUTMENU/i.test(raw))cad3dLastCommand=raw.toUpperCase();
 const snapCmd=raw.match(/^(3DOSMODE|3DOSNAP|-3DOSNAP)(?:\s+(\d+))?$/i);if(snapCmd){if(snapCmd[2]!==undefined)cad3dSetSnapMode(Number(snapCmd[2]));else cad3dSnapSettings();return;}
 const snapOverride={ZVER:2,ZMID:4,ZCEN:8,ZNEA:64}[raw.toUpperCase()];if(snapOverride){cad3dSnapOverride=snapOverride;text('3D snap override · next XYZ point (WebGL)');return;}
 const saveTimeCommand=raw.match(/^SAVETIME(?:\s+(\d+))?$/i);if(saveTimeCommand){const v=saveTimeCommand[1]??window.prompt('SAVETIME (minutes)',String(cad3dSaveTime()));if(v!==null)cad3dSetSaveTime(v);return;}
 const ucsCommand=raw.match(/^(UCS|UCSMAN|UCSICON|3DMOVE|MOVE3D|ROTATEX|ROTATEY|ROTATEZ)(?:\s+(.+))?$/i);
 if(ucsCommand){const cmd=ucsCommand[1].toUpperCase(),arg=ucsCommand[2]||'';if(cmd==='UCS'||cmd==='UCSMAN')return cad3dUcsCommand(arg||(cmd==='UCSMAN'?'LIST':''));if(cmd==='UCSICON'){cad3dUcsIcon=arg.toUpperCase()==='ON'?true:arg.toUpperCase()==='OFF'?false:!cad3dUcsIcon;cad3dDrawUcsIcon();return text('UCSICON '+(cad3dUcsIcon?'ON':'OFF'));}if(cmd==='3DMOVE'||cmd==='MOVE3D')return cad3dUcsMove(arg);if(/^ROTATE[XYZ]$/.test(cmd)){let params=arg;if(!params){params=window.prompt(cmd+' · angle; base X; Y; Z (UCS)','90; 0; 0; 0');if(params===null)return;}return cad3dTransformSelection('rotate',cmd.at(-1)+' '+params);}}
 if(typeof placing!=='undefined'&&placing==='move3d'&&!raw){setPlacement(null);return text('3DMOVE cancelled');}
 if(typeof placing!=='undefined'&&placing==='move3d'&&raw){try{const p=cad3dUcsPointInput(raw,firstPoint);if(p)return cad3dUcsMovePoint(p);}catch(e){return text(e.message);}}
 const newCommand=raw.match(/^(WEDGE|PYRAMID|TORUS|3DROTATE|ROTATE3D|3DSCALE|BIMSELECTLEVEL|BIMSELECTCLASS|BIMLEVELS)(?:\s+(.+))?$/i);
 if(newCommand){const cmd=newCommand[1].toUpperCase(),args=newCommand[2]||'';if(['WEDGE','PYRAMID','TORUS'].includes(cmd))return cad3dCreateNewPrimitive(cmd,args);if(['3DROTATE','ROTATE3D','3DSCALE'].includes(cmd))return cad3dTransformSelection(cmd==='3DSCALE'?'scale':'rotate',args);if(cmd==='BIMLEVELS')return cad3dBimLevelsReport();return cad3dBimSelectBy(cmd==='BIMSELECTLEVEL'?'level':'class',args);}
 var arrayCommand=raw.match(/^(ARRAY3D|ARRAYRECT3D|MATRIZ3D|ARRAYPOLAR3D|MATRIZPOLAR3D)(?:\s+(.*))?$/i);
 if(arrayCommand){
  const polar=/POLAR/i.test(arrayCommand[1]),args=(arrayCommand[2]||'').trim().split(/[\s;]+/).filter(Boolean);
  if(args.length!==(polar?4:6)||args.some(v=>!/^[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(v)))return text(polar?'Uso: ARRAYPOLAR3D n ángulo cx cy (m)':'Uso: ARRAY3D nx ny nz dx dy dz (m)');
  cad3dArraySelection(polar?'polar':'rect',args.map(v=>Number(v.replace(',','.'))));return;
 }
 var radiusCommand=raw.match(/^(?:RADIO|RADIUS|RRECT|RECTREDONDEADO)\s+(\d+(?:[.,]\d+)?|[.,]\d+)$/i);
 if(radiusCommand){var radius=Number(radiusCommand[1].replace(',','.'));if(!Number.isFinite(radius)||radius<=0||radius>500)return text('Radio inválido');cad3dRoundRectRadius=radius;if(/^(RRECT|RECTREDONDEADO)/i.test(raw))action('roundrect');else text('Radio de esquinas: '+radius+' m');return;}
 var edgeCommand=raw.match(/^(FILLETEDGE|CHAMFEREDGE)(?:\s+([0-9]+(?:[.,][0-9]+)?|[.,][0-9]+))?$/i);
 if(edgeCommand){cad3dEdgeSelection(edgeCommand[1].toUpperCase()==='FILLETEDGE'?'fillet':'chamfer',edgeCommand[2]);return;}

 var mirrorCommand=raw.match(/^MIRROR3D\s+([XYZ])\s+([-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+))(?:\s+(COPY|REPLACE))?$/i);
 if(mirrorCommand){cad3dMirrorSelection(mirrorCommand[1].toLowerCase(),Number(mirrorCommand[2].replace(',','.')),String(mirrorCommand[3]||'COPY').toUpperCase()!=='REPLACE');return;}
 if(/^3DF?ORBIT$/i.test(raw)){cad3dGiroSelect('free');return;}
 if(/^3DWALK$/i.test(raw)){setViewPreset('walk');return;}
 if(cad3dViewAlias(raw))return;
 if(!raw){
  if(['line','polyline'].includes(placing)){cad3dFinishPolyline();return;}
  if(['wall','door','window','opening'].includes(placing)){
   if(['line','polyline'].includes(placing)){cad3dFinishPolyline();return;}
  var finished=placing;setPlacement(null);text(finished.toUpperCase()+' finalizado');
  }
  return;
 }
 var upper=raw.toUpperCase(),number=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
 // X/Y distances in metres. A comma is a decimal separator when the pair uses ×.
 if(firstPoint&&cad3dIsRectangle(placing)){
  var dim=raw.match(/^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))\s*[x×;]\s*([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))$/i);
  if(dim){
   var w=Number(dim[1].replace(',','.')),d=Number(dim[2].replace(',','.'));
   if(!Number.isFinite(w)||!Number.isFinite(d))return text('Ingresá medidas finitas');
   placePoint({x:firstPoint.x+w,y:firstPoint.y+d,z:0});return;
  }
 }

 if(placing==='rotate'&&number.test(raw)){
  var angle=Number(raw);
  if(!Number.isFinite(angle))return text('Ingresá un ángulo válido');
  records.filter(function(r){return selected.includes(r.id)&&editableRecord(r);}).forEach(function(r){r.rot=((r.rot||0)+angle)%360;});
  redraw();renderProps();setPlacement(null);text('Rotación aplicada · '+angle+'°');return;
 }
 var relative=raw.startsWith('@'),xy=raw.replace(/^@/,'').split(',').map(function(v){return v.trim();});
 if(placing&&xy.length===2&&xy.every(function(v){return number.test(v);})&&!['door','window','opening','rotate'].includes(placing)){
  var x=Number(xy[0]),y=Number(xy[1]);
  if(!Number.isFinite(x)||!Number.isFinite(y))return text('Ingresá coordenadas válidas');
  var lastDraft=cad3dDraftProfile.length?cad3dDraftProfile[cad3dDraftProfile.length-1]:null;
  var base=lastDraft?{x:lastDraft[0],y:lastDraft[1]}:firstPoint;
  if(relative&&!base)return text('Indicá primero un punto base para usar coordenadas relativas');
  if(relative){x+=base.x;y+=base.y;}
  placePoint({x:x,y:y,z:0});return;
 }
 if(firstPoint&&number.test(raw)&&['wall','move','copy','dist'].includes(placing)){
  var distance=Number(raw),p=cursorPoint||firstPoint,dx=p.x-firstPoint.x,dy=p.y-firstPoint.y,len=Math.hypot(dx,dy);
  if(!Number.isFinite(distance)||distance<=0)return text('Ingresá una distancia positiva');
  placePoint({x:firstPoint.x+(len?dx/len:1)*distance,y:firstPoint.y+(len?dy/len:0)*distance,z:0});return;
 }
 var aliases={L:'line',PL:'polyline',PLINE:'polyline',A:'arc',POLI:'polyline',POLILINEA:'polyline',RECT:'rectangle',REC:'rectangle',RECTANG:'rectangle',EL:'ellipse',ELIPSE:'ellipse',OVALO:'ellipse',RRECT:'roundrect',RECTREDONDEADO:'roundrect',C:'circle',CIRCULO:'circle',ARC:'arc',ARCO:'arc',MURO:'wall',LOSA:'slab',PISO:'floor',PLATFORM:'floor',SOL:'sun',PUERTA:'door',VENTANA:'window',VANO:'opening',ESCALERA:'stair',BARANDA:'railing',PASAMANOS:'railing',SUSTRACCION:'subtract',RESTAR:'subtract',M:'move',CO:'copy',CP:'copy',RO:'rotate',E:'erase',EXT:'extrude',EXTRUDE:'extrude',EXTRUIR:'extrude',EF:'extrudeface',EXTRUDEFACE:'extrudeface',BORRAR:'erase',DI:'dist',UNI:'union',SU:'subtract',IN:'intersect',SL:'slice',INF:'interfere',P:'pan',LA:'layer',OS:'osnap',CH:'properties',PR:'properties',U:'undo',DYNMODE:'dyn',MATERIALES:'materials',MAT:'materials',REV:'revolve',CYL:'cylinder'};
 var command=Object.prototype.hasOwnProperty.call(aliases,upper)?aliases[upper]:upper.toLowerCase();
 if(command==='undo'){cad3dUndo();return;}
 if(command==='redo'){cad3dRedo();return;}
 if(command==='properties'){if(!selected.length)return text('Select objects to inspect properties');focus3DProperties();return;}
 if(Object.prototype.hasOwnProperty.call(draftModes,command)){toggleDraftMode(command);return;}
 if(['losacorte','slabcut','cortelosa'].includes(command)){cad3dCutSlabPolyline();return;}
 if(['massprop','list','li','propiedades3d','list3d'].includes(command)){cad3dMassReport();return;}
 if(command==='layiso'||command==='layuniso'){cad3dIsolateLayers(command==='layuniso');return;}
 if(command==='laymrg'){cad3dMergeLayer();return;}if(command==='layselect'){cad3dSelectLayer();return;}
 if(['interfere','interferencia','interferencias','clash'].includes(command)){cad3dInterferenceReport();return;}
 if(command==='check3d'||command==='verify3d'){verify3DSolids();return;}
 if(['corte2d','seccion2d','section2d','sectionto2d','cortea2d'].includes(command)){cad3dSectionTo2D();return;}
 if(['cortealamina','cortelamina','sectiontolayout','cortelam'].includes(command)){cad3dSectionTo2D({toLayout:true});return;}
 if(['actualizarcortes','updatesections','refreshsections','cortesvivos'].includes(command)){cad3dSectionsRefresh(false);return;}
 if(['bim','bim3d','bimcsv'].includes(command)){cad3dBimInventory('csv');return;}
 if(command==='bimjson'){cad3dBimInventory('json');return;}
 if(['bimlevel','bimnivel'].includes(command)){cad3dAssignBimLevel();return;}
 if(['wallfrom','convertwall','objecttowall'].includes(command)){cad3dConvertSelectionToWall();return;}
 if(['bimwall','bimwalllayers'].includes(command)){cad3dEditBimWall();return;}
 if(command==='bimcolumn'){cad3dCreateBimStructure('Column');return;}
 if(command==='bimbeam'){cad3dCreateBimStructure('Beam');return;}
 if(['bimfooting','bimfoundation'].includes(command)){cad3dCreateBimStructure('Footing');return;}
 if(['bimqto','bimquantities'].includes(command)){cad3dBimQTO();return;}
 if(['planillaaberturas','tablaaberturas','doorschedule','windowschedule','openingschedule','planilla'].includes(command)){cad3dScheduleTo2D();return;}
 if(viewPresets.some(function(v){return v[0]===command;})){setViewPreset(command);return;}
 if(command==='layer'||command==='capas'){root.querySelector('.layerPanel select').focus();return;}
 if(command==='select'||command==='cancel'){setPlacement(null);text('Selección activa');return;}
 if(command==='pan'){text('Paneo: arrastrá con el botón central o derecho');return;}
 if(command==='wireframe'||command==='shaded'){setVisualStyle(command==='wireframe'?'wire3d':'shaded');return;}
 if(!action(command)){if(cad3dLastCommand===raw.toUpperCase())cad3dLastCommand='';text('Comando 3D desconocido: '+raw);}
}
function action(a,presetId){
 var lightCommands={pointlight:'point',spotlight:'spot',distantlight:'distant',downlight:'ceiling',luzcenital:'ceiling',luzglobular:'globe',globelight:'globe',panelight:'panel',panellight:'panel',linearlight:'linear'};
 if(Object.prototype.hasOwnProperty.call(lightCommands,a)){cad3dLightCreate(lightCommands[a]);return true;}
 if(a==='lightlist'){root.querySelector('.cad3dLightsPanel')?.scrollIntoView({block:'nearest'});root.querySelector('[data-light-select]')?.focus();return true;}
 if(a==='materials'){cad3dShowMaterials();return true;}
 if(['new','qnew','save','qsave','saveas','import','plot','print','copias','backup'].includes(a)){cad3dFileAction(({qnew:'new',qsave:'save',print:'plot',copias:'bak',backup:'bak'})[a]||a);return true;}
 if(a==='select'){cad3dMaterialPaint=false;cad3dMaterialRender();cad3dNavigationTool='select';root.querySelector('.view')?.classList.remove('cad3dPanning');cad3dSyncCompactBars();setPlacement(null);text('Select · elegí un objeto 3D');return true;}
 if(a==='extrude'){cad3dExtrudeSelection();return true;}
 if(['revolve','revolucion'].includes(a)){cad3dRevolveSelection();return true;}
 if(a==='loft'){cad3dLoftSelection();return true;}
 if(a==='sweep'||a==='barrido'){cad3dSweepSelection();return true;}
 if(['voidextrude','extrusionvacia','vacio'].includes(a)){cad3dVoidSelection();return true;}
 if(['slice','cortesolido'].includes(a)){cad3dSliceSelection();return true;}
 if(['shell','vaciado','vaciar'].includes(a)){cad3dShellSelection();return true;}
 if(['extrudeface','presspull','offsetface'].includes(a)){setPlacement('extrudeface');text(a.toUpperCase()+' · BOX: indicá distancia en Height (m) y elegí una cara');return true;}
 if(a==='3dmove'){text('Uso: 3DMOVE dx dy dz (metros)');return true;}
 if(a==='mirror3d'){text('Uso: MIRROR3D X|Y|Z coordenada [COPY|REPLACE]');return true;}
 if(['box','sphere','cylinder','cone','dist','floor','line','polyline','rectangle','ellipse','roundrect','circle','arc'].includes(a)||Object.prototype.hasOwnProperty.call(ARCH_STYLES,a)){
  if(!renderer&&!fallbackCanvas)text('Todavía se está iniciando el visor 3D');
  else{
   if(['stair','railing'].includes(a)&&!cad3dStairsBetaEnabled){text('Escaleras/Barandas BETA desactivadas en la galería');return true;}
   if(presetId)activePreset[a]=presetId;
   else if(a==='slab')activePreset.slab='floor-20';
   setPlacement(a);if(!root.querySelector('.archPalette').hidden)showArchPalette(false);
  }
  return true;
 }
 if(['move','copy','rotate','erase'].includes(a)){
  if(!selected.some(function(id){return records.some(function(r){return r.id===id&&editableRecord(r);});})){text('Seleccioná los objetos que querés modificar');return true;}
  if(a==='erase'){
   records=records.filter(function(r){return !selected.includes(r.id)||!editableRecord(r);});
   selected=[];setPlacement(null);redraw();renderProps();text('Objetos eliminados');
  }else{
   setPlacement(a);
   if(a==='rotate')root.querySelector('#cad3dCommand').focus();
  }
  return true;
 }
 if(['union','subtract','intersect'].includes(a)){setPlacement(null);booleanBox(a);return true;}
 if(a==='sun'){sunSettings.enabled=!sunSettings.enabled;applySunSettings();text('Sun / Shadows '+(sunSettings.enabled?'ON':'OFF'));return true;}
 if(a==='sketch')setSketchStyle(isCad3DSketch(renderStyle)?'shaded-edges':'sketch');
 else if(a==='shot')exportViewPNG();
 else if(a==='sketchSvg')exportSketchSVG();
 else if(a==='obj')exportOBJ();
 else if(['3mf','3mfout','export3mf'].includes(a))exportMeshExchange('3mf');
 else if(['ply','plyout','exportply'].includes(a))exportMeshExchange('ply');
 else if(['off','offout','exportoff'].includes(a))exportMeshExchange('off');
 else if(['wrl','vrml','exportwrl'].includes(a))exportMeshExchange('wrl');
 else if(['xyz','xyzout','exportxyz'].includes(a))exportMeshExchange('xyz');
 else if(['glb','glbout','exportglb'].includes(a))exportMeshExchange('glb');
 else if(['ifcout','ifcexport','exportifc'].includes(a))exportIFC();
 else if(['computo','computos','computometrico','bimschedule'].includes(a))cad3dExportSchedule();
 else if(['ifcmesh','ifcteselado'].includes(a))exportIFCMesh();
 else if(['dae','daeout','collada'].includes(a))cad3dExportScene('dae');
 else if(['3ds','3dsout','export3ds'].includes(a))cad3dExportScene('3ds');
 else if(['fbx','fbxout','exportfbx'].includes(a))cad3dExportScene('fbx');
 else if(['gltf','gltfout'].includes(a))cad3dExportScene('gltf');
 else if(['stl','stlout','exportstl'].includes(a))exportSTL();
 else if(a==='dxf')exportDXF();
 else if(a==='json')exportJSON();
 else if(a==='open'||a==='abrir')root.querySelector('.fileInput').click();
 else if(a==='cad')root.querySelector('.cadInput').click();
 else if(a==='plan')useOpenCAD2D();
 else if(a==='bimfrom2d')buildBimFromOpenCAD2D();
 else return false;
 return true;
}
function download(filename,content,type){
 var blob=new Blob([content],{type:type||'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob);
 var a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1200);
}
function trianglesWorld(fn){
 var p=new T.Vector3();
 visitMeshes(function(m){
  var g=m.geometry,attr=g.getAttribute('position'),index=g.index;
  var n=index?index.count:attr.count;
  for(var i=0;i+2<n;i+=3){
   var points=[];
   for(var j=0;j<3;j++){var at=index?index.getX(i+j):i+j;p.fromBufferAttribute(attr,at).applyMatrix4(m.matrixWorld);points.push([p.x,p.y,p.z]);}
   fn(points,m.userData.owner,m);
  }
 });
}
// Portable mesh exchange, coordinates in metres. GLB converts Z-up to Y-up.
function cad3dEncodeMesh(triangles,format){
 if(!triangles.length||triangles.length>120000)throw Error('Exportación: cantidad de caras no admitida (máx. 120.000)');
 if(triangles.some(t=>t.length!==3||t.some(p=>p.length!==3||!p.every(Number.isFinite))))throw Error('Coordenadas de exportación inválidas');
 const n=triangles.length*3;
 // VRML 2 uses Y-up and metres; XYZ is a geometry-only vertex cloud in native Z-up metres.
 if(format==='wrl'||format==='xyz'){
  const pts=[],faces=[],ids=new Map();
  for(const t of triangles){const ix=t.map(p=>{const q=format==='wrl'?[p[0],p[2],-p[1]]:p;const k=q.map(x=>String(x)).join(' ');if(!ids.has(k)){ids.set(k,pts.length);pts.push(k);}return ids.get(k);});if(new Set(ix).size===3)faces.push(ix);}
  if(format==='xyz')return pts.join('\n')+'\n';
  if(!faces.length)throw Error('VRML: sin caras válidas');
  return '#VRML V2.0 utf8\n# CAD2D3D · metres · Y-up\nShape { geometry IndexedFaceSet { solid FALSE coord Coordinate { point [\n'+pts.join(',\n')+'\n] } coordIndex [\n'+faces.map(f=>f.join(', ')+', -1').join(',\n')+'\n] } }\n';
 }
 if(format==='ply'||format==='off'){
  const vertices=triangles.flat().map(p=>p.map(x=>String(+x.toPrecision(12))).join(' '));
  const faces=triangles.map((_,i)=>'3 '+[3*i,3*i+1,3*i+2].join(' '));
  const header=format==='ply'?['ply','format ascii 1.0','comment CAD2D3D coordinates in metres','element vertex '+n,'property double x','property double y','property double z','element face '+triangles.length,'property list uchar int vertex_indices','end_header']:['OFF',n+' '+triangles.length+' 0'];
  return [...header,...vertices,...faces].join('\n')+'\n';
 }
 if(format!=='glb')throw Error('Formato de exportación inválido');
 const positions=new Float32Array(n*3),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let i=0;
 for(const t of triangles)for(const p of t){const v=[p[0],p[2],-p[1]];for(let k=0;k<3;k++){positions[i]=v[k];const f=positions[i++];if(!Number.isFinite(f))throw Error('Coordenada fuera del rango GLB');min[k]=Math.min(min[k],f);max[k]=Math.max(max[k],f);}}
 const j={asset:{version:'2.0',generator:'CAD2D3D Blackline'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},mode:4}]}],buffers:[{byteLength:positions.byteLength}],bufferViews:[{buffer:0,byteOffset:0,byteLength:positions.byteLength,target:34962}],accessors:[{bufferView:0,componentType:5126,count:n,type:'VEC3',min,max}]};
 const raw=new TextEncoder().encode(JSON.stringify(j)),padded=(raw.length+3)&~3,total=12+8+padded+8+positions.byteLength,buffer=new ArrayBuffer(total),d=new DataView(buffer),u=new Uint8Array(buffer);
 d.setUint32(0,0x46546c67,true);d.setUint32(4,2,true);d.setUint32(8,total,true);d.setUint32(12,padded,true);d.setUint32(16,0x4e4f534a,true);u.fill(32,20,20+padded);u.set(raw,20);
 d.setUint32(20+padded,positions.byteLength,true);d.setUint32(24+padded,0x004e4942,true);for(let k=0;k<positions.length;k++)d.setFloat32(28+padded+k*4,positions[k],true);
 return buffer;
}
/* Experimental IFC4 tessellated exchange, not certified or parametric. */
function cad3dEncodeIFC(items,randomBytes){
 const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
 const validGuid=g=>typeof g==='string'&&/^[0-3][A-Za-z0-9_$]{21}$/.test(g);
 const reserved=new Set(items.filter(item=>item.triangles?.length&&validGuid(item.ifcGuid)).map(item=>item.ifcGuid)),used=new Set();
 function guid(preferred){
  if(validGuid(preferred)&&!used.has(preferred)){used.add(preferred);return "'"+preferred+"'";}
  const b=randomBytes();if(b.length!==16)throw Error('IFC GUID');let x=0n;for(const v of b)x=(x<<8n)|BigInt(v);
  // Allocate a distinct ID even when a supplied random generator repeats.
  for(let attempt=0;attempt<=reserved.size+used.size;attempt++){
   let n=x,g='';for(let i=0;i<22;i++){g=alphabet[Number(n&63n)]+g;n>>=6n;}
   if(!reserved.has(g)&&!used.has(g)){used.add(g);return "'"+g+"'";}
   x=(x+1n)&((1n<<128n)-1n);
  }
  throw Error('IFC GUID allocation failed');
 }
 function str(v){let s="'";for(const c of String(v??'').slice(0,200)){const n=c.codePointAt(0);if(c==="'")s+="''";else if(n>=32&&n<=126&&c!=='\\')s+=c;else if(n<=65535)s+='\\X2\\'+n.toString(16).padStart(4,'0').toUpperCase()+'\\X0\\';else s+='\\X4\\'+n.toString(16).padStart(8,'0').toUpperCase()+'\\X0\\';}return s+"'";}
 function num(v){if(!Number.isFinite(v))throw Error('IFC: coordenada inválida');let n=Number(v.toPrecision(12)).toString().toUpperCase();return n.includes('.')?n:n.includes('E')?n.replace('E','.E'):n+'.';}
 if(!items.length||items.length>1000)throw Error('IFC: sin objetos o más de 1.000 objetos');
 const data=[],add=(type,args)=>{data.push('#'+(data.length+1)+'='+type+'('+args+');');return '#'+data.length;};
 const origin=add('IFCCARTESIANPOINT','(0.,0.,0.)'),axis=add('IFCAXIS2PLACEMENT3D',origin+',$,$'),context=add('IFCGEOMETRICREPRESENTATIONCONTEXT',"$,'Model',3,0.000001,"+axis+',$');
 const body=add('IFCGEOMETRICREPRESENTATIONSUBCONTEXT',"'Body','Model',*,*,*,*,"+context+',$,.MODEL_VIEW.,$');
 const units=add('IFCUNITASSIGNMENT','('+['LENGTHUNIT, METRE','AREAUNIT, SQUARE_METRE','VOLUMEUNIT, CUBIC_METRE'].map(p=>{const [a,b]=p.split(', ');return add('IFCSIUNIT','*,.'+a+'.,$,.'+b+'.');}).join(',')+')');
 const project=add('IFCPROJECT',guid()+",$,'CAD2D3D',$,$,$,$,("+context+'),'+units);
 const placement=add('IFCLOCALPLACEMENT','$,'+axis);
 const building=add('IFCBUILDING',guid()+",$,'Building',$,$,"+placement+",$,$,.ELEMENT.,$,$,$");
 const storeys=new Map();
 add('IFCRELAGGREGATES',guid()+',$,$,$,'+project+',('+building+')');
 function getStorey(level){const name=level?.name||'Unassigned level',elevation=level?.elevation??null;if(elevation!==null&&!Number.isFinite(elevation))throw Error('IFC: invalid level elevation');
 const key=JSON.stringify([name,elevation]);if(!storeys.has(key)){const id=add('IFCBUILDINGSTOREY',guid()+',$,'+str(name)+',$,$,'+placement+',$,$,.ELEMENT.,'+(elevation===null?'$':num(elevation)));storeys.set(key,{id,products:[]});}return storeys.get(key);}

 const classes={wall:'IFCWALL',slab:'IFCSLAB',roof:'IFCROOF',stair:'IFCSTAIR',railing:'IFCRAILING',column:'IFCCOLUMN',beam:'IFCBEAM',footing:'IFCFOOTING',door:'IFCDOOR',window:'IFCWINDOW'},products=[];let count=0;
 for(const item of items){const triangles=item.triangles;if(!triangles?.length)continue;
  count+=triangles.length;if(count>120000)throw Error('IFC: máximo 120.000 caras');
  const points=[],faces=[];
  for(const t of triangles){if(t.length!==3||t.some(p=>p.length!==3||!p.every(Number.isFinite)))throw Error('IFC: cara inválida');const base=points.length+1;for(const p of t)points.push('('+p.map(num).join(',')+')');faces.push('('+[base,base+1,base+2].join(',')+')');}
  const list=add('IFCCARTESIANPOINTLIST3D','('+points.join(',')+')');
  const mesh=add('IFCTRIANGULATEDFACESET',list+',$,$,('+faces.join(',')+'),$');
  const rep=add('IFCSHAPEREPRESENTATION',body+",'Body','Tessellation',("+mesh+')');
  const shape=add('IFCPRODUCTDEFINITIONSHAPE','$,$,('+rep+')');
  const cls=Object.prototype.hasOwnProperty.call(classes,item.type)?classes[item.type]:'IFCBUILDINGELEMENTPROXY';
  const product=add(cls,guid(item.ifcGuid)+',$,'+str(item.name||item.type)+',$,$,'+placement+','+shape+','+str(item.id)+(cls==='IFCDOOR'||cls==='IFCWINDOW'?', $,$,.NOTDEFINED.,.NOTDEFINED.,$':',.NOTDEFINED.'));
  products.push(product);getStorey(item.level).products.push(product);
  if(item.material){const material=add('IFCMATERIAL',str(item.material)+',$,$');add('IFCRELASSOCIATESMATERIAL',guid()+',$,$,$,('+product+'),'+material);}
  const original=item.nativeProps||{};
  const props=[['NativeType',original.NativeType??item.type],['NativeId',original.NativeId??item.id],['Style',original.Style??item.style],['Layer',original.Layer??item.layer]].filter(p=>p[1]!=null&&String(p[1])!=='').map(p=>add('IFCPROPERTYSINGLEVALUE',str(p[0])+',$,IFCLABEL('+str(p[1])+'),$'));
  if(props.length){const pset=add('IFCPROPERTYSET',guid()+",$,'Blackline_Native',$,("+props.join(',')+')');add('IFCRELDEFINESBYPROPERTIES',guid()+',$,$,$,('+product+'),'+pset);}
 }
 if(!products.length)throw Error('IFC: sin geometría exportable');
 add('IFCRELAGGREGATES',guid()+',$,$,$,'+building+',('+[...storeys.values()].map(s=>s.id).join(',')+')');
 for(const s of storeys.values())add('IFCRELCONTAINEDINSPATIALSTRUCTURE',guid()+',$,$,$,('+s.products.join(',')+'),'+s.id);
 return "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('Experimental tessellated exchange'),'2;1');\nFILE_NAME('CAD2D3D.ifc','"+new Date().toISOString().slice(0,19)+"',('CAD2D3D'),('Blackline'),'Blackline','CAD2D3D','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n"+data.join('\n')+'\nENDSEC;\nEND-ISO-10303-21;\n';
}
/* IFC4 BIM export (Design Transfer View). Semantic, not a mesh dump:
   walls as extruded solids with axis, material layers, real openings (IfcOpeningElement)
   filled by IfcDoor / IfcWindow with operation type; slabs/floors/roofs with holes;
   stairs, railings, columns, beams, footings, furniture and vegetation in their own classes;
   property sets, base quantities and surface colours. Pure function: testable outside the browser. */
function cad3dEncodeIFCBim(model,randomBytes,meta){
 const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$',used=new Set();
 const validGuid=g=>typeof g==='string'&&/^[0-3][A-Za-z0-9_$]{21}$/.test(g);
 function guid(preferred){
  if(validGuid(preferred)&&!used.has(preferred)){used.add(preferred);return "'"+preferred+"'";}
  for(let attempt=0;attempt<64;attempt++){
   const b=randomBytes();if(b.length!==16)throw Error('IFC GUID');let x=0n;for(const v of b)x=(x<<8n)|BigInt(v);x+=BigInt(attempt);
   let n=x&((1n<<128n)-1n),g='';for(let i=0;i<22;i++){g=alphabet[Number(n&63n)]+g;n>>=6n;}
   g=alphabet[Number(BigInt(alphabet.indexOf(g[0]))&3n)]+g.slice(1);
   if(!used.has(g)){used.add(g);return "'"+g+"'";}
  }
  throw Error('IFC GUID allocation failed');
 }
 function str(v){let s="'";for(const c of String(v??'').slice(0,250)){const n=c.codePointAt(0);if(c==="'")s+="''";else if(n>=32&&n<=126&&c!=='\\')s+=c;else if(n<=65535)s+='\\X2\\'+n.toString(16).padStart(4,'0').toUpperCase()+'\\X0\\';else s+='\\X4\\'+n.toString(16).padStart(8,'0').toUpperCase()+'\\X0\\';}return s+"'";}
 function num(v){if(!Number.isFinite(v))throw Error('IFC: valor numérico inválido');let n=Number((+v).toPrecision(12)).toString().toUpperCase();return n.includes('.')?n:n.includes('E')?n.replace('E','.E'):n+'.';}
 const data=[],add=(type,args)=>{data.push('#'+(data.length+1)+'='+type+'('+args+');');return '#'+data.length;};
 const pt3=p=>add('IFCCARTESIANPOINT','('+p.map(num).join(',')+')'),pt2=p=>add('IFCCARTESIANPOINT','('+p.map(num).join(',')+')');
 const dir3=d=>add('IFCDIRECTION','('+d.map(num).join(',')+')');
 const Z=dir3([0,0,1]),X=dir3([1,0,0]),O3=pt3([0,0,0]);
 const ax3=(o,xd)=>add('IFCAXIS2PLACEMENT3D',(o?pt3(o):O3)+','+Z+','+(xd?dir3([xd[0],xd[1],0]):X));
 const place=(parent,o,xd)=>add('IFCLOCALPLACEMENT',(parent||'$')+','+ax3(o,xd));
 const world=ax3(null,null);
 const context=add('IFCGEOMETRICREPRESENTATIONCONTEXT',"$,'Model',3,1.E-05,"+world+','+add('IFCDIRECTION','(0.,1.)'));
 const bodyCtx=add('IFCGEOMETRICREPRESENTATIONSUBCONTEXT',"'Body','Model',*,*,*,*,"+context+',$,.MODEL_VIEW.,$');
 const axisCtx=add('IFCGEOMETRICREPRESENTATIONSUBCONTEXT',"'Axis','Model',*,*,*,*,"+context+',$,.GRAPH_VIEW.,$');
 const si=(t,n,p)=>add('IFCSIUNIT','*,.'+t+'.,'+(p?'.'+p+'.':'$')+',.'+n+'.');
 const units=add('IFCUNITASSIGNMENT','('+[si('LENGTHUNIT','METRE'),si('AREAUNIT','SQUARE_METRE'),si('VOLUMEUNIT','CUBIC_METRE'),si('PLANEANGLEUNIT','RADIAN')].join(',')+')');
 const project=add('IFCPROJECT',guid()+',$,'+str(meta?.project||'CAD2D3D')+',$,$,$,$,('+context+'),'+units);
 const sitePl=place(null,null,null),bldPl=place(sitePl,null,null);
 const site=add('IFCSITE',guid()+",$,'Site',$,$,"+sitePl+',$,$,.ELEMENT.,$,$,$,$,$');
 const building=add('IFCBUILDING',guid()+",$,"+str(meta?.building||'Building')+",$,$,"+bldPl+',$,$,.ELEMENT.,$,$,$');
 add('IFCRELAGGREGATES',guid()+',$,$,$,'+project+',('+site+')');add('IFCRELAGGREGATES',guid()+',$,$,$,'+site+',('+building+')');
 const storeys=new Map();
 function storey(level){
  const name=level?.name||'Planta baja',elev=Number.isFinite(level?.elevation)?level.elevation:0,key=name+'|'+elev;
  if(!storeys.has(key)){const pl=place(bldPl,[0,0,elev],null);storeys.set(key,{id:add('IFCBUILDINGSTOREY',guid()+',$,'+str(name)+',$,$,'+pl+',$,$,.ELEMENT.,'+num(elev)),pl,elev,items:[]});}
  return storeys.get(key);
 }
 /* materials, styles, property sets, quantities */
 const mats=new Map(),styles=new Map();
 const material=name=>{const k=String(name||'Sin material');if(!mats.has(k))mats.set(k,add('IFCMATERIAL',str(k)+',$,$'));return mats.get(k);};
 function style(rgb,opacity){
  const c=(rgb||[180,180,180]).map(v=>Math.max(0,Math.min(1,v/255))),t=opacity==null?0:Math.max(0,Math.min(1,1-opacity)),key=c.map(v=>v.toFixed(3)).join(',')+'|'+t.toFixed(2);
  if(!styles.has(key)){const col=add('IFCCOLOURRGB','$,'+c.map(num).join(','));styles.set(key,add('IFCSURFACESTYLE',"$,.BOTH.,("+add('IFCSURFACESTYLESHADING',col+','+num(t))+')'));}
  return styles.get(key);
 }
 const paint=(item,rgb,opacity)=>add('IFCSTYLEDITEM',item+',('+style(rgb,opacity)+'),$');
 const val=v=>typeof v==='boolean'?'IFCBOOLEAN(.'+(v?'T':'F')+'.)':typeof v==='number'?'IFCREAL('+num(v)+')':'IFCLABEL('+str(v)+')';
 function pset(obj,name,props){
  const ps=Object.entries(props).filter(([,v])=>v!=null&&v!=='').map(([k,v])=>add('IFCPROPERTYSINGLEVALUE',str(k)+',$,'+val(v)+',$'));
  if(ps.length)add('IFCRELDEFINESBYPROPERTIES',guid()+',$,$,$,('+obj+'),'+add('IFCPROPERTYSET',guid()+',$,'+str(name)+',$,('+ps.join(',')+')'));
 }
 function qto(obj,name,q){
  const kinds={Length:'IFCQUANTITYLENGTH',Width:'IFCQUANTITYLENGTH',Height:'IFCQUANTITYLENGTH',Depth:'IFCQUANTITYLENGTH',Perimeter:'IFCQUANTITYLENGTH',Area:'IFCQUANTITYAREA',Volume:'IFCQUANTITYVOLUME'};
  const qs=Object.entries(q).filter(([,v])=>Number.isFinite(v)&&v>=0).map(([k,v])=>{const t=Object.keys(kinds).find(s=>k.endsWith(s));return add(kinds[t]||'IFCQUANTITYLENGTH',str(k)+',$,$,'+num(v)+',$');});
  if(qs.length)add('IFCRELDEFINESBYPROPERTIES',guid()+',$,$,$,('+obj+'),'+add('IFCELEMENTQUANTITY',guid()+",$,"+str(name)+",$,'CAD2D3D',("+qs.join(',')+')'));
 }
 /* geometry helpers */
 const rect=(cx,cy,x,y)=>add('IFCRECTANGLEPROFILEDEF','.AREA.,$,'+add('IFCAXIS2PLACEMENT2D',pt2([cx,cy])+',$')+','+num(x)+','+num(y));
 const extrude=(profile,origin,depth)=>add('IFCEXTRUDEDAREASOLID',profile+','+ax3(origin,null)+','+Z+','+num(depth));
 const poly2=pts=>add('IFCPOLYLINE','('+pts.concat([pts[0]]).map(p=>pt2(p)).join(',')+')');
 function mesh(groups,toLocal){
  const items=[];
  for(const g of groups){
   const key=new Map(),pts=[],faces=[];
   for(const t of g.triangles){const f=[];for(const p0 of t){const p=toLocal?toLocal(p0):p0;const k=p.map(v=>Math.round(v*1e5)).join(',');let i=key.get(k);if(i==null){i=pts.length+1;key.set(k,i);pts.push(p);}f.push(i);}if(f[0]!==f[1]&&f[1]!==f[2]&&f[0]!==f[2])faces.push('('+f.join(',')+')');}
   if(!faces.length)continue;
   const fs=add('IFCTRIANGULATEDFACESET',add('IFCCARTESIANPOINTLIST3D','('+pts.map(p=>'('+p.map(num).join(',')+')').join(',')+')')+',$,.T.,('+faces.join(',')+'),$');
   paint(fs,g.color,g.opacity);items.push(fs);
  }
  return items;
 }
 const shape=reps=>add('IFCPRODUCTDEFINITIONSHAPE','$,$,('+reps.join(',')+')');
 const bodyRep=(items,type)=>add('IFCSHAPEREPRESENTATION',bodyCtx+",'Body',"+str(type)+',('+items.join(',')+')');
 const contain=(lvl,obj)=>storey(lvl).items.push(obj);
 const polyArea=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0))/2;
 const DOOR_OPS={hinged1left:'SINGLE_SWING_LEFT',hinged1right:'SINGLE_SWING_RIGHT',hinged2:'DOUBLE_DOOR_SINGLE_SWING',sliding1left:'SLIDING_TO_LEFT',sliding1right:'SLIDING_TO_RIGHT',sliding2:'DOUBLE_DOOR_SLIDING',folding1left:'FOLDING_TO_LEFT',folding1right:'FOLDING_TO_RIGHT',folding2:'DOUBLE_DOOR_FOLDING',revolving:'REVOLVING',rollingup:'ROLLINGUP'};
 const WIN_PART=['NOTDEFINED','SINGLE_PANEL','DOUBLE_PANEL_VERTICAL','TRIPLE_PANEL_VERTICAL'];
 const report={walls:0,openings:0,doors:0,windows:0,slabs:0,others:{}};
 /* walls */
 for(const w of model.walls||[]){
  const a=(w.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),sx=w.x-c*w.w/2,sy=w.y-s*w.w/2,lvl=storey(w.level);
  const pl=place(lvl.pl,[sx,sy,(w.z||0)-lvl.elev],[c,s]);
  const axis=add('IFCSHAPEREPRESENTATION',axisCtx+",'Axis','Curve2D',("+add('IFCPOLYLINE','('+pt2([0,0])+','+pt2([w.w,0])+')')+'))');
  const body=extrude(rect(w.w/2,0,w.w,w.d),null,w.h);paint(body,w.color||[200,200,196]);
  const wall=add('IFCWALL',guid(w.guid)+',$,'+str(w.name||'Muro')+',$,'+str(w.style||'Muro')+','+pl+','+shape([axis,bodyRep([body],'SweptSolid')])+','+str(w.id)+',.STANDARD.');
  contain(w.level,wall);report.walls++;
  const layers=(w.layers?.length?w.layers:[{material:w.material||'Muro',thickness:w.d}]).map(l=>add('IFCMATERIALLAYER',material(l.material)+','+num(l.thickness)+',$,'+str(l.material)+',$,$,$'));
  const set=add('IFCMATERIALLAYERSET','('+layers.join(',')+'),'+str((w.style||'Muro')+' '+Math.round(w.d*1000)+' mm')+',$');
  add('IFCRELASSOCIATESMATERIAL',guid()+',$,$,$,('+wall+'),'+add('IFCMATERIALLAYERSETUSAGE',set+',.AXIS2.,.POSITIVE.,'+num(-w.d/2)+',$'));
  let openArea=0;
  for(const o of w.openings||[]){
   const ox=w.w/2+o.offset-o.w/2,oz=o.sill||0;if(!(o.w>.01&&o.h>.01))continue;
   const opl=place(pl,[ox,0,oz],null);
   const vb=extrude(rect(o.w/2,0,o.w,w.d+.2),null,o.h);
   const op=add('IFCOPENINGELEMENT',guid()+",$,'Hueco',$,$,"+opl+','+shape([bodyRep([vb],'SweptSolid')])+',$,.OPENING.');
   add('IFCRELVOIDSELEMENT',guid()+',$,$,$,'+wall+','+op);report.openings++;openArea+=o.w*o.h;
   if(o.kind!=='door'&&o.kind!=='window')continue;
   const ow=[sx+c*ox,sy+s*ox,(w.z||0)+oz],toLocal=p=>{const dx=p[0]-ow[0],dy=p[1]-ow[1];return [dx*c+dy*s,-dx*s+dy*c,p[2]-ow[2]];};
   const items=mesh(o.parts||[],toLocal);
   const fpl=place(opl,null,null),rep=items.length?shape([bodyRep(items,'Tessellation')]):'$',name=o.name||(o.kind==='door'?'Puerta':'Ventana');
   let el;
   if(o.kind==='door'){
    const lowX=o.hinge!=='right',left=(o.swingSide??1)>=0?lowX:!lowX;
    const k=(o.operation||'hinged')+(o.operation==='revolving'||o.operation==='rollingup'?'':o.leaves>1?'2':'1'+(left?'left':'right'));
    el=add('IFCDOOR',guid()+',$,'+str(name)+',$,'+str(o.styleId||'Puerta')+','+fpl+','+rep+','+str(o.id)+','+num(o.h)+','+num(o.w)+',.DOOR.,.'+(DOOR_OPS[k]||'NOTDEFINED')+'.,$');
    pset(el,'Pset_DoorCommon',{Reference:o.styleId});qto(el,'Qto_DoorBaseQuantities',{Width:o.w,Height:o.h,Area:o.w*o.h});report.doors++;
   }else{
    el=add('IFCWINDOW',guid()+',$,'+str(name)+',$,'+str(o.styleId||'Ventana')+','+fpl+','+rep+','+str(o.id)+','+num(o.h)+','+num(o.w)+',.WINDOW.,.'+(WIN_PART[Math.min(3,o.leaves||1)]||'NOTDEFINED')+'.,$');
    pset(el,'Pset_WindowCommon',{Reference:o.styleId});qto(el,'Qto_WindowBaseQuantities',{Width:o.w,Height:o.h,Area:o.w*o.h});report.windows++;
   }
   add('IFCRELFILLSELEMENT',guid()+',$,$,$,'+op+','+el);contain(w.level,el);
   if(o.material)add('IFCRELASSOCIATESMATERIAL',guid()+',$,$,$,('+el+'),'+material(o.material));
  }
  pset(wall,'Pset_WallCommon',{Reference:w.style,IsExternal:typeof w.external==='boolean'?w.external:undefined,...(w.props||{})});
  qto(wall,'Qto_WallBaseQuantities',{Length:w.w,Width:w.d,Height:w.h,GrossSideArea:w.w*w.h,NetSideArea:Math.max(0,w.w*w.h-openArea),GrossVolume:w.w*w.h*w.d,NetVolume:Math.max(0,(w.w*w.h-openArea)*w.d)});
  if(w.native)pset(wall,'Blackline_Native',w.native);
 }
 /* slabs, floors, roofs (flat: extruded profile with holes; pitched: tessellated) */
 for(const sl of model.slabs||[]){
  const lvl=storey(sl.level),a=(sl.rot||0)*Math.PI/180,roof=sl.kind==='roof';
  let rep,area=sl.w*sl.d;
  const pl=place(lvl.pl,[sl.x,sl.y,(sl.z||0)-lvl.elev],[Math.cos(a),Math.sin(a)]);
  if(sl.pitch&&sl.parts?.length){const ca=Math.cos(a),sa=Math.sin(a);rep=bodyRep(mesh(sl.parts,p=>{const dx=p[0]-sl.x,dy=p[1]-sl.y;return [dx*ca+dy*sa,-dx*sa+dy*ca,p[2]-(sl.z||0)];}),'Tessellation');}
  else{
   const outer=sl.outer||[[-sl.w/2,-sl.d/2],[sl.w/2,-sl.d/2],[sl.w/2,sl.d/2],[-sl.w/2,sl.d/2]],holes=sl.holes||[];
   const prof=holes.length?add('IFCARBITRARYPROFILEDEFWITHVOIDS',".AREA.,$,"+poly2(outer)+',('+holes.map(poly2).join(',')+')'):add('IFCARBITRARYCLOSEDPROFILEDEF',".AREA.,$,"+poly2(outer));
   const solid=extrude(prof,null,sl.h);paint(solid,sl.color||(roof?[140,146,150]:[190,192,190]));rep=bodyRep([solid],'SweptSolid');
   area=polyArea(outer)-holes.reduce((t,h)=>t+polyArea(h),0);
  }
  const el=sl.covering?add('IFCCOVERING',guid(sl.guid)+',$,'+str(sl.name||'Piso')+',$,'+str(sl.style||'')+','+pl+','+shape([rep])+','+str(sl.id)+',.FLOORING.')
   :add('IFCSLAB',guid(sl.guid)+',$,'+str(sl.name||(roof?'Techo':'Losa'))+',$,'+str(sl.style||'')+','+pl+','+shape([rep])+','+str(sl.id)+',.'+(roof?'ROOF':sl.kind==='landing'?'LANDING':'FLOOR')+'.');
  contain(sl.level,el);if(sl.covering)report.coverings=(report.coverings||0)+1;else report.slabs++;
  add('IFCRELASSOCIATESMATERIAL',guid()+',$,$,$,('+el+'),'+add('IFCMATERIALLAYERSETUSAGE',add('IFCMATERIALLAYERSET','('+add('IFCMATERIALLAYER',material(sl.material||(roof?'Cubierta':'Hormigón'))+','+num(sl.h)+',$,$,$,$,$')+'),$,$')+',.AXIS3.,.POSITIVE.,0.,$'));
  pset(el,sl.covering?'Pset_CoveringCommon':'Pset_SlabCommon',{Reference:sl.style,...(sl.props||{})});
  qto(el,'Qto_SlabBaseQuantities',{Width:sl.h,Length:sl.w,GrossArea:sl.w*sl.d,NetArea:area,GrossVolume:sl.w*sl.d*sl.h,NetVolume:area*sl.h});
  if(sl.native)pset(el,'Blackline_Native',sl.native);
 }
 /* spaces (rooms): extruded footprint, aggregated to their storey, with base quantities */
 for(const sp of model.spaces||[]){
  if(!(sp.outer?.length>=3))continue;
  const lvl=storey(sp.level),area=polyArea(sp.outer),per=sp.outer.reduce((t,a,i)=>{const b=sp.outer[(i+1)%sp.outer.length];return t+Math.hypot(b[0]-a[0],b[1]-a[1]);},0);
  const solid=extrude(add('IFCARBITRARYCLOSEDPROFILEDEF',".AREA.,$,"+poly2(sp.outer)),null,sp.h);paint(solid,[120,170,220],.25);
  const el=add('IFCSPACE',guid(sp.guid)+',$,'+str(sp.number||sp.name)+',$,$,'+place(lvl.pl,[0,0,(sp.z||0)-lvl.elev],null)+','+shape([bodyRep([solid],'SweptSolid')])+','+str(sp.name)+',.ELEMENT.,.INTERNAL.,$');
  lvl.spaces=(lvl.spaces||[]).concat(el);report.spaces=(report.spaces||0)+1;
  pset(el,'Pset_SpaceCommon',{Reference:sp.kind});
  qto(el,'Qto_SpaceBaseQuantities',{Height:sp.h,GrossPerimeter:per,NetFloorArea:area,GrossFloorArea:area,NetVolume:area*sp.h});
 }
 /* stairs: IfcStair decomposed into flights, landings and handrails (IfcRelAggregates) */
 const STAIR_TYPE={straight:'STRAIGHT_RUN_STAIR',landing:'TWO_STRAIGHT_RUN_STAIR',l:'QUARTER_TURN_STAIR',u:'HALF_TURN_STAIR',t:'DOUBLE_RETURN_STAIR',spiral:'SPIRAL_STAIR',curved:'CURVED_RUN_STAIR'};
 for(const s of model.stairs||[]){
  const lvl=storey(s.level),spl=place(lvl.pl,[0,0,-lvl.elev],null),kids=[];
  const stair=add('IFCSTAIR',guid(s.guid)+',$,'+str(s.name)+',$,'+str(s.style||'')+','+spl+',$,'+str(s.id)+',.'+(STAIR_TYPE[s.layout]||'NOTDEFINED')+'.');
  const common={NumberOfRiser:s.risers,NumberOfTreads:s.risers,RiserHeight:s.rise,TreadLength:s.going};
  pset(stair,'Pset_StairCommon',{...common,...(s.props||{})});
  s.flights.forEach((f,i)=>{
   const items=mesh(f.parts);if(!items.length)return;
   const el=add('IFCSTAIRFLIGHT',guid()+',$,'+str((s.flights.length>1?'Tramo '+(i+1):'Tramo'))+',$,$,'+place(spl,null,null)+','+shape([bodyRep(items,'Tessellation')])+','+str(s.id+'.'+(i+1))+','+f.risers+','+f.risers+','+num(s.rise)+','+num(s.going)+',.'+(s.layout==='spiral'?'SPIRAL':s.layout==='curved'?'CURVED':'STRAIGHT')+'.');
   pset(el,'Pset_StairFlightCommon',{NumberOfRiser:f.risers,NumberOfTreads:f.risers,RiserHeight:s.rise,TreadLength:s.going});
   qto(el,'Qto_StairFlightBaseQuantities',{Length:Math.hypot(f.risers*s.going,f.risers*s.rise),Width:s.width});
   kids.push(el);report.stairFlights=(report.stairFlights||0)+1;
  });
  s.landings.forEach((g,i)=>{const items=mesh([g]);if(!items.length)return;
   kids.push(add('IFCSLAB',guid()+',$,'+str('Descanso'+(s.landings.length>1?' '+(i+1):''))+',$,$,'+place(spl,null,null)+','+shape([bodyRep(items,'Tessellation')])+','+str(s.id+'.D'+(i+1))+',.LANDING.'));report.landings=(report.landings||0)+1;});
  if(s.rails.length){const items=mesh(s.rails);if(items.length){
   const el=add('IFCRAILING',guid()+',$,'+str('Baranda de '+s.name)+',$,$,'+place(spl,null,null)+','+shape([bodyRep(items,'Tessellation')])+','+str(s.id+'.B')+',.HANDRAIL.');
   pset(el,'Pset_RailingCommon',{Height:s.railHeight});kids.push(el);report.railings=(report.railings||0)+1;}}
  if(kids.length)add('IFCRELAGGREGATES',guid()+',$,$,$,'+stair+',('+kids.join(',')+')');
  contain(s.level,stair);report.others.stair=(report.others.stair||0)+1;
  if(s.material)add('IFCRELASSOCIATESMATERIAL',guid()+',$,$,$,('+stair+'),'+material(s.material));
  if(s.native)pset(stair,'Blackline_Native',s.native);
 }
 /* everything else, in its own BIM class, tessellated with colours */
 const CLS={wall:['IFCWALL','.NOTDEFINED.'],slab:['IFCSLAB','.FLOOR.'],roof:['IFCSLAB','.ROOF.'],stair:['IFCSTAIR','.NOTDEFINED.'],railing:['IFCRAILING','.HANDRAIL.'],column:['IFCCOLUMN','.COLUMN.'],beam:['IFCBEAM','.BEAM.'],footing:['IFCFOOTING','.NOTDEFINED.'],member:['IFCMEMBER','.NOTDEFINED.'],plate:['IFCPLATE','.NOTDEFINED.'],covering:['IFCCOVERING','.NOTDEFINED.'],furniture:['IFCFURNITURE','.NOTDEFINED.'],plant:['IFCGEOGRAPHICELEMENT','.NOTDEFINED.'],proxy:['IFCBUILDINGELEMENTPROXY','.NOTDEFINED.']};
 for(const o of model.others||[]){
  const [cls,pre]=CLS[o.cls]||CLS.proxy,lvl=storey(o.level),sd=o.solid;
  let pl,rep,qty=null;
  if(sd){
   const a=sd.rot*Math.PI/180,col=o.parts?.[0]?.color||[160,160,160],op=o.parts?.[0]?.opacity;let solid;
   pl=place(lvl.pl,[sd.x,sd.y,sd.z-lvl.elev],[Math.cos(a),Math.sin(a)]);
   if(sd.kind==='rect'&&o.cls==='beam'&&sd.w>=sd.h){
    // Beam: section d × h extruded along its length (local X), as structural programs expect.
    const pos=add('IFCAXIS2PLACEMENT3D',pt3([-sd.w/2,0,sd.h/2])+','+dir3([1,0,0])+','+dir3([0,1,0]));
    solid=add('IFCEXTRUDEDAREASOLID',rect(0,0,sd.d,sd.h)+','+pos+','+Z+','+num(sd.w));
    qty={Length:sd.w,CrossSectionArea:sd.d*sd.h,GrossVolume:sd.w*sd.d*sd.h};
   }else if(sd.kind==='rect'){solid=extrude(rect(0,0,sd.w,sd.d),null,sd.h);qty={Length:sd.h,Width:sd.w,Depth:sd.d,CrossSectionArea:sd.w*sd.d,GrossVolume:sd.w*sd.d*sd.h};}
   else if(sd.kind==='circle'){solid=extrude(add('IFCCIRCLEPROFILEDEF','.AREA.,$,'+add('IFCAXIS2PLACEMENT2D',pt2([0,0])+',$')+','+num(sd.r)),null,sd.h);qty={Length:sd.h,CrossSectionArea:Math.PI*sd.r*sd.r,GrossVolume:Math.PI*sd.r*sd.r*sd.h};}
   else{solid=extrude(add('IFCARBITRARYCLOSEDPROFILEDEF',".AREA.,$,"+poly2(sd.pts)),null,sd.h);const ar=polyArea(sd.pts);qty={Length:sd.h,CrossSectionArea:ar,GrossVolume:ar*sd.h};}
   paint(solid,col,op);rep=bodyRep([solid],'SweptSolid');report.parametric=(report.parametric||0)+1;
  }else{
   const items=mesh(o.parts||[]);if(!items.length)continue;
   pl=place(lvl.pl,[0,0,-lvl.elev],null);rep=bodyRep(items,'Tessellation');
  }
  const head=guid(o.guid)+',$,'+str(o.name||o.cls)+',$,'+str(o.style||o.name||'')+','+pl+','+shape([rep])+','+str(o.id);
  const el=o.cls==='door'||o.cls==='window'?add(o.cls==='door'?'IFCDOOR':'IFCWINDOW',head+','+num(o.h||2)+','+num(o.w||1)+(o.cls==='door'?',.DOOR.,.NOTDEFINED.,$':',.WINDOW.,.NOTDEFINED.,$')):add(cls,head+','+pre);
  contain(o.level,el);report.others[o.cls]=(report.others[o.cls]||0)+1;
  if(o.material)add('IFCRELASSOCIATESMATERIAL',guid()+',$,$,$,('+el+'),'+material(o.material));
  const PSET={column:'Pset_ColumnCommon',beam:'Pset_BeamCommon',footing:'Pset_FootingCommon',member:'Pset_MemberCommon',plate:'Pset_PlateCommon',covering:'Pset_CoveringCommon',furniture:'Pset_FurnitureTypeCommon',railing:'Pset_RailingCommon',proxy:'Pset_BuildingElementProxyCommon',door:'Pset_DoorCommon',window:'Pset_WindowCommon',slab:'Pset_SlabCommon',roof:'Pset_SlabCommon',wall:'Pset_WallCommon',stair:'Pset_StairCommon'};
  const structural=['column','beam','footing','member','plate'].includes(o.cls);
  const common={...(structural?{LoadBearing:true}:{}),...(o.cls==='railing'?{Height:o.h}:{}),...(o.props||{})};
  if(PSET[o.cls])pset(el,PSET[o.cls],common);
  const QTO={column:'Qto_ColumnBaseQuantities',beam:'Qto_BeamBaseQuantities',footing:'Qto_FootingBaseQuantities',member:'Qto_MemberBaseQuantities',plate:'Qto_PlateBaseQuantities',proxy:'Qto_BuildingElementProxyQuantities'};
  if(qty&&QTO[o.cls])qto(el,QTO[o.cls],qty);
  if(o.native)pset(el,'Blackline_Native',o.native);
 }
 if(!storeys.size)throw Error('IFC: sin objetos exportables');
 add('IFCRELAGGREGATES',guid()+',$,$,$,'+building+',('+[...storeys.values()].map(s=>s.id).join(',')+')');
 for(const s of storeys.values()){
  if(s.items.length)add('IFCRELCONTAINEDINSPATIALSTRUCTURE',guid()+',$,$,$,('+s.items.join(',')+'),'+s.id);
  if(s.spaces?.length)add('IFCRELAGGREGATES',guid()+',$,$,$,'+s.id+',('+s.spaces.join(',')+')');
 }
 const stamp=(meta?.date||new Date().toISOString()).slice(0,19);
 return {report,content:"ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [DesignTransferView]'),'2;1');\nFILE_NAME('CAD2D3D.ifc','"+stamp+"',('CAD2D3D'),('Blackline'),'Blackline CAD2D3D','CAD2D3D BIM','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n"+data.join('\n')+"\nENDSEC;\nEND-ISO-10303-21;\n"};
}

/* Colour-grouped world triangles per object and per door/window (IFC, DXF 3D). */
function cad3dCollectParts(limit){
 const parts=new Map();let count=0;
 trianglesWorld((p,id,m)=>{
  if(m?.userData?.cadCutout||m?.userData?.cadProfileFace)return;if(++count>limit)throw Error('Exportación: máximo '+limit+' caras');
  const mat=Array.isArray(m?.material)?m.material[0]:m?.material,hex=mat?.color?mat.color.getHex():0xb4b4b4,op=mat?.transparent?mat.opacity:1;
  const bp=m?.userData?.bimPart||null,bf=m?.userData?.bimFlight??null;
  const key=id+'|'+(m?.userData?.openingId??'')+'|'+hex+'|'+op+'|'+(bp||'')+'|'+(bf??'');let g=parts.get(key);
  if(!g){g={owner:id,opening:m?.userData?.openingId??null,part:bp,flight:bf,color:[(hex>>16)&255,(hex>>8)&255,hex&255],opacity:op,triangles:[]};parts.set(key,g);}
  g.triangles.push(p);
 });
 return [...parts.values()];
}
const CAD3D_BIM_CLASS_NAMES={column:'Columna',beam:'Viga',footing:'Fundación',member:'Perfil',plate:'Placa',covering:'Revestimiento',furniture:'Mobiliario',plant:'Vegetación',wall:'Muro',slab:'Losa',roof:'Techo',railing:'Baranda',stair:'Escalera',door:'Puerta',window:'Ventana',proxy:'Elemento'};
/* Exact parametric body of simple solids (box, cylinder, closed extruded profile) for IFC SweptSolid. */
function cad3dParametricSolid(r){
 const base={x:r.x||0,y:r.y||0,z:r.z||0,rot:r.rot||0};
 if(r.type==='box'&&r.w>0&&r.d>0&&r.h>0)return {...base,kind:'rect',w:r.w,d:r.d,h:r.h};
 if(r.type==='cylinder'&&r.radius>0&&r.h>0)return {...base,kind:'circle',r:r.radius,h:r.h};
 if(r.type==='profile2d'&&r.profileClosed&&r.extrudedHeight>0&&r.profilePoints?.length>=3)return {...base,kind:'poly',pts:r.profilePoints.map(p=>[p[0],p[1]]),h:r.extrudedHeight};
 return null;
}
/* BIM panel: export class and the common properties every BIM program reads (Pset_*Common). */
const CAD3D_BIM_CLASS_CHOICES=['column','beam','footing','member','plate','covering','furniture','plant','proxy','wall','slab','roof','railing'];
const CAD3D_BIM_PROPS=[['LoadBearing','Portante','bool'],['IsExternal','Exterior','bool'],['FireRating','Resistencia al fuego','text','F60'],['AcousticRating','Aislación acústica','text','Rw 45 dB'],['ThermalTransmittance','Transmitancia térmica U (W/m²K)','number','1.2'],['Status','Estado','status']];
function cad3dBimPropsHTML(r){
 const fixed=['wall','slab','stair'].includes(r.type),cat=cad3dBimCategory(r),p=r.bimProps||{};
 let h='<details class="detail cad3dBimProps" open><summary>BIM · '+escapeHtml(CAD3D_BIM_CLASS_NAMES[cat]||cat)+'</summary>';
 if(!fixed)h+='<label>Clase BIM <select data-bim-class><option value="">Automática ('+escapeHtml(CAD3D_BIM_CLASS_NAMES[cad3dBimCategory({...r,bimClassOverride:''})]||'')+')</option>'+CAD3D_BIM_CLASS_CHOICES.map(c=>'<option value="'+c+'"'+(r.bimClassOverride===c?' selected':'')+'>'+escapeHtml(CAD3D_BIM_CLASS_NAMES[c])+'</option>').join('')+'</select></label>';
 for(const [k,label,type,ph] of CAD3D_BIM_PROPS){
  const v=p[k];
  if(type==='bool')h+='<label>'+label+' <select data-bim-prop="'+k+'"><option value="">—</option><option value="1"'+(v===true?' selected':'')+'>Sí</option><option value="0"'+(v===false?' selected':'')+'>No</option></select></label>';
  else if(type==='status')h+='<label>'+label+' <select data-bim-prop="'+k+'"><option value="">—</option>'+[['NEW','Nuevo'],['EXISTING','Existente'],['DEMOLISH','A demoler'],['TEMPORARY','Provisorio']].map(([a,b])=>'<option value="'+a+'"'+(v===a?' selected':'')+'>'+b+'</option>').join('')+'</select></label>';
  else h+='<label>'+label+' <input data-bim-prop="'+k+'" '+(type==='number'?'type="number" step="0.01" min="0"':'type="text" maxlength="40"')+' placeholder="'+(ph||'')+'" value="'+escapeHtml(v??'')+'"></label>';
 }
 return h+'</details>';
}
function cad3dSetBimField(r,input){
 if(input.matches('[data-bim-class]')){const v=input.value;if(v&&!CAD3D_BIM_CLASS_CHOICES.includes(v))return false;if(v)r.bimClassOverride=v;else delete r.bimClassOverride;return true;}
 const k=input.dataset.bimProp,def=CAD3D_BIM_PROPS.find(d=>d[0]===k);if(!def)return false;
 const p={...(r.bimProps||{})},raw=String(input.value||'').trim().slice(0,40);
 if(!raw)delete p[k];else if(def[2]==='bool')p[k]=raw==='1';else if(def[2]==='number'){const n=Number(raw);if(!Number.isFinite(n)||n<0)return false;p[k]=n;}else p[k]=raw;
 if(Object.keys(p).length)r.bimProps=p;else delete r.bimProps;return true;
}
/* Quantity take-off (cómputo métrico) straight from the BIM model: one CSV the user opens in any spreadsheet. */
function cad3dScheduleRows(list,spaces){
 const rows=[],sum={};const add=(cap,item,unit,qty,extra)=>{if(!Number.isFinite(qty))return;rows.push({cap,item,unit,qty,...(extra||{})});const k=cap+'|'+unit;sum[k]=(sum[k]||0)+qty;};
 const lvl=r=>r.bimLevel?.name||'';
 for(const r of list){
  if(r.type==='wall'){
   const q=cad3dBimWallQuantities(r),name=(r.name||'Muro')+' #'+r.id,ext=r.bimProps?.IsExternal??r.bimExternal;
   add('Muros',name,'m² bruto',q?.grossArea,{level:lvl(r),detail:'L '+r.w.toFixed(2)+' × H '+r.h.toFixed(2)+' × e '+r.d.toFixed(2)+(ext===true?' · exterior':ext===false?' · interior':'')});
   add('Muros',name,'m² neto',q?.netArea,{level:lvl(r)});add('Muros',name,'m³',q?.netVolume,{level:lvl(r)});
   for(const l of q?.layers||[])add('Capas de muro',l.material+' · '+name,'m³',l.netVolume,{level:lvl(r)});
   for(const o of r.openings||[]){const cap=o.kind==='door'?'Puertas':o.kind==='window'?'Ventanas':'Vanos';add(cap,(o.styleId||o.kind)+' '+(+o.w).toFixed(2)+' × '+(+o.h).toFixed(2),'u',1,{level:lvl(r),detail:'en '+name});add(cap,(o.styleId||o.kind)+' '+(+o.w).toFixed(2)+' × '+(+o.h).toFixed(2),'m²',o.w*o.h,{level:lvl(r)});}
  }else if(r.type==='slab'){
   const q=cad3dBimSlabQuantities(r),cap=r.bimCovering?'Pisos y revestimientos':r.slabKind==='roof'?'Cubiertas':'Losas',name=(r.name||cap)+' #'+r.id;
   add(cap,name,'m²',q?.netArea,{level:lvl(r),detail:'e '+r.h.toFixed(2)+(r.pitch?' · pendiente '+r.pitch+'°':'')});if(!r.bimCovering)add(cap,name,'m³',q?.netVolume,{level:lvl(r)});
  }else if(r.type==='stair'){
   const sp=cad3dStairSpec(r),blondel=2*sp.rise+sp.going;
   add('Escaleras',(r.name||'Escalera')+' #'+r.id,'u',1,{level:lvl(r),detail:sp.n+' contrahuellas · alzada '+(sp.rise*100).toFixed(1)+' cm · huella '+(sp.going*100).toFixed(1)+' cm · ancho '+sp.width.toFixed(2)+' m'+(cad3dStairRadial(r)?' · '+(cad3dStairLayout(r)==='spiral'?'caracol':'curva'):' · 2a+p = '+(blondel*100).toFixed(1)+' cm'+(blondel<.60||blondel>.66?' (fuera de 60–66 cm)':' (cómoda)'))});
  }else if(r.type==='railing'){add('Barandas',(r.name||'Baranda')+' #'+r.id,'m',r.w,{level:lvl(r),detail:'altura '+(+r.h).toFixed(2)+' m'});}
  else{
   const cat=cad3dBimCategory(r);if(cat==='plant'||cat==='furniture'){add(cat==='plant'?'Vegetación':'Mobiliario',r.name||(r.type==='block3d'&&CAD3D_COMPONENTS[r.blockId]?.name)||r.type,'u',1,{level:lvl(r)});continue;}
   const sd=cad3dParametricSolid(r),cap=cat==='proxy'?'Otros elementos':'Estructura';
   const vol=sd?(sd.kind==='rect'?sd.w*sd.d*sd.h:sd.kind==='circle'?Math.PI*sd.r*sd.r*sd.h:(()=>{const p=sd.pts;return Math.abs(p.reduce((t,a,i)=>{const b=p[(i+1)%p.length];return t+a[0]*b[1]-b[0]*a[1];},0))/2*sd.h;})()):null;
   const name=(r.name||CAD3D_BIM_CLASS_NAMES[cat]||r.type)+' #'+r.id;
   add(cap,name,'u',1,{level:lvl(r),detail:CAD3D_BIM_CLASS_NAMES[cat]||cat});if(vol!=null)add(cap,name,'m³',vol,{level:lvl(r)});
  }
 }
 for(const sp of spaces||[]){if(!(sp.outer?.length>=3))continue;const a=Math.abs(sp.outer.reduce((t,p,i)=>{const b=sp.outer[(i+1)%sp.outer.length];return t+p[0]*b[1]-b[0]*p[1];},0))/2,per=sp.outer.reduce((t,p,i)=>{const b=sp.outer[(i+1)%sp.outer.length];return t+Math.hypot(b[0]-p[0],b[1]-p[1]);},0);
  add('Locales',sp.name,'m²',a,{level:sp.level?.name||'',detail:'perímetro '+per.toFixed(2)+' m · altura '+(+sp.h||0).toFixed(2)+' m'});}
 return {rows,totals:Object.entries(sum).map(([k,v])=>{const [cap,unit]=k.split('|');return {cap,unit,qty:v};})};
}
function cad3dScheduleCSV(data){
 const n=v=>Number.isFinite(v)?(Math.round(v*1000)/1000).toString().replace('.',','):'';
 const q=(v,numeric=false)=>{let t=String(v??'');
  // Imported names, levels and materials are untrusted spreadsheet text.
  if(!numeric&&(/^[\s\uFEFF]*[=+@-]/.test(t)||/^[\t\r\n]/.test(t)))t="'"+t;
  return /[;"\r\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;
 };
 const L=['Capítulo;Elemento;Nivel;Detalle;Cantidad;Unidad'];
 for(const r of data.rows)L.push([r.cap,r.item,r.level||'',r.detail||'',n(r.qty),r.unit].map((v,i)=>q(v,i===4)).join(';'));
 L.push('','Totales por capítulo;;;;;');
 for(const t of data.totals)L.push([t.cap,'Total','','',n(t.qty),t.unit].map((v,i)=>q(v,i===4)).join(';'));
 return '\ufeff'+L.join('\r\n')+'\r\n';
}
function cad3dExportSchedule(){
 const list=records.filter(visibleRecord);if(!list.length)return text('Cómputo: no hay objetos visibles');
 try{const data=cad3dScheduleRows(list,cad3dSpacesFromCAD2D());download('CAD2D3D-computo.csv',cad3dScheduleCSV(data),'text/csv;charset=utf-8');
  const t=k=>data.totals.filter(x=>x.cap===k);text('Cómputo exportado · '+data.rows.length+' renglones · '+data.totals.length+' totales'+(t('Muros').find(x=>x.unit==='m² neto')?' · muros '+t('Muros').find(x=>x.unit==='m² neto').qty.toFixed(1)+' m² netos':'')+(t('Locales')[0]?' · locales '+t('Locales')[0].qty.toFixed(1)+' m²':''));
 }catch(e){text('Cómputo: '+(e.message||e));}
}
/* BIM category of a record, shared by every exporter. */
function cad3dBimCategory(r){
 const bc=String(r.bimClassOverride||r.bimClass||r.ifcClass||'').toLowerCase(),name=r.name||(r.type==='block3d'&&CAD3D_COMPONENTS[r.blockId]?.name)||r.type;
 if(r.type==='wall')return 'wall';if(r.type==='slab')return r.slabKind==='roof'?'roof':'slab';
 if(r.type==='stair')return 'stair';if(r.type==='railing')return 'railing';
 if(['column','beam','footing','member','plate','covering','furniture','plant','proxy'].includes(bc))return bc;
 if(['imported3d','box','profile2d','block3d'].includes(r.type)&&['wall','door','window','slab','roof','stair','railing'].includes(bc))return bc;
 if(r.type==='block3d'||r.type==='imported3d')return /arbol|árbol|planta|tree|plant|palm|arbust|seto|hedge|cesped|césped|vegeta/i.test(name+' '+(CAD3D_COMPONENTS[r.blockId]?.group||''))?'plant':'furniture';
 return 'proxy';
}
/* DXF 3D for visualisation programs: one polyface mesh per object and colour, layer per BIM category,
   true colour per material. Units: metres. */
const CAD3D_DXF_LAYERS={wall:['Muros',8],door:['Puertas',30],window:['Ventanas',5],slab:['Losas',9],roof:['Techos',250],stair:['Escaleras',33],railing:['Barandas',251],column:['Columnas',253],beam:['Vigas',252],footing:['Fundaciones',254],furniture:['Mobiliario',42],plant:['Vegetacion',96],proxy:['Otros',7]};
function cad3dEncodeDXF3D(groups){
 const L=[],out=(...v)=>{for(const x of v)L.push(String(x));},f=v=>String(Number((+v).toPrecision(10)));
 const used=[...new Set(groups.map(g=>g.layer))];
 out(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$INSUNITS',70,6,0,'ENDSEC');
 out(0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',70,used.length);
 for(const name of used){const aci=Object.values(CAD3D_DXF_LAYERS).find(v=>v[0]===name)?.[1]||7;out(0,'LAYER',2,name,70,0,62,aci,6,'CONTINUOUS');}
 out(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
 let faces=0;
 for(const g of groups){
  const tc=((g.color[0]&255)<<16)|((g.color[1]&255)<<8)|(g.color[2]&255);
  for(let start=0;start<g.triangles.length;){
   const key=new Map(),pts=[],fs=[];
   // Both vertex and face counts use signed 16-bit DXF group codes.
   // Reused vertices can otherwise allow arbitrarily many faces in one mesh.
   while(start<g.triangles.length&&pts.length<32000&&fs.length<32000){const t=g.triangles[start++];if(!Array.isArray(t)||t.length!==3||!t.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw Error('DXF 3D: cara o coordenada inválida');const ix=t.map(p=>{const k=p.map(v=>Math.round(v*1e5)).join(',');let i=key.get(k);if(i==null){i=pts.length+1;key.set(k,i);pts.push(p);}return i;});if(ix[0]!==ix[1]&&ix[1]!==ix[2]&&ix[0]!==ix[2])fs.push(ix);}
   if(!fs.length)continue;
   out(0,'POLYLINE',8,g.layer,420,tc,66,1,10,0,20,0,30,0,70,64,71,pts.length,72,fs.length);
   for(const p of pts)out(0,'VERTEX',8,g.layer,10,f(p[0]),20,f(p[1]),30,f(p[2]),70,192);
   for(const t of fs)out(0,'VERTEX',8,g.layer,10,0,20,0,30,0,70,128,71,t[0],72,t[1],73,t[2]);
   out(0,'SEQEND',8,g.layer);faces+=fs.length;
  }
 }
 out(0,'ENDSEC',0,'EOF');
 return {content:L.join('\n')+'\n',faces,layers:used};
}
// Index parts once per export. Preserve the original order and exact owner/opening IDs.
function cad3dIndexExportParts(groups){
 const owners=new Map();
 for(const g of groups){
  let owner=owners.get(g.owner);
  if(!owner){owner={all:[],openings:new Map()};owners.set(g.owner,owner);}
  owner.all.push(g);
  if(!owner.openings.has(g.opening))owner.openings.set(g.opening,[]);
  owner.openings.get(g.opening).push(g);
 }
 return (id,op)=>{const owner=owners.get(id);return owner?(op===undefined?owner.all:owner.openings.get(op)||[]):[];};
}
function exportIFC(){
 if(!T||!records.some(visibleRecord))return text('IFC: no hay geometría 3D visible');
 try{
  const groups=cad3dCollectParts(200000),of=cad3dIndexExportParts(groups);
  const model={walls:[],slabs:[],others:[],stairs:[]};
  for(const r of records.filter(visibleRecord)){
   const st=r.styleId?(archStyle(r.type,r.styleId)||{}):{},level=r.bimLevel||null,mat=r.ifcMaterial||r.materialId||null;
   const native={NativeType:r.type,NativeId:String(r.id),Layer:layerForRecord(r)?.name};
   if(r.type==='wall'){
    model.walls.push({id:r.id,guid:r.ifcGuid,props:r.bimProps,name:r.name||'Muro',external:r.bimExternal,style:st.name||r.styleId||'Muro',x:r.x,y:r.y,z:r.z||0,w:r.w,d:r.d,h:r.h,rot:r.rot||0,level,material:mat,layers:r.bimWallLayers,native,
     openings:(r.openings||[]).map(o=>{const cfg=cad3DOpeningConfig(o);return {id:o.id,kind:o.kind,styleId:o.styleId,offset:o.offset,w:o.w,h:o.h,sill:o.sill||0,operation:cfg.operation,leaves:cfg.leaves||1,hinge:cfg.hinge,swingSide:o.swingSide,parts:of(r.id,o.id)};})});
   }else if(r.type==='slab'){
    const holes=r.slabPolyHoles?.length||r.openings?.length?cad3dSlabHoles(r):[];
    model.slabs.push({id:r.id,guid:r.ifcGuid,props:r.bimProps,name:r.name,covering:!!r.bimCovering,style:st.name||r.styleId,kind:r.slabKind,x:r.x,y:r.y,z:r.z||0,w:r.w,d:r.d,h:r.h,rot:r.rot||0,pitch:r.pitch||0,level,material:mat,native,outer:holes.length?cad3dSlabOuter(r):null,holes,parts:r.pitch?of(r.id):null});
   }else if(r.type==='stair'&&of(r.id).some(g=>g.part==='flight')){
    const sp=cad3dStairSpec(r),plan=cad3dStairLayoutPlan(r),ps=of(r.id),byFlight=new Map();
    for(const g of ps.filter(g=>g.part==='flight')){const k=g.flight||0;if(!byFlight.has(k))byFlight.set(k,[]);byFlight.get(k).push(g);}
    model.stairs.push({id:r.id,guid:r.ifcGuid,props:r.bimProps,name:r.name||st.name||'Escalera',style:st.name||r.styleId,level,material:mat,native,layout:cad3dStairLayout(r),construction:cad3dStairConstruction(r),
     risers:sp.n,rise:sp.rise,going:sp.going,width:sp.width,height:r.h,run:sp.run,railHeight:clamp(finite(r.railHeight,.95),.60,1.35),
     flights:[...byFlight.keys()].sort((a,b)=>a-b).map((k,i)=>({parts:byFlight.get(k),risers:plan?plan.flights[k]?.n||plan.flights[i]?.n:sp.n})),
     landings:ps.filter(g=>g.part==='landing'),rails:ps.filter(g=>g.part==='railing')});
   }else{
    const name=r.name||(r.type==='block3d'&&CAD3D_COMPONENTS[r.blockId]?.name)||r.type,cls=cad3dBimCategory(r);
    model.others.push({id:r.id,guid:r.ifcGuid,cls,name:r.name||(cls!=='proxy'?CAD3D_BIM_CLASS_NAMES[cls]:null)||name,style:st.name,level,material:mat,native,props:r.bimProps,parts:of(r.id),w:Math.max(r.w||0,r.d||0),h:r.h,solid:cad3dParametricSolid(r)});
   }
  }
  model.spaces=cad3dSpacesFromCAD2D();
  const out=cad3dEncodeIFCBim(model,()=>crypto.getRandomValues(new Uint8Array(16)),{project:'CAD2D3D'}),rp=out.report;
  download('CAD2D3D-BIM.ifc',out.content,'application/x-step');
  text('IFC4 BIM exportado · '+(rp.spaces?rp.spaces+' locales · ':'')+(rp.coverings?rp.coverings+' pisos · ':'')+rp.walls+' muros · '+rp.doors+' puertas · '+rp.windows+' ventanas · '+rp.openings+' huecos · '+rp.slabs+' losas · '+Object.entries(rp.others).map(e=>e[1]+' '+(CAD3D_BIM_CLASS_NAMES[e[0]]||e[0]).toLowerCase()).join(' · ')+(rp.stairFlights?' · '+rp.stairFlights+' tramos de escalera':'')+(rp.parametric?' · '+rp.parametric+' sólidos paramétricos':''));
 }catch(e){text('IFC: '+(e.message||e));}
}
function exportIFCMesh(){
 if(!T||!records.some(visibleRecord))return text('IFC: no hay geometría 3D visible');
 try{
  const items=new Map(records.filter(visibleRecord).map(r=>[r.id,{id:r.id,name:r.name||r.type,type:r.type==='box'&&r.bimClass?r.bimClass.toLowerCase():r.type==='slab'&&r.slabKind==='roof'?'roof':r.type==='imported3d'&&r.ifcClass?r.ifcClass.toLowerCase():r.type,material:r.ifcMaterial||r.materialId,style:r.styleId,layer:layerForRecord(r)?.name,level:r.bimLevel,nativeProps:r.ifcNativeProps,ifcGuid:r.ifcGuid,triangles:[]}]));
  let count=0;trianglesWorld((p,id,mesh)=>{if(mesh?.userData?.cadCutout||mesh?.userData?.cadProfileFace)return;const item=items.get(id);if(!item)return;if(++count>120000)throw Error('IFC: máximo 120.000 caras');item.triangles.push(p);});
  const content=cad3dEncodeIFC([...items.values()],()=>crypto.getRandomValues(new Uint8Array(16)));
  download('CAD2D3D-model.ifc',content,'application/x-step');
  text('IFC4 experimental · '+count+' caras · native classes and assigned levels · sin vanos IFC independientes');
 }catch(e){text(e.message||'IFC: exportación interrumpida');}
}
// 3MF Core package, stored ZIP entries: no external libraries, explicit millimetres.
function cad3dEncode3MF(triangles){
 if(!Array.isArray(triangles)||!triangles.length||triangles.length>120000)throw Error('3MF: cantidad de caras inválida');
 const pts=[],faces=[],map=new Map();
 for(const t of triangles){
  if(!Array.isArray(t)||t.length!==3||t.some(p=>!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)))throw Error('3MF: coordenada inválida');
  const ix=t.map(p=>{const q=p.map(v=>v*1000);if(!q.every(Number.isFinite))throw Error('3MF: coordenada fuera de rango');const k=q.join(',');if(!map.has(k)){map.set(k,pts.length);pts.push(q);}return map.get(k);});
  if(new Set(ix).size!==3)continue;
  const [a,b,c]=ix.map(i=>pts[i]),u=b.map((v,i)=>v-a[i]),v=c.map((x,i)=>x-a[i]),n=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);if(!Number.isFinite(n)||n===0)continue;faces.push(ix);
 }
 if(!faces.length)throw Error('3MF: sin caras válidas');
 const model='<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices>'+pts.map(p=>'<vertex x="'+p[0]+'" y="'+p[1]+'" z="'+p[2]+'"/>').join('')+'</vertices><triangles>'+faces.map(f=>'<triangle v1="'+f[0]+'" v2="'+f[1]+'" v3="'+f[2]+'"/>').join('')+'</triangles></mesh></object></resources><build><item objectid="1"/></build></model>';
 const entries=[['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'],['_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Target="/3D/3dmodel.model"/></Relationships>'],['3D/3dmodel.model',model]];
 const enc=new TextEncoder(),files=entries.map(([n,d])=>({n:enc.encode(n),d:enc.encode(d)}));
 const crc=b=>{let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 const localSize=files.reduce((n,f)=>n+30+f.n.length+f.d.length,0),centralSize=files.reduce((n,f)=>n+46+f.n.length,0),out=new Uint8Array(localSize+centralSize+22),dv=new DataView(out.buffer);
 const w16=(p,v)=>dv.setUint16(p,v,true),w32=(p,v)=>dv.setUint32(p,v,true);let at=0,ct=localSize;
 for(const f of files){const sum=crc(f.d);w32(at,0x04034b50);w16(at+4,20);w16(at+12,33);w32(at+14,sum);w32(at+18,f.d.length);w32(at+22,f.d.length);w16(at+26,f.n.length);out.set(f.n,at+30);out.set(f.d,at+30+f.n.length);
  w32(ct,0x02014b50);w16(ct+4,20);w16(ct+6,20);w16(ct+14,33);w32(ct+16,sum);w32(ct+20,f.d.length);w32(ct+24,f.d.length);w16(ct+28,f.n.length);w32(ct+42,at);out.set(f.n,ct+46);ct+=46+f.n.length;at+=30+f.n.length+f.d.length;
 }
 w32(ct,0x06054b50);w16(ct+8,files.length);w16(ct+10,files.length);w32(ct+12,centralSize);w32(ct+16,localSize);
 return {content:out,faces:faces.length,vertices:pts.length};
}
function exportMeshExchange(format){
 if(!records.some(visibleRecord)||!T)return text('No hay geometría 3D visible disponible');
 if(format==='glb'){try{const out=cad3dEncodeGLBScene(cad3dNamedGroups(400000));download('CAD2D3D.glb',out.content,'model/gltf-binary');text('GLB · '+out.nodes+' objetos · '+out.materials+' materiales · '+out.faces+' caras · metros');}catch(e){text('GLB: '+(e.message||e));}return;}
 const triangles=[];try{trianglesWorld(p=>{if(triangles.length>=120000)throw Error('Límite de 120.000 caras');triangles.push(p);});
 if(format==='3mf'){const out=cad3dEncode3MF(triangles);download('CAD2D3D-model.3mf',out.content,'model/3mf');text('3MF · '+out.faces+' caras · milímetros · solo geometría; verificar malla cerrada antes de imprimir');return;}
 const content=cad3dEncodeMesh(triangles,format);
 download('CAD2D3D-model.'+format,content,format==='glb'?'model/gltf-binary':'text/plain;charset=utf-8');
 text(format==='xyz'?'XYZ · nube de vértices sin caras · metros · Z-up':format.toUpperCase()+' · '+triangles.length+' caras · metros · solo geometría');
 }catch(e){text(e.message||'Exportación interrumpida');}
}
/* OBJ + MTL for visualisation programs: one named object per element and per door/window,
   one material per colour, shared vertices. Units: metres. */
function cad3dEncodeOBJ(groups,mtlName){
 const obj=['# CAD2D3D OBJ · metres · objects named by BIM category','mtllib '+mtlName],mtl=['# CAD2D3D materials'],mats=new Map();let base=1,faces=0;
 const matName=(c,o)=>{const k=c.join('_')+(o<1?'_t'+Math.round(o*100):'');if(!mats.has(k)){mats.set(k,'mat_'+k);mtl.push('newmtl mat_'+k,'Kd '+c.map(v=>(v/255).toFixed(4)).join(' '),'Ka 0 0 0','d '+(o??1).toFixed(3),'illum 2','');}return mats.get(k);};
 const byObj=new Map();for(const g of groups){if(!byObj.has(g.name))byObj.set(g.name,[]);byObj.get(g.name).push(g);}
 for(const [name,list] of byObj){
  obj.push('o '+name,'g '+name);
  for(const g of list){
   const key=new Map(),pts=[],fs=[];
   for(const t of g.triangles){const ix=t.map(p=>{const k=p.map(v=>Math.round(v*1e5)).join(',');let i=key.get(k);if(i==null){i=pts.length;key.set(k,i);pts.push(p);}return i;});if(ix[0]!==ix[1]&&ix[1]!==ix[2]&&ix[0]!==ix[2])fs.push(ix);}
   if(!fs.length)continue;
   for(const p of pts)obj.push('v '+p.map(v=>(+v).toFixed(6)).join(' '));
   obj.push('usemtl '+matName(g.color,g.opacity));
   for(const f of fs)obj.push('f '+f.map(i=>i+base).join(' '));
   base+=pts.length;faces+=fs.length;
  }
 }
 return {obj:obj.join('\n')+'\n',mtl:mtl.join('\n')+'\n',faces,objects:byObj.size};
}
/* Named, colour-grouped parts for scene formats (OBJ, GLB): Muro_12, Puerta_12_3, Mobiliario_Silla_1_40… */
function cad3dNamedGroups(limit){
 const byId=new Map(records.filter(visibleRecord).map(r=>[r.id,r])),label={wall:'Muro',door:'Puerta',window:'Ventana',slab:'Losa',roof:'Techo',stair:'Escalera',railing:'Baranda',column:'Columna',beam:'Viga',footing:'Fundacion',furniture:'Mobiliario',plant:'Vegetacion',proxy:'Objeto'},groups=[];
 const clean=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9_-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40);
 for(const g of cad3dCollectParts(limit)){
  const r=byId.get(g.owner);if(!r)continue;let cat=cad3dBimCategory(r),suffix='';
  if(cat==='wall'&&g.opening!=null){const o=(r.openings||[]).find(v=>v.id===g.opening);cat=o?.kind==='window'?'window':'door';suffix='_'+g.opening;}
  if(r.bimCovering)cat='slab';
  const nm=(cat==='furniture'||cat==='plant')&&r.type==='block3d'?clean(CAD3D_COMPONENTS[r.blockId]?.name||r.name):clean(r.name&&r.name!==r.type?r.name:'');
  groups.push({name:label[cat]+(nm?'_'+nm:'')+'_'+r.id+suffix,category:cat,color:g.color,opacity:g.opacity,triangles:g.triangles});
 }
 return groups;
}
/* Shared scene preparation for DAE / 3DS / FBX / glTF: per object, per colour, shared vertices + flat normals. */
function cad3dSceneObjects(groups,flat){
 const byName=new Map();for(const g of groups){if(!byName.has(g.name))byName.set(g.name,[]);byName.get(g.name).push(g);}
 const out=[];
 for(const [name,list] of byName){
  const parts=[];
  for(const g of list){
   const key=new Map(),pos=[],nor=[],idx=[];
   for(const t of g.triangles){
    const u=[t[1][0]-t[0][0],t[1][1]-t[0][1],t[1][2]-t[0][2]],v=[t[2][0]-t[0][0],t[2][1]-t[0][1],t[2][2]-t[0][2]];
    let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(n[0],n[1],n[2]);if(!(l>1e-12))continue;n=n.map(x=>x/l);
    for(const p of t){const k=p.map(x=>Math.round(x*1e5)).join(',')+(flat?'|'+n.map(x=>Math.round(x*1e3)).join(','):'');let i=key.get(k);if(i==null){i=pos.length;key.set(k,i);pos.push(p);nor.push(n);}idx.push(i);}
   }
   if(idx.length)parts.push({color:g.color,opacity:g.opacity??1,positions:pos,normals:nor,indices:idx});
  }
  if(parts.length)out.push({name,parts});
 }
 return out;
}
const cad3dMatName=(c,o)=>'mat_'+c.join('_')+((o??1)<1?'_t'+Math.round(o*100):'');
/* COLLADA 1.4.1 (Z up, metres). */
function cad3dEncodeDAE(groups){
 const objs=cad3dSceneObjects(groups,true),mats=new Map(),xml=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
 const idOf=n=>'g_'+String(n).replace(/[^A-Za-z0-9_-]/g,'_');let geo='',nodes='',faces=0;
 for(const o of objs)for(const p of o.parts){const m=cad3dMatName(p.color,p.opacity);if(!mats.has(m))mats.set(m,p);}
 objs.forEach((o,oi)=>{
  const id=idOf(o.name)+'_'+oi;
  o.parts.forEach((p,pi)=>{
   const pid=id+'_'+pi,m=cad3dMatName(p.color,p.opacity),arr=(sfx,list,dec)=>'<source id="'+pid+sfx+'"><float_array id="'+pid+sfx+'-a" count="'+list.length*3+'">'+list.map(v=>v.map(x=>+x.toFixed(dec)).join(' ')).join(' ')+'</float_array><technique_common><accessor source="#'+pid+sfx+'-a" count="'+list.length+'" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source>';
   geo+='<geometry id="'+pid+'" name="'+xml(o.name)+'"><mesh>'+arr('-pos',p.positions,6)+arr('-nor',p.normals,4)+'<vertices id="'+pid+'-vtx"><input semantic="POSITION" source="#'+pid+'-pos"/><input semantic="NORMAL" source="#'+pid+'-nor"/></vertices><triangles material="'+m+'" count="'+p.indices.length/3+'"><input semantic="VERTEX" source="#'+pid+'-vtx" offset="0"/><p>'+p.indices.join(' ')+'</p></triangles></mesh></geometry>';
   faces+=p.indices.length/3;
  });
  nodes+='<node id="'+id+'" name="'+xml(o.name)+'">'+o.parts.map((p,pi)=>{const m=cad3dMatName(p.color,p.opacity);return '<instance_geometry url="#'+id+'_'+pi+'"><bind_material><technique_common><instance_material symbol="'+m+'" target="#'+m+'"/></technique_common></bind_material></instance_geometry>';}).join('')+'</node>';
 });
 let eff='',mat='';
 for(const [m,p] of mats){const c=p.color.map(v=>(v/255).toFixed(4)).join(' ');
  eff+='<effect id="'+m+'-fx"><profile_COMMON><technique sid="common"><lambert><diffuse><color>'+c+' 1</color></diffuse>'+((p.opacity??1)<1?'<transparent opaque="A_ONE"><color>0 0 0 '+(p.opacity).toFixed(3)+'</color></transparent><transparency><float>1</float></transparency>':'')+'</lambert></technique><extra><technique profile="GOOGLEEARTH"><double_sided>1</double_sided></technique></extra></profile_COMMON></effect>';
  mat+='<material id="'+m+'" name="'+m+'"><instance_effect url="#'+m+'-fx"/></material>';}
 const content='<?xml version="1.0" encoding="utf-8"?>\n<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1"><asset><contributor><authoring_tool>CAD2D3D</authoring_tool></contributor><created>'+new Date().toISOString().slice(0,19)+'</created><modified>'+new Date().toISOString().slice(0,19)+'</modified><unit name="meter" meter="1"/><up_axis>Z_UP</up_axis></asset><library_effects>'+eff+'</library_effects><library_materials>'+mat+'</library_materials><library_geometries>'+geo+'</library_geometries><library_visual_scenes><visual_scene id="Scene" name="CAD2D3D">'+nodes+'</visual_scene></library_visual_scenes><scene><instance_visual_scene url="#Scene"/></scene></COLLADA>\n';
 return {content,objects:objs.length,materials:mats.size,faces};
}
/* 3D Studio (.3ds): binary, Z up, metres; object names limited to 10 characters by the format,
   objects split at 65,535 vertices/faces; one material per colour. */
function cad3dEncode3DS(groups){
 const objs=cad3dSceneObjects(groups,false),mats=new Map(),chunks=[];let faces=0;
 for(const o of objs)for(const p of o.parts){const m=cad3dMatName(p.color,p.opacity);if(!mats.has(m))mats.set(m,{p,short:'M'+mats.size});}
 const enc=new TextEncoder();
 function chunk(id,parts){let len=6;for(const x of parts)len+=x.byteLength;const h=new Uint8Array(6),dv=new DataView(h.buffer);dv.setUint16(0,id,true);dv.setUint32(2,len,true);return concat([h,...parts]);}
 function concat(list){let n=0;for(const x of list)n+=x.byteLength;const o=new Uint8Array(n);let at=0;for(const x of list){o.set(new Uint8Array(x.buffer||x,x.byteOffset||0,x.byteLength),at);at+=x.byteLength;}return o;}
 const cstr=s=>{const b=enc.encode(String(s).replace(/[^\x20-\x7e]/g,'_')),o=new Uint8Array(b.length+1);o.set(b);return o;};
 const u16=v=>{const b=new Uint8Array(2);new DataView(b.buffer).setUint16(0,v,true);return b;},u32=v=>{const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,v,true);return b;};
 const matChunks=[...mats.values()].map(({p,short})=>chunk(0xAFFF,[chunk(0xA000,[cstr(short)]),chunk(0xA020,[chunk(0x0011,[new Uint8Array(p.color.map(v=>v&255))])]),chunk(0xA050,[chunk(0x0030,[u16(Math.round((1-(p.opacity??1))*100))])])]));
 const objChunks=[],names=[];let serial=0;
 for(const o of objs){
  for(const p of o.parts){
   for(let start=0;start<p.indices.length;){
    // remap a window of faces so each 3DS object has at most 65,535 vertices
    const map=new Map(),pts=[],fs=[];
    while(start<p.indices.length&&pts.length<65530&&fs.length<65530){const tri=[p.indices[start],p.indices[start+1],p.indices[start+2]];start+=3;fs.push(tri.map(i=>{let j=map.get(i);if(j==null){j=pts.length;map.set(i,j);pts.push(p.positions[i]);}return j;}));}
    const fa=new Float32Array(pts.length*3);pts.forEach((v,i)=>{fa[i*3]=v[0];fa[i*3+1]=v[1];fa[i*3+2]=v[2];});
    const fb=new Uint8Array(fs.length*8),dv=new DataView(fb.buffer);fs.forEach((f,i)=>{dv.setUint16(i*8,f[0],true);dv.setUint16(i*8+2,f[1],true);dv.setUint16(i*8+4,f[2],true);dv.setUint16(i*8+6,7,true);});
    const mg=new Uint8Array(fs.length*2),mv=new DataView(mg.buffer);for(let i=0;i<fs.length;i++)mv.setUint16(i*2,i,true);
    const short=(o.name.replace(/[^A-Za-z0-9]/g,'').slice(0,6)||'O')+(serial++).toString(36).slice(-3);names.push([short,o.name]);
    objChunks.push(chunk(0x4000,[cstr(short.slice(0,10)),chunk(0x4100,[chunk(0x4110,[u16(pts.length),fa]),chunk(0x4120,[u16(fs.length),fb,chunk(0x4130,[cstr(mats.get(cad3dMatName(p.color,p.opacity)).short),u16(fs.length),mg])])])]));
    faces+=fs.length;
   }
  }
 }
 const edit=chunk(0x3D3D,[chunk(0x3D3E,[u32(3)]),chunk(0x0100,[new Uint8Array(new Float32Array([1]).buffer)]),...matChunks,...objChunks]);
 const content=chunk(0x4D4D,[chunk(0x0002,[u32(3)]),edit]);
 return {content,objects:objChunks.length,materials:mats.size,faces,names};
}
/* Standard FBX 7.4 ASCII (interchange format read by many 3D programs): one Model + Geometry per
   object, one Material per colour, Z up; coordinates in metres declared with UnitScaleFactor 100 (FBX counts centimetres). */
function cad3dEncodeFBX(groups){
 const objs=cad3dSceneObjects(groups,false);let uid=1000000,faces=0;const mats=new Map(),L=[],C=[];
 const q=s=>'"'+String(s).replace(/"/g,"'")+'"';
 for(const o of objs)for(const p of o.parts){const m=cad3dMatName(p.color,p.opacity);if(!mats.has(m))mats.set(m,{id:uid++,p});}
 L.push('; FBX 7.4.0 project file','; CAD2D3D export · metres','FBXHeaderExtension:  {','\tFBXHeaderVersion: 1003','\tFBXVersion: 7400','\tCreator: "CAD2D3D"','}',
  'GlobalSettings:  {','\tVersion: 1000','\tProperties70:  {','\t\tP: "UpAxis", "int", "Integer", "",2','\t\tP: "UpAxisSign", "int", "Integer", "",1','\t\tP: "FrontAxis", "int", "Integer", "",1','\t\tP: "FrontAxisSign", "int", "Integer", "",-1','\t\tP: "CoordAxis", "int", "Integer", "",0','\t\tP: "CoordAxisSign", "int", "Integer", "",1','\t\tP: "UnitScaleFactor", "double", "Number", "",100','\t}','}','Objects:  {');
 for(const [m,{id,p}] of mats){const c=p.color.map(v=>(v/255).toFixed(4)).join(',');
  L.push('\tMaterial: '+id+', '+q('Material::'+m)+', "" {','\t\tVersion: 102','\t\tShadingModel: "lambert"','\t\tProperties70:  {','\t\t\tP: "DiffuseColor", "Color", "", "A",'+c,'\t\t\tP: "Opacity", "double", "Number", "",'+(p.opacity??1).toFixed(3),'\t\t}','\t}');}
 for(const o of objs)for(const [pi,p] of o.parts.entries()){
  const gid=uid++,mid=uid++,name=o.name+(o.parts.length>1?'_'+pi:''),m=mats.get(cad3dMatName(p.color,p.opacity));
  const poly=[];for(let i=0;i<p.indices.length;i+=3)poly.push(p.indices[i],p.indices[i+1],-p.indices[i+2]-1);
  L.push('\tGeometry: '+gid+', '+q('Geometry::'+name)+', "Mesh" {','\t\tVertices: *'+p.positions.length*3+' {','\t\t\ta: '+p.positions.map(v=>v.map(x=>+x.toFixed(6)).join(',')).join(','),'\t\t}',
   '\t\tPolygonVertexIndex: *'+poly.length+' {','\t\t\ta: '+poly.join(','),'\t\t}','\t\tGeometryVersion: 124',
   '\t\tLayerElementMaterial: 0 {','\t\t\tVersion: 101','\t\t\tName: ""','\t\t\tMappingInformationType: "AllSame"','\t\t\tReferenceInformationType: "IndexToDirect"','\t\t\tMaterials: *1 {','\t\t\t\ta: 0','\t\t\t}','\t\t}',
   '\t\tLayer: 0 {','\t\t\tVersion: 100','\t\t\tLayerElement:  {','\t\t\t\tType: "LayerElementMaterial"','\t\t\t\tTypedIndex: 0','\t\t\t}','\t\t}','\t}',
   '\tModel: '+mid+', '+q('Model::'+name)+', "Mesh" {','\t\tVersion: 232','\t\tProperties70:  {','\t\t\tP: "Lcl Scaling", "Lcl Scaling", "", "A",1,1,1','\t\t}','\t\tShading: T','\t\tCulling: "CullingOff"','\t}');
  C.push('\tC: "OO",'+mid+',0','\tC: "OO",'+gid+','+mid,'\tC: "OO",'+m.id+','+mid);faces+=p.indices.length/3;
 }
 L.push('}','Connections:  {',...C,'}');
 return {content:L.join('\n')+'\n',objects:objs.reduce((t,o)=>t+o.parts.length,0),materials:mats.size,faces};
}
/* glTF 2.0 text (.gltf) with the binary buffer embedded as base64. */
function cad3dEncodeGLTFText(groups){
 const glb=cad3dEncodeGLBScene(groups),u8=glb.content,dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength),jl=dv.getUint32(12,true);
 const json=JSON.parse(new TextDecoder().decode(u8.subarray(20,20+jl))),bl=dv.getUint32(20+jl,true),bin=u8.subarray(28+jl,28+jl+bl);
 let b64='';for(let i=0;i<bin.length;i+=0x8000)b64+=String.fromCharCode(...bin.subarray(i,i+0x8000));
 json.buffers=[{byteLength:bin.length,uri:'data:application/octet-stream;base64,'+btoa(b64)}];
 return {content:JSON.stringify(json),nodes:glb.nodes,materials:glb.materials,faces:glb.faces};
}
function cad3dExportScene(format){
 if(!records.some(visibleRecord))return text('No hay objetos 3D visibles para exportar');
 if(!T)return text('El motor de geometría 3D todavía no está disponible');
 try{
  const groups=cad3dNamedGroups(400000);
  const enc={dae:[cad3dEncodeDAE,'CAD2D3D.dae','model/vnd.collada+xml'],'3ds':[cad3dEncode3DS,'CAD2D3D.3ds','application/x-3ds'],fbx:[cad3dEncodeFBX,'CAD2D3D.fbx','application/octet-stream'],gltf:[cad3dEncodeGLTFText,'CAD2D3D.gltf','model/gltf+json']}[format];
  if(!enc)throw Error('Formato no disponible');
  const out=enc[0](groups);download(enc[1],out.content,enc[2]);
  text(format.toUpperCase()+' exportado · '+(out.objects??out.nodes)+' objetos · '+out.materials+' materiales · '+out.faces+' caras · metros');
 }catch(e){text(format.toUpperCase()+': '+(e.message||e));}
}
function exportOBJ(){
 if(!records.some(visibleRecord))return text('No hay objetos 3D visibles para exportar');
 if(!T)return text('El motor de geometría 3D todavía no está disponible');
 try{
  const out=cad3dEncodeOBJ(cad3dNamedGroups(400000),'CAD2D3D.mtl');
  download('CAD2D3D.obj',out.obj,'text/plain');setTimeout(()=>download('CAD2D3D.mtl',out.mtl,'text/plain'),400);
  text('OBJ + MTL exportados · '+out.objects+' objetos · '+out.faces+' caras · unidades m');
 }catch(e){text('OBJ: '+(e.message||e));}
}
/* glTF 2.0 binary scene: one named node per element, one PBR material per colour (alpha for glass),
   flat normals, Z-up converted to glTF Y-up. Units: metres. */
function cad3dEncodeGLBScene(groups){
 const byName=new Map();for(const g of groups){if(!byName.has(g.name))byName.set(g.name,[]);byName.get(g.name).push(g);}
 const mats=[],matIx=new Map(),meshes=[],nodes=[],views=[],accessors=[],chunks=[];let offset=0,faces=0;
 const pushBuf=(typed,target)=>{const b=new Uint8Array(typed.buffer,typed.byteOffset,typed.byteLength),pad=(4-b.byteLength%4)%4;chunks.push(b);if(pad)chunks.push(new Uint8Array(pad));views.push({buffer:0,byteOffset:offset,byteLength:b.byteLength,target});offset+=b.byteLength+pad;return views.length-1;};
 const mat=(c,o)=>{const k=c.join(',')+'|'+o;if(!matIx.has(k)){matIx.set(k,mats.length);const m={name:'mat_'+c.join('_')+(o<1?'_t'+Math.round(o*100):''),pbrMetallicRoughness:{baseColorFactor:[c[0]/255,c[1]/255,c[2]/255,o??1],metallicFactor:0,roughnessFactor:.85},doubleSided:true};if(o<1)m.alphaMode='BLEND';mats.push(m);}return matIx.get(k);};
 for(const [name,list] of byName){
  const prims=[];
  for(const g of list){
   const key=new Map(),pos=[],nor=[],idx=[];
   for(const t of g.triangles){
    const P=t.map(p=>[p[0],p[2],-p[1]]),u=[P[1][0]-P[0][0],P[1][1]-P[0][1],P[1][2]-P[0][2]],v=[P[2][0]-P[0][0],P[2][1]-P[0][1],P[2][2]-P[0][2]];
    let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(n[0],n[1],n[2]);if(!(l>1e-12))continue;n=n.map(x=>x/l);
    for(const p of P){const k=p.map(x=>Math.round(x*1e5)).join(',')+'|'+n.map(x=>Math.round(x*1e3)).join(',');let i=key.get(k);if(i==null){i=pos.length/3;key.set(k,i);pos.push(...p);nor.push(...n);}idx.push(i);}
   }
   if(!idx.length)continue;faces+=idx.length/3;
   const P32=new Float32Array(pos),N32=new Float32Array(nor),I32=pos.length/3>65535?new Uint32Array(idx):new Uint16Array(idx);
   const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<P32.length;i++){min[i%3]=Math.min(min[i%3],P32[i]);max[i%3]=Math.max(max[i%3],P32[i]);}
   const pa=accessors.push({bufferView:pushBuf(P32,34962),componentType:5126,count:P32.length/3,type:'VEC3',min,max})-1;
   const na=accessors.push({bufferView:pushBuf(N32,34962),componentType:5126,count:N32.length/3,type:'VEC3'})-1;
   const ia=accessors.push({bufferView:pushBuf(I32,34963),componentType:I32 instanceof Uint32Array?5125:5123,count:idx.length,type:'SCALAR'})-1;
   prims.push({attributes:{POSITION:pa,NORMAL:na},indices:ia,material:mat(g.color,g.opacity??1)});
  }
  if(!prims.length)continue;
  meshes.push({name,primitives:prims});nodes.push({name,mesh:meshes.length-1});
 }
 if(!nodes.length)throw Error('GLB: sin geometría');
 const json={asset:{version:'2.0',generator:'CAD2D3D'},scene:0,scenes:[{name:'CAD2D3D',nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials:mats,accessors,bufferViews:views,buffers:[{byteLength:offset}]};
 let jb=new TextEncoder().encode(JSON.stringify(json));const jp=(4-jb.length%4)%4;if(jp){const t=new Uint8Array(jb.length+jp);t.set(jb);t.fill(32,jb.length);jb=t;}
 const total=12+8+jb.length+8+offset,out=new Uint8Array(total),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);
 dv.setUint32(12,jb.length,true);dv.setUint32(16,0x4e4f534a,true);out.set(jb,20);
 let o=20+jb.length;dv.setUint32(o,offset,true);dv.setUint32(o+4,0x004e4942,true);o+=8;for(const c of chunks){out.set(c,o);o+=c.byteLength;}
 return {content:out,nodes:nodes.length,materials:mats.length,faces};
}
// ASCII STL: independent triangle exchange for fabrication and model checking.
// STL is unitless; coordinates are explicitly converted from model metres to mm.
function cad3dSTLFacet(points){
 if(!Array.isArray(points)||points.length!==3||points.some(p=>!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)))return null;
 const v=points.map(p=>p.map(x=>x*1000));
 if(v.some(p=>!p.every(Number.isFinite)))return null;
 const a=v[1].map((x,i)=>x-v[0][i]),b=v[2].map((x,i)=>x-v[0][i]);
 const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=Math.hypot(...n);
 if(!Number.isFinite(len)||len<=1e-12)return null;
 const fmt=p=>p.map(x=>String(+x.toPrecision(12))).join(' ');
 return '  facet normal '+fmt(n.map(x=>x/len))+'\n    outer loop\n'+v.map(p=>'      vertex '+fmt(p)).join('\n')+'\n    endloop\n  endfacet';
}
function exportSTL(){
 if(!records.some(visibleRecord)||!T)return text('STL: no hay geometría 3D visible disponible');
 const lines=['solid CAD2D3D_mm'];let count=0,skipped=0;
 try{trianglesWorld(points=>{
  if(count+skipped>=250000)throw Error('STL: límite de 250.000 caras; exportá un modelo más pequeño');
  const facet=cad3dSTLFacet(points);if(facet){lines.push(facet);count++}else skipped++;
 });}catch(e){return text(e.message||'STL: exportación interrumpida')}
 if(!count)return text('STL: no hay triángulos válidos');
 lines.push('endsolid CAD2D3D_mm');
 download('CAD2D3D-model-mm.stl',lines.join('\n')+'\n','model/stl');
 text('STL · '+count+' caras · coordenadas en mm'+(skipped?' · '+skipped+' degeneradas omitidas':'')+' · verificar malla cerrada antes de fabricar');
}
function exportDXF(){
 if(!records.some(visibleRecord))return text('No hay geometría 3D visible');
 if(!T)return text('El motor de geometría 3D todavía no está disponible');
 try{
  const byId=new Map(records.filter(visibleRecord).map(r=>[r.id,r])),groups=[];
  for(const g of cad3dCollectParts(400000)){
   const r=byId.get(g.owner);if(!r)continue;
   let cat=cad3dBimCategory(r);
   if(cat==='wall'&&g.opening!=null){const o=(r.openings||[]).find(v=>v.id===g.opening);cat=o?.kind==='window'?'window':'door';}
   groups.push({layer:(CAD3D_DXF_LAYERS[cat]||CAD3D_DXF_LAYERS.proxy)[0],color:g.color,triangles:g.triangles});
  }
  const out=cad3dEncodeDXF3D(groups);
  download('CAD2D3D-3D.dxf',out.content,'application/dxf');
  text('DXF 3D exportado · '+out.faces+' caras · capas: '+out.layers.join(', ')+' · unidades m');
 }catch(e){text('DXF 3D: '+(e.message||e));}
}

/* Independent 2D underlay: reference geometry only, never part of the 3D solid model. */
function segmentsFromEntities(list,multiplier){
 if(!Number.isFinite(multiplier)||multiplier<=0)throw Error('Invalid CAD reference scale / Escala de referencia inválida');
 var segments=[];
 var add=function(a,b){
  var coords=[a[0]*multiplier,a[1]*multiplier,b[0]*multiplier,b[1]*multiplier];
  if(!coords.every(Number.isFinite))throw Error('Invalid CAD reference coordinates / Coordenadas inválidas');
  if(segments.length>=30000)throw Error('CAD reference exceeds 30,000 segments; simplify or isolate layers / La referencia supera 30.000 segmentos; simplificá o aislá capas');
  segments.push(coords);
 };
 var line=function(a,b){if(a&&b&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(b.x)&&Number.isFinite(b.y))add([a.x,a.y],[b.x,b.y]);};
 var arc=function(cx,cy,rx,ry,start,end,rotation){
  if(![cx,cy,rx,ry,start,end,rotation??0].every(Number.isFinite)||!(rx>0)||!(ry>0))return;
  var span=end-start;if(!Number.isFinite(span)||Math.abs(span)>2*Math.PI+1e-8)return;
  var count=Math.max(12,Math.ceil(Math.abs(span)*20)),prev=null;
  for(var i=0;i<=count;i++){
   var t=start+span*i/count,px=rx*Math.cos(t),py=ry*Math.sin(t),c=Math.cos(rotation||0),sn=Math.sin(rotation||0);
   var p={x:cx+px*c-py*sn,y:cy+px*sn+py*c};
   if(prev)line(prev,p);prev=p;
  }
 };
 (list||[]).forEach(function(e){
  if(!e)return;
  if(e.type==='line')line(e.a,e.b);
  if(e.type==='polyline'||e.type==='hatch'){
   var pts=e.pts||[];
   for(var i=1;i<pts.length;i++)line(pts[i-1],pts[i]);
   if((e.closed||e.type==='hatch')&&pts.length>2)line(pts[pts.length-1],pts[0]);
   if(e.type==='hatch'&&Array.isArray(e.holes))for(const loop of e.holes){
    if(!Array.isArray(loop)||loop.length<3)continue;
    for(let j=0;j<loop.length;j++)line(loop[j],loop[(j+1)%loop.length]);
   }
  }
  if(e.type==='rect'&&e.a&&e.b){
   var p=[e.a,{x:e.b.x,y:e.a.y},e.b,{x:e.a.x,y:e.b.y}];
   for(var i=0;i<4;i++)line(p[i],p[(i+1)%4]);
  }
  if(e.type==='circle'&&e.c)arc(e.c.x,e.c.y,e.r,e.r,0,Math.PI*2,0);
  if(e.type==='arc'&&e.c){
   var span=(e.a1-e.a0)%(2*Math.PI);if(span<=0)span+=2*Math.PI;
   arc(e.c.x,e.c.y,e.r,e.r,e.a0,e.a0+span,0);
  }
  if(e.type==='ellipse'&&e.c)arc(e.c.x,e.c.y,e.rx,e.ry,0,Math.PI*2,e.rotation||0);
 });
 return segments;
}
function dxfToUnderlay(raw,filename){
 if(raw.length>25000000)throw Error('DXF demasiado grande para referencia 3D');
 if(!/^[ \t]*0[ \t]*\r?\n[ \t]*SECTION[ \t]*\r?$/im.test(raw))throw Error('No se reconoció el DXF');
 var bridge=window.BlacklineCAD3DBridge;
 if(!bridge?.parseDXF)throw Error('El lector CAD2D no está disponible');
 var plan=bridge.parseDXF(raw,filename);
 var factor={1:.0254,2:.3048,4:.001,5:.01,6:1,14:.1}[plan.unitCode];
 if(!factor){
  var unit=window.prompt('Confirmá las unidades del plano para conservar la escala: mm, cm, m, in o ft.','mm');
  if(unit===null)return null;
  factor={mm:.001,cm:.01,m:1,in:.0254,ft:.3048}[unit.trim().toLowerCase()];
  if(!factor)throw Error('Unidad inválida. Usá mm, cm, m, in o ft.');
 }
 var hidden=new Set(plan.layers.filter(function(l){return !l.visible||l.frozen;}).map(function(l){return l.id;}));
 var segments=segmentsFromEntities(plan.entities.filter(function(e){return e&&!e.cadHidden&&!hidden.has(e.layer);}),factor);
 if(!segments.length)throw Error('El plano no contiene geometría 2D visible compatible con el visor');
 return {name:filename,segments:segments};
}
function cad3dStyleUnderlay(mat){
 var wire=isCad3DWireframe(renderStyle);
 mat.color.setHex(wire?0xffffff:0x86aabc);
 mat.opacity=wire?1:.86;mat.transparent=!wire;mat.depthTest=!wire;mat.depthWrite=!wire;mat.toneMapped=!wire;
}
function drawUnderlay(){
 if(fallbackCanvas){fallbackDraw();return;}
 if(!underlayGroup||!T)return;
 underlayGroup.children.forEach(function(o){o.geometry.dispose();o.material.dispose();});underlayGroup.clear();
 if(!underlay?.segments.length)return;
 var data=[],z=Number.isFinite(underlay.elevation)?underlay.elevation+.006:.006;
 underlay.segments.forEach(function(seg){data.push(seg[0],seg[1],z,seg[2],seg[3],z);});
 var geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(data,3));
 var line=new T.LineSegments(geo,new T.LineBasicMaterial());
 cad3dStyleUnderlay(line.material);
 underlayGroup.add(line);
}
function fitUnderlay(){
 var minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 underlay.segments.forEach(function(v){
  minX=Math.min(minX,v[0],v[2]);maxX=Math.max(maxX,v[0],v[2]);
  minY=Math.min(minY,v[1],v[3]);maxY=Math.max(maxY,v[1],v[3]);
 });
 var view=root.querySelector('.view'),aspect=view.clientWidth/Math.max(1,view.clientHeight);
 target.x=(minX+maxX)/2;target.y=(minY+maxY)/2;target.z=(Number.isFinite(underlay.elevation)?underlay.elevation:0)+1;
 orbit.dist=clamp(Math.max((maxX-minX)/Math.max(aspect,.1),maxY-minY)*1.55,1.4,450);
 setViewPreset('top');drawUnderlay();
}
function setPlanReference(plan){
 setPlacement(null);showArchPalette(false);
 cad3dHistoryStart();underlay=plan;fitUnderlay();cad3dHistoryCapture();
 text(plan.name+' · '+plan.segments.length+' segmentos · elegí Parametric 3D para calcar el plano');
}

/* Convert live, semantic CAD2D geometry, not flattened display lines.
 * Single-storey, append-only, explicit heights. No inference from arbitrary DXF strokes. */

/* Map only explicitly recognized architecture roles and catalogue IDs.
 * XY extent follows the actual 2D definition; Z and appearance are schematic. */
function cad3dBimInteriorSpec(e,def,unit,k,z,components){
 const roles={bed:'detail-bed-double',singlebed:'detail-bed-single',doublebed:'detail-bed-double',wardrobe:'detail-wardrobe',sofa:'detail-sofa-three',table4:'bim-table4',table6:'bim-table6',chair:'chair',desk:'desk',bookshelf:'shelf',fridge:'fridge1',sink:'bim-sink',range:'bim-range',washer:'washingMachine',laundrySink:'bim-sink',basin:'basin1',toilet:'toilet1',bidet:'bim-bidet',shower:'shower',shower75:'shower',bathtub:'bath1',bath:'bath1',island:'island1'};
 const ids={'dor-queen':'detail-bed-queen','san-bidet':'bim-bidet','san-wc':'toilet1','san-lav':'basin1','san-ducha':'shower','kq-bacha':'bim-sink','kq-cocina':'bim-range','kq-heladera':'fridge1','kq-lavarropas':'washingMachine','kq-pileta':'bim-sink','mob-placard':'detail-wardrobe','mob-mesa6':'bim-table6','mob-sofa3':'detail-sofa-three','mob-escritorio':'desk','mob-biblioteca':'shelf'};
 const a=def?.arq,id=ids[a?.id]||roles[e.arqRole],spec=components[id];
 if(!a||a.unit!==unit||!spec||def.xref||e.xref||e.mirror||e.params?.mirror)return null;
 const sx=Number(e.scale??1)*Number(e.scaleX??1),sy=Number(e.scale??1)*Number(e.scaleY??1),rot=Number(e.rotation??0),theta=rot*Math.PI/180;
 const ext=a.ext||{x0:0,y0:0,x1:a.w,y1:a.d},w=(ext.x1-ext.x0)*sx,d=(ext.y1-ext.y0)*sy;
 if(![sx,sy,rot,w,d,ext.x0,ext.y0,ext.x1,ext.y1,e.p?.x,e.p?.y,spec.h].every(Number.isFinite)||sx<=0||sy<=0||w<.05||d<.05||w>30||d>30)return null;
 const cx=(ext.x0+ext.x1)*sx/2,cy=(ext.y0+ext.y1)*sy/2;
 return {type:'block3d',blockId:id,x:e.p.x*k+cx*Math.cos(theta)-cy*Math.sin(theta),y:e.p.y*k+cx*Math.sin(theta)+cy*Math.cos(theta),z,w,d,h:spec.h,rot,openings:[]};
}


/* Exact orthogonal footprint decomposition into independent native slabs.
   No bounding rectangle approximation; interior holes remain uncovered. */
function cad3dBimSlabTiles(e,k){
 const eps=1e-8,near=(a,b)=>Math.abs(a-b)<=eps;
 if(e.type!=='polyline'||e.closed!==true||!Array.isArray(e.pts)||e.splineFit||e.bulge||e.bulges?.some(v=>v!==0)||e.holes!=null&&!Array.isArray(e.holes))throw Error('Requires a straight closed orthogonal profile');
 const raw=[e.pts,...(e.holes||[])];if(raw.length>33||raw.some(p=>!Array.isArray(p))||raw.reduce((n,p)=>n+p.length,0)>512)throw Error('Profile complexity exceeds limit');
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const on=(a,b,c)=>Math.abs(cross(a,b,c))<=eps&&c[0]>=Math.min(a[0],b[0])-eps&&c[0]<=Math.max(a[0],b[0])+eps&&c[1]>=Math.min(a[1],b[1])-eps&&c[1]<=Math.max(a[1],b[1])+eps;
 const hit=(a,b,c,d)=>{const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),z=cross(c,d,b);return (u*v<0&&w*z<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);};
 const area=p=>{const o=p[0];return Math.abs(p.reduce((sum,a,i)=>{const b=p[(i+1)%p.length];return sum+(a[0]-o[0])*(b[1]-o[1])-(b[0]-o[0])*(a[1]-o[1]);},0))/2;};
 const inside=(p,q)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if(on(a,b,q))return false;if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
 const loops=raw.map(loop=>{
  if(loop.some(p=>!p||![p.x,p.y].every(Number.isFinite)||p.z!=null&&p.z!==0||p.bulge!=null&&p.bulge!==0))throw Error('Invalid profile vertices');
  const p=loop.map(v=>[v.x*k,v.y*k]);if(p.length>3&&near(p[0][0],p.at(-1)[0])&&near(p[0][1],p.at(-1)[1]))p.pop();
  if(p.length<4||p.some(v=>v.some(q=>Math.abs(q)>10000))||area(p)<.0001)throw Error('Invalid profile area');
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length],horizontal=near(a[1],b[1]),vertical=near(a[0],b[0]);if(horizontal===vertical||Math.hypot(b[0]-a[0],b[1]-a[1])<.01||Math.abs(cross(a,b,c))<eps&&((a[0]-b[0])*(c[0]-b[0])+(a[1]-b[1])*(c[1]-b[1])>0))throw Error('Non-orthogonal or degenerate edge');
   for(let j=i+1;j<p.length;j++)if(j!==i+1&&!(i===0&&j===p.length-1)&&hit(a,b,p[j],p[(j+1)%p.length]))throw Error('Self-intersecting profile');
  }return p;
 });
 const intersects=(p,q)=>p.some((a,i)=>q.some((b,j)=>hit(a,p[(i+1)%p.length],b,q[(j+1)%q.length])));
 for(let i=1;i<loops.length;i++){const h=loops[i];if(!h.every(p=>inside(loops[0],p))||intersects(loops[0],h))throw Error('Hole outside or touching perimeter');for(let j=1;j<i;j++)if(intersects(h,loops[j])||inside(h,loops[j][0])||inside(loops[j],h[0]))throw Error('Overlapping or nested holes');}
 const xs=[...new Set(loops.flat().map(p=>p[0]))].sort((a,b)=>a-b),tiles=[],active=new Map();
 for(let i=0;i<xs.length-1;i++){const a=xs[i],b=xs[i+1];if(b-a<.01)throw Error('Slab strip below native minimum');const mid=(a+b)/2,ys=[];
  for(const p of loops)for(let j=0;j<p.length;j++){const u=p[j],v=p[(j+1)%p.length];if(near(u[1],v[1])&&mid>Math.min(u[0],v[0])&&mid<Math.max(u[0],v[0]))ys.push(u[1]);}
  ys.sort((a,b)=>a-b);if(ys.length%2)throw Error('Invalid scanline intersections');const next=new Map();
  for(let j=0;j<ys.length;j+=2){const lo=ys[j],hi=ys[j+1];if(hi-lo<.01)throw Error('Slab strip below native minimum');const key=JSON.stringify([lo,hi]),prev=active.get(key);if(prev){prev.x1=b;next.set(key,prev);}else{const tile={x0:a,x1:b,y0:lo,y1:hi};tiles.push(tile);next.set(key,tile);}}
  active.clear();for(const [key,tile] of next)active.set(key,tile);
 }
 const expected=area(loops[0])-loops.slice(1).reduce((n,p)=>n+area(p),0),actual=tiles.reduce((n,r)=>n+(r.x1-r.x0)*(r.y1-r.y0),0);
 if(!tiles.length||tiles.length>256||expected<=0||Math.abs(expected-actual)>Math.max(1e-6,expected*1e-8))throw Error('Slab area conservation failed');
 return tiles.map(r=>({x:(r.x0+r.x1)/2,y:(r.y0+r.y1)/2,w:r.x1-r.x0,d:r.y1-r.y0}));
}

function cad3dPlanBimFrom2D(data,options={}){
 const k={mm:.001,cm:.01,m:1,in:.0254,ft:.3048}[data.unit],height=Number(options.height??2.8),z=Number(options.elevation??0),slabH=Number(options.slabThickness??.2);
 if(!k||![height,z,slabH].every(Number.isFinite)||height<.3||height>20||Math.abs(z)>10000||slabH<.01||slabH>5)throw Error('Invalid BIM conversion parameters');
 const visible=new Set((data.layers||[]).filter(l=>l.visible!==false&&!l.frozen).map(l=>l.id)),all=(data.entities||[]).filter(e=>e&&!e.cadHidden&&!e.xref&&visible.has(e.layer));
 const entities=options.selectionOnly?all.filter(e=>(data.selected||[]).includes(e.id)):all;
 const pt=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y),positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
 // Source references are scoped to the original 2D drawing, not global object IDs.
 const sourceKey=(kind,...parts)=>{const key=JSON.stringify([kind,...parts]);if(key.length>512||parts.some(v=>typeof v!=='string'&&!(typeof v==='number'&&Number.isFinite(v))))return undefined;return key;};
 const issues=[],out=[],groups=new Map(),hosted=new Map(),levels=new Set();
 for(const e of entities)if(e.wall2d&&e.type==='line'){const m=e.wall2d;if(m.group==null||!pt(m.guideA)||!pt(m.guideB)||!positive(m.thickness))throw Error('Invalid wall guide '+e.id);const key=JSON.stringify([e.arqBatch??'',m.group]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}
 if(groups.size>1000)throw Error('Too many native wall groups');
 for(const list of groups.values()){
  const e=list[0],m=e.wall2d,a=m.guideA,b=m.guideB,L=Math.hypot(b.x-a.x,b.y-a.y);
  if(!list.some(v=>v.wall2d.face===0)||!list.some(v=>v.wall2d.face===1)||!positive(L)||list.some(v=>{const n=v.wall2d;return n.thickness!==m.thickness||n.justify!==m.justify||n.guideA.x!==a.x||n.guideA.y!==a.y||n.guideB.x!==b.x||n.guideB.y!==b.y;}))throw Error('Incomplete or conflicting native wall '+m.group);
  const tags=list.filter(v=>v.bim).map(v=>v.bim),tag=tags[0]||{};
  if(tags.some(t=>JSON.stringify([t.heightM??null,t.level??'',t.material??'',t.wallLayers??[]])!==JSON.stringify([tag.heightM??null,tag.level??'',tag.material??'',tag.wallLayers??[]])))throw Error('Conflicting BIM wall metadata '+m.group);
  if(tag.level)levels.add(String(tag.level));
  const h=tag.heightM==null?height:Number(tag.heightM),w=L*k,d=m.thickness*k,ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,side=m.justify==='left'?1:m.justify==='right'?-1:0;
  if(![h,w,d].every(v=>Number.isFinite(v)&&v>=.01&&v<=1000))throw Error('Wall dimensions out of range');
  const r={type:'wall',x:((a.x+b.x)/2-uy*side*m.thickness/2)*k,y:((a.y+b.y)/2+ux*side*m.thickness/2)*k,z,w,d,h,rot:Math.atan2(uy,ux)*180/Math.PI,openings:[],bimSource2D:sourceKey('wall',e.arqBatch??'',m.group)};
  if(tag.wallLayers?.length)r.bimWallLayers=cad3dBimWallLayers(tag.wallLayers.map(l=>({material:l.material,thickness:l.thicknessM})),d);
  else if(tag.material)r.bimWallLayers=cad3dBimWallLayers([{material:String(tag.material),thickness:d}],d);
  out.push(r);for(const v of list){if(v.autoOpeningRef!=null){if(!hosted.has(v.autoOpeningRef))hosted.set(v.autoOpeningRef,new Set());hosted.get(v.autoOpeningRef).add(r);}}
 }
 let openings=0,assumedOpeningHeights=0,assumedWallHeights=0,slabs=0,polygonSlabs=0,columns=0,beams=0,interiors=0,ignoredBlocks=0;
 for(const list of groups.values())if(!list.some(e=>e.bim?.heightM!=null))assumedWallHeights++;
 const byId=new Map(all.map(e=>[e.id,e]));
 for(const [id,hosts] of hosted){
  const e=byId.get(id),def=e&&data.blocks?.[e.blockName],kind=def?.parametric?.kind;
  if(hosts.size!==1||!e||e.type!=='blockRef'||!['swing-door','double-door','framed-window','sliding-door','pocket-door'].includes(kind)||!pt(e.p))throw Error('Unresolved native opening '+id);
  const r=[...hosts][0],scale=Number(e.scale??1),sx=Number(e.scaleX??1),theta=Number(e.rotation??0)*Math.PI/180,w=Number(e.params?.width??def.parametric.defaults?.width)*scale*Math.abs(sx)*k;
  const door=kind!=='framed-window',h=e.bim?.heightM==null?(door?2.1:1.2):Number(e.bim.heightM),sill=door?0:e.bim?.sillM==null?.9:Number(e.bim.sillM);
  if(e.bim?.heightM==null||!door&&e.bim?.sillM==null)assumedOpeningHeights++;
  const angle=r.rot*Math.PI/180,ux=Math.cos(angle),uy=Math.sin(angle),cx=e.p.x*k+Math.cos(theta)*w/2,cy=e.p.y*k+Math.sin(theta)*w/2,dx=cx-r.x,dy=cy-r.y;
  if(![w,h,sill,theta,dx,dy].every(Number.isFinite)||scale<=0||sx<=0||Math.abs(Math.sin(theta-angle))>1e-5||Math.abs(-dx*uy+dy*ux)>r.d/2+.005)throw Error('Opening does not match wall '+id);
  const styleId=door?(kind==='double-door'?'double-swing':/sliding|pocket/.test(kind)?'sliding-door':'single-swing'):'fixed';
  const op={id:-(openings+1),bimSource2D:sourceKey('opening',id),kind:door?'door':'window',styleId,offset:dx*ux+dy*uy,w,h,sill,...cad3DOpeningDefaults(door?'door':'window',styleId)};
  if(door){op.leaves=kind==='double-door'?2:1;op.operation=/sliding|pocket/.test(kind)?'sliding':'hinged';op.hinge=Math.cos(theta-angle)<0?'right':'left';op.swingSide=(Math.cos(theta-angle)*(e.params?.mirror===true||Number(e.scaleY??1)<0?-1:1))>=0?1:-1;}
  if(!openingFitsCADHost(r,op)||r.openings.length>=150)throw Error('Opening exceeds wall bounds or overlaps '+id);
  r.openings.push(op);openings++;
 }
 for(const e of entities){
  if(e.type==='blockRef'&&!hosted.has(e.id)){const r=cad3dBimInteriorSpec(e,data.blocks?.[e.blockName],data.unit,k,z,typeof CAD3D_COMPONENTS==='undefined'?{}:CAD3D_COMPONENTS);if(r){r.bimSource2D=sourceKey('entity',e.id);out.push(r);interiors++;if(e.bim?.level)levels.add(String(e.bim.level));}else ignoredBlocks++;continue;}
  const tag=e.bim||{};
  if(!['Slab','Roof','Column','Beam'].includes(tag.class))continue;
  if(tag.level)levels.add(String(tag.level));
  if(e.type==='polyline'&&['Slab','Roof'].includes(tag.class)){
   const h=Number(tag.heightM??slabH);if(!Number.isFinite(h)||h<.01||h>1000)throw Error('Invalid slab thickness '+e.id);
   let tiles;try{tiles=cad3dBimSlabTiles(e,k);}catch(err){throw Error('Slab profile '+e.id+': '+err.message);}
   for(const [tileIndex,tile] of tiles.entries()){if(tile.w>1000||tile.d>1000)throw Error('Slab dimensions out of range');out.push({...tile,bimSource2D:sourceKey('slab-piece',e.id,tileIndex),type:'slab',h,rot:0,openings:[],slabKind:tag.class==='Roof'?'roof':'floor',pitch:0,z:tag.class==='Roof'?z+height:z-h});slabs++;}
   polygonSlabs++;continue;
  }
  if(e.type!=='rect'||!pt(e.a)||!pt(e.b)||e.holes?.length||e.bulges?.some(v=>v!==0)){issues.push('Unsupported tagged profile '+e.id);continue;}
  if(tag.class==='Beam'&&tag.heightM==null){issues.push('Beam depth missing '+e.id);continue;}
  const w=Math.abs(e.b.x-e.a.x)*k,d=Math.abs(e.b.y-e.a.y)*k,h=Number(tag.heightM??(tag.class==='Column'?height:slabH));
  if(![w,d,h].every(v=>Number.isFinite(v)&&v>=.01&&v<=1000))throw Error('Invalid tagged profile '+e.id);
  const common={bimSource2D:sourceKey('entity',e.id),x:(e.a.x+e.b.x)*k/2,y:(e.a.y+e.b.y)*k/2,w,d,h,rot:0,openings:[],...(tag.material?{ifcMaterial:String(tag.material)}:{})};
  if(tag.class==='Column'){out.push({...common,type:'box',bimClass:'Column',name:'Column',z});columns++;}
  else if(tag.class==='Beam'){if(h>height)throw Error('Beam depth exceeds storey height '+e.id);out.push({...common,type:'box',bimClass:'Beam',name:'Beam',z:z+height-h});beams++;}
  else{out.push({...common,type:'slab',slabKind:tag.class==='Roof'?'roof':'floor',pitch:0,z:tag.class==='Roof'?z+height:z-h});slabs++;}
 }
 const walls=out.filter(r=>r.type==='wall');let autoSlabs=0,finishes=0;
 if((options.autoMaterials||options.autoSlabs)&&walls.length){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const r of walls){const a=r.rot*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a);for(const sa of [-1,1])for(const sb of [-1,1]){const px=r.x+ux*r.w/2*sa-uy*r.d/2*sb,py=r.y+uy*r.w/2*sa+ux*r.d/2*sb;x0=Math.min(x0,px);y0=Math.min(y0,py);x1=Math.max(x1,px);y1=Math.max(y1,py);}}
  if(options.autoMaterials)for(const r of walls){
   const a=r.rot*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a),A=[r.x-ux*r.w/2,r.y-uy*r.w/2],B=[r.x+ux*r.w/2,r.y+uy*r.w/2],lim=r.d/2+.05;
   const on=(i,v)=>Math.abs(A[i]-v)<=lim&&Math.abs(B[i]-v)<=lim;
   r.bimExternal=on(0,x0)||on(0,x1)||on(1,y0)||on(1,y1);
   if(!r.bimWallLayers){
    const fin=r.bimExternal?.025:.015,core=r.d-2*fin;
    r.bimWallLayers=cad3dBimWallLayers(core>=.05?[{material:r.bimExternal?'Revoque exterior':'Revoque',thickness:fin},{material:r.d>=.25?'Ladrillo hueco 18':'Ladrillo hueco 12',thickness:core},{material:r.bimExternal?'Revoque interior / yeso':'Revoque',thickness:fin}]:[{material:'Tabique',thickness:r.d}],r.d);
   }
   r.ifcMaterial=r.ifcMaterial||'Mampostería';
  }
  if(options.autoSlabs&&!slabs&&Number.isFinite(x0)){
   const W=x1-x0,D=y1-y0,cx=(x0+x1)/2,cy=(y0+y1)/2;
   if(W>=.3&&D>=.3&&W<=1000&&D<=1000){
    out.push({type:'slab',name:'Losa de piso',slabKind:'floor',x:cx,y:cy,w:W,d:D,h:slabH,z:z-slabH,rot:0,pitch:0,openings:[],ifcMaterial:'Hormigón armado'});
    out.push({type:'slab',name:'Losa de cubierta',slabKind:'roof',x:cx,y:cy,w:W,d:D,h:slabH,z:z+height,rot:0,pitch:0,openings:[],ifcMaterial:'Hormigón armado con membrana'});
    autoSlabs=2;slabs+=2;
    const plan=entities.find(e=>e.arqPlan?.rooms&&e.arqPlan.origin&&e.arqPlan.unit===data.unit)?.arqPlan;
    const wet=/bath|toil|kitchen|laundry|suite/,names={bedroom:'Dormitorio',bed:'Dormitorio',suite:'Suite',bath:'Baño',bathroom:'Baño',toilette:'Toilette',toil:'Toilette',living:'Living',dining:'Comedor',kitchen:'Cocina',circulation:'Circulación',hall:'Hall',corridor:'Pasillo',laundry:'Lavadero',office:'Estudio',garage:'Cochera',terrace:'Terraza'};
    for(const room of plan?.rooms||[]){
     const b=room.clearBounds;if(!(b?.length===4&&b.every(Number.isFinite)&&b[2]>.2&&b[3]>.2))continue;
     const rx=plan.origin.x*k+b[0],ry=plan.origin.y*k+b[1],kind=String(room.kind||'');
     out.push({type:'slab',name:'Piso '+(names[kind]||kind||'local'),slabKind:'floor',bimCovering:true,x:rx+b[2]/2,y:ry+b[3]/2,w:b[2],d:b[3],h:.02,z,rot:0,pitch:0,openings:[],
      ifcMaterial:wet.test(kind)?'Porcelanato':kind==='terrace'?'Cerámico exterior':kind==='garage'?'Cemento alisado':'Piso de madera'});finishes++;
    }
   }
  }
 }
 if(levels.size>1)throw Error('Multiple BIM levels: convert one storey at a time');
 const level=cad3dBimLevelValue([...levels][0]||options.level||'Ground floor',z);
 for(const r of out){if(![r.x,r.y,r.z].every(v=>Number.isFinite(v)&&Math.abs(v)<=10000))throw Error('Model position out of range');r.bimLevel={...level};}
 if(!groups.size&&!slabs&&!columns&&!beams)throw Error('No native BIM walls or tagged slabs/columns/beams; use CAD2D reference or native WALL tools first');
 return {records:out,stats:{walls:groups.size,openings,slabs,polygonSlabs,columns,beams,interiors,ignoredBlocks,assumedWallHeights,assumedOpeningHeights,autoSlabs,finishes},issues};
}
function cad3dReferenceFromCAD2D(data,elevation=0){
 const factor={mm:.001,cm:.01,m:1,in:.0254,ft:.3048}[data?.unit];
 if(!Number.isFinite(factor)||factor<=0||!Number.isFinite(elevation)||Math.abs(elevation)>10000)throw Error('Unknown CAD2D units or elevation / Unidades o nivel inválidos');
 const visible=new Set((data.layers||[]).filter(l=>l.visible!==false&&!l.frozen).map(l=>l.id));
 const entities=(data.entities||[]).filter(e=>e&&visible.has(e.layer)&&!e.cadHidden);
 const segments=segmentsFromEntities(entities,factor);
 if(!segments.length)throw Error('No visible 2D reference geometry / No hay geometría 2D visible');
 return {name:'Plano CAD2D abierto',segments,elevation};
}
var cad3dLastBimImport=null;
const CAD3D_ROOM_NAMES={bedroom:'Dormitorio',bed:'Dormitorio',suite:'Suite',bath:'Baño',bathroom:'Baño',toilette:'Toilette',toil:'Toilette',living:'Living',dining:'Comedor',kitchen:'Cocina',circulation:'Circulación',hall:'Hall',corridor:'Pasillo',laundry:'Lavadero',office:'Estudio',garage:'Cochera',storage:'Depósito',terrace:'Terraza'};
/* Rooms of the open CAD2D plan, in 3D metres, only when the 3D walls were built from that plan. */
function cad3dSpacesFromCAD2D(){
 const st=window.CAD2D_CORE?.state,imp=cad3dLastBimImport;if(!st||!imp||!records.some(r=>r.type==='wall'))return [];
 const k={mm:.001,cm:.01,m:1,in:.0254,ft:.3048}[st.unit];if(!k)return [];
 const U=window.CAD2D_CORE.U,f=U?.[st.unit]?1000/U[st.unit]:1/k,out=[],count={};
 const visible=new Set((st.layers||[]).filter(l=>l.visible!==false&&!l.frozen).map(l=>l.id));
 const wallLevel=records.find(r=>r.type==='wall'&&r.bimLevel)?.bimLevel||null;
 const name=kind=>{const base=CAD3D_ROOM_NAMES[kind]||String(kind||'Local');count[base]=(count[base]||0)+1;return {base,n:count[base]};};
 for(const e of st.entities||[]){
  if(!e||e.cadHidden||!visible.has(e.layer))continue;
  if(e.arqPlan?.rooms&&e.arqPlan.origin&&e.arqPlan.unit===st.unit){
   for(const r of e.arqPlan.rooms){const b=r.clearBounds;if(!(b?.length===4&&b.every(Number.isFinite)&&b[2]>0&&b[3]>0))continue;
    const X=v=>(e.arqPlan.origin.x+v*f)*k,Y=v=>(e.arqPlan.origin.y+v*f)*k;
    out.push({kind:r.kind,name:name(r.kind),number:String(out.length+1),outer:[[X(b[0]),Y(b[1])],[X(b[0]+b[2]),Y(b[1])],[X(b[0]+b[2]),Y(b[1]+b[3])],[X(b[0]),Y(b[1]+b[3])]],z:imp.elevation,h:imp.height,level:wallLevel});}
  }
  if(e.bim?.class==='Space'&&e.type==='polyline'&&e.closed&&Array.isArray(e.pts)&&e.pts.length>=3&&e.pts.length<=500&&e.pts.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&!p.bulge)){
   out.push({kind:e.bim.name||'space',name:e.bim.name?{base:String(e.bim.name),n:0}:name('Local'),number:String(out.length+1),outer:e.pts.map(p=>[p.x*k,p.y*k]),z:imp.elevation,h:Number(e.bim.heightM)||imp.height,level:e.bim.level?{name:String(e.bim.level),elevation:imp.elevation}:wallLevel});
  }
 }
 for(const sp of out)sp.name=sp.name.n&&count[sp.name.base]>1?sp.name.base+' '+sp.name.n:sp.name.base;
 return out.slice(0,500);
}
function buildBimFromOpenCAD2D(){
 const core=window.CAD2D_CORE;if(!core?.state||core.blockEdit?.())return text('Open a CAD2D model outside the block editor');
 if(!editableRecord({layerId:currentLayer}))return text('Current 3D layer is not editable');
 const input=window.prompt('Build 3D BIM from visible CAD2D geometry. Wall height; floor elevation; slab thickness (metres). Defaults apply only where metadata is absent.','2.8; 0; 0.20');if(input===null)return;
 try{
  const values=input.split(';').map(v=>v.trim()===''?NaN:Number(v.trim().replace(',','.')));if(values.length!==3||values.some(v=>!Number.isFinite(v)))throw Error('Enter three valid dimensions');
  const result=cad3dPlanBimFrom2D(core.state,{height:values[0],elevation:values[1],slabThickness:values[2],autoSlabs:true,autoMaterials:true});
  const bridge=window.BlacklineCAD3DBridge;if(typeof bridge?.snapshot!=='function')throw Error('CAD2D reference bridge unavailable');
  const plan=cad3dReferenceFromCAD2D(bridge.snapshot(),values[1]);
  if(records.length+result.records.length>1000)throw Error('3D model limit reached');
  const st=result.stats,summary=st.walls+' walls · '+st.openings+' openings · '+st.slabs+' slab/roof pieces ('+st.polygonSlabs+' orthogonal profiles) · '+st.columns+' columns · '+st.beams+' beams. Defaults: '+st.assumedWallHeights+' wall heights, '+st.assumedOpeningHeights+' opening heights/sills. '+st.interiors+' schematic interior objects · '+st.ignoredBlocks+' unrecognized blocks not converted. '+result.issues.length+' unsupported tagged profiles. Load the scaled reference at the selected elevation and append to current 3D model? Existing objects and 2D drawing remain unchanged. The previous 3D reference is replaced; Ctrl+Z restores it.';
  if(!window.confirm(summary))return;
  cad3dLastBimImport={elevation:values[1],height:values[0]};
  cad3dHistoryStart();setPlacement(null);const added=result.records.map(spec=>{const r=Object.assign(newRecord(spec.type),spec);r.openings.forEach(o=>o.id=serial++);return r;});records.push(...added);importSequence++;underlay=plan;drawUnderlay();selected=added.map(r=>r.id);selectedOpeningId=null;redraw();renderProps();fit3DModel();cad3dHistoryCapture();text('BIM 2D → 3D · '+st.walls+' walls, '+st.openings+' hosted openings, '+st.slabs+' slabs/roofs, '+st.columns+' columns, '+st.beams+' beams, '+st.interiors+' interior objects · Ctrl+Z undo');
 }catch(e){text('BIM 2D → 3D: '+(e.message||e));}
}

function useOpenCAD2D(){
 var bridge=window.BlacklineCAD3DBridge;
 if(!bridge||typeof bridge.snapshot!=='function')return text('Puente con CAD2D no disponible: recargá la página');
 try{
  var plan=cad3dReferenceFromCAD2D(bridge.snapshot());
  importSequence++;setPlanReference(plan);
 }catch(e){text('No se pudo leer el plano 2D: '+(e.message||e));}
}
async function cad3dOpenLocalFile(ev){
 const input=ev.target,file=input.files&&input.files[0];if(!file)return;
 const ext=file.name.split('.').pop().toLowerCase();
 if(['3djson','json','bak'].includes(ext)){if(!cad3dFileReplaceOK()){input.value='';return;}return readJSON(ev);}
 if(ext==='dwg'||ext==='dxf')return importCADFile(ev,true);
 input.value='';input.disabled=true;
 try{await cad3dImportMeshFile(file);}catch(err){text('OPEN: '+(err.message||err));}finally{input.disabled=false;}
}
async function importCADFile(ev,prefer3D=false){
 var file=ev.target.files&&ev.target.files[0];ev.target.value='';if(!file)return;
 var request=++importSequence;
 try{
  var raw;
  if(/\.dwg$/i.test(file.name)){
   var bridge=window.BlacklineCAD3DBridge;
   if(!bridge||typeof bridge.convertDWG!=='function')throw Error('El servicio DWG del CAD2D no está disponible');
   text('Convirtiendo DWG mediante el servicio existente de CAD2D…');
   raw=await bridge.convertDWG(file);
   if(request!==importSequence)return;
   if(!raw){text('Importación DWG cancelada');return;}
  }else if(/\.dxf$/i.test(file.name)){
   var bridge=window.BlacklineCAD3DBridge;
   raw=bridge?.decodeDXF?await bridge.decodeDXF(file):await file.text();
  }else throw Error('Solo DWG y DXF');
  if(request!==importSequence)return;
  if(prefer3D){
   try{return cad3dParseDXF3D(raw,file.name);}catch(err){if(!String(err.message||err).startsWith('El DXF no contiene caras 3D ni mallas'))throw err;}
  }
  var plan=dxfToUnderlay(raw,file.name);
  if(!plan){text('Importación cancelada');return;}
  setPlanReference(plan);
 }catch(e){if(request===importSequence)text('Error importando plano: '+(e.message||e));}
}

var cad3dFileName='Untitled.3djson',cad3dFileHandle=null,cad3dAutosaveTimer=null,cad3dSaveBusy=false;
const cad3dBackupKey='blackline-cad3d-document-backup-v1',cad3dSaveTimeKey='blackline-cad3d-savetime-v1';
function cad3dDocumentData(){return {format:'BLACKLINE-CAD3D-1',units:'m',records,serial,underlay,layers,currentLayer,materials:cad3dCustomMaterials,lights:cad3dLights};}
function cad3dSaveTime(){try{const v=localStorage.getItem(cad3dSaveTimeKey);return v===null?10:Number(v)||0;}catch(e){return 0;}}
function cad3dBackup(silent=false){
 try{localStorage.setItem(cad3dBackupKey,JSON.stringify({name:cad3dFileName,date:Date.now(),data:cad3dDocumentData()}));if(!silent)text('Copia de seguridad 3D guardada en este navegador');return true;}
 catch(e){text('No se pudo guardar la copia 3D: almacenamiento local insuficiente. Usá SAVE.');return false;}
}
function cad3dSetSaveTime(value){
 const min=Number(value);if(![0,1,2,5,10,15,20,30,60].includes(min))return text('SAVETIME: 0, 1, 2, 5, 10, 15, 20, 30 o 60 minutos');
 try{localStorage.setItem(cad3dSaveTimeKey,String(min));}catch(e){text('No se pudo guardar el intervalo');}
 clearInterval(cad3dAutosaveTimer);cad3dAutosaveTimer=min?setInterval(()=>{if(root&&!root.hidden&&(records.length||underlay||cad3dLights.length))cad3dBackup(true);},min*60000):null;
 const select=root?.querySelector('[data-cad3d-savetime]');if(select)select.value=String(min);
 text('SAVETIME '+min+' min');
}
async function cad3dSaveDocument(as=false){
 if(cad3dSaveBusy)return;cad3dSaveBusy=true;
 try{
  const data=JSON.stringify(cad3dDocumentData(),null,2);
  if(window.showSaveFilePicker){
   if(as||!cad3dFileHandle)cad3dFileHandle=await window.showSaveFilePicker({suggestedName:cad3dFileName,types:[{description:'Blackline editable 3D',accept:{'application/json':['.3djson']}}]});
   const writable=await cad3dFileHandle.createWritable();await writable.write(data);await writable.close();cad3dFileName=cad3dFileHandle.name;
   text('Modelo 3D guardado: '+cad3dFileName);
  }else{
   let name=as||cad3dFileName==='Untitled.3djson'?window.prompt('Save 3D model as',cad3dFileName):cad3dFileName;
   if(!name||!name.trim())return;
   name=name.trim().replace(/\.(3djson|json)$/i,'')+'.3djson';cad3dFileName=name;
   download(name,data,'application/json');text('Descarga 3D iniciada: '+name);
  }
  cad3dBackup(true);
 }catch(e){if(e.name!=='AbortError')text('SAVE: '+(e.message||e));}
 finally{cad3dSaveBusy=false;}
}
function cad3dFileReplaceOK(){return !(records.length||underlay||cad3dLights.length)||window.confirm('¿Reemplazar el modelo 3D actual? Guardá primero los cambios que quieras conservar.');}
async function cad3dNewDrawing(){
 if(!cad3dFileReplaceOK())return;
 await readJSON({target:{files:[{name:'Untitled.3djson',text:async()=>JSON.stringify({format:'BLACKLINE-CAD3D-1',records:[],layers:[{id:'0',name:'0',visible:true,locked:false}],currentLayer:'0',serial:1,materials:{},lights:[]})}],value:''}});
}
async function cad3dBackupMenu(){
 let b;try{b=JSON.parse(localStorage.getItem(cad3dBackupKey)||'null');}catch(e){return text('Copia 3D no legible');}
 if(!b){if(records.length||underlay||cad3dLights.length)cad3dBackup();else text('No hay copia 3D disponible');return;}
 const choice=window.prompt('Copia 3D: '+b.name+' · '+new Date(b.date).toLocaleString()+'\n1 = Restaurar | 2 = Descargar .bak | 3 = Guardar copia actual','2');
 if(choice==='1'&&cad3dFileReplaceOK())await readJSON({target:{files:[{name:b.name,text:async()=>JSON.stringify(b.data)}],value:''}});
 if(choice==='2')download(b.name+'.bak',JSON.stringify(b.data,null,2),'application/json');
 if(choice==='3')cad3dBackup();
}
function cad3dPlotMenu(){
 const menu=root.querySelector('.viewSaveMenu summary'),panel=root.querySelector('.viewSavePanel');
 if(!panel)return;
 if(panel.hidden)menu.click();
 panel.querySelector('[data-save-format]').value='pdf';updateSaveViewSettings();
}
function cad3dFileAction(key){
 switch(key){
 case 'new':return cad3dNewDrawing();
 case 'open':return action('open');
 case 'import':return root.querySelector('.cad3dOBJInput').click();
 case 'save':return cad3dSaveDocument();
 case 'saveas':return cad3dSaveDocument(true);
 case 'dxf':return exportDXF();
 case 'bak':return cad3dBackupMenu();
 case 'plot':return cad3dPlotMenu();
 case 'install':return window.CAD2D_INSTALL_APP?window.CAD2D_INSTALL_APP():window.open('https://blackline-cad.org/instalar','_blank','noopener');
 }
}
function cad3dBindFileMenu(){
 const mark=root.querySelector('[data-cad3d-file-menu]'),menu=document.createElement('div');menu.className='cad3dFileMenu';menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label','Blackline CAD3D File');
 const items=[['new','New drawing','file-plus','Ctrl+N'],['open','Open…','folder-open','Ctrl+O'],['import','Import into drawing (DWG, DXF, IFC, OBJ, STL…)','folder-open',''],['save','Save','save','Ctrl+S'],['saveas','Save As…','save','Ctrl+Shift+S'],['cloudsave','Save to cloud','cloud','',true],['cloud','My cloud projects…','cloud','',true],['dxf','Export DXF','download',''],['bak','Copias de seguridad (.bak)…','save',''],['plot','Plot / Export PDF…','printer','Ctrl+P'],['install','Install CAD2D3D…','download','']];
 const paths={'file-plus':'<path d="M4 3h11l5 5v13H4zM15 3v5h5M12 12v7m-3.5-3.5h7"/>',save:'<path d="M4 3h14l3 3v15H3zM8 3v7h9V3M8 21v-8h9v8"/>',download:'<path d="M5 3h14v18H5zM12 7v10m-4-4 4 4 4-4"/>',printer:'<path d="M6 9V3h12v6M6 18H4V9h16v9h-2M6 14h12v7H6z"/>',cloud:'<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18z"/>'};
 const icon=k=>paths[k]?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[k]+'</svg>':ico(k);
 menu.innerHTML='<div class="cad3dFileTitle">BLACKLINE CAD · FILE</div>'+items.map(([key,label,k,shortcut,disabled])=>'<button type="button" role="menuitem" data-file-action="'+key+'"'+(disabled?' disabled title="3D cloud storage is not supported yet"':'')+'>'+icon(k)+'<span>'+label+'</span><kbd>'+shortcut+'</kbd></button>').join('')+'<label class="cad3dFileAuto"><span>Autosave every</span><select data-cad3d-savetime aria-label="Autosave interval">'+[0,1,2,5,10,15,20,30,60].map(v=>'<option value="'+v+'">'+(v?v+' min':'Off')+'</option>').join('')+'</select></label>';
 root.append(menu);menu.querySelector('select').value=String(cad3dSaveTime());
 function close(){menu.hidden=true;mark.setAttribute('aria-expanded','false');}
 function toggle(){if(!menu.hidden)return close();menu.hidden=false;mark.setAttribute('aria-expanded','true');const r=root.getBoundingClientRect(),b=mark.getBoundingClientRect();menu.style.left=Math.max(4,Math.min(b.left-r.left,root.clientWidth-menu.offsetWidth-4))+'px';menu.style.top=Math.max(4,Math.min(b.bottom-r.top+4,root.clientHeight-menu.offsetHeight-4))+'px';menu.querySelector('button')?.focus();}
 mark.addEventListener('click',toggle);
 menu.addEventListener('click',e=>{const b=e.target.closest('[data-file-action]');if(b&&!b.disabled){close();cad3dFileAction(b.dataset.fileAction);}});
 menu.querySelector('select').addEventListener('change',e=>cad3dSetSaveTime(e.target.value));
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!mark.contains(e.target))close();},true);
 window.addEventListener('resize',close);
 cad3dSetSaveTime(cad3dSaveTime());
}

function exportJSON(){
 var data=cad3dDocumentData();
 download('blackline-cad3d.3djson',JSON.stringify(data,null,2),'application/json');text('Modelo editable .3DJSON exportado');
}
async function readJSON(e){
 var file=e.target.files&&e.target.files[0];e.target.value='';if(!file)return;
 var request=++importSequence;
 try{
  var data=JSON.parse(await file.text());
  if(request!==importSequence)return;
  if(data.format!=='BLACKLINE-CAD3D-1'||!Array.isArray(data.records)||data.records.length>1000)throw Error('Formato o contenido inválido');
  // Restore in-file JPG images, not external URLs; keep 2D records untouched.
  cad3dCustomMaterials={};cad3dTextureCanvases={};
  Object.keys(cad3dTextureCache).forEach(function(key){cad3dTextureCache[key].dispose();});
  cad3dTextureCache={};cad3dMaterialCounter=0;cad3dLastPaintFace=null;
  if(data.materials&&typeof data.materials==='object'){
   Object.keys(data.materials).slice(0,24).forEach(function(id){
    var m=data.materials[id];
    if(!/^user-[0-9]+$/.test(id)||!m||typeof m.image!=='string'||m.image.length>1800000)return;
    if(!m.image.startsWith('data:image/jpeg;base64,')&&!m.image.startsWith('data:image/png;base64,')&&!m.image.startsWith('data:image/webp;base64,'))return;
    cad3dCustomMaterials[id]={
     name:String(m.name||'Textura JPG').slice(0,70),image:m.image,
     tint:/^#[0-9a-f]{6}$/i.test(m.tint||'')?m.tint:'#ffffff',
     mix:clamp(finite(m.mix,0),0,100),bump:clamp(finite(m.bump,1),0,8),
     roughness:clamp(finite(m.roughness,85),5,100),bumpMode:cad3dBumpMode(m.bumpMode)
    };
    cad3dMaterialCounter=Math.max(cad3dMaterialCounter,Number(id.slice(5))||0);
   });
  }
  var importedLayers=[{id:'0',name:'0',visible:true,locked:false}];
  if(Array.isArray(data.layers))data.layers.slice(0,100).forEach(function(l){
   if(!l||typeof l.id!=='string'||!l.id||l.id.length>60)return;
   var layer={id:l.id,name:String(l.name||l.id).slice(0,60),visible:l.visible!==false,locked:l.locked===true,frozen:l.frozen===true,...(typeof l.isoVisible==='boolean'?{isoVisible:l.isoVisible}:{}),...(/^#[0-9a-f]{6}$/i.test(l.color||'')?{color:l.color}:{})};
   if(l.id==='0')importedLayers[0]=layer;
   else if(importedLayers.length<100&&!importedLayers.some(function(x){return x.id===l.id;}))importedLayers.push(layer);
  });
  var accepted=['box','sphere','cone','cylinder','wall','slab','boolean','block3d','profile2d','stair','railing','imported3d'];
  var sanitized=data.records.filter(function(r){return r&&accepted.includes(r.type);}).map(function(r){
   var o={id:finite(r.id,0),type:r.type,layerId:importedLayers.some(function(l){return l.id===r.layerId;})?r.layerId:'0',x:finite(r.x,0),y:finite(r.y,0),z:finite(r.z,0),rot:finite(r.rot,0),
    w:clamp(finite(r.w,2),.01,1000),d:clamp(finite(r.d,2),.01,1000),h:clamp(finite(r.h,2),.01,1000),
    styleId:String(r.styleId||'').slice(0,60),pitch:clamp(finite(r.pitch,0),-45,45),slabKind:r.slabKind==='roof'?'roof':'floor',
    radius:clamp(finite(r.radius,1),.01,1000),openings:[]};
   if(r.type==='box'&&['Column','Beam','Footing'].includes(r.bimClass)){o.bimClass=r.bimClass;o.name=r.bimClass;}
   if(r.bimLevel){try{o.bimLevel=cad3dBimLevelValue(r.bimLevel.name,r.bimLevel.elevation);}catch(_){}}
   if(CAD3D_BIM_CLASS_CHOICES.includes(r.bimClassOverride))o.bimClassOverride=r.bimClassOverride;
   if(typeof r.bimSource2D==='string'&&r.bimSource2D.length<=512)o.bimSource2D=r.bimSource2D;
   if(r.bimProps&&typeof r.bimProps==='object'){const bp={};for(const [k,,t] of CAD3D_BIM_PROPS){const v=r.bimProps[k];if(t==='bool'&&typeof v==='boolean')bp[k]=v;else if(t==='number'&&Number.isFinite(v)&&v>=0)bp[k]=v;else if((t==='text'||t==='status')&&typeof v==='string'&&v.trim())bp[k]=v.trim().slice(0,40);}if(Object.keys(bp).length)o.bimProps=bp;}
   if(r.type==='wall'&&r.bimWallLayers){try{o.bimWallLayers=cad3dBimWallLayers(r.bimWallLayers,o.d);}catch(_){}}
   if(r.type==='profile2d'){
    o.profilePoints=Array.isArray(r.profilePoints)?r.profilePoints.slice(0,512).filter(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<10000)):[];
    o.profileClosed=!!r.profileClosed;
    o.extrudedHeight=o.profileClosed?clamp(finite(r.extrudedHeight,0),0,1000):0;
    o.h=o.extrudedHeight;o.name=String(r.name||'2D profile').slice(0,80);
   }
   if(r.type==='imported3d'){
    if(!Array.isArray(r.meshVertices)||!r.meshVertices.length||r.meshVertices.length>1080000||r.meshVertices.length%9||!r.meshVertices.every(v=>Number.isFinite(v)&&Math.abs(v)<=1.00001))throw Error('Malla 3D guardada inválida');
    o.meshVertices=r.meshVertices.slice();o.name=String(r.name||'Imported model').slice(0,120);
    if(['Wall','Slab','Roof','Stair','Railing','Column','Beam','Footing','Door','Window','Other'].includes(r.ifcClass))o.ifcClass=r.ifcClass;
    if(typeof r.ifcGuid==='string'&&/^[0-3][A-Za-z0-9_$]{21}$/.test(r.ifcGuid))o.ifcGuid=r.ifcGuid;
    if(typeof r.ifcMaterial==='string'&&r.ifcMaterial.trim())o.ifcMaterial=r.ifcMaterial.slice(0,120);
    if(r.ifcNativeProps&&typeof r.ifcNativeProps==='object'){
     const props={};for(const k of ['NativeType','NativeId','Style','Layer'])if(typeof r.ifcNativeProps[k]==='string')props[k]=r.ifcNativeProps[k].slice(0,120);
     if(Object.keys(props).length)o.ifcNativeProps=props;
    }
    ['w','d','h'].forEach(k=>{o[k]=clamp(finite(r[k],2),.001,1000);});
    if(/^#[0-9a-f]{6}$/i.test(r.materialColor||''))o.materialColor=r.materialColor;
   }
   if(r.type==='block3d'){if(r.cutoutSpec){o.cutoutSpec=cad3dValidatePhotoCutout(r.cutoutSpec);o.blockId=/^cloud-[a-z0-9-]{1,80}$/.test(r.blockId||'')?r.blockId:'chair';}else if(r.detailSpec){o.detailSpec=cad3dValidateRemoteParts(r.detailSpec);o.blockId=/^cloud-[a-z0-9-]{1,80}$/.test(r.blockId||'')?r.blockId:'chair';}else o.blockId=CAD3D_COMPONENTS[r.blockId]?r.blockId:'chair';}
   if(r.type==='stair'){
    o.stepCount=clamp(Math.round(finite(r.stepCount,16)),3,48);
    o.stairBuild=cad3dStairConstruction(r);o.stairLayout=cad3dStairLayout(r);o.innerRadius=clamp(finite(r.innerRadius,o.stairLayout==='spiral'?.10:1),.06,20);o.turnAngle=clamp(finite(r.turnAngle,o.stairLayout==='spiral'?360:90),30,720);o.clockwise=!!r.clockwise;o.landingDepth=clamp(finite(r.landingDepth,o.d),o.d,Math.max(o.d,5));o.stairGap=clamp(finite(r.stairGap,.12),0,2);o.treadThickness=clamp(finite(r.treadThickness,.05),.015,.30);o.waistThickness=clamp(finite(r.waistThickness,.18),.08,.40);
    o.rails=['none','left','right','both'].includes(r.rails)?r.rails:'both';
    o.railHeight=clamp(finite(r.railHeight,.95),.6,1.35);
    o.railStyle=['metal','wood','glass','cable','picket'].includes(r.railStyle)?r.railStyle:'metal';
    o.postSpacing=clamp(finite(r.postSpacing,1),.35,3);
   }
   if(r.type==='railing'){
    o.railStyle=['metal','wood','glass','cable','picket'].includes(r.railStyle)?r.railStyle:'metal';
    o.postSpacing=clamp(finite(r.postSpacing,1),.35,3);
    o.railRise=clamp(finite(r.railRise,0),-10,10);
   }
   if(r.type==='stair'||r.type==='railing')cad3dRailCopyParts(o,r);
   if((r.type==='wall'||r.type==='slab')&&Array.isArray(r.openings)){
    var kinds=r.type==='wall'?['door','window','opening']:['opening'];
    o.openings=r.openings.slice(0,150).filter(function(v){return v&&kinds.includes(v.kind);}).map(function(v){
     var op={id:finite(v.id,0),kind:v.kind,styleId:String(v.styleId||'').slice(0,60),
      offset:finite(v.offset,0),w:clamp(finite(v.w,1),.05,1000)};
     if(typeof v.bimSource2D==='string'&&v.bimSource2D.length<=512)op.bimSource2D=v.bimSource2D;
     if(v.kind==='door'||v.kind==='window'){
      var defs=cad3DOpeningDefaults(v.kind,v.styleId);
      Object.assign(op,defs);
      op.operation=(v.kind==='door'?['fixed','hinged','sliding','folding','pivot','sectional']:
       ['fixed','casement','sliding','awning','hopper','tilt-turn']).includes(v.operation)?v.operation:defs.operation;
      op.leaves=clamp(Math.round(finite(v.leaves,defs.leaves)),1,6);
      op.hinge=v.hinge==='right'?'right':'left';
      op.swing=v.swing==='out'?'out':'in';
      op.openAngle=clamp(finite(v.openAngle,0),0,120);
      op.openPercent=clamp(finite(v.openPercent,0),0,100);
     }
     if(r.type==='wall'){op.h=clamp(finite(v.h,1),.05,1000);op.sill=clamp(finite(v.sill,0),0,1000);}
     else{op.offsetY=finite(v.offsetY,0);op.d=clamp(finite(v.d,1),.05,1000);}
     return op;
    });
   }
   if(r.type==='slab'&&Array.isArray(r.slabPolyHoles)){
    o.slabPolyHoles=[];r.slabPolyHoles.slice(0,32).forEach(function(p){if(cad3dSlabHolesValid(Object.assign({},o,{slabPolyHoles:o.slabPolyHoles.concat([p])})))o.slabPolyHoles.push(p);});
   }
   if((r.type==='wall'||r.type==='slab')&&r.faceMaterials&&typeof r.faceMaterials==='object'){
    var paint={};
    CAD3D_WALL_FACE_KEYS.forEach(function(face){
     var mat=r.faceMaterials[face];
     if(!mat||!cad3dHasMaterial(mat.id))return;
     paint[face]={id:mat.id,scaleX:clamp(finite(mat.scaleX,1),.05,100),
      scaleY:clamp(finite(mat.scaleY,1),.05,100),
      rotation:clamp(finite(mat.rotation,0),-360,360),repeat:mat.repeat!==false,
      tint:/^#[0-9a-f]{6}$/i.test(mat.tint||'')?mat.tint:'#ffffff',
      mix:clamp(finite(mat.mix,0),0,100),bump:clamp(finite(mat.bump,1),0,8),
      roughness:clamp(finite(mat.roughness,85),5,100),bumpMode:cad3dBumpMode(mat.bumpMode)};
    });
    o.faceMaterials=paint;
   }
   // BIM metadata of architectural elements (floor finishes, exterior walls, names, materials).
   if(r.type==='slab'&&r.bimCovering===true)o.bimCovering=true;
   if(r.type==='wall'&&typeof r.bimExternal==='boolean')o.bimExternal=r.bimExternal;
   if(!o.name&&typeof r.name==='string'&&r.name.trim())o.name=r.name.slice(0,120);
   if(!o.ifcMaterial&&typeof r.ifcMaterial==='string'&&r.ifcMaterial.trim())o.ifcMaterial=r.ifcMaterial.slice(0,120);
   if(r.type==='boolean'){if(!Array.isArray(r.triangles)||!r.triangles.length||r.triangles.length>120000||r.triangles.length%9||!r.triangles.every(Number.isFinite))throw Error('Sólido de malla guardado inválido');o.triangles=r.triangles.slice();o.name=String(r.name||'Solid').slice(0,80);}
   return o;
  });
  records=sanitized;layers=importedLayers;
  cad3dMaterialId='brick';cad3dMaterialPaint=false;cad3dMaterialRender();
  currentLayer=layers.some(function(l){return l.id===data.currentLayer;})?data.currentLayer:'0';
  renderLayerPanel();underlay=null;
  if(data.underlay&&Array.isArray(data.underlay.segments)&&data.underlay.segments.length<=30000){
   var valid=data.underlay.segments.filter(function(v){return Array.isArray(v)&&v.length===4&&v.every(function(n){return typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1000000;});});
   underlay={name:String(data.underlay.name||'Imported reference').slice(0,150),segments:valid,elevation:Number.isFinite(data.underlay.elevation)&&Math.abs(data.underlay.elevation)<=10000?data.underlay.elevation:0};
  }
  setPlacement(null);showArchPalette(false);
  if(underlay?.segments.length)fitUnderlay();
  else drawUnderlay();
  var ids=layers.map(function(l){return Number(l.id.split('-')[1])||0;}).concat(records.flatMap(function(r){return [r.id].concat((r.openings||[]).map(function(o){return o.id;}));}));
  serial=ids.reduce(function(max,id){return Math.max(max,finite(id,0));},Math.max(1,finite(data.serial,0)))+1;selected=[];cad3dLightRestore(data.lights);cad3dLightsSave();cad3dLightsUpdateScene();cad3dLightPaletteRender();redraw();renderProps();cad3dFileName=file.name.replace(/\.bak$/i,'').replace(/\.json$/i,'.3djson');cad3dFileHandle=null;cad3dHistory.entries=[];cad3dHistory.index=-1;cad3dHistory.chars=0;cad3dHistoryStart();cad3dHistoryMeshPrune();text(records.length+' objetos 3D cargados (sin alterar CAD2D)');
 }catch(err){if(request===importSequence)text('No se pudo abrir .3DJSON: '+String(err.message||err));}
}
window.addEventListener('keydown',function(ev){
 if(!root||root.hidden)return;
 if(ev.key==='Escape'&&cad3dCloseMaterialColor(root.querySelector('.cad3dMaterialsPanel'))){ev.preventDefault();ev.stopImmediatePropagation();return;}
 // The CAD3D model owns its own shortcuts, never editable form inputs or CAD2D.
 var editing=ev.target?.closest?.('input,textarea,select,[contenteditable],[role="textbox"]');
 // Undo/redo the model also from an empty CAD3D Command field, but never
 // steal native text undo from dimensions, properties or unfinished commands.
 var historyAllowed=!editing||(editing.id==='cad3dCommand'&&!editing.value.trim());
 if(ev.key==='Escape'&&!root.querySelector('.cad3dFileMenu')?.hidden){root.querySelector('[data-cad3d-file-menu]').click();ev.preventDefault();ev.stopImmediatePropagation();return;}
 if((ev.ctrlKey||ev.metaKey)&&!ev.altKey&&!ev.isComposing){const k=String(ev.key||'').toLowerCase(),a=k==='s'?(ev.shiftKey?'saveas':'save'):!ev.shiftKey?({n:'new',o:'open',p:'plot'})[k]:null;if(a){ev.preventDefault();ev.stopImmediatePropagation();cad3dFileAction(a);return;}}
 if((ev.ctrlKey||ev.metaKey)&&!ev.altKey&&!ev.isComposing&&historyAllowed){
  var historyKey=String(ev.key||'').toLowerCase();
  if(historyKey==='1'){ev.preventDefault();ev.stopImmediatePropagation();if(selected.length)focus3DProperties();else text('Properties: select a 3D object');return;}
  if(historyKey==='z'||historyKey==='y'||historyKey==='a'){
   ev.preventDefault();ev.stopImmediatePropagation();
   if(historyKey==='a')cad3dSelectAll();
   else if(historyKey==='y'||ev.shiftKey)cad3dRedo();
   else cad3dUndo();
   return;
  }
 }
 if(ev.key==='F4'&&!ev.isComposing&&!ev.altKey&&!ev.ctrlKey&&!ev.metaKey){ev.preventDefault();ev.stopImmediatePropagation();cad3dToggle3DSnap();return;}
 // Precision keys shared with CAD2D.
 var mode={F3:'osnap',F7:'grid',F8:'ortho',F12:'dyn'}[ev.key];
 if(mode&&!ev.isComposing&&!ev.altKey&&!ev.ctrlKey&&!ev.metaKey){ev.preventDefault();ev.stopImmediatePropagation();toggleDraftMode(mode);return;}
 if(ev.key==='Enter'&&['wall','door','window','opening','line','polyline'].includes(placing)&&!ev.target?.closest?.('input,textarea,select,[contenteditable=true]')){
  ev.preventDefault();ev.stopImmediatePropagation();
  if(['line','polyline'].includes(placing)){cad3dFinishPolyline();return;}
  var finished=placing;setPlacement(null);text(finished.toUpperCase()+' finalizado');
  return;
 }
 if(ev.key==='Escape'){
  cad3dToolbarMenu?.close();ev.preventDefault();ev.stopImmediatePropagation();
  if(cad3dMaterialPaint){cad3dMaterialPaint=false;cad3dMaterialRender();text('Pincel de texturas desactivado');return;}
  cad3dEndZoom();
  if(dragging){
   var canvas=renderer?.domElement||fallbackCanvas;
   if(canvas){delete canvas.dataset.navigationDrag;try{if(canvas.hasPointerCapture(dragging.id))canvas.releasePointerCapture(dragging.id);}catch(_e){}}
   dragging=null;
  }
  setPlacement(null);
  hideObjectContextMenu();cad3dOneShotSnap=null;cad3dSnapOverride=0;
  if(!root.querySelector('.archPalette').hidden)showArchPalette(false);
  var guide=root.querySelector('.placementGuide');if(guide)guide.hidden=true;
  text('Comando cancelado · Selection ready');
  return;
 }
 if(ev.ctrlKey||ev.metaKey||ev.altKey||ev.isComposing||ev.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;
 var key=ev.key.toLowerCase();
 if(cad3dIsRectangle(placing)&&(key==='-'||key==='+')){
  ev.preventDefault();ev.stopImmediatePropagation();
  var command=root.querySelector('#cad3dCommand');command.focus({preventScroll:true});command.value=ev.key;return;
 }
 if(viewMode==='walk'&&['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)){
  ev.preventDefault();ev.stopImmediatePropagation();
  var step=ev.shiftKey?1:.25;
  var fwd=(key==='w'||key==='arrowup')?1:(key==='s'||key==='arrowdown')?-1:0;
  var side=(key==='a'||key==='arrowleft')?-1:(key==='d'||key==='arrowright')?1:0;
  target.x+=(-Math.cos(orbit.az)*fwd+Math.sin(orbit.az)*side)*step;
  target.y+=(-Math.sin(orbit.az)*fwd-Math.cos(orbit.az)*side)*step;
  applyViewCamera();return;
 }
 if(key==='delete'||key==='backspace'){
  ev.preventDefault();ev.stopImmediatePropagation();action('erase');return;
 }
 if(key==='+'||key==='='||key==='add'||key==='numpadadd'||key==='-'||key==='subtract'||key==='numpadsubtract'){
  ev.preventDefault();ev.stopImmediatePropagation();cad3dZoomStep(['+','=','add','numpadadd'].includes(key)?1:-1);return;
 }
 if(/^[a-z0-9@.,-]$/i.test(ev.key)){
  ev.preventDefault();ev.stopImmediatePropagation();
  var input=root.querySelector('#cad3dCommand');input.focus({preventScroll:true});input.value+=ev.key;
 }
},true);

window.BlacklineCAD3D=Object.freeze({open:open,close:close,refreshSections:function(){return cad3dSectionsRefresh(false);},get enabled(){return !!root&&!root.hidden;},get experimental(){return true;}});
/* Only install a launcher. Three.js is not requested until the explicit user click. */
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',launch,{once:true});else launch();
})();
