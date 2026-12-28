/* Blackline Styles · interfaz. Todo pasa en el navegador. */
import {scopeScene,levelName,sourceRoomsAtLevel} from './level-view.mjs';
import {interiorModel,interiorSheet} from './interior.mjs?v=18';
import {makePhoto,cancelPhoto,photoViewport} from './photo-view.mjs?v=1';
import {doorKey,poseable} from './door-pose.mjs';
import {stockText} from '../assets/stock-layers.mjs';
import {STYLES,PAGES,PAPERS,read,sheet,dxf,swatches,planEffectState} from './engine.mjs?v=15';import {turnOf,setTurn} from '../axo/norte.mjs';import {detectNorth,degrees,northVector} from './solar-orientation.mjs?v=2';import * as AX from './axo.mjs?v=15';import {palette as furniturePalette} from './paleta.mjs?v=3';
import {objectPresentation,objectsPanel,TYPES_FOR_PALETTE} from './objects.mjs?v=3';
import {withStylesHouseData} from './house-data.mjs?v=4';
import {packet,sendSheet} from './sheet-transfer.mjs?v=1';
const $=id=>document.getElementById(id),store={get(k){try{return localStorage.getItem('blackline-styles-'+k)}catch{return null}},set(k,v){try{localStorage.setItem('blackline-styles-'+k,v)}catch{}}};
let loading=false,catalogItem=null,native=null,nativeEpoch=0;
let es=(new URLSearchParams(location.search).get('lang')||store.get('lang')||'en')==='es',style={...STYLES.find(s=>s.id===store.get('style'))||STYLES[0]},scene=null,parsed=null,last=null,busy=0,fullDrawing=false,wallLayer=null;const L=(e,s)=>es?s:e;
const SHOW=[['floor','Floor pattern','Trama del piso',1],['shadow','Shadows','Sombras',1],['items','Furniture','Muebles',1],['rooms','Room names and areas','Nombre y superficie de ambientes',1],['dims','Dimensions','Cotas',1],['texts','Texts of the drawing','Textos del dibujo',0],['people','People','Personas',0],['garden','Trees around the plan','Árboles alrededor',0],['axes','Axes with bubbles','Ejes con sus círculos',0],['ground','Missing ground line in elevations and sections','Línea de piso que falte en vistas y cortes',1],['legend','Numbered room list','Lista numerada de ambientes',0],['swatches','Colour card on the sheet','Tarjeta de colores en la lámina',0],['north','North','Norte',1],['entry','Entrance triangle','Triángulo de la entrada',1]],show=Object.fromEntries(SHOW.map(q=>[q[0],q[3]]));
// Explicit effect selections are independent of a selected plan palette.
const planEffects={};let houseDataOn=false,houseTextScale=Number(store.get('data-text-size'))||100,housePaperChoice=store.get('house-data-paper')==='cream'?'cream':'white';const objectState=objectPresentation(),visibleScene=()=>objectState.derive(scene);
const COL=[['wall','Walls','Muros'],['paper','Paper','Fondo'],['floor','Floor','Piso'],['item','Furniture','Muebles'],['ink','Lines','Líneas'],['green','Planting','Vegetación'],['wet','Bathrooms and kitchen','Baños y cocina'],['accent','Accent','Acento']];
/* Combinaciones listas: muros, piso, locales húmedos, acento y línea. */
const SETS=[['#86a9d4','#fce5d9','#b1d0f1','#ffc69d','#3a5fae'],['#4f6b52','#f1efe4','#cfe0d4','#e6b56a','#26352a'],['#b5532f','#fbeee3','#e9d3c0','#8fa67a','#4a2115'],['#7a6aa8','#f3eef8','#d9cfec','#f2b8a8','#3a2f5c'],['#0f6b6b','#eef6f4','#bfe0dc','#f0a868','#0c3a3d'],['#d98a94','#fdf1ee','#f6d5d3','#a9c3a4','#5b2730'],['#3c4046','#f4f4f2','#dfe3e6','#f6b443','#15171a'],['#c79a5b','#faf4e8','#e8dcc3','#7f9fb8','#4a3518']];
const recolor=q=>{style={...style,...q,...(q.wall&&!q.hatch?{hatch:''}:{}),...(q.paper?{grid:''}:{})};draw()};
function card(){const box=$('swatch');box.setAttribute('aria-label',L('Colours of this style','Colores de este estilo'));const row=document.createElement('div'),sets=document.createElement('div');row.className='sq';sets.className='sets';
 row.replaceChildren(...swatches(style).map(([k,c])=>{const l=document.createElement('label'),i=document.createElement('input'),b=document.createElement('i'),n=document.createElement('span'),d=COL.find(q=>q[0]===k);i.type='color';i.value=c;i.setAttribute('aria-label',L(d[1],d[2]));l.title=L(d[1]+': tap to change it',d[2]+': tocá para cambiarlo');b.style.background=c;n.textContent=c.slice(1);i.oninput=()=>{b.style.background=i.value;n.textContent=i.value.slice(1);recolor({[k]:i.value})};i.onchange=()=>{palette();card()};l.append(i,b,n);return l}));
 sets.replaceChildren(...SETS.map((q,j)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',L('Colour set ','Combinación ')+(j+1));b.append(...q.slice(0,4).map(c=>{const e=document.createElement('i');e.style.background=c;return e}));b.onclick=()=>{recolor({wall:q[0],hatch:style.hatch?q[4]:'',floor:q[1],...(style.tile?{tile:mix(q[1],q[0],.18)}:{}),...(style.wet?{wet:q[2]}:{item:q[2]}),accent:q[3],accentInk:q[4],ink:q[4],shade:q[0],green:mix('#ffffff',q[3],.3),mark:mix('#ffffff',q[3],.7),...(style.tint&&!style.wet?{tint:null}:{})});palette();card()};return b}));box.replaceChildren(row,sets)}
function palette(){$('colors').replaceChildren(...COL.filter(q=>/^#[0-9a-f]{6}$/i.test(style[q[0]]||'')).map(([k,e,s])=>{const l=document.createElement('label'),i=document.createElement('input');i.type='color';i.value=style[k];i.oninput=()=>{style={...style,[k]:i.value,...(k==='wall'?{hatch:''}:{}),...(k==='paper'?{grid:''}:{})};draw();card()};l.append(L(e,s),i);return l}))}
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const say=(e,s)=>{$('msg').textContent=L(e,s)};
const Un=globalThis.BlacklineUnits,paperName=k=>{for(const g of PAPERS)for(const q of g.list)if(q[0]===k)return L(q[1],q[2]);return k},scaleName=k=>Un?.us?Un.scale(k):'1:'+k;
let sourceNorth=null;
const home=()=>scene?'s'+scene.box.map(v=>v.toFixed(1)).join(','):'',manualNorth=()=>turnOf(home())!==0||store.get('north-choice-'+home())==='1',northTurn=()=>manualNorth()?turnOf(home()):sourceNorth?.turn??0,northBasis=()=>manualNorth()?'manual':sourceNorth?.basis||'plan-reference';
function setNorth(v){if(!scene)return;store.set('north-choice-'+home(),'1');setTurn(home(),degrees(Math.round(v)));syncNorthControl()}
function northStatus(){return northBasis()==='dxf-label'?L('North recognised from the DXF mark','Norte reconocido de la marca DXF'):northBasis()==='manual'?L('North set manually','Norte ajustado manualmente'):L('Plan north reference (not detected)','Referencia norte del plano (no detectada)')}
function syncNorthControl(){const v=northTurn();for(const id of ['northturn','northdeg'])if($(id))$(id).value=String(v);if($('north-basis-label'))$('north-basis-label').textContent=northStatus();if($('north-use-dxf'))$('north-use-dxf').hidden=!sourceNorth}
const make=(page,scale)=>sheet(visibleScene(),style,{page,scale,title:$('title').value.trim(),subtitle:$('subtitle').value.trim(),studio:$('studio').value.trim(),show,enhanced:presentation.enhanced,effects:planEffects,es,north:northTurn(),sunAzimuth:presentation.sunAzimuth,northBasis:northBasis()});
/* Si a la escala elegida el dibujo no entra, se dice y se ofrece la hoja donde sí entra o la escala que corresponde. */
let interior=null,levelIndex=null,detail={cut:0,height:2.7,roomKey:null,slabThickness:.20,floorOverhang:0,roofOverhang:0,levelDatum:null};
const activeLevel=()=>scene?.levels?.[levelIndex]||null;
const levelLabel=()=>activeLevel()?levelName(activeLevel(),es):'';
const dwellingLabel=()=>activeLevel()?L('Whole floor','Planta completa')+' · '+levelLabel():L('Whole dwelling','Vivienda completa');
const selectedSurface=()=>scopeScene(scene,levelIndex);
function chooseLevel(i){cancelPhoto();doorSelection='';openings={};levelIndex=i;interior=null;detail.roomKey=null;detail.levelDatum=null;detail.cut=0;detail.side=0;ask3++;shot3=null;last=null;houseNote(null);if(!native?.active)$('sheet').replaceChildren();controls();}
const roomKey=r=>r.whole?'whole':r.box.map(x=>x.toFixed(3)).join(',');
const standaloneCategory=()=>{const k=$('try').value;return k.startsWith('amb-estar-')?'living':k.startsWith('amb-suite-')?'bedroom':k==='amb-bano-09'?'bathroom':k==='amb-cocina-09'?'kitchen':catalogItem?.cat||''};
const isDwelling=()=>{const k=$('try').value;return catalogItem?.cat==='house'||(!catalogItem&&(k===''||k.startsWith('T-')))||(!['bathroom','kitchen','bedroom','living'].includes(standaloneCategory())&&interior?.rooms.length>2)};
function defaultRoom(data){const kind={bathroom:'bath',kitchen:'kitchen',bedroom:'bed',living:'living'}[standaloneCategory()];if(kind){const wanted=data.rooms.map((r,i)=>({r,i})).filter(q=>q.r.kind===kind).sort((a,b)=>b.r.area-a.r.area);return wanted[0]?.i??data.best}return isDwelling()?data.rooms.findIndex(r=>r.whole):data.best}
let doorSelection='',photoStarted=false,openings={};
const photograph={position:50,lens:19,eyeHeight:1.38,cut:0};
function photoPreset(){
 photoStarted=true;
 look='warmstudy';
 Object.assign(presentation,{enhanced:true,shadows:true,sunlight:true,clearGlass:true,curtains:false,blinds:52,sunStrength:88,sunAzimuth:null,sunAltitude:17,sunColor:'#fff6ea'});
}
const presentation={showSlabs:false,levelMarks:false,clouds:false,enhanced:store.get('enhanced')==='1',shadows:true,objectLights:false,clearGlass:false,curtains:false,areas:true,sunlight:false,sunStrength:65,sunColor:"#fff1ca",blinds:0,sunAltitude:23,sunAzimuth:null,sunAngle:270};
const isSection=v=>v==='section'||v==='perspective-section'||v==='photo';
 function houseButton(){const size=$('house-data-size');size.value=String(houseTextScale);size.disabled=!houseDataOn;$('house-data-size-wrap').hidden=!houseDataOn;const p=$('house-data-paper'),w=$('house-data-paper-wrap');if(p){p.value=housePaperChoice;p.disabled=!houseDataOn}if(w)w.hidden=!houseDataOn;const b=$('house-data-sheet');if(!b)return;b.setAttribute('aria-pressed',String(houseDataOn));b.textContent=houseDataOn?L('Hide house data sheet','Ocultar ficha de datos de la casa'):L('House Data Sheet','Ficha de datos de la casa')}
 function houseScope(){
  if(activeLevel()&&(view==='top'||isSection(view))){const scope=isSection(view)?$('styles-room-scope')?.selectedOptions?.[0]?.textContent:levelLabel();return (scope||levelLabel())+' · '+L('House data: all floors','Ficha vivienda: todas las plantas')}
  if(isSection(view)){const r=interior?.rooms?.[detail.room],selection=$('styles-room-scope')?.selectedOptions?.[0]?.textContent;if(selection)return selection;if(r&&!r.whole)return L(r.name?.en||'Selected room',r.name?.es||'Ambiente seleccionado')}
  if(view==='cam'){const q=AX.spots(info3,es)[cam.spot];if(q?.name)return q.name}
  return L('Whole drawing','Dibujo completo')
 }
 function houseNote(result){const n=$('house-data-page');if(!n)return;const d=result?.houseData;n.hidden=!houseDataOn||!d;if(!d){n.textContent='';return}const name=d.paper==='custom'?L('Custom sheet','Hoja a medida'):paperName(d.paper);n.textContent=L('Sheet with data: ','Lámina con ficha: ')+name+' · '+result.W+' × '+result.H+' mm · '+L('original drawing size retained; included in PDF, SVG and PNG','tamaño original del dibujo conservado; se incluye en PDF, SVG y PNG')+(d.artPaperRetained?' · '+L('Drawing background retained to preserve its contrast','Fondo del dibujo conservado para mantener su contraste'):'')}
 function houseSheet(base,note=true){const result=houseDataOn&&base&&!base.houseData&&scene?withStylesHouseData(base,scene,{es,height:isSection(view)?detail.height:2.7,scope:houseScope(),PAGES,page:$('page').value,paper:housePaperChoice,textScale:houseTextScale}):base;if(note)houseNote(result);return result}
 function redrawHouseData(){if(native?.active)return draw();if(last&&view!=='plan'&&!isSection(view)&&shot3?.kind===view)compose();else draw()}
 function toggleHouseData(){if(!scene||loading){say('Choose a plan first.','Primero elegí un plano.');return}houseDataOn=!houseDataOn;houseButton();redrawHouseData()}
 
// Cut-line editing is presentation-only. The rail consists of actual projected
// points on the selected section's centreline; export always uses last.svg.
let cutDrag=null;
const cutTarget=()=>document.querySelector('#sheet [data-section-mark]');
function prepareCutTarget(){const g=cutTarget();if(!g||!Array.isArray(last?.cutRail)||!isSection(view))return;g.setAttribute('tabindex','0');g.setAttribute('role','slider');g.setAttribute('aria-label',L('Move the section line','Mover la línea de corte'));g.setAttribute('aria-valuemin','0');g.setAttribute('aria-valuemax','80');g.setAttribute('aria-valuenow',String(detail.cut));g.style.cursor='grab';g.style.touchAction='none';g.setAttribute('aria-description',L('Drag the A–A line or use arrow keys to move the cut.','Arrastrá la línea A–A o usá las flechas del teclado para mover el corte.'));g.setAttribute('aria-valuetext',String(detail.cut)+'%');if(!g.querySelector('[data-cut-hit]')){const edge=g.querySelector('path')?.cloneNode(false);if(edge){edge.setAttribute('data-cut-hit','true');edge.setAttribute('stroke','transparent');edge.setAttribute('stroke-width','8');edge.setAttribute('pointer-events','stroke');edge.style.touchAction='none';g.prepend(edge)}}}
function pointInMark(e,g){const matrix=g.parentNode?.getScreenCTM?.();if(!matrix)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());return [p.x,p.y]}
function applyCut(v){const n=Math.max(0,Math.min(80,Math.round(v/5)*5));if(n===detail.cut){prepareCutTarget();let sel=$('styles-cut-percent');if(sel)sel.value=String(n);return;}detail.cut=n;controls();draw();cutTarget()?.focus({preventScroll:true})}
function startCut(e,g,pointer){const q=pointInMark(e,g);if(!q)return;const rail=last.cutRail,k=Math.max(0,Math.min(rail.length-1,Math.round(detail.cut/5)));cutDrag={id:e.pointerId,g,rail,k,next:k,pointer,offset:[rail[k][0]-q[0],rail[k][1]-q[1]],transform:g.getAttribute('transform')||''};e.preventDefault();e.stopPropagation();if(pointer)$('sheet').setPointerCapture(e.pointerId);g.style.cursor='grabbing'}
function moveCut(e){const c=cutDrag;if(!c||e.pointerId!==c.id)return;const q=pointInMark(e,c.g);if(!q)return;const [x,y]=[q[0]+c.offset[0],q[1]+c.offset[1]];let best=Infinity,k=c.next;for(let i=0;i<c.rail.length;i++){const [a,b]=c.rail[i],distance=(a-x)**2+(b-y)**2;if(distance<best){best=distance;k=i}}c.next=k;const [a,b]=c.rail[k],[u,v]=c.rail[c.k];c.g.setAttribute('transform',(c.transform?c.transform+' ':'')+'translate('+(a-u)+','+(b-v)+')');const sel=$('styles-cut-percent');if(sel)sel.value=String(k*5);c.g.setAttribute('aria-valuenow',String(k*5));c.g.setAttribute('aria-valuetext',String(k*5)+'%');e.preventDefault();e.stopPropagation()}
function finishCut(e,cancel){const c=cutDrag;if(!c||e.pointerId!==c.id)return;cutDrag=null;if(c.pointer&&$('sheet').hasPointerCapture(e.pointerId))$('sheet').releasePointerCapture(e.pointerId);c.g.setAttribute('transform',c.transform);if(cancel){const sel=$('styles-cut-percent');if(sel)sel.value=String(c.k*5);prepareCutTarget()}else applyCut(c.next*5);e.preventDefault();e.stopPropagation()}
const cutCandidate=e=>{const g=e.target.closest?.('[data-section-mark]');return g&&isSection(view)&&Array.isArray(last?.cutRail)?g:null};
$('sheet').addEventListener('pointerdown',e=>{const g=cutCandidate(e);if(!g||e.button!==0)return;if(e.pointerType==='touch'){e.stopImmediatePropagation();return}startCut(e,g,true)},true);
$('sheet').addEventListener('pointermove',e=>{if(e.pointerType==='touch'&&cutDrag&&!cutDrag.pointer){e.stopImmediatePropagation();return}if(cutDrag?.pointer)moveCut(e)},true);
$('sheet').addEventListener('pointerup',e=>{if(e.pointerType==='touch'&&cutDrag&&!cutDrag.pointer){e.stopImmediatePropagation();return}if(cutDrag?.pointer)finishCut(e,false)},true);
$('sheet').addEventListener('pointercancel',e=>{if(e.pointerType==='touch'&&cutDrag&&!cutDrag.pointer){e.stopImmediatePropagation();return}if(cutDrag?.pointer)finishCut(e,true)},true);
// A touch drag starting on A–A is captured explicitly because SVG touch-action
// alone does not prevent every mobile browser from handing it to page scrolling.
// All touches outside the line are left for ordinary sheet pan/pinch/scroll.
const touchEvent=(e,t)=>({pointerId:t.identifier,clientX:t.clientX,clientY:t.clientY,preventDefault:()=>{if(e.cancelable)e.preventDefault()},stopPropagation:()=>e.stopImmediatePropagation()});
$('sheet').addEventListener('touchstart',e=>{const g=cutCandidate(e);if(!g||e.touches.length!==1||cutDrag)return;startCut(touchEvent(e,e.touches[0]),g,false)},{capture:true,passive:false});
$('sheet').addEventListener('touchmove',e=>{if(!cutDrag||cutDrag.pointer)return;const t=[...e.touches].find(t=>t.identifier===cutDrag.id);if(t)moveCut(touchEvent(e,t))},{capture:true,passive:false});
function endTouch(e,cancel){if(!cutDrag||cutDrag.pointer)return;const t=[...e.changedTouches].find(t=>t.identifier===cutDrag.id);if(t)finishCut(touchEvent(e,t),cancel)}
$('sheet').addEventListener('touchend',e=>endTouch(e,false),{capture:true,passive:false});
$('sheet').addEventListener('touchcancel',e=>endTouch(e,true),{capture:true,passive:false});
$('sheet').addEventListener('keydown',e=>{if(!e.target.closest?.('[data-section-mark]')||!isSection(view))return;const d={ArrowUp:5,ArrowRight:5,ArrowDown:-5,ArrowLeft:-5}[e.key],v=e.key==='Home'?0:e.key==='End'?80:d?detail.cut+d:null;if(v===null)return;e.preventDefault();applyCut(v)});

function drawPhoto(data){
 const room=data.rooms[detail.room]||data.rooms[data.best];
 const rooms=data.S.rooms.filter(r=>r.spans?.length).map(r=>({z:r.z||0,h:detail.height,spans:r.spans}));
 const settings={...presentation,...photograph,northTurn:northTurn(),height:detail.height,side:detail.side,roomLights:lit.on,look,openings,
  shadowColor:sh.on?sh.c:null,shadowStrength:sh.on?sh.k:45,size:1800};
 say('Rendering the interior…','Dibujando el interior…');
 makePhoto({extra:data.extra,rooms,box:room.box,kind:room.kind},settings,result=>{
  if(view!=='photo')return;
  last=houseSheet(result);$('sheet').innerHTML=last.svg;
  const sun=presentation.sunlight&&!presentation.curtains&&presentation.sunStrength>0;
  const note=result.fallback?L(' Standard furniture shown.',' Se muestran muebles básicos.'):sun&&!result.windows?L(' No exterior windows detected.',' No se detectaron ventanas exteriores.'):sun&&!result.solarCut?L(' Change the sun angle or camera position to see direct sunlight.',' Cambiá la dirección del sol o la posición de la cámara para ver luz directa.'):'';
  $('msg').textContent=L('Interior photo · illustrative lighting.','Foto de interior · iluminación ilustrativa.')+note;
 },error=>{console.warn('Interior',error);$('sheet').replaceChildren();say('Could not draw this photo. Try another room.','No se pudo crear la foto. Probá otro ambiente.')});
}
function drawInterior(){
 if(!scene||!parsed)return;
 last=null;
 try{
  if(!interior){
   interior=interiorModel(selectedSurface());
   if(!interior){
    controls();$('sheet').replaceChildren();
    return say('No walls or objects found. Check the wall layer.','No encontré muros ni objetos. Revisá la capa de muros.');
   }
   const saved=interior.rooms.findIndex(r=>roomKey(r)===detail.roomKey);detail.room=saved>=0?saved:Math.max(0,defaultRoom(interior));if(view==='photo'&&interior.rooms[detail.room].whole)detail.room=interior.best;detail.roomKey=roomKey(interior.rooms[detail.room]);detail.side=interior.rooms[detail.room].whole?0:interior.rooms[detail.room].side;
   controls();
  }
  const [W,H]=PAGES[$('page').value]||PAGES.a3p;
  const S=visibleScene(),shown=S===scene?interior:interiorModel(scopeScene(S,levelIndex));const data=shown===interior||!shown?interior:{...shown,rooms:interior.rooms,best:interior.best};
  if(view==='photo')return drawPhoto(data);
  last=interiorSheet(data,{...detail,...presentation,openings,wholeLabel:isDwelling()?dwellingLabel():undefined,northTurn:northTurn(),northBasis:northBasis(),showNorth:!!show.north,perspectivePlan:view==='perspective-section',roomLights:lit.on,dimensions:cot.on,shadowColor:sh.on?sh.c:null,shadowStrength:sh.on?sh.k:40,W,H,es,look,title:$('title').value.trim(),subtitle:$('subtitle').value.trim(),studio:$('studio').value.trim()});
  last=houseSheet(last);$('sheet').innerHTML=last.svg;prepareCutTarget();
  const noSunPatch=presentation.sunlight&&presentation.sunStrength>0&&!presentation.curtains&&!last.solarCut,noEligible=presentation.sunlight&&presentation.sunStrength>0&&!presentation.curtains&&Number.isFinite(presentation.sunAzimuth)&&!last.sunApertures,solarWarning=noEligible?L(' No recognised window faces the chosen sun.',' Ninguna ventana reconocida recibe el sol elegido.'):noSunPatch?L(' No direct sunlight reaches a recognised surface in this cut at the selected angle.',' Con este ángulo no llega luz solar directa a una superficie reconocida del corte.'):'';
  const multi=scene.groups?.length>1&&!scene.levels?.length,warning=multi?L(' Separate drawing bodies are shown without connecting floors; a level could not be identified.',' Los cuerpos separados se muestran sin unir sus pisos; no se pudo identificar un nivel.'):'';say('Check the cut and the assumed height before printing. Materials and lighting are illustrative.'+(presentation.objectLights&&!last.fixtures?' No recognised light fixtures in this room.':'')+(last.floorContours? '':' No recognised floor outline: no floor fill drawn.')+warning+solarWarning,'Verificá el corte y la altura supuesta antes de imprimir. Los materiales y la iluminación son ilustrativos.'+(presentation.objectLights&&!last.fixtures?' No hay luminarias reconocidas en este ambiente.':'')+(last.floorContours?'':' No hay huella de piso reconocida: no se inventa relleno.')+warning+solarWarning);
 }catch(e){
  console.warn('Section',e);$('sheet').replaceChildren();
  say('Could not draw this section. Try a different room.','No pude dibujar el corte. Probá con otro ambiente.');
 }
}
function draw(){if(loading)return;if(native?.active&&scene){nativeNotice(false);return native.sync(viewportConfig(),viewportMeta())}if(isSection(view))return drawInterior();if(view!=='plan')return draw3();if(!scene)return;last=houseSheet(make($('page').value,$('scale').value));$('sheet').innerHTML=last.svg;const box=$('fit');box.hidden=last.fits;if(last.fits)return;const now=$('page').value,g=PAPERS.find(g=>g.list.some(q=>q[0]===now)),at=$('scale').value,big=(g.group==='screen'?PAPERS[0]:g).list.map(q=>q[0]).sort((a,b)=>PAGES[a][0]*PAGES[a][1]-PAGES[b][0]*PAGES[b][1]).find(k=>PAGES[k][0]*PAGES[k][1]>PAGES[now][0]*PAGES[now][1]*.99&&make(k,at).fits),p=document.createElement('p'),b=(t,f)=>{const n=document.createElement('button');n.type='button';n.textContent=t;n.onclick=f;return n},auto=make(now,'auto').scale;
 p.textContent=L(`At ${scaleName(at)} the drawing is cut off on this page.`,`A ${scaleName(at)} el dibujo queda cortado en esta hoja.`);box.replaceChildren(p,...(big?[b(L('Use ','Usar ')+paperName(big),()=>{$('page').value=big;draw()})]:[]),b(L('Keep the page, scale ','Dejar la hoja, escala ')+scaleName(auto),()=>{$('scale').value='auto';draw()}))}
function lists(){const page=$('page').value||'a3p',at=$('scale').value||'auto';$('page').replaceChildren(...PAPERS.map(g=>{const o=document.createElement('optgroup');o.label=L(g.en,g.es);o.append(...g.list.map(([k,e,s])=>new Option(L(e,s),k)));return o}));$('page').value=page;$('scale').replaceChildren(new Option(L('Largest that fits','La mayor que entre'),'auto'),...(Un?.us?Un.SCALES.map(q=>q[0]):[20,25,50,75,100,125,150,200,250,500,1000]).map(k=>new Option(scaleName(k),k)));$('scale').value=at;if(!$('scale').value)$('scale').value='auto';if(Un){$('units').replaceChildren(...Object.entries(Un.NAMES(es)).map(([k,n])=>new Option(n,k)));$('units').value=Un.get()}}
function words(){document.documentElement.lang=es?'es':'en';const b=$('enhance-view');if(b)b.setAttribute('aria-pressed',String(presentation.enhanced));for(const n of document.querySelectorAll('[data-es]')){n.dataset.en??=n.textContent;n.textContent=es?n.dataset.es:n.dataset.en}$('lang').textContent=es?'English':'Español';label();houseButton();
 views();$('styles').classList.toggle('looks',view!=='plan');if(view!=='plan')$('styles').replaceChildren(...AX.ORDER.map(k=>{const q=AX.LOOKS[k],b=document.createElement('button');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(k===look));b.tabIndex=k===look?0:-1;b.innerHTML=`<i style="background:${q.paper};--w:${q.cut||q.inks[1]};--f:${q.floor?.[0]||q.ground};--k:${q.line}"></i><span></span>`;b.lastChild.textContent=L(...AX.LOOK_NAMES[k]);b.onclick=()=>pickLook(k);return b}));else $('styles').replaceChildren(...STYLES.map(s=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(s.id===style.id));b.tabIndex=s.id===style.id?0:-1;b.innerHTML=`<i style="background:${s.paper};--w:${s.wall};--f:${s.floor};--k:${s.ink}"></i><span></span>`;b.lastChild.textContent=L(s.en,s.es);b.onclick=()=>pick(s);return b}));
 palette();card();
 const f=$('show');for(const n of f.querySelectorAll('label,.northturn,.plan-effects'))n.remove();f.append(...SHOW.map(([k,e,s])=>{const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.checked=!!show[k];i.onchange=()=>{show[k]=i.checked;draw()};l.append(i,L(e,s));return l}));if(view==='plan'){const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.id='styles-full-drawing';i.checked=fullDrawing;i.onchange=()=>{if(!parsed)return;fullDrawing=i.checked;if(fullDrawing){show.texts=1;$('scale').value='auto'}understand(wallLayer);words()};l.append(i,L('Complete imported drawing','Dibujo importado completo'));f.append(l)}if(view==='plan'){const states=planEffectState(style,planEffects),group=document.createElement('div'),hint=document.createElement('small');group.className='plan-effects';group.setAttribute('role','group');group.setAttribute('aria-label',L('Presentation effects','Efectos de presentación'));for(const [key,id,en,sp] of [['topographic','styles-topographic-shadow','Topographic shadows','Sombras topográficas'],['warmLight','styles-warm-light','Warm light','Luz cálida']]){const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.id=id;i.checked=states[key];i.disabled=!!style.flat;i.setAttribute('aria-describedby','plan-effects-note');i.onchange=()=>{planEffects[key]=i.checked;draw()};l.append(i,L(en,sp));group.append(l)}hint.id='plan-effects-note';hint.textContent=style.flat?L('Effects are disabled for flat technical looks.','Los efectos están desactivados en los estilos técnicos planos.'):L('Illustrative long shadows and contour lines; warm glow at recognised windows. Shadows respect the master switch. For PDF, PNG and SVG.','Sombras largas y curvas de nivel ilustrativas; resplandor cálido en ventanas reconocidas. Las sombras respetan el interruptor general. Para PDF, PNG y SVG.');group.append(hint);f.append(group)}if(view==='plan'){f.append(northControl(),sunDirectionControl())}
 strip?.words();lists();rooms();objectPanel.refresh();$('title').placeholder=L('Floor plan','Plano de planta');$('styles').setAttribute('aria-label',L('Style','Estilo'))}
let strip=null;const auto=s=>{for(const k of ['people','garden','axes','legend','swatches'])show[k]=s.on?.[k]||0};auto(style);
function pick(s){style={...s};auto(s);store.set('style',s.id);words();draw();$('styles').querySelector('[aria-checked=true]').focus()}
$('styles').addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();if(view!=='plan'){const i=AX.ORDER.indexOf(look);return pickLook(AX.ORDER[(i+d+AX.ORDER.length)%AX.ORDER.length])}const i=STYLES.findIndex(s=>s.id===style.id);pick(STYLES[(i+d+STYLES.length)%STYLES.length])});
const worker=(bytes,direction,partial)=>new Promise((ok,no)=>{const w=new Worker('/cad-dwg-local-worker.js',{type:'module'}),end=(e,x)=>{clearTimeout(q);w.terminate();e?no(Error(e)):ok(x)},q=setTimeout(()=>end('time'),120000);w.onmessage=e=>e.data.error?end(String(e.data.error)):end(null,e.data.output);w.onerror=()=>end('worker');w.postMessage({bytes,direction,allowPartial:partial},[bytes])});
async function textOf(f){if(/\.dwg$/i.test(f.name)){const get=async p=>new TextDecoder().decode(await worker(await f.arrayBuffer(),'dwg-dxf',p));return get(false).catch(()=>get(true))}const b=await f.arrayBuffer();try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1252').decode(b)}}
/* Nombres de los ambientes: los reconocidos ya vienen escritos; los demás quedan vacíos y no se rotulan hasta que la persona los nombra. */
function rooms(){const box=$('rooms');box.hidden=!scene?.rooms.length||view!=='plan';if(box.hidden)return;$('roomlist').replaceChildren(...scene.rooms.map((r,i)=>{const l=document.createElement('label'),n=document.createElement('input'),a=document.createElement('span');a.textContent=Un?.us?Un.area(r.area,undefined,es):r.area.toFixed(1).replace('.',es?',':'.')+' m²';n.value=L(r.name.en,r.name.es);n.maxLength=28;n.placeholder=L('No label','Sin rótulo');n.setAttribute('aria-label',L('Name of the room of ','Nombre del ambiente de ')+a.textContent);n.oninput=()=>{const v=n.value.trim();r.name={en:v,es:v};draw()};n.onfocus=()=>{const q=$('sheet').querySelector('svg');if(!q||!last)return;q.querySelector('[data-here]')?.remove();const c=document.createElementNS('http://www.w3.org/2000/svg','circle'),p=last.at(r.x,r.y);c.setAttribute('data-here','');c.setAttribute('cx',p[0]);c.setAttribute('cy',p[1]);c.setAttribute('r',Math.min(last.W,last.H)/45);c.setAttribute('fill','none');c.setAttribute('stroke','#1d4ed8');c.setAttribute('stroke-width',Math.min(last.W,last.H)/260);q.append(c)};n.onblur=()=>$('sheet').querySelector('[data-here]')?.remove();l.append(a,n);return l}))}
function understand(layer,presentationOptions){nativeEpoch++;wallLayer=layer||null;interior=null;scene=read(parsed,layer,{fullDrawing,rawDXF:source});sourceNorth=detectNorth(parsed);syncNorthControl();if(scene.levels?.length){if(levelIndex===null||!scene.levels[levelIndex]){const ground=scene.levels.findIndex(l=>l.rank===0);levelIndex=ground>=0?ground:0}}else levelIndex=null;objectState.sync(scene,parsed,presentationOptions);objectPanel.refresh();const box=$('ask');box.hidden=true;draw();rooms();const n=scene.rooms.filter(r=>r.name.en).length,blank=scene.rooms.length-n;
 if(!scene.named&&!layer&&scene.layers.length>1){box.hidden=false;const p=document.createElement('p');p.textContent=L('Which layer has the walls?','¿En qué capa están los muros?');box.replaceChildren(p,...scene.layers.slice(0,24).map(l=>{const b=document.createElement('button');b.type='button';b.textContent=l;b.onclick=()=>understand(l);return b}))}
 if(view!=='plan')return;
 if(!scene.ok)say('I could not recognise the walls, so only the lines are coloured. Choose the wall layer, or put the walls on their own layer.','No pude reconocer los muros: por ahora sólo se colorean las líneas. Elegí la capa de muros, o poné los muros en una capa propia.');else say(`Plan ready: ${n} room${n===1?'':'s'} recognised, ${scene.items.length} pieces of furniture.${blank?` ${blank} more space${blank===1?'':'s'} without a name: write it under “Room names”.`:''}${scene.ground.length?' I added the missing ground line.':''}`,`Plano listo: ${n} ambiente${n===1?'':'s'} reconocido${n===1?'':'s'}, ${scene.items.length} muebles y artefactos.${blank?` ${blank} espacio${blank===1?'':'s'} sin nombre: escribilo en «Nombres de ambientes».`:''}${scene.ground.length?' Agregué la línea de piso que faltaba.':''}`)}
// A newly selected plan owns the preview, the export and the AXO model from
// the moment the user selects it, not when its asynchronous DXF load finishes.
let cancelSheetTransfer;
function clearTransfer(){cancelSheetTransfer?.();cancelSheetTransfer=null;$('send-axo-status').hidden=true}
function beginLoad(){clearTransfer();cancelPhoto();openings={};doorSelection='';photograph.cut=0;native?.stop();nativeEpoch++;loading=true;ask3++;last=null;houseNote(null);shot3=null;src3=null;info3=null;things3=[];rev3=0;source=null;parsed=null;scene=null;sourceNorth=null;interior=null;levelIndex=null;detail.roomKey=null;detail.levelDatum=null;detail.cut=0;objectState.sync(null,null);objectPalette?.hide();objectPanel.clear();AX.forget();pal?.hide();$('sheet').replaceChildren();$('ask').hidden=true;$('fit').hidden=true;rooms();controls();say('Reading the selected plan…','Leyendo la planta seleccionada…')}
function loadFailed(){native?.stop();loading=false;last=null;source=null;parsed=null;scene=null;sourceNorth=null;$('sheet').replaceChildren();rooms();controls()}
async function open(f,own,whole=!!own){if(!/\.(dxf|dwg)$/i.test(f.name))return say('Choose a DWG or DXF file.','Elegí un archivo DWG o DXF.');const turn=++busy;if(whole){catalogItem={id:'upload',en:f.name,es:f.name};tries('catalog:upload')}beginLoad();try{const t=await textOf(f);if(turn!==busy)return;await new Promise(r=>setTimeout(r,20));if(turn!==busy)return;const next=window.CAD2DDxfParser.parse(t,{explodeInserts:true,tagBlocks:true});source=t;parsed=next;loading=false;fullDrawing=whole;if(!own&&$('try').value.startsWith('amb-'))detail.cut=$('try').value==='amb-cocina-09'?45:35;wallLayer=null;if(whole){view='plan';show.texts=1;$('scale').value='auto';words()}understand();if(!own&&view==='plan')say('Example plan. Choose yours to change its style.','Plano de ejemplo. Elegí el tuyo para cambiarle el estilo.')}catch(e){if(turn!==busy)return;console.warn('STYLES',e);loadFailed();say('I found no plan lines in that file. If it is a recent DWG, save it as DXF and try again.','No encontré líneas de planta en ese archivo. Si es un DWG reciente, guardalo como DXF y probá de nuevo.')}}
$('file').onchange=e=>{const f=e.target.files[0];if(f)open(f,true);e.target.value=''};const drop=$('drop');for(const n of ['dragover','dragleave','drop'])document.addEventListener(n,e=>{e.preventDefault();drop.classList.toggle('over',n==='dragover');if(n==='drop'&&e.dataTransfer.files[0])open(e.dataTransfer.files[0],true)});
for(const i of ['title','subtitle','studio'])$(i).oninput=draw;for(const i of ['page','scale'])$(i).onchange=draw;$('units').onchange=()=>{const was=Un.us;Un.set($('units').value);if(was!==Un.us){$('scale').value='auto';if(Un.us&&/^a\d/.test($('page').value))$('page').value='rb'+$('page').value.slice(-1);else if(!Un.us&&/^(r|n|l|t)/.test($('page').value))$('page').value='a3'+$('page').value.slice(-1)}lists();rooms();draw()};$('lang').onclick=()=>{es=!es;store.set('lang',es?'es':'en');words();tries();draw()};

$('enhance-view').onclick=()=>{presentation.enhanced=!presentation.enhanced;store.set('enhanced',presentation.enhanced?'1':'0');$('enhance-view').setAttribute('aria-pressed',String(presentation.enhanced));draw()};
$('full-view').onclick=()=>{if(!parsed)return say('Choose a plan first.','Primero elegí un plano.');fullDrawing=true;show.texts=1;ask3++;view='plan';shot3=null;pal?.hide();$('scale').value='auto';words();understand(wallLayer)};
$('house-data-size').onchange=e=>{houseTextScale=Number(e.target.value);store.set('data-text-size',String(houseTextScale));if(houseDataOn)redrawHouseData()};
async function openSheetEditor(withData=false){if(loading||!source)return say('Choose a plan first.','Primero elegí un plano.');if(native?.active&&!last)return say('Wait until all native viewports are drawn.','Esperá a que se dibujen todos los viewports de Styles.');const buttons=[$('multi-sheet'),$('local-sheet'),$('embedded-sheet')];for(const b of buttons)b.disabled=true;say(withData?'Preparing the house data sheet…':'Opening the AXO sheet editor…',withData?'Preparando la ficha de datos de la casa…':'Abriendo el editor de láminas de AXO…');try{await AX.openMultiSheet(source,es,view==='plan'?(AX.LOOKS[style.id]?style.id:null):look,view==='plan'?!!show.dims:cot.on,view==='plan'?!!show.shadow:presentation.shadows,withData);say(withData?'House data is optional in the sheet editor.':'AXO sheet editor uses the selected source drawing. Styles-only labels and object overrides stay in Styles.',withData?'La ficha es opcional dentro del editor de láminas.':'AXO abre el dibujo seleccionado. Los rótulos y cambios de objetos exclusivos de Styles se mantienen en Styles.')}catch(e){console.warn('MULTI SHEET',e);say(withData?'Could not prepare house data; closed walls and access to schedules are needed.':'The sheet could not be opened. Check that walls can be raised.',withData?'No pude preparar la ficha: se necesitan muros cerrados y acceso a planillas.':'No se pudo abrir la lámina. Comprobá que se puedan levantar los muros.')}finally{for(const b of buttons)b.disabled=false}}
$('embedded-sheet').onclick=()=>openSheetEditor(false);
$('multi-sheet').onclick=()=>{
 const layout=native?.layout;if(loading||!source||!last||native?.active&&!layout)return say('Wait for your sheet to finish drawing.','Esperá a que se termine de dibujar la lámina.');
 clearTransfer();
 const status=$('send-axo-status'),update=(state,url)=>{
  status.hidden=false;
  status.textContent=({
   waiting:L('Opening AXO in a new tab. ','Abriendo AXO en otra pestaña. '),
   loading:L('Loading viewports in AXO…','Cargando los viewports en AXO…'),
   done:L('Sheet opened in AXO.','Lámina abierta en AXO.'),
   timeout:L('Transfer expired. Try again and allow the new tab.','Venció el envío. Volvé a intentar y permití la pestaña nueva.'),
   error:L('Could not open the sheet in AXO. Your original is here.','No pude abrir la lámina en AXO. El original sigue acá.')
  })[state];
  if(url){const a=Object.assign(document.createElement('a'),{href:url,target:'_blank',rel:'noopener',textContent:L('Open if blocked','Abrir si se bloqueó')});status.append(a)}
 };
 try{
  const payload=packet({source,layer:wallLayer,layout,sheet:last,view,label:$('views').querySelector('[aria-checked=true]')?.textContent,
   title:$('title').value.trim(),studio:$('studio').value.trim(),paper:'#ffffff'});
  cancelSheetTransfer=sendSheet(payload,es,update)
 }catch(e){console.warn('AXO',e);update('error')}
};
$('local-sheet').onclick=async()=>{
 if(!native){
  const trigger=$('local-sheet');trigger.disabled=true;
  try{const {nativeSheets}=await import('./native-sheets.mjs?v=3');native=createLocalEditor(nativeSheets)}
  catch(e){return say('Could not load local layout tools.','No pude cargar las herramientas de composición local.')}
  finally{trigger.disabled=false}
 }
 if(native.active){native.stop();draw();return}if(!scene||loading||!last)return say('Wait for the current view before composing a sheet.','Esperá la vista actual antes de componer una lámina.');ask3++;native.start(viewportConfig(),viewportMeta());nativeNotice(false)};$('house-data-sheet').onclick=toggleHouseData;$('house-data-paper').onchange=e=>{housePaperChoice=e.target.value==='cream'?'cream':'white';store.set('house-data-paper',housePaperChoice);if(houseDataOn)redrawHouseData()};
const name=x=>'plan-'+(view==='plan'?style.id:view+'-'+look)+x,save=(data,type,file)=>{const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=u;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(u),5e3)},need=()=>last||(say(loading||source?'Wait for the selected view to finish.':'Choose a plan first.',loading||source?'Esperá a que termine de dibujar la vista elegida.':'Primero elegí un plano.'),null);
$('svg').onclick=()=>need()&&save(last.svg,'image/svg+xml',name('.svg'));$('dxf').onclick=()=>need()&&view==='plan'&&save(dxf(visibleScene(),style,{show}),'application/dxf',name('.dxf'));
$('dwg').onclick=async()=>{if(!need()||view!=='plan')return;say('Writing the DWG…','Escribiendo el DWG…');try{const out=await worker(new TextEncoder().encode(dxf(visibleScene(),style,{show})).buffer,'dxf-dwg');save(out,'application/acad',name('.dwg'));say('DWG ready.','DWG listo.')}catch(e){console.warn(e);say('The DWG could not be written. Download the DXF: it opens in the same programs.','No se pudo escribir el DWG. Descargá el DXF: abre en los mismos programas.')}};
$('png').onclick=async()=>{if(!need())return;if(last.photo&&last.url&&!last.houseData){const a=document.createElement('a');a.download=name('.png');a.href=last.url;a.click();return}const [W,H]=[last.W,last.H],k=Math.min(4200/Math.max(W,H),12),i=new Image(),u=URL.createObjectURL(new Blob([last.svg],{type:'image/svg+xml'}));i.src=u;try{await i.decode();const c=document.createElement('canvas');c.width=Math.round(W*k);c.height=Math.round(H*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);c.toBlob(b=>b&&save(b,'image/png',name('.png')),'image/png')}finally{setTimeout(()=>URL.revokeObjectURL(u),4e3)}};
$('pdf').onclick=()=>{if(!need())return;document.getElementById('print')?.remove();const d=document.createElement('div');d.id='print';d.innerHTML=last.svg+`<style>@page{size:${last.W}mm ${last.H}mm;margin:0}@media screen{#print{display:none}}@media print{html,body{margin:0}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style>`;document.body.append(d);print();setTimeout(()=>d.remove(),1500)};
/* Plantas de la biblioteca para probar: distintas formas y tamaños. */
const TRY=[['','House, 2 bedrooms, 75 m²','Casa, 2 dormitorios, 75 m²'],['T-M-030a','Studio, 30 m²','Monoambiente, 30 m²'],['T-1D-L-065a','L-shaped, 1 bedroom, 65 m²','En L, 1 dormitorio, 65 m²'],['T-2D-L-090b','L-shaped with patio, 2 bedrooms, 90 m²','En L con patio, 2 dormitorios, 90 m²'],['T-2D-H-100a','Two wings, 2 bedrooms, 100 m²','Doble ala, 2 dormitorios, 100 m²'],['T-3D-L-110a','L-shaped, 3 bedrooms, 110 m²','En L, 3 dormitorios, 110 m²'],['T-3D-H-125a','Two wings, 3 bedrooms, 125 m²','Doble ala, 3 dormitorios, 125 m²'],
 ['amb-bano-09','Bathroom · plan + section','Baño · planta y corte'],
 ['amb-cocina-09','Kitchen · plan + section','Cocina · planta y corte'],
 ['amb-estar-07','Living room · lateral light','Estar · luz lateral'],
 ['amb-estar-08','Living room · armchairs','Estar · sillones'],
 ['amb-estar-06','Living room · large windows','Estar · ventanales'],
 ['amb-suite-01','Suite · bedroom and bath','Suite · dormitorio y baño']];
