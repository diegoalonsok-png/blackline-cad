/* CAD2D3D · Cambiar puertas y ventanas con un clic.
 * Seleccioná una o varias aberturas ya dibujadas (puerta abatible, doble, ventana o vano) y elegí el tipo nuevo:
 * cada una se reemplaza en el mismo lugar, con el mismo ángulo, el mismo ancho de vano y el mismo muro
 * (el corte del muro no cambia porque la abertura conserva su identidad). Ctrl+Z deshace todo junto.
 * Comandos: CAMBIARABERTURA · REEMPLAZARABERTURA · SWAPOPENING · menú contextual · barra flotante. */
(function(){
'use strict';
const CORE=window.CAD2D_CORE,EXT=window.CAD2D_EXTENSIONS;if(!CORE||!EXT)return;
const S=()=>CORE.state;
const L=(es,en)=>document.documentElement.lang==='es'?es:en;
const KINDS=['swing-door','double-door','framed-window'];
const TYPES=[
 {id:'door-l',icon:'◜',es:'Puerta abatible',en:'Swing door',kind:'swing-door',set:{mirror:false}},
 {id:'door-r',icon:'◝',es:'Puerta abatible (otra mano)',en:'Swing door (other hand)',kind:'swing-door',set:{mirror:true}},
 {id:'double',icon:'◠',es:'Puerta doble',en:'Double door',kind:'double-door',set:{}},
 {id:'window',icon:'▭',es:'Ventana corrediza',en:'Sliding window',kind:'framed-window',set:{mullion:false,vano:false,sliding:true}},
 {id:'mullion',icon:'◫',es:'Ventana con parteluz',en:'Window with mullion',kind:'framed-window',set:{mullion:true,vano:false,sliding:false}},
 {id:'vano',icon:'▯',es:'Vano libre',en:'Open bay',kind:'framed-window',set:{vano:true,mullion:false,sliding:false}},
 ...(window.CAD2D_APERTURES?.types||[]),
];
const defOf=e=>S().blocks?.[e?.blockName];
// Known exported architectural openings have two rectangular jambs around
// the local X axis. Recognize the exact export name and verify the geometry;
// never guess a door from arbitrary linework or alter a drawing on selection.
function openingInfo(e){
 if(e?.type!=='blockRef')return null;
 const def=defOf(e);
 if(KINDS.includes(def?.parametric?.kind))return {kind:def.parametric.kind,params:{...def.parametric.defaults,...e.params},scale:Number(e.scale)||1};
 if(!def||def.arq||def.parametric)return null;
 // The stable linked-block name plus verified jamb geometry is sufficient;
 // exporters do not all preserve the same source metadata field.
 // Native DXF imports from ArqAssist's traced/compact plan packages use a
 // normalized swing symbol: origin hinge, unit-radius quarter arc and leaf.
 // Validate the geometry before transferring it to the opening editor.
 const simple=/^(?:DOOR_SWING|PUERTA|SWING_DOOR|DOOR_\d{3,5}_\d{3,5})(?: \(\d+\))?$/i.test(e.blockName);
 if(simple){
  const entities=def.entities||[],arcs=entities.filter(q=>q.type==='arc');
  if(arcs.length!==1)return null;
  const arc=arcs[0],r=Number(arc.r),eps=1e-5*Math.max(1,r);
  if(!(r>0&&Number.isFinite(r)&&arc.c&&Math.abs(arc.c.x)<=eps&&Math.abs(arc.c.y)<=eps))return null;
  const near=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<1e-4;
  if(!near(arc.a0,0)||!near(arc.a1,Math.PI/2))return null;
  const leaf=entities.some(q=>q.type==='line'&&q.a&&q.b&&(
    (Math.hypot(q.a.x,q.a.y)<=eps&&Math.hypot(q.b.x,q.b.y-r)<=eps)||
    (Math.hypot(q.b.x,q.b.y)<=eps&&Math.hypot(q.a.x,q.a.y-r)<=eps)));
  if(!leaf)return null;
  const base=Number(e.scale)||1,sx=base*Number(e.scaleX??1),sy=base*Number(e.scaleY??1);
  if(!Number.isFinite(sx)||!Number.isFinite(sy)||sx===0||sy===0)return null;
  const xNeg=(sx<0)!==!!e.flipBlockX,yNeg=sy<0;
  const width=r*Math.abs(sx),rotation=(Number(e.rotation)||0)+(xNeg?180:0);
  const knownWall=Number(e.wallThickness);
  const frameDepth=Number.isFinite(knownWall)&&knownWall>0?knownWall:width*.12;
  return {kind:'swing-door',params:{width,frameWidth:width*.04,frameDepth,mirror:false},scale:1,imported:true,rotation,flip:xNeg!==yNeg};
 }
 // Studio revision 05+ exports WINDOW_### as layered, detailed polylines.
 // Accept only a centered rectangular outer frame plus internal longitudinal geometry.
 if(/^(?:WINDOW|VENTANA)_\d{3,5}(?: \(\d+\))?$/i.test(e.blockName)){
  const es=def.entities||[],rects=es.filter(q=>q.type==='rect'||q.type==='polyline'&&q.closed&&q.pts?.length===4).map(q=>{
   const pts=q.type==='rect'?[q.a,q.b]:q.pts;if(!pts.every(v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)))return null;
   return {x0:Math.min(...pts.map(v=>v.x)),x1:Math.max(...pts.map(v=>v.x)),y0:Math.min(...pts.map(v=>v.y)),y1:Math.max(...pts.map(v=>v.y))};
  }).filter(Boolean).sort((a,b)=>(b.x1-b.x0)*(b.y1-b.y0)-(a.x1-a.x0)*(a.y1-a.y0));
  const r=rects[0];if(!r)return null;const w=r.x1-r.x0,d=r.y1-r.y0,eps=1e-5*Math.max(1,w,d);
  if(!(w>0&&d>0&&d<w*.6&&Math.abs(r.x0)<eps&&Math.abs(r.y0+r.y1)<eps))return null;
  const glazing=es.filter(q=>q.type==='line'||q.type==='polyline'&&!q.closed&&q.pts?.length===2).map(q=>q.type==='line'?[q.a,q.b]:q.pts).filter(([a,b])=>a&&b&&Math.abs(a.y-b.y)<eps&&Math.abs(a.x-b.x)>w*.15&&a.y>r.y0+eps&&a.y<r.y1-eps);
  if(rects.length<2||!glazing.length)return null;
  const base=Number(e.scale)||1,sx=base*Number(e.scaleX??1),sy=base*Number(e.scaleY??1);
  if(!Number.isFinite(sx)||!Number.isFinite(sy)||!sx||!sy)return null;
  const xNeg=(sx<0)!==!!e.flipBlockX,yNeg=sy<0,depth=d*Math.abs(sy),width=w*Math.abs(sx);
  const inner=rects.find(v=>v.x0>r.x0+eps&&v.x1<r.x1-eps);
  const frameWidth=Math.min(width*.12,depth*.45,inner?inner.x0*Math.abs(sx):width*.04);
  const sliding=rects.length>=4;
  return {kind:'framed-window',params:{width,frameWidth,frameDepth:depth,mullion:false,vano:false,sliding},scale:1,imported:true,rotation:(Number(e.rotation)||0)+(xNeg?180:0),flip:xNeg!==yNeg,centerOffset:{x:0,y:0}};
 }
 // ArqAssist exports WINDOW (lower edge origin) and VENTANA (centered).
 // Require a rectangular outline and at least one full-width glazing line.
 if(/^(?:WINDOW|VENTANA|WINDOW_\d{3,5}_\d{3,5})(?: \(\d+\))?$/i.test(e.blockName)){
  const entities=def.entities||[];
  const outlines=entities.filter(q=>q.type==='rect'||q.type==='polyline'&&q.closed&&q.pts?.length===4);
  if(outlines.length!==1)return null;
  const outline=outlines[0],pts=outline.type==='rect'?[outline.a,outline.b]:outline.pts;
  if(!pts.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;
  const x0=Math.min(...pts.map(p=>p.x)),x1=Math.max(...pts.map(p=>p.x)),y0=Math.min(...pts.map(p=>p.y)),y1=Math.max(...pts.map(p=>p.y));
  const w=x1-x0,d=y1-y0,eps=1e-5*Math.max(w,d,1);
  if(!(w>0&&d>0&&Math.abs(x0)<eps))return null;
  if(outline.type==='polyline'&&(!pts.every(p=>(Math.abs(p.x-x0)<eps||Math.abs(p.x-x1)<eps)&&(Math.abs(p.y-y0)<eps||Math.abs(p.y-y1)<eps))||new Set(pts.map(p=>String(p.x)+','+String(p.y))).size!==4))return null;
  const glazing=entities.some(q=>q.type==='line'&&q.a&&q.b&&Math.abs(q.a.y-q.b.y)<eps&&Math.abs(Math.min(q.a.x,q.b.x)-x0)<eps&&Math.abs(Math.max(q.a.x,q.b.x)-x1)<eps&&q.a.y>y0+eps&&q.a.y<y1-eps);
  if(!glazing)return null;
  const base=Number(e.scale)||1,sx=base*Number(e.scaleX??1),sy=base*Number(e.scaleY??1);
  if(!Number.isFinite(sx)||!Number.isFinite(sy)||!sx||!sy)return null;
  const xNeg=(sx<0)!==!!e.flipBlockX,yNeg=sy<0;
  const width=w*Math.abs(sx),depth=d*Math.abs(sy);
  const rotation=(Number(e.rotation)||0)+(xNeg?180:0),angle=(Number(e.rotation)||0)*Math.PI/180;
  const offset=(y0+y1)/2*sy;
  const centerOffset={x:-Math.sin(angle)*offset,y:Math.cos(angle)*offset};
  const mullion=entities.some(q=>q.type==='line'&&q.a&&q.b&&Math.abs(q.a.x-w/2)<eps&&Math.abs(q.b.x-w/2)<eps&&Math.abs(Math.min(q.a.y,q.b.y)-y0)<eps&&Math.abs(Math.max(q.a.y,q.b.y)-y1)<eps);
  return {kind:'framed-window',params:{width,frameWidth:Math.min(width*.04,depth/2),frameDepth:depth,mullion,vano:false},scale:1,imported:true,rotation,flip:xNeg!==yNeg,centerOffset};
 }
 const m=/^BL_LINKED_(DOOR|WINDOW)_\d+(?: \(\d+\))?$/i.exec(e.blockName);
 if(!m)return null;
 const rects=(def.entities||[]).map(q=>q.type==='rect'?[q.a,q.b]:q.type==='polyline'&&q.closed&&q.pts?.length===4?q.pts:null).filter(Boolean).map(pts=>({x0:Math.min(...pts.map(p=>p.x)),x1:Math.max(...pts.map(p=>p.x)),y0:Math.min(...pts.map(p=>p.y)),y1:Math.max(...pts.map(p=>p.y))})).sort((a,b)=>a.x0-b.x0);
 if(rects.length!==2)return null;
 const [a,b]=rects,eps=1e-6*Math.max(1,b.x1);
 if(Math.abs(a.x0)>eps||Math.abs(a.y0+a.y1)>eps||Math.abs(a.y0-b.y0)>eps||Math.abs(a.y1-b.y1)>eps||Math.abs((a.x1-a.x0)-(b.x1-b.x0))>eps||!(a.x1>0&&b.x0>a.x1&&a.y1>a.y0))return null;
 const base=Number(e.scale)||1,sx=base*(e.scaleX??1),sy=base*(e.scaleY??1);
 if(!(sx>0&&Number.isFinite(sx)&&Number.isFinite(sy)&&sy!==0))return null;
 if(e.flipBlockX&&(e.scaleX!=null||e.scaleY!=null))return null;
 const flip=!!e.flipBlockX||sy<0,rotation=(Number(e.rotation)||0)+(e.flipBlockX?180:0);
 const door=m[1].toUpperCase()==='DOOR';
 const leaf=def.entities.find(q=>q.type==='arc'),mirror=door&&leaf?.c?.x>b.x1/2;
 const params={width:b.x1*sx,frameWidth:a.x1*sx,frameDepth:(a.y1-a.y0)*Math.abs(sy),...(door?{mirror:!!mirror}:{mullion:false,vano:false})};
 if(!(params.width>0&&params.frameWidth<params.width*.2&&params.frameDepth<params.width*.6))return null;
 return {kind:door?'swing-door':'framed-window',params,scale:1,imported:true,rotation,flip};
}
const isOpening=e=>!!openingInfo(e);
const selectedOpenings=()=>{const st=S();if(!st.selected.length)return [];const eligible=e=>e&&!e.cadHidden&&isOpening(e)&&!CORE.layerFor(e).locked&&CORE.layerFor(e).visible!==false;if(st.selected.length===1){const e=st.entities.find(e=>e.id===st.selected[0]);return eligible(e)?[e]:[]}const ids=new Set(st.selected);return st.entities.filter(e=>ids.has(e.id)&&eligible(e))};
const family=e=>openingInfo(e)?.kind==='framed-window'?'window':'door';
const choices=refs=>TYPES.filter(t=>refs.every(r=>family(r)===(t.kind==='framed-window'?'window':'door')));
const k=()=>1000/CORE.U[S().unit]; // metros → unidades del modelo
function typeOf(e){
 const info=openingInfo(e),p=info.params,kind=info.kind;
 if(p.tipo)return 't-'+p.tipo;
 if(kind==='double-door')return 'double';
 if(kind==='swing-door')return p.mirror?'door-r':'door-l';
 return p.vano?'vano':p.mullion?'mullion':'window';
}
// Use the actual permanent gallery model; no parallel ABERTURA definitions.
function matchingModels(type){
 return (window.CAD2D_OPENING_CATALOGUE?.list?.()||[]).filter(m=>m.kind===type.kind&&(type.kind==='swing-door'?m.reverse===!!type.set.mirror:type.kind==='framed-window'?m.vano===!!type.set.vano&&m.mullion===!!type.set.mullion:true));
}
function galleryModel(type,refs,modelId){
 const models=matchingModels(type);
 if(modelId!=null)return models.find(m=>m.id===modelId)||null;
 const info=openingInfo(refs[0]);
 const target=info?info.params.width*info.scale/k():.9;
 return models.sort((a,b)=>Math.abs(a.w-target)-Math.abs(b.w-target)||a.w-b.w)[0]||null;
}
function definitionFor(type,refs,modelId){
 const model=galleryModel(type,refs,modelId);if(!model)return null;
 return window.CAD2D_OPENING_CATALOGUE.ensure(model.id)||null;
}
// Reemplaza el tipo conservando lugar, rotación, ancho, espesor de muro y lado de apertura.
function swap(typeId,refs=selectedOpenings(),modelId=null){
 const type=TYPES.find(t=>t.id===typeId);if(!type)return 0;
 refs=refs.filter(r=>S().entities.includes(r)&&isOpening(r)&&!CORE.layerFor(r).locked);
 if(!refs.length){CORE.toast(L('Seleccioná una o más puertas o ventanas.','Select one or more doors or windows.'));return 0}
 if(!choices(refs).includes(type)){CORE.toast(L('Elegí una abertura de la misma familia.','Choose an opening of the same family.'));return 0;}
 const narrow=type.kind==='double-door'&&refs.some(r=>{const i=openingInfo(r);return i.params.width*i.scale<1.0*k()});
 if(!galleryModel(type,refs,modelId)){CORE.toast(L('Modelo de galería no disponible.','Gallery model unavailable.'));return 0}
 CORE.saveHistory();
 const name=definitionFor(type,refs,modelId);if(!name||!S().blocks[name]?.parametric)return 0;let n=0;
 for(const ref of refs){
  const info=openingInfo(ref),old=info.params;
  const params={...S().blocks[name].parametric.defaults,...old,...type.set};if(!type.tipo)delete params.tipo;
  // Profundidad del marco: ventana 12 cm, puerta 30 cm; nunca más que el muro.
  const wall=Number(ref.wallThickness)||old.frameDepth;
  params.frameDepth=info.centerOffset?old.frameDepth:Math.min(wall||Infinity,Number(old.frameDepth)||.12*k(),type.kind==='framed-window'?.15*k():Infinity);
  if(type.kind!=='framed-window'){delete params.mullion;delete params.vano}
  if(type.kind!=='swing-door')params.mirror=type.kind==='framed-window'?false:Boolean(old.mirror);
  if(info.imported){if(info.centerOffset&&ref.p)ref.p={...ref.p,x:ref.p.x+info.centerOffset.x,y:ref.p.y+info.centerOffset.y};ref.scale=1;delete ref.scaleX;delete ref.scaleY;delete ref.flipBlockX;delete ref.dynamic;Object.assign(ref,{rotation:info.rotation,flipOpeningSide:info.flip,wallThickness:old.frameDepth});}
  ref.blockName=name;ref.params=params;n++;
 }
 CORE.updateAll();CORE.queueLocalBackup?.();CORE.schedule?.();
 CORE.toast((n===1?L('Abertura cambiada por ','Opening changed to '):n+L(' aberturas cambiadas por ',' openings changed to '))+L(type.es,type.en)+(narrow?L(' · ancho menor a 1 m para puerta doble',' · width under 1 m for a double door'):'')+' · Ctrl+Z');
 bar.refresh();return n;
}
function flipSide(){const refs=selectedOpenings().filter(r=>!openingInfo(r).imported);if(!refs.length)return;CORE.saveHistory();for(const r of refs)r.flipOpeningSide=!r.flipOpeningSide;CORE.updateAll();CORE.queueLocalBackup?.();CORE.schedule?.();CORE.toast(L('Sentido de apertura invertido · Ctrl+Z','Opening side flipped · Ctrl+Z'))}

/* ---------- Barra flotante: aparece al seleccionar aberturas ---------- */
const bar=(()=>{
 const el=document.createElement('div');el.id='cadOpeningSwap';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-label',L('Cambiar abertura','Replace opening'));
 const css=document.createElement('style');css.textContent=`#cadOpeningSwap[hidden]{display:none!important}#cadOpeningSwap{position:fixed;left:50%;top:142px;transform:translateX(-50%);z-index:8500;display:flex;gap:4px;align-items:center;flex-wrap:wrap;width:min(420px,92vw);max-width:92vw;background:#16222b;color:#e6eef3;border:1px solid #d3b47a;border-radius:12px;padding:6px 8px;box-shadow:0 8px 24px rgba(0,0,0,.4);font:12px system-ui,sans-serif}
#cadOpeningSwap b{flex-basis:100%;margin:4px;white-space:normal}#cadOpeningSwap .options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;width:100%}#cadOpeningSwap .options button{flex-direction:column!important;white-space:normal!important;text-align:center;justify-content:center;min-height:74px}#cadOpeningSwap svg{width:54px;height:44px}#cadOpeningSwap .meta{flex-basis:100%;opacity:.8;margin:4px}#cadOpeningSwap [data-close]{position:absolute;right:8px;top:5px}#cadOpeningSwap button{all:unset;cursor:pointer;padding:5px 8px;border:1px solid #3a4b57;border-radius:8px;display:flex;gap:5px;align-items:center;white-space:nowrap}
#cadOpeningSwap button:hover{border-color:#9adff3;background:#1d2c36}#cadOpeningSwap button.cur{border-color:#d3b47a;background:#2a2518}#cadOpeningSwap .i{font-size:15px;line-height:1}
.bl-light #cadOpeningSwap{background:#fff;color:#1e2a33}.bl-light #cadOpeningSwap button{border-color:#cfd8de}`;
 document.head.append(css);
 let sig='',dismissed='';
 const shared=window.CAD2D_REPLACE_PALETTE;
 function hide(){el.hidden=true;shared?.hide('opening')}
 function dismiss(){dismissed=selectionKey(selectedOpenings());hide()}
 const selectionKey=refs=>refs.map(r=>r.id).sort().join('|');
 function preview(t){
  const shapes={'door-l':'<path d="M9 35V5 M9 5 A30 30 0 0 1 39 35"/>','door-r':'<path d="M39 35V5 M39 5 A30 30 0 0 0 9 35"/>',double:'<path d="M9 35V19 M39 35V19 M9 19 A16 16 0 0 1 25 35 M39 19 A14 14 0 0 0 25 33"/>',window:'<rect x="5" y="15" width="38" height="14"/><path d="M8 19H40 M8 25H40"/>',mullion:'<rect x="5" y="15" width="38" height="14"/><path d="M8 19H40 M8 25H40 M24 15V29"/>',vano:'<path d="M5 12V32 M43 12V32 M5 12H10 M5 32H10 M38 12H43 M38 32H43"/>'};
  return '<svg viewBox="0 0 48 44" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">'+shapes[t.id]+'</svg>';
 }
 function paint(refs){
  const cur=new Set(refs.map(typeOf)),types=choices(refs).filter(t=>galleryModel(t,refs));
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const info=refs.length===1?openingInfo(refs[0]):null;
  const currentWidth=info?info.params.width*info.scale/k():null;
  const cards=types.flatMap(t=>matchingModels(t).slice(0,t.tipo?1:undefined).map(m=>({t,m}))).sort((a,b)=>(b.t.tipo?1:0)-(a.t.tipo?1:0)||(Number.isFinite(currentWidth)?Math.abs(a.m.w-currentWidth)-Math.abs(b.m.w-currentWidth)||a.m.id.localeCompare(b.m.id):a.m.id.localeCompare(b.m.id)));
  const w=refs.length===1?currentWidth:null;
  el.innerHTML='<b>'+(refs.length===1?(family(refs[0])==='window'?L('Cambiar ventana','Replace window'):L('Cambiar puerta','Replace door')):refs.length+L(' aberturas seleccionadas',' selected openings'))+'</b><button type="button" data-close aria-label="'+L('Cerrar','Close')+'">×</button><span class="meta">'+(Number.isFinite(w)?L('Ancho: ','Width: ')+w.toFixed(2)+' m · ':'')+L('Conserva posición y hueco · el modelo se adapta al ancho existente','Preserves position and opening · model fits existing width')+'</span><div class="options">'+cards.map(({t,m})=>'<button type="button" data-swap="'+t.id+'" data-model="'+esc(m.id)+'" class="'+(refs.length===1&&refs[0].blockName.includes(m.id)&&cur.has(t.id)?'cur':'')+'">'+(t.tipo?window.CAD2D_APERTURES.preview(t.tipo):window.CAD2D_OPENING_CATALOGUE?.preview?.(m.id)||preview(t))+'<span>'+esc(t.tipo?L(t.es,t.en):m.id)+'</span><small>'+esc(t.tipo?L('paramétrica','parametric'):L(t.es,t.en))+' · '+m.w.toFixed(2)+' m '+L('nominal','nominal')+'</small></button>').join('')+'</div>'+
  (!types.length?'<span class="meta">'+L('Seleccioná solo puertas o solo ventanas.','Select only doors or only windows.')+'</span>':'')+
  (refs.every(r=>family(r)==='door'&&!openingInfo(r).imported)?'<button type="button" data-flip>⇅ '+L('Invertir apertura','Flip opening')+'</button>':'');
 }
 for(const ev of ['pointerdown','mousedown','wheel','contextmenu'])el.addEventListener(ev,e=>e.stopPropagation());
 el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();if(b.hasAttribute('data-close')){dismiss();}else if(b.dataset.swap)swap(b.dataset.swap,selectedOpenings(),b.dataset.model||null);else if(b.hasAttribute('data-flip'))flipSide();});
 const api={refresh(force=false){
  const refs=S().tool==='select'?selectedOpenings():[],key=selectionKey(refs);
  if(!refs.length){hide();sig='';dismissed='';return}
  if(force||dismissed!==key)dismissed='';
  if(dismissed===key){hide();return}
  const s=refs.map(r=>r.id+':'+r.blockName+':'+JSON.stringify(r.params||{})).join('|')+document.documentElement.lang;
  if(s!==sig||el.hidden||!el.isConnected){sig=s;paint(refs);el.hidden=false;if(shared)shared.show('opening',el,dismiss);else if(!el.isConnected)document.body.append(el)}
 }};
 const mount=()=>{if(!shared)document.body.append(el)};if(document.body)mount();else addEventListener('DOMContentLoaded',mount);
 CORE.canvas.addEventListener('pointerdown',e=>{if(e.button===0&&S().tool==='select')dismissed='';},true);
 return api;
})();
// La selección cambia con cada clic: la barra se sincroniza al dibujar cada cuadro (sin costo si no cambió).
EXT.overlays=EXT.overlays||[];EXT.overlays.push(()=>{try{bar.refresh()}catch(e){}});

/* ---------- Menú contextual y comandos ---------- */
EXT.context=EXT.context||[];
EXT.context.push(({item,active})=>{
 if(active)return [];const refs=selectedOpenings();if(!refs.length)return [];
 return [item('⇄ '+L('Cambiar abertura · catálogo visual','Replace opening · visual catalogue'),()=>bar.refresh(true))];
});
EXT.commands=EXT.commands||{};
const cmd=()=>{const refs=selectedOpenings();if(!refs.length)return CORE.toast(L('Seleccioná puertas o ventanas y repetí el comando (o usá la barra que aparece al seleccionarlas).','Select doors or windows and repeat the command (or use the bar that appears when they are selected).'));bar.refresh(true)};
for(const c of ['CAMBIARABERTURA','CAMBIARABERTURAS','REEMPLAZARABERTURA','CAMBIARPUERTA','CAMBIARVENTANA','SWAPOPENING','REPLACEOPENING'])EXT.commands[c]=cmd;
window.CAD2D_OPENINGS=Object.freeze({swap,open:()=>bar.refresh(true),types:TYPES.map(t=>t.id),selected:selectedOpenings,isOpening});
})();
