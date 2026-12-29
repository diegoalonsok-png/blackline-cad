/* Independent mobile review canvas. Never use the editor's command/undo/storage paths. */
import {FlatStage} from './flat.js?v=11';
import {shown} from './model.mjs';
import {LAYERS,layerOf,openingLayer} from './colors.mjs';
import {readHouse,summary} from './ficha.mjs';

const lang=()=>document.documentElement.lang==='es',t=(en,es)=>lang()?es:en;
const make=(tag,text,attrs={})=>{const e=document.createElement(tag);if(text!==null)e.textContent=text;for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e};
const button=(en,es,fn)=>{const b=make('button',t(en,es),{type:'button'});b.onclick=fn;return b};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const num=(v,d=2)=>new Intl.NumberFormat(lang()?'es-AR':'en',{maximumFractionDigits:d}).format(v);
function openReview(A,trigger){
 if(!A?.ready||!A.model?.parts||document.getElementById('axo-review'))return;
 if(A.ed?.tool||A.ed?.placing||document.body.classList.contains('drawing')){
   // Don't discard an in-progress edit or camera placement when opening review.
   return alert(t('Finish or cancel the active drawing tool first.','Terminá o cancelá primero la herramienta de dibujo activa.'));
 }
 const source=structuredClone({parts:A.model.parts,bounds:A.model.bounds,base:A.model.base,spec:A.spec}),spec=source.spec;
 const hidden=new Set(spec.hide||[]),bounds=source.bounds,dlg=make('dialog',null,{id:'axo-review','aria-labelledby':'review-title'});
 const top=make('div',null,{class:'review-top'}),title=make('h2',t('Review · read only','Revisión · sólo lectura'),{id:'review-title'}),close=button('Back to editing','Volver a editar',()=>dlg.close());top.append(title,close);
 const canvas=make('canvas',null,{id:'review-canvas','aria-label':t('Model review. Drag or pinch to navigate.','Revisión del modelo. Arrastrá o pellizcá para navegar.'),tabindex:'0'});
 const toolbar=make('div',null,{class:'review-tools','aria-label':t('Review views','Vistas de revisión')});
 const tools=make('div',null,{class:'review-tools','aria-label':t('Review navigation','Navegación de revisión')});
 const slide=make('div',null,{class:'review-cut',hidden:''}),slideLabel=make('label',null,{for:'review-cut'}),range=make('input',null,{id:'review-cut',type:'range',step:'0.05'});slide.append(slideLabel,range);
 const hint=make('p',t('Drag to turn; two fingers to pan and zoom.','Arrastrá para girar; dos dedos para mover y acercar.'),{class:'review-hint',role:'status'});
 const area=make('div',null,{class:'review-canvas-box'});area.append(canvas);
 const details=make('aside',null,{class:'review-drawer',hidden:'','aria-label':t('Model information','Información del modelo')});
 const footer=make('div',null,{class:'review-footer'});dlg.append(top,toolbar,tools,slide,area,hint,footer,details);document.body.append(dlg);dlg.showModal();
 const stage=new FlatStage(canvas);stage.look=spec.ink||'plugin';stage.dots=false;stage.pad=[12,12,12,12];
 let mode='3d',pan=false,raf=0,released=false,cutZ=clamp((spec.levels?.[0]?.z??bounds.min[2])+1.2,bounds.min[2]+.01,bounds.max[2]),cutY=(bounds.min[1]+bounds.max[1])/2;
 // Use the exact source model, but filter its display-only layer copy.
 function updateModel(){stage.load(shown({...source,spec:{...spec,hide:[...hidden]}}),stage.look)}
 function draw(){if(released||!stage.model)return;clearTimeout(stage.later);stage.paint(1)}
 function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})}
 function resize(){const r=area.getBoundingClientRect(),w=Math.max(60,Math.round(r.width)),h=Math.max(60,Math.round(r.height));stage.resize(w,h,Math.min(devicePixelRatio||1,1.25));schedule()}
 function reset(){stage.pan=[0,0];stage.zoom=1;schedule()}
 function view(k){
  mode=k;for(const b of toolbar.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.reviewView===k));pan=k!=='3d';panButton.setAttribute('aria-pressed',String(pan));
  stage.u.side.value.set(1,0,0,1e9);stage.u.cut.value=1e9;slide.hidden=k==='3d';
  if(k==='3d'){stage.az=35;stage.el=30;hint.textContent=t('Drag to turn; two fingers to pan and zoom.','Arrastrá para girar; dos dedos para mover y acercar.')}
  else if(k==='plan'){stage.az=0;stage.el=90;range.min=bounds.min[2]+.01;range.max=Math.max(+range.min,bounds.max[2]);range.value=cutZ;stage.u.side.value.set(0,0,1,cutZ);slideLabel.textContent=t('Horizontal cut: ','Corte horizontal: ')+num(cutZ)+' m';hint.textContent=t('Drag to move; adjust the horizontal cut to review levels.','Arrastrá para mover; ajustá el corte horizontal para revisar niveles.')}
  else{stage.az=0;stage.el=0;range.min=bounds.min[1];range.max=Math.max(+range.min+.01,bounds.max[1]);range.value=cutY;stage.u.side.value.set(0,-1,0,-cutY);slideLabel.textContent=t('Section plane: ','Plano de corte: ')+num(cutY)+' m';hint.textContent=t('Front section · change the position of the cutting plane.','Corte de frente · cambiá la posición del plano de corte.')}
  reset();requestAnimationFrame(resize)
 }
 for(const [k,en,es] of [['3d','3D','3D'],['plan','Plan','Planta'],['section','Section','Corte']]){const b=button(en,es,()=>view(k));b.dataset.reviewView=k;toolbar.append(b)}
 range.oninput=()=>{const v=+range.value;if(mode==='plan'){cutZ=v;stage.u.side.value.set(0,0,1,v);slideLabel.textContent=t('Horizontal cut: ','Corte horizontal: ')+num(v)+' m'}else if(mode==='section'){cutY=v;stage.u.side.value.set(0,-1,0,-v);slideLabel.textContent=t('Section plane: ','Plano de corte: ')+num(v)+' m'}schedule()};
 const panButton=button('Pan','Mover',()=>{pan=mode!=='3d'||!pan;panButton.setAttribute('aria-pressed',String(pan))});
 const zoom=f=>{stage.zoom=clamp(stage.zoom*f,.3,30);schedule()};
 tools.append(panButton,button('−','−',()=>zoom(.8)),button('+','+',()=>zoom(1.25)),button('Fit','Encuadrar',reset));
 const points=new Map();
 canvas.onpointerdown=e=>{if(e.button>0)return;canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY])};
 canvas.onpointermove=e=>{const old=points.get(e.pointerId);if(!old)return;const p=[e.clientX,e.clientY],dx=p[0]-old[0],dy=p[1]-old[1],other=[...points].find(([id])=>id!==e.pointerId)?.[1];points.set(e.pointerId,p);
  if(other){const before=Math.hypot(old[0]-other[0],old[1]-other[1]),after=Math.hypot(p[0]-other[0],p[1]-other[1]);if(before>3&&after>3)stage.zoom=clamp(stage.zoom*after/before,.3,30);stage.pan[0]-=dx/2;stage.pan[1]+=dy/2}
  else if(pan||mode!=='3d'){stage.pan[0]-=dx;stage.pan[1]+=dy}else{stage.az-=dx*.35;stage.el=clamp(stage.el+dy*.3,0,90)}schedule()};
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>points.delete(e.pointerId);
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0014))},{passive:false});
 canvas.oncontextmenu=e=>e.preventDefault();
 const layerButton=button('Layers','Capas',()=>drawer('layers')),dataButton=button('House data','Datos de la casa',()=>drawer('data'));footer.append(layerButton,dataButton);
 let active='',house;const panelClose=button('Close','Cerrar',()=>drawer(''));
 function drawer(k){if(active===k)k='';active=k;details.hidden=!k;layerButton.setAttribute('aria-expanded',String(k==='layers'));dataButton.setAttribute('aria-expanded',String(k==='data'));if(!k)return;details.replaceChildren();
  const h=make('div',null,{class:'review-drawer-head'});h.append(make('h3',k==='layers'?t('Visible layers','Capas visibles'):t('House data · model measurements','Datos de la casa · mediciones del modelo')),panelClose);details.append(h);
  if(k==='layers'){
   details.append(make('p',t('Only this review view changes.','Sólo cambia esta vista de revisión.')));
   const present=new Set(source.parts.map(layerOf));for(const p of source.parts)for(const o of p.openings||[]){present.add('openings');present.add(openingLayer(o))}
   for(const [id,en,es] of [...LAYERS,...(spec.layers||[]).filter(x=>typeof x==='string'&&!LAYERS.some(l=>l[0]===x)).map(x=>[x,x,x])])if(present.has(id)){const label=make('label',null,{class:'review-layer'}),box=make('input',null,{type:'checkbox'});box.checked=!hidden.has(id);box.onchange=()=>{box.checked?hidden.delete(id):hidden.add(id);updateModel();schedule()};label.append(box,make('span',t(en,es)));details.append(label)}
  }else{
   house??=readHouse(source,spec)||false;if(!house){details.append(make('p',t('House data needs enclosed rooms and walls.','Los datos requieren ambientes cerrados y muros.')));return}
   const dl=make('dl',null,{class:'review-data'});for(const [label,value] of summary(house,t,num))dl.append(make('dt',label),make('dd',value));details.append(dl);
   for(const level of house.levels){details.append(make('h4',t('Level','Nivel')+' '+num(level.z)+' m'));const rooms=make('dl',null,{class:'review-data'});for(const room of level.rooms)rooms.append(make('dt',t(room.name.en,room.name.es)),make('dd',num(room.area)+' m²'));details.append(rooms)}
   details.append(make('p',t('Measured on the model; verify the original drawing.','Medido sobre el modelo; verificá el plano original.')))
  }
 }
 // Modal isolates pointer/focus. Stop editor's global keyboard shortcuts while reviewing.
 const keys=e=>{if(!dlg.open)return;e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();dlg.close()}};
 window.addEventListener('keydown',keys,true);window.addEventListener('keyup',keys,true);
 const ro=new ResizeObserver(resize);ro.observe(area);
 dlg.addEventListener('close',()=>{released=true;ro.disconnect();cancelAnimationFrame(raf);clearTimeout(stage.later);window.removeEventListener('keydown',keys,true);window.removeEventListener('keyup',keys,true);dlg.remove();trigger.focus()},{once:true});
 updateModel();view('3d');close.focus();
}
const mark=document.querySelector('body>header .mark');
if(mark&&!new URLSearchParams(location.search).has('embed')){
 const launch=button('Review','Revisión',()=>openReview(window.AXO,launch));launch.id='axo-review-launch';launch.hidden=true;mark.append(launch);
 const words=()=>{launch.textContent=t('Review','Revisión');launch.setAttribute('aria-label',t('Mobile model review, read only','Revisión móvil del modelo, sólo lectura'))};
 new MutationObserver(words).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});words();
 // This is only an optional mobile shortcut, not a new shared project or URL.
 launch.hidden=false;
}