const tries=(selected)=>{const v=selected??$('try').value,extra=catalogItem?[new Option(L(catalogItem.en,catalogItem.es),'catalog:'+catalogItem.id)]:[];$('try').replaceChildren(...TRY.map(([k,a,b])=>new Option(L(a,b),k)),...extra);$('try').value=v||''};
$('try').onchange=async()=>{
 const k=$('try').value;if(k.startsWith('catalog:'))return;catalogItem=null;tries(k);const example=k.startsWith('amb-'),turn=++busy;beginLoad();
 const url=example?'/assets/ambientes/v1/'+k+'.dxf':k?'/assets/arq-tipologias/v1/'+k+'.dxf.gz':'/styles/example.dxf?v=2';
 try{
  const t=await stockText(await fetch(url),url);
  if(turn!==busy)return;
  if(example){
   ask3++;view=photoRequested?'photo':'section';pal?.hide();shot3=null;detail.cut=k==='amb-cocina-09'?45:35;
   if(photoRequested){photoRequested=false;photoPreset();if(AX.ORDER.includes(query.get('look')))look=query.get('look')}
   words();
  }
  await open(new File([t],'example.dxf'),false);
 }catch{if(turn===busy){loadFailed();say('That plan did not arrive. Try again.','No llegó esa planta. Probá de nuevo.')}}
};
/* El capataz corrige el archivo original y el estilo se vuelve a aplicar sobre lo corregido. */
$('foreman').onclick=async()=>{if(!need()||!source)return;try{const U=await import('/axo/obra-ui.mjs?v=5'),r=await U.onDXF(source,{es,dims:true});if(!r)return;let add=0;if(r.dxf!==source){source=r.dxf;parsed=window.CAD2DDxfParser.parse(source,{explodeInserts:true,tagBlocks:true});understand(wallLayer,{moves:r.done.filter(m=>Array.isArray(m.from)&&Array.isArray(m.to))})}if(r.result.dims){const d=(await import('./update.mjs?v=1')).redim(scene);scene=d.scene;add=d.made;draw()}
 say(`Foreman: ${r.done.length} corrections${r.layers.moved?`, ${r.layers.moved} objects in their layer`:''}${add?`, ${add} dimensions`:''}.${r.failed.length?` ${r.failed.length} could not be changed in this file.`:''}`,`Capataz: ${r.done.length} correcci${r.done.length===1?'ón':'ones'}${r.layers.moved?`, ${r.layers.moved} objetos en su capa`:''}${add?`, ${add} cotas`:''}.${r.failed.length?` ${r.failed.length} no se pudo cambiar en este archivo.`:''}`)}catch(e){console.warn('FOREMAN',e);say('The foreman could not recognise a house in this file. It needs walls that close rooms.','El capataz no reconoció una casa en este archivo. Necesita muros que cierren ambientes.')}};
let source=null;$('mind').onclick=async()=>{if(!need()||!source)return;const id=Math.random().toString(36).slice(2,12);try{const c=await caches.open('blackline-paso');await c.put('/axo/paso/'+id,new Response(source));window.open('/mind/?lang='+(es?'es':'en')+'#plan='+id,'_blank','noopener')}catch{say('This browser does not allow it. Open Mind and drop the plan there.','Este navegador no lo permite. Abrí Mind y soltá el plano ahí.')}};
/* ---------- Vistas 3D con el motor de Axo: casa abierta, planta en perspectiva y cámara (26 dic 2026) ---------- */
let things3=[],rev3=0,pal=null;let src3=null,view='plan',look=AX.LOOKS[store.get('look3')]?store.get('look3'):'stone',info3=null,ask3=0,shot3=null;const aim={open:[35,35],top:[0,90]},cam={spot:0,corner:0,turn:0,lens:30,az:200},lit={on:false},cot={on:true},sh={on:false,c:store.get('shade3')||'#5b6478',k:+(store.get('shade3k')||40)};
/* La paleta de muebles: se elige un mueble de la casa y un clic en un modelo lo cambia en la vista. */
let objectPalette=null,chosenObject=null,chosenType=null;
const objectPanel=objectsPanel($('objects-panel'),{state:objectState,L,onChange:reset=>{if(reset)objectPalette?.hide();nativeEpoch++;shot3=null;draw()},onReplace:(r,type)=>{
 pal?.hide();chosenObject=r;chosenType=type;
 const P=objectPalette||=furniturePalette({L,store,lib:AX.library,more:AX.detailed,swaps:o=>AX.SWAP[o],defaultLabel:()=>L('Parametric model','Modelo paramétrico'),
 onPick:async(t,kit,kt)=>{const r=objectState.rows.find(q=>q.id===t.i);if(!r||r!==chosenObject)throw Error('plan changed');await objectState.replace(r,kit,kt,chosenType);P.set([objectChoice(r,chosenType)]);objectPanel.refresh();nativeEpoch++;shot3=null;await draw()},
 onSelect:()=>{},onFurnish:()=>{}});
 P.set([objectChoice(r,type)],{keep:false});P.show();
}});
function objectChoice(r,type){const v=objectState.replacement(r);return {i:r.id,o:type,name:L(...(TYPES_FOR_PALETTE[type]||['Object','Objeto'])),kit:v?.type===type?v.kit:null,kt:v?.type===type?v.kt||0:0}}
const named=()=>{const swaps=new Map(objectState.swapsAX(things3).map(v=>[v.i,v]));return AX.thingsNamed(things3.map(t=>swaps.has(t.i)?{...t,...swaps.get(t.i)}:t),info3,es)};
function pal3(){return pal||=furniturePalette({L,store,lib:AX.library,more:AX.detailed,swaps:o=>AX.SWAP[o],
 onPick:async(t,kit,kt)=>{const a=things3.find(q=>q.i===t.i),row=a&&objectState.axRow(a,things3);if(row&&objectState.canReplace(row)){await objectState.replace(row,kit,kt,t.o);objectPanel.refresh()}else{const r=await AX.ask({op:'swap',i:t.i,kit,kt});things3=r.things||things3}rev3++;nativeEpoch++;pal.set(named());await draw()},
 onSelect:()=>compose(),
 onFurnish:async()=>{const r=await AX.ask({op:'furnish'});things3=r.things||[];rev3++;pal.set(named(),{keep:false});await draw3()}})}
/* Tocar un mueble en la vista lo elige en la paleta. */
$('sheet').addEventListener('click',e=>{if(view==='plan'||!shot3?.pts||!things3.length)return;const im=$('sheet').querySelector('svg image');if(!im)return;const r=im.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;if(u<0||u>1||v<0||v>1)return;
 let best=null,d0=.05;for(const t of things3){const q=shot3.pts[shot3.ti.get(t.i)];if(!q)continue;const d=Math.hypot((q[0]-u)*r.width,(q[1]-v)*r.height)/Math.max(r.width,r.height);if(d<d0){d0=d;best=t}}if(!best)return;const P=pal3();if(P.list!==undefined&&!P.list.length)P.set(named());const k=P.list.findIndex(t=>t.i===best.i);if(k>=0)P.choose(k)});
function views(){$('views').replaceChildren(...AX.VIEWS.map(([k,e,s])=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(k===view));b.dataset.view=k;b.tabIndex=k===view?0:-1;b.textContent=L(e,s);b.onclick=()=>setView(k);return b}));
 const three=view!=='plan';for(const [id,on] of [['custom',!three],['swatch',!three],['show',!three]])$(id).hidden=!on;for(const n of document.querySelectorAll('[data-2d]'))n.hidden=three;if(!three)pal?.hide();if(three){$('rooms').hidden=true;$('fit').hidden=true}else rooms();
 for(const id of ['dxf','dwg']){$(id).disabled=three||!!native?.active;$(id).title=native?.active?L('Composite sheets export PDF, SVG and PNG.','Las láminas compuestas salen en PDF, SVG y PNG.'):three?L('DXF and DWG are for the colour plan. The 3D views come out as PDF, PNG and SVG.','DXF y DWG son para la planta en color. Las vistas 3D salen en PDF, PNG y SVG.'):''}controls()}
$('views').addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();const i=AX.VIEWS.findIndex(v=>v[0]===view);setView(AX.VIEWS[(i+d+AX.VIEWS.length)%AX.VIEWS.length][0]);$('views').querySelector('[aria-checked=true]').focus()});
function setView(k){
 if(k!=='photo')cancelPhoto();
 if(k==='photo'){
  if(!photoStarted)photoPreset();
  if(interior?.rooms[detail.room]?.whole&&interior.rooms.length>1){
   detail.room=interior.best;detail.roomKey=roomKey(interior.rooms[detail.room]);detail.side=interior.rooms[detail.room].side;
  }
 }
 ask3++;if(k!==view){last=null;houseNote(null);if(!native?.active)$('sheet').replaceChildren();}view=k;if(native?.active&&isSection(k))prepareNativeInterior();if(isSection(k)){pal?.hide();shot3=null;}words();draw()}
function pickLook(k){look=k;store.set('look3',k);words();draw();$('styles').querySelector('[aria-checked=true]')?.focus()}
function northControl(){const l=document.createElement('div'),i=document.createElement('input'),n=document.createElement('input'),o=document.createElement('span'),status=document.createElement('small'),v=northTurn();l.className='northturn';o.textContent=L('Turn of the north','Giro del norte');i.type='range';i.min=0;i.max=359;i.step=1;i.value=v;i.id='northturn';i.setAttribute('aria-label',L('Turn of the north, degrees','Giro del norte, en grados'));n.type='number';n.min=0;n.max=359;n.step=1;n.value=v;n.id='northdeg';n.inputMode='numeric';n.setAttribute('aria-label',L('Turn of the north, degrees','Giro del norte, en grados'));const u=document.createElement('span');u.textContent='°';status.id='north-basis-label';status.style.flex='1 0 100%';status.textContent=northStatus();
 const commit=x=>{const d=degrees(Math.round(+x||0));i.value=d;n.value=d;setNorth(d);draw()};i.oninput=()=>{n.value=i.value;if(view==='plan')commit(i.value)};i.onchange=()=>commit(i.value);n.onchange=()=>commit(n.value);l.append(o,i,n,u,status);
 const b=document.createElement('button');b.type='button';b.id='north-use-dxf';b.hidden=!sourceNorth;b.textContent=L('Use drawing north','Usar norte del dibujo');b.onclick=()=>{store.set('north-choice-'+home(),'0');setTurn(home(),0);syncNorthControl();draw()};l.append(b);return l}
function sunDirectionControl(){const l=document.createElement('div'),label=document.createElement('span'),q=document.createElement('select'),hint=document.createElement('small');l.className='northturn plan-effects';label.textContent=L('Solar direction (azimuth)','Dirección solar (azimut)');label.style.flex='1 0 100%';q.id='styles-sun-direction';q.setAttribute('aria-label',label.textContent);q.append(new Option(L('Automatic · illustrative','Automática · ilustrativa'),'auto'),new Option(L('Manual · from north','Manual · desde el norte'),'manual'));q.value=Number.isFinite(presentation.sunAzimuth)?'manual':'auto';q.style.width='100%';q.onchange=()=>{presentation.sunAzimuth=q.value==='manual'?presentation.sunAngle:null;if(view==='plan')words();else controls();draw()};l.append(label,q);
 if(Number.isFinite(presentation.sunAzimuth)){const i=document.createElement('input'),n=document.createElement('input'),v=presentation.sunAzimuth;i.type='range';i.min=0;i.max=359;i.step=1;i.id='styles-sun-azimuth-slider';i.value=v;i.setAttribute('aria-label',L('Solar azimuth from north, degrees','Azimut solar desde el norte, grados'));n.type='number';n.min=0;n.max=359;n.step=1;n.id='styles-sun-azimuth';n.value=v;n.inputMode='numeric';n.setAttribute('aria-label',L('Solar azimuth from north (degrees)','Azimut solar desde el norte (grados)'));const set=x=>{const deg=degrees(Math.round(+x||0));i.value=deg;n.value=deg;presentation.sunAngle=deg;presentation.sunAzimuth=deg;draw()};i.oninput=()=>n.value=i.value;i.onchange=()=>set(i.value);n.onchange=()=>set(n.value);l.append(i,n)}
 hint.style.flex='1 0 100%';hint.textContent=Number.isFinite(presentation.sunAzimuth)?L('0° N · 90° E · 180° S · 270° W. Turning north rotates the direction; illustrative, not date-based.','0° N · 90° E · 180° S · 270° O. Al girar el norte cambia la dirección; efecto ilustrativo, sin fecha geográfica.'):L('Automatic light enters at an angle through the largest window. Choose manual for an azimuth from north.','El sol automático entra en diagonal por la ventana más grande. Elegí manual para usar un azimut desde el norte.');l.append(hint);return l}

/* Controles de cada vista: giro y altura; en la cámara, lugar, rincón, mirada y lente, como en Axo. */
function controls(){const box=$('axo3');box.hidden=view==='plan';if(box.hidden)return box.replaceChildren();const el=(n,o={})=>Object.assign(document.createElement(n),o),range=(text,min,max,val,set)=>{const l=el('label'),o=el('span'),i=el('input',{type:'range',min,max,step:1,value:val});const w=()=>o.textContent=text+' '+i.value+'°';w();i.oninput=w;i.onchange=()=>{set(+i.value);draw()};l.append(o,i);return l},pick=(text,list,val,set)=>{const l=el('label'),o=el('span',{textContent:text}),q=el('select');q.append(...list.map(([v,n])=>new Option(n,v)));q.value=String(val);q.onchange=()=>{set(q.value);draw()};l.append(o,q);return l},out=[];
 const toggle=(id,label,on,set)=>{const l=el('label',{className:'ck'}),i=el('input',{type:'checkbox',id,checked:!!on});i.onchange=()=>{set(i.checked);draw()};l.append(i,label);return l};
 const visual=()=>[
  toggle('styles-shadows',L('Cast shadows','Sombras proyectadas'),presentation.shadows,v=>{presentation.shadows=v;controls()}),
  toggle('styles-sun',L('Sunlight','Luz solar'),presentation.sunlight,v=>{presentation.sunlight=v;controls()}),
  toggle('styles-room-light',L('Room lights','Luces por ambiente'),lit.on,v=>lit.on=v),
  toggle('styles-object-light',L('Light from recognised fixtures','Luz de luminarias reconocidas'),presentation.objectLights,v=>presentation.objectLights=v),
  toggle('styles-glass',L('Transparent windows','Ventanas transparentes'),presentation.clearGlass,v=>presentation.clearGlass=v),
  toggle('styles-curtains',L('Interior curtains (presentation)','Cortinas interiores (presentación)'),presentation.curtains,v=>presentation.curtains=v),
  toggle('styles-areas',L('Room areas (m²)','Superficie de ambientes (m²)'),presentation.areas,v=>presentation.areas=v)];
 const intensity=(id,label,value,change,min=0,max=100)=>{const l=el('label'),o=el('span'),i=el('input',{type:'range',min,max,step:1,value,id});i.setAttribute('aria-label',label);const w=()=>o.textContent=label+' '+i.value+' %';w();i.oninput=w;i.onchange=()=>{change(+i.value);draw()};l.append(o,i);return l};
 const color=(id,label,value,change)=>{const l=el('label'),i=el('input',{type:'color',value,id});i.setAttribute('aria-label',label);i.onchange=()=>{change(i.value);draw()};l.append(el('span',{textContent:label}),i);return l};
 const lightSettings=()=>{const a=[];
  if(presentation.shadows){a.push(toggle('styles-shadow-custom',L('Custom shadows','Sombras a medida'),sh.on,v=>{sh.on=v;controls()}));if(sh.on)a.push(color('styles-shadow-color',L('Shadow colour','Color de sombra'),sh.c,v=>{sh.c=v;store.set('shade3',v)}),intensity('styles-shadow-strength',L('Shadow strength','Intensidad de sombra'),sh.k,v=>{sh.k=v;store.set('shade3k',String(v))}));}
  if(presentation.sunlight)a.push(sunDirectionControl(),intensity('styles-sun-strength',L('Sunlight strength','Intensidad solar'),presentation.sunStrength,v=>presentation.sunStrength=v),color('styles-sun-color',L('Sunlight colour','Color de luz solar'),presentation.sunColor,v=>presentation.sunColor=v),range(L('Sun altitude','Altura solar'),15,75,presentation.sunAltitude,v=>presentation.sunAltitude=v));
  a.push(intensity('styles-blinds',L('Venetian blinds · lowered','Venecianas · bajada'),presentation.blinds,v=>presentation.blinds=v));
  return a};
 if((isSection(view)||view==='top')&&scene?.levels?.length){const l=pick(L('Floor (source drawing)','Planta (dibujo original)'),scene.levels.map((q,i)=>[i,levelName(q,es)+(q.assumed?L(' (assumed)',' (supuesta)'):'')]),levelIndex??0,v=>chooseLevel(+v));l.querySelector('select').id='styles-level';out.push(l)}
 if(view!=='photo')out.push(toggle('styles-north-visible',L('North arrow','Marca de norte'),show.north,v=>show.north=v));
 if(view!=='photo'||Number.isFinite(presentation.sunAzimuth))out.push(northControl());
 if(isSection(view)){
  if(interior){
   const rooms=interior.rooms,labels=rooms.map((r,i)=>r.whole?(isDwelling()?dwellingLabel():L('Whole drawing','Dibujo completo')):r.name?.[es?'es':'en']||L('Room ','Ambiente ')+(i+1)),seen=new Map();
   const scope=pick(L('Choose room or whole dwelling','Elegir ambiente o vivienda completa'),rooms.map((r,i)=>{const name=labels[i],n=(seen.get(name)||0)+1;seen.set(name,n);return [i,name+(labels.filter(q=>q===name).length>1?' ('+n+')':'')+(r.area?' · '+r.area.toFixed(2).replace('.',es?',':'.')+' m²':'')]}),detail.room,v=>{detail.room=+v;detail.roomKey=roomKey(rooms[+v]);detail.side=rooms[+v].whole?0:rooms[+v].side;controls()});scope.querySelector('select').id='styles-room-scope';out.push(scope,
    pick(L('Face wall in original plan','Mirar hacia el muro de la planta original'),[[0,L('Top','Superior')],[1,L('Left','Izquierdo')],[2,L('Bottom','Inferior')],[3,L('Right','Derecho')]],detail.side,v=>detail.side=+v),
    view==='photo'?intensity('photo-depth',L('Camera depth','Avance de cámara'),photograph.cut,v=>photograph.cut=v,0,80):(()=>{const l=pick(L('Cut from front (drag A–A)','Corte desde el frente (arrastrá A–A)'),Array.from({length:17},(_,i)=>[5*i,5*i+' %']),detail.cut,v=>detail.cut=+v);l.querySelector('select').id='styles-cut-percent';return l})(),
    pick(L('Clear height','Altura libre'),[2.4,2.5,2.6,2.7,2.8,2.9,3,3.2,3.5].map(v=>[v,(es?v.toFixed(2).replace('.',','):v.toFixed(2))+' m']),detail.height,v=>detail.height=+v));
  }
  if(interior){
   const [a,b,m,n]=interior.rooms[detail.room].box;
   const doors=interior.extra.filter(e=>poseable(e)&&e.x>=a-.21&&e.x<=b+.21&&e.y>=m-.21&&e.y<=n+.21);
   if(doors.length){
    if(!doors.some(e=>doorKey(e)===doorSelection))doorSelection=doorKey(doors[0]);
    const label=e=>/pocket|sliding/.test(e.p.st)?L('Sliding','Corrediza'):L('Hinged','Batiente');
    const names=doors.map((e,i)=>[doorKey(e),(i+1)+' · '+label(e)+' · '+Math.round(e.p.w*100)+' cm · '+(Math.abs(e.x-a)<.21?L('Left','Izq.'):Math.abs(e.x-b)<.21?L('Right','Der.'):Math.abs(e.y-m)<.21?L('Bottom','Inf.'):Math.abs(e.y-n)<.21?L('Top','Sup.'):L('Inside','Interior'))]);
    const choice=pick(L('Door in plan','Puerta en planta'),names,doorSelection,k=>{doorSelection=k;controls()});
    const pct=pick(L('Opening','Apertura'),[['original',L('As drawn','Según plano')],...Array.from({length:21},(_,i)=>[i*5,i*5+' %'])],openings[doorSelection]??'original',v=>{if(v==='original')delete openings[doorSelection];else openings[doorSelection]=+v});
    choice.querySelector('select').id='styles-door';pct.querySelector('select').id='styles-door-opening';out.push(choice,pct);
   }
  }
  if(view==='photo'){
   out.push(pick(L('Lens','Lente'),[15,17,19,22,25,28,35,45].map(v=>[v,v+' mm']),photograph.lens,v=>photograph.lens=+v),
    pick(L('Eye height','Altura del ojo'),[.95,1.15,1.38,1.5,1.65,1.8].map(v=>[v,v+' m']),photograph.eyeHeight,v=>photograph.eyeHeight=+v),
    intensity('photo-position',L('Position from left','Posición desde la izquierda'),photograph.position,v=>photograph.position=v,12,88),
    el('button',{type:'button',className:'axo-f',textContent:L('Warm light · blinds','Luz cálida · venecianas'),onclick:()=>{photoPreset();words();draw()}}),
    ...visual().filter(l=>l.querySelector('input').id!=='styles-areas'),...lightSettings());
   return box.replaceChildren(...out);
  }
  out.push(toggle('styles-slabs',L('Slab layer (section)','Capa losa (corte)'),presentation.showSlabs,v=>{presentation.showSlabs=v;controls()}));
  if(presentation.showSlabs){const l=el('label'),i=el('input',{type:'number',min:.05,max:.60,step:.01,value:detail.slabThickness,id:'styles-slab-thickness'});i.setAttribute('aria-label',L('Assumed slab thickness (m)','Espesor supuesto de losa (m)'));i.onchange=()=>{const q=+i.value;if(Number.isFinite(q)&&q>=.05&&q<=.60)detail.slabThickness=q;i.value=String(detail.slabThickness);draw()};l.append(el('span',{textContent:L('Assumed slab thickness (m)','Espesor supuesto de losa (m)')}),i);out.push(l)}
  if(presentation.showSlabs){for(const [id,key,en,sp] of [['styles-floor-overhang','floorOverhang','Lower slab overhang (cm; indicative)','Vuelo losa inferior (cm; indicativo)'],['styles-roof-overhang','roofOverhang','Upper slab overhang (cm; indicative)','Vuelo losa superior (cm; indicativo)']]){const l=el('label'),i=el('input',{type:'number',min:0,max:100,step:1,value:Math.round(detail[key]*100),id,disabled:!!interior&&!interior.rooms[detail.room]?.whole});i.setAttribute('aria-label',L(en,sp));i.onchange=()=>{const q=+i.value;if(Number.isFinite(q)&&q>=0&&q<=100)detail[key]=q/100;i.value=String(Math.round(detail[key]*100));draw()};l.append(el('span',{textContent:L(en,sp)}),i);out.push(l)}}
  out.push(toggle('styles-level-marks',L('Level dimensions (section)','Cotas de nivel (corte)'),presentation.levelMarks,v=>{presentation.levelMarks=v;controls()}));
  if(presentation.levelMarks){const l=el('label'),i=el('input',{type:'number',min:-9999,max:9999,step:.01,value:detail.levelDatum??'',placeholder:L('Auto','Automático'),id:'styles-level-datum'});i.setAttribute('aria-label',L('Finished floor datum in m (optional)','Referencia NPT en m (opcional)'));i.onchange=()=>{const q=+i.value;detail.levelDatum=i.value!==''&&Number.isFinite(q)&&Math.abs(q)<10000?q:null;i.value=detail.levelDatum??'';draw()};l.append(el('span',{textContent:L('Finished floor datum (m; blank = auto)','Referencia NPT (m; vacío = automático)')}),i);out.push(l)}
  out.push(...visual(),toggle('styles-window-clouds',L('Clouds behind windows','Nubes detrás de las ventanas'),presentation.clouds,v=>presentation.clouds=v),toggle('styles-dimensions',L('Dimensions','Cotas'),cot.on,v=>cot.on=v),...lightSettings());
  return box.replaceChildren(...out);
 }
 if(view==='open')out.push(range(L('Turn','Giro'),0,359,aim.open[0],v=>aim.open[0]=v),range(L('Height','Altura'),15,70,aim.open[1],v=>aim.open[1]=v));
 if(view==='top')out.push(range(L('Turn','Giro'),0,359,aim.top[0],v=>aim.top[0]=v));
 if(view==='cam'){const S=AX.spots(info3,es),sp=S[Math.min(cam.spot,S.length-1)];out.push(pick(L('Camera in','Cámara en'),S.map((q,i)=>{const m=q.r&&AX.measuredArea(q.r,scene?.rooms,es);return [i,(m?.name||q.name)+(m?.area?' · '+m.area.toFixed(2).replace('.',es?',':'.')+' m²':'')]}),Math.min(cam.spot,S.length-1),v=>{cam.spot=+v;cam.turn=0;controls()}));
  if(sp?.out)out.push(range(L('Around the house','Alrededor de la casa'),0,359,cam.az,v=>cam.az=v));else out.push(pick(L('Corner','Rincón'),[0,1,2,3].map(i=>[i,L('Corner ','Rincón ')+(i+1)]),cam.corner,v=>{cam.corner=+v;cam.turn=0;controls()}));
  out.push(range(L('Look','Mirar'),-60,60,cam.turn,v=>cam.turn=v),pick(L('Lens','Lente'),[18,24,28,30,35,50].map(v=>[v,v+' mm'+(v===30?L(' (43°)',' (43°)'):'')]),cam.lens,v=>cam.lens=+v))}
 out.push(...visual(),toggle('styles-dimensions',L('Room dimensions (m)','Cotas de los ambientes (m)'),cot.on,v=>{cot.on=v;if(shot3?.kind===view)compose()}),...lightSettings());const fb=el('button',{type:'button',className:'axo-f',textContent:L('Change furniture','Cambiar muebles')});fb.onclick=()=>{objectPalette?.hide();const P=pal3();P.set(named());P.show()};out.push(fb);
 box.replaceChildren(...out)}
function compose(){if(native?.active)return draw();if(!shot3)return;const [W,H]=PAGES[$('page').value]||PAGES.a3l,o={W,H,look,title:$('title').value.trim()||(view==='top'&&activeLevel()?L('Plan in perspective, from above','Planta en perspectiva desde arriba')+' · '+levelLabel():''),subtitle:$('subtitle').value.trim(),studio:$('studio').value.trim(),es,view,cam:view==='cam',north:show.north?northTurn():null,northBasis:northBasis(),sunAzimuth:presentation.sunlight?presentation.sunAzimuth:null,dims:cot.on?shot3.dims:null,areas:presentation.areas?shot3.areas:null};last=houseSheet(AX.sheetOf(shot3,o));
 /* El aro del mueble elegido se ve en pantalla, nunca en la lámina que se baja. */const t=pal?.sel>=0?pal.list[pal.sel]:null,m=t&&shot3.pts?.[shot3.ti?.get(t.i)];$('sheet').innerHTML=m?houseSheet(AX.sheetOf(shot3,{...o,mark:m}),false).svg:last.svg}
async function draw3(){if(loading||!source)return;const n=++ask3,text=source,kind=view,keep=()=>n===ask3&&!loading&&source===text&&view===kind;last=null;let info;
 try{if(src3!==source){src3=source;info3=null;shot3=null;say('Raising the house in 3D with Axo…','Levantando la casa en 3D con Axo…')}info=await AX.raise(text,es)}catch(e){console.warn('AXO',e);if(keep())say('The 3D house could not be raised in this browser. The colour plan still works.','No se pudo levantar la casa en 3D en este navegador. La planta en color sigue andando.');return}
 if(!keep())return;const fresh=info3!==info;info3=info;if(fresh){things3=info.things||[];rev3=0;pal?.set(named(),{keep:false})}if(fresh)controls();
 if(!info.walls){shot3=null;last=null;$('sheet').replaceChildren();return say('I found no walls to raise in this plan. Put the walls on their own layer, or try a plan from the library.','No encontré muros para levantar en esta planta. Poné los muros en una capa propia, o probá con una planta de la biblioteca.')}
 if(view==='cam'&&info.flat){shot3=null;last=null;$('sheet').replaceChildren();return say('The camera needs 3D in the browser, and this one has it turned off. Open house and plan in perspective do work.','La cámara necesita 3D en el navegador, y este lo tiene apagado. La casa abierta y la planta en perspectiva sí funcionan.')}
 const level=view==='top'?activeLevel():null,levelInfo=level?{...info,rooms:(info.rooms||[]).filter(r=>Math.abs(r.z-level.z)<.14)}:info,levelThings=level?things3.filter(t=>Math.abs((t.z||0)-level.z)<.14):things3;const S=AX.spots(levelInfo,es),sp=S[Math.min(cam.spot,S.length-1)],eye=view==='cam'?AX.eyeOf(sp,info,cam):null,dims=AX.dimsOf(levelInfo,{view,az:view==='cam'?0:aim[view][0],eye,spot:sp}).slice(0,200),areas=presentation.areas?AX.areasOf(levelInfo,{view,spot:sp,es,sourceRooms:level?sourceRoomsAtLevel(scene,levelIndex):scene?.rooms}):[],q={kind:view,floorZ:level?.z,nextFloorZ:level?scene.levels[levelIndex+1]?.z:undefined,look,lamps:lit.on,...presentation,objectHidden:objectState.hiddenAX(things3),objectSwaps:objectState.swapsAX(things3),north:northTurn(),eye,az:view==='cam'?undefined:aim[view][0],el:view==='cam'?undefined:aim[view][1],max:presentation.enhanced&&!info.flat?2800:2400,shade:sh.on?{c:[1,3,5].map(i=>parseInt(sh.c.slice(i,i+2),16)/255),k:sh.k/100}:null,probe:dims.flatMap(d=>[d.a,d.b])},nd=q.probe.length;
 const northProbe=!!show.north&&Array.isArray(info.box)&&info.box.length>=4&&info.box.slice(0,4).every(Number.isFinite);
 if(northProbe){const b=info.box,z=(level?.z??info.box[4]??0)+.03,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,[nx,ny]=northVector(q.north),d=Math.max(.5,Math.min(3,Math.max(b[2]-b[0],b[3]-b[1])*.15));q.probe.push([cx,cy,z],[cx+nx*d,cy+ny*d,z])}
 const na=q.probe.length,AQ=areas.filter(a=>a.point).slice(0,Math.max(0,600-na));q.probe.push(...AQ.map(a=>a.point));const nt=q.probe.length,TP=levelThings.slice(0,Math.max(0,600-nt));q.probe.push(...TP.map(t=>[t.x,t.y,(t.z||0)+.45]));const key=JSON.stringify(q)+'|'+source.length+'|'+rev3;
 if(shot3?.key!==key){say('Drawing the view…','Dibujando la vista…');let r;try{r=await AX.shot(q)}catch(e){console.warn('AXO',e);if(keep())say('That view could not be drawn. Try another turn or style.','No se pudo dibujar esa vista. Probá otro giro u otro estilo.');return}if(!keep())return;shot3={kind:q.kind,url:r.url,w:r.w,h:r.h,flat:r.flat,pts:r.pts,northPts:northProbe?r.pts?.slice(nd,nd+2):null,dims,areas:areas.map(a=>({...a,pt:a.point&&AQ.includes(a)?r.pts?.[na+AQ.indexOf(a)]:null})),key,ti:new Map(TP.map((t,k)=>[t.i,nt+k]))}}
 compose();const vn=AX.VIEWS.find(v=>v[0]===view);say(`${vn[1]} ready, drawn by Axo. Download it as PDF, PNG or SVG.${shot3.flat?' This browser has no WebGL: lighting, transparency and cast-shadow controls require 3D; try the perspective section.':''}`,`${vn[2]} lista, dibujada por Axo. Bajala en PDF, PNG o SVG.${shot3.flat?' Este navegador no tiene WebGL: luces, transparencia y sombras proyectadas requieren 3D; probá con el corte perspectivado.':''}`)}

// Native multiple viewport mode: all renders consume current source/presentation
// but each view has its own independent settings. Never navigate or open AXO sheets.
function viewportConfig(){return structuredClone({view,style,look,show,effects:planEffects,presentation,detail,openings,photograph,levelIndex,aim,cam,lit,cot,sh,scale:$('scale').value})}
function viewportMeta(){const [W,H]=PAGES[$('page').value]||PAGES.a3p;return {W,H,es,title:$('title').value.trim(),studio:$('studio').value.trim(),globalKey:[nativeEpoch,northTurn(),northBasis(),Un?.get?.(),source?.length].join('|')}}
function prepareNativeInterior(){if(!scene)return;interior=interiorModel(selectedSurface());if(!interior)return;const idx=interior.rooms.findIndex(r=>roomKey(r)===detail.roomKey);detail.room=idx>=0?idx:Math.max(0,defaultRoom(interior));if(view==='photo'&&interior.rooms[detail.room].whole)detail.room=interior.best;detail.roomKey=roomKey(interior.rooms[detail.room]);if(idx<0||detail.side===undefined)detail.side=interior.rooms[detail.room].whole?0:interior.rooms[detail.room].side}
function applyNativeViewport(c){
 cancelPhoto();openings={...c.openings};Object.assign(photograph,c.photograph);
 view=c.view;style={...c.style};look=c.look;Object.assign(show,c.show);for(const k of Object.keys(planEffects))delete planEffects[k];Object.assign(planEffects,c.effects);Object.assign(presentation,c.presentation);detail={...c.detail};levelIndex=c.levelIndex;
 for(const k of Object.keys(aim))aim[k]=[...c.aim[k]];Object.assign(cam,c.cam);Object.assign(lit,c.lit);Object.assign(cot,c.cot);Object.assign(sh,c.sh);interior=null;if(isSection(view))prepareNativeInterior();$('scale').value=c.scale;words();$('scale').value=c.scale;nativeNotice(false);
 for(const id of ['dxf','dwg'])$(id).disabled=true
}
async function renderNativeViewport(c,W,H){
 const sc=scene,S=visibleScene(),text=source,north=northTurn(),basis=northBasis(),lang=es;
 if(!sc||!text||loading)throw Error('source changed');
 const shade=c.sh.on?{c:[1,3,5].map(i=>parseInt(c.sh.c.slice(i,i+2),16)/255),k:c.sh.k/100}:null;
 if(c.view==='plan')return sheet(S,c.style,{viewport:{W,H},scale:c.scale,show:c.show,enhanced:c.presentation.enhanced,effects:c.effects,es:lang,north,northBasis:basis,sunAzimuth:c.presentation.sunAzimuth});
 if(isSection(c.view)){
  const base=interiorModel(scopeScene(sc,c.levelIndex));if(!base)throw Error('no section');
  const shown=S===sc?base:interiorModel(scopeScene(S,c.levelIndex));if(!shown)throw Error('no visible section');
  let room=base.rooms.findIndex(r=>roomKey(r)===c.detail.roomKey);if(room<0){const kind={bathroom:'bath',kitchen:'kitchen',bedroom:'bed',living:'living'}[standaloneCategory()];room=kind?base.rooms.findIndex(r=>r.kind===kind):base.rooms.findIndex(r=>r.whole);if(room<0)room=base.best}
  if(c.view==='photo'&&base.rooms[room].whole)room=base.best;
  const section={...c.detail,room,side:c.detail.roomKey===roomKey(base.rooms[room])?c.detail.side:base.rooms[room].whole?0:base.rooms[room].side};
  if(c.view==='photo'){
   const r=base.rooms[room],rooms=shown.S.rooms.filter(s=>s.spans?.length).map(s=>({z:s.z||0,h:section.height,spans:s.spans}));
   return photoViewport({extra:shown.extra,rooms,box:r.box,kind:r.kind},{...c.presentation,...c.photograph,side:section.side,height:section.height,northTurn:north,openings:c.openings,roomLights:c.lit.on,look:c.look,shadowColor:c.sh.on?c.sh.c:null,shadowStrength:c.sh.on?c.sh.k:45,size:1500},W,H);
  }
  return interiorSheet({...shown,rooms:base.rooms,best:base.best},{...section,...c.presentation,openings:c.openings,wholeLabel:base.rooms[room].whole?L('Whole dwelling','Vivienda completa'):undefined,northTurn:north,northBasis:basis,showNorth:!!c.show.north,perspectivePlan:c.view==='perspective-section',roomLights:c.lit.on,dimensions:c.cot.on,shadowColor:c.sh.on?c.sh.c:null,shadowStrength:c.sh.on?c.sh.k:40,W,H,es:lang,look:c.look,viewport:true});
 }
 const info=await AX.raise(text,lang);if(loading||source!==text||scene!==sc)throw Error('source changed');if(!info.walls||c.view==='cam'&&info.flat)throw Error('3D unavailable');
 if(info3!==info){info3=info;src3=text;things3=info.things||[];rev3=0;pal?.set(named(),{keep:false});controls()}
 const level=c.view==='top'?sc.levels?.[c.levelIndex]:null,li=level?{...info,rooms:(info.rooms||[]).filter(r=>Math.abs(r.z-level.z)<.14)}:info,spots=AX.spots(li,lang),sp=spots[Math.min(c.cam.spot,spots.length-1)],eye=c.view==='cam'?AX.eyeOf(sp,info,c.cam):null,
 dims=c.cot.on?AX.dimsOf(li,{view:c.view,az:c.view==='cam'?0:c.aim[c.view][0],eye,spot:sp}).slice(0,200):[],areas=c.presentation.areas?AX.areasOf(li,{view:c.view,spot:sp,es:lang,sourceRooms:level?sourceRoomsAtLevel(sc,c.levelIndex):sc.rooms}):[],
 q={kind:c.view,floorZ:level?.z,nextFloorZ:level?sc.levels[c.levelIndex+1]?.z:undefined,look:c.look,lamps:c.lit.on,...c.presentation,objectHidden:objectState.hiddenAX(things3),objectSwaps:objectState.swapsAX(things3),north,eye,az:c.view==='cam'?undefined:c.aim[c.view][0],el:c.view==='cam'?undefined:c.aim[c.view][1],max:c.presentation.enhanced&&!info.flat?2400:2000,shade,probe:dims.flatMap(d=>[d.a,d.b])},nd=q.probe.length;
 const northProbe=!!c.show.north&&Array.isArray(info.box)&&info.box.length>=4&&info.box.slice(0,4).every(Number.isFinite);
 if(northProbe){const b=info.box,z=(level?.z??info.box[4]??0)+.03,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,[nx,ny]=northVector(north),d=Math.max(.5,Math.min(3,Math.max(b[2]-b[0],b[3]-b[1])*.15));q.probe.push([cx,cy,z],[cx+nx*d,cy+ny*d,z])}
 const na=q.probe.length,AQ=areas.filter(a=>a.point).slice(0,Math.max(0,600-na));q.probe.push(...AQ.map(a=>a.point));
 const r=await AX.shot(q);if(loading||source!==text||scene!==sc)throw Error('source changed');
 return AX.sheetOf({url:r.url,w:r.w,h:r.h,pts:r.pts,northPts:northProbe?r.pts?.slice(nd,nd+2):null},{W,H,look:c.look,es:lang,view:c.view,cam:c.view==='cam',north:c.show.north?north:null,northBasis:basis,sunAzimuth:c.presentation.sunlight?c.presentation.sunAzimuth:null,dims,areas:areas.map(a=>({...a,pt:a.point&&AQ.includes(a)?r.pts?.[na+AQ.indexOf(a)]:null})),viewport:true})
}
function nativeCommit(base){
 if(!base){last=null;houseNote(null);return null}
 last=houseDataOn?withStylesHouseData(base,scene,{es,height:2.7,scope:L('Multiple viewports','Varios viewports'),textScale:houseTextScale,PAGES,page:$('page').value,paper:housePaperChoice}):base;houseNote(last);$('fit').hidden=true;return last
}
function nativeNotice(redraw){
 const on=!!native?.active;$('local-sheet').setAttribute('aria-pressed',String(on));$('local-sheet').textContent=on?L('Exit multiple viewports','Salir de varios viewports'):L('Arrange views in Styles','Organizar vistas en Styles');for(const id of ['dxf','dwg'])$(id).disabled=on||view!=='plan';$('sheet').classList.toggle('native-sheet-active',on);if(redraw)draw()
}
const createLocalEditor=nativeSheets=>nativeSheets({panel:$('native-sheet-panel'),host:$('sheet'),render:renderNativeViewport,apply:applyNativeViewport,commit:nativeCommit,read:viewportConfig,t:L,views:AX.VIEWS,styleOf:k=>({...STYLES.find(s=>s.id===k)||STYLES[0]}),styleOptions:c=>c.view==='plan'?STYLES.map(s=>[s.id,L(s.en,s.es)]):AX.ORDER.map(k=>[k,L(...AX.LOOK_NAMES[k])]),notice:nativeNotice});

tries();
/* Baños, cocinas, habitaciones y casas de la biblioteca: se elige uno y toma el estilo que esté puesto. */
strip=window.BlacklineRooms?.mount($('rooms-strip'),{light:true,files:false,use:['Use','Usar'],es:()=>es,say:t=>say(t,t),beginPick:x=>{catalogItem={id:x.id,en:x.en||x.id,es:x.es||x.id,cat:x.cat};tries('catalog:'+x.id);const turn=++busy;beginLoad();return turn},pick:(x,text,label,turn)=>{if(turn!==busy)return;return open(new File([text],x.id+'.dxf'),true,false)},pickFailed:turn=>{if(turn!==busy)return;loadFailed();say('That drawing could not be opened. Try again.','No se pudo abrir ese dibujo. Probá de nuevo.')}});
/* Fondo de la página: blanco o negro. La hoja del plano no cambia. */
function label(){$('dark').lastChild.textContent=document.documentElement.hasAttribute('data-dark')?L('White background','Fondo blanco'):L('Black background','Fondo negro')}
function ground(on){document.documentElement.toggleAttribute('data-dark',on);label();for(const q of document.querySelectorAll('.blr'))q.toggleAttribute('data-light',!on)}
$('dark').onclick=()=>{const on=!document.documentElement.hasAttribute('data-dark');store.set('dark',on?'1':'0');ground(on)};ground(document.documentElement.hasAttribute('data-dark'));
words();
/* El CAD manda el dibujo abierto por un canal del propio navegador: no pasa por ningún servidor. */
const query=new URLSearchParams(location.search),demo=query.get('interior');let photoRequested=query.get('view')==='photo';
if(AX.ORDER.includes(query.get('look')))look=query.get('look');
const from=new URLSearchParams(location.search).get('from');if(from&&/^cad-[a-z0-9]{6,20}$/.test(from)&&'BroadcastChannel' in window){const ch=new BroadcastChannel('blackline-styles');ch.onmessage=e=>{const d=e.data;if(d?.to!==from||typeof d.dxf!=='string')return;ch.close();if(d.title)$('title').value=String(d.title).slice(0,40);open(new File([d.dxf],'drawing.dxf'),true)};busy++;say('Opening the drawing from CAD2D3D…','Abriendo el dibujo de CAD2D3D…');ch.postMessage({ready:from})}else if(demo?.startsWith('amb-')&&TRY.some(([id])=>id===demo)){$('try').value=demo;$('try').onchange()}else fetch('/styles/example.dxf?v=2').then(r=>r.ok?r.blob():null).then(b=>{if(b&&!busy)open(new File([b],'example.dxf'),false)}).catch(()=>{});
globalThis.STYLES_APP=Object.freeze({open,get scene(){return scene},get presentedScene(){return visibleScene()},get objectRows(){return objectState.rows.map(r=>({id:r.id,kind:r.kind,visible:objectState.visible(r),replaceable:objectState.canReplace(r),replacement:objectState.replacement(r)}))},get last(){return last}});
/* Zoom de la lámina (26 dic 2026): el mismo de las láminas de Axo y del CAD, con la rueda, el pellizco y los botones − / + / Ajustar. */
{const z=()=>window.BlacklineSheets?.zoom($('sheet'),{lang:()=>/^es/i.test(document.documentElement.lang)?'es':'en'});if(window.BlacklineSheets)z();else{const s=document.createElement('script');s.src='/cad-sheets.js?v=8';s.onload=z;document.head.append(s)}}
