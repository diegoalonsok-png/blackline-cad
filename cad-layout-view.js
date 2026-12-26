/* CAD2D3D · hoja de layout (25 dic 2026): lupa y encuadre de la hoja, y viewports con su cartel al costado (escala, encuadre, duplicar, borde, candado).
   La geometría de los viewports y su impresión siguen en index.html y cad-arq-tools.js; acá está sólo el manejo en pantalla. */
(function(){
'use strict';
const CORE=window.CAD2D_CORE,VP=window.CAD2D_VIEWPORTS,$=id=>document.getElementById(id);if(!CORE?.layout||!VP)return;
const es=()=>{try{return (window.BlacklineUILanguage?.getLanguage?.()||document.documentElement.lang||'en')==='es'}catch(e){return false}},T=(en,sp)=>es()?sp:en;
const ws=$('cadLayoutWorkspace'),page=$('cadLayoutPage'),board=page?.parentElement;if(!ws||!board)return;
const on=()=>CORE.layout.active==='layout'&&!ws.hidden,views=()=>CORE.layout.viewports,MAX=24;
let zoom=1,tool='',sel=null,drag=null,space=false,past=[],last='',card=null;

/* ---------- Tamaño de la hoja en pantalla ---------- */
const mm=()=>page.clientWidth/(VP.width()||1);
function size(){const w=parseFloat(page.dataset.w),h=parseFloat(page.dataset.h);if(w&&h){page.style.width=Math.floor(w*zoom)+'px';page.style.height=Math.floor(h*zoom)+'px'}}
/** Zoom con un punto fijo: lo que está bajo el cursor no se mueve. */
function setZoom(z,cx,cy){z=Math.max(1,Math.min(MAX,z));const b=board.getBoundingClientRect(),r=page.getBoundingClientRect();if(cx===undefined){cx=b.left+b.width/2;cy=b.top+b.height/2}
 const u=(cx-r.left)/r.width,v=(cy-r.top)/r.height;zoom=z;size();const q=page.getBoundingClientRect();board.scrollLeft+=q.left+u*q.width-cx;board.scrollTop+=q.top+v*q.height-cy;ui()}
const fit=()=>{zoom=1;size();board.scrollTo(0,0);ui()};
function zoomTo(x,y,w,h){const b=board.getBoundingClientRect(),k=mm()/zoom,z=Math.max(1,Math.min(MAX,Math.min((b.width-40)/(w*k),(b.height-40)/(h*k))));zoom=z;size();const q=page.getBoundingClientRect(),m=mm();board.scrollLeft+=q.left+(x+w/2)*m-(b.left+b.width/2);board.scrollTop+=q.top+(y+h/2)*m-(b.top+b.height/2);ui()}
const at=e=>{const r=page.getBoundingClientRect(),k=mm();return {x:(e.clientX-r.left)/k,y:(e.clientY-r.top)/k}};
const hit=q=>{const l=views();for(let i=l.length-1;i>=0;i--){const v=l[i];if(q.x>=v.x&&q.x<=v.x+v.w&&q.y>=v.y&&q.y<=v.y+v.h)return v}return null};

/* ---------- Barra de la hoja ---------- */
const css=document.createElement('style');css.textContent=`
body.cad-in-layout .capas{display:none!important}
#cadSheetBar{position:absolute;left:50%;bottom:38px;transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:2px;padding:4px;border:1px solid #53616a;border-radius:10px;background:#141c24;color:#e5eef7;box-shadow:0 6px 18px #0007;white-space:nowrap}
#cadSheetBar button{display:flex;align-items:center;gap:6px;height:30px;min-width:30px;justify-content:center;padding:0 7px;border:1px solid transparent;border-radius:7px;background:none;color:inherit;font:12px system-ui,sans-serif;cursor:pointer}
#cadSheetBar button:hover{background:#28343d}#cadSheetBar button[aria-pressed=true]{background:#1f6fd6;color:#fff}#cadSheetBar button:focus-visible,#cadVpCard :focus-visible{outline:2px solid #4f9bf5;outline-offset:1px}
#cadSheetBar output{min-width:46px;text-align:center;font:12px system-ui,sans-serif;font-variant-numeric:tabular-nums}#cadSheetBar i{width:1px;height:20px;background:#53616a;margin:0 4px}#cadSheetBar svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.app.bl-light #cadSheetBar{background:#f4f5f5;color:#15181b;border-color:#b5bcc2}.app.bl-light #cadSheetBar button:hover{background:#dfe4e8}.app.bl-light #cadSheetBar button[aria-pressed=true]{background:#1f6fd6;color:#fff}
#cadLayoutPage{position:relative}#cadVpLayer{position:absolute;inset:0;pointer-events:none}#cadVpLayer .o{position:absolute;box-sizing:border-box;border:1px dashed #6fa3dc}#cadVpLayer .o.on{border:2px solid #1f6fd6}#cadVpLayer .o.in{border:2.5px solid #c98a12}
#cadVpLayer .h{position:absolute;width:11px;height:11px;margin:-5.5px;box-sizing:border-box;background:#fff;border:1.5px solid #1f6fd6;pointer-events:auto;touch-action:none}
#cadLens{position:absolute;border:1.5px dashed #1f6fd6;background:#1f6fd61f;pointer-events:none}
#cadVpCard{position:absolute;z-index:7;width:192px;box-sizing:border-box;display:grid;gap:6px;padding:10px;border:1.5px solid #1f6fd6;border-radius:9px;background:#fff;color:#111;font:13px/1.3 system-ui,sans-serif;box-shadow:0 6px 18px #0006;max-height:calc(100% - 60px);overflow:auto}
#cadVpCard header{display:flex;align-items:center;gap:6px}#cadVpCard header strong{flex:1;font-size:14px}#cadVpCard label{display:grid;gap:3px}#cadVpCard .r{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#cadVpCard :is(select,input,button){box-sizing:border-box;width:100%;min-height:30px;padding:4px 8px;font:inherit;border:1px solid #9aa3aa!important;border-radius:6px;background:#fff!important;color:#111!important}#cadVpCard button{cursor:pointer}#cadVpCard button:hover{background:#eef3f9!important}#cadVpCard button[aria-pressed=true]{background:#1f6fd6!important;border-color:#1f6fd6!important;color:#fff!important}#cadVpCard header button{width:28px;min-height:26px;padding:0;border:0!important;font-size:18px}
.cad-layout-paperboard.lens,.cad-layout-paperboard.lens *{cursor:zoom-in!important}.cad-layout-paperboard.hand,.cad-layout-paperboard.hand *{cursor:grab!important}`;document.head.append(css);
const I={lens:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6M10 7v6M7 10h6"/>',hand:'<path d="M12 3v18M3 12h18M12 3 9.500 5.500M12 3l2.500 2.500M12 21l-2.500-2.500M12 21l2.500-2.500M3 12l2.500-2.500M3 12l2.500 2.500M21 12l-2.500-2.500M21 12l-2.500 2.500"/>',fit:'<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><rect x="7.500" y="8.500" width="9" height="7"/>',add:'<rect x="3" y="5" width="14" height="12"/><path d="M19 15v6M16 18h6"/>'};
const bar=document.createElement('div');bar.id='cadSheetBar';bar.dataset.noCadTranslate='';bar.setAttribute('translate','no');bar.setAttribute('role','toolbar');ws.append(bar);
function paintBar(){const n=es()?'es':'en';if(bar.dataset.l!==n){bar.dataset.l=n;bar.setAttribute('aria-label',T('Sheet view','Vista de la hoja'));const b=(k,t,h)=>`<button type="button" data-k="${k}" title="${t}" aria-label="${t}">${h}</button>`,s=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  bar.innerHTML=b('lens',T('Magnifier: click to zoom in, drag a window, Alt + click to zoom out','Lupa: clic para acercar, arrastrar una ventana, Alt + clic para alejar'),s('lens'))+b('hand',T('Pan the sheet (or hold the space bar)','Mover la hoja (o mantener la barra espaciadora)'),s('hand'))+b('out',T('Zoom out','Alejar'),'−')+'<output></output>'+b('in',T('Zoom in','Acercar'),'+')+b('fit',T('Whole sheet','Hoja completa'),s('fit'))+'<i></i>'+b('add',T('Draw a viewport on the sheet','Dibujar un viewport en la hoja'),s('add')+'Viewport')}
 bar.querySelector('output').textContent=Math.round(zoom*100)+' %';for(const [k,v] of [['lens',tool==='lens'],['hand',tool==='hand'],['add',VP.creating]])bar.querySelector(`[data-k=${k}]`).setAttribute('aria-pressed',String(v))}
const setTool=t=>{tool=tool===t?'':t;if(tool)VP.create(false);ui()};
bar.onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(k==='lens'||k==='hand')setTool(k);else if(k==='in')setZoom(zoom*1.4);else if(k==='out')setZoom(zoom/1.4);else if(k==='fit')fit();else if(k==='add'){tool='';VP.create(!VP.creating);sel=null;ui();if(VP.creating)CORE.toast(T('Drag a rectangle on the sheet','Arrastrá un rectángulo sobre la hoja'))}};

/* ---------- Escalas ---------- */
const us=()=>!!window.BlacklineUnits?.us,LIST=()=>{const S=window.BlacklineSheets?.SCALES;return us()&&S?S.imperial:(S?.metric||[10,20,25,50,75,100,200,500]).map(n=>[n,'1:'+n])};
const nameOf=v=>v.scale==='fit'?T('Fitted','Ajustada'):(LIST().find(q=>q[0]===+v.scale)?.[1]||'1:'+ +(+v.scale).toFixed(2));
const patch=(id,p)=>VP.save(views().map(v=>v.id===id?{...v,...p}:v));
/* Estilo visual de cada viewport: el de la hoja o uno propio (color, blanco y negro, grises, sólo líneas, tabla CTB). */
const LOOK_IDS=['color','mono','mono-hatch','gray','line','ctb'],LOOKS=()=>[['',T('As the sheet','Como la hoja')],['color',T('Colour','Color')],['mono',T('Black and white','Blanco y negro')],['mono-hatch',T('Black and white, colour fills','Blanco y negro, rellenos en color')],['gray',T('Greyscale','Escala de grises')],['line',T('Lines only, no fills','Sólo líneas, sin rellenos')],['ctb',T('By colour · CTB table','Por color · tabla CTB')]];
/** Encuadra todo el dibujo con la mayor escala normalizada que entra en el viewport. */
function frame(v){const b=CORE.getBounds(),u=CORE.U[CORE.state.unit]||1000,w=Math.max(.001,b.maxX-b.minX)*u,h=Math.max(.001,b.maxY-b.minY)*u,k=LIST().map(q=>q[0]).sort((a,b)=>a-b).find(k=>w/k<=v.w*.97&&h/k<=v.h*.97);return {cx:(b.minX+b.maxX)/2,cy:(b.minY+b.maxY)/2,scale:String(k||Math.ceil(Math.max(w/v.w,h/v.h)/50)*50),us:us()&&!!k}}
function remove(id){VP.save(views().filter(v=>v.id!==id));if(VP.active===id)VP.active=null;sel=null;ui();CORE.toast(T('Viewport removed · Ctrl + Z brings it back','Viewport quitado · Ctrl + Z lo recupera'))}
function duplicate(v){const W=VP.width(),H=VP.height(),free=[[v.x+v.w+6,v.y],[v.x,v.y+v.h+8],[v.x-v.w-6,v.y],[v.x,v.y-v.h-8]].find(([x,y])=>x>=10&&y>=10&&x+v.w<=W-10&&y+v.h<=H-10&&!views().some(o=>x<o.x+o.w&&x+v.w>o.x&&y<o.y+o.h&&y+v.h>o.y))||[v.x+8,v.y+8],n={...v,frozenLayers:[...(v.frozenLayers||[])],id:'vp'+Date.now().toString(36),x:+free[0].toFixed(1),y:+free[1].toFixed(1)};sel=n.id;VP.save([...views(),n])}

/* ---------- Cartel y tiradores ---------- */
const H=[[0,0,'nwse'],[.5,0,'ns'],[1,0,'nesw'],[1,.5,'ew'],[1,1,'nwse'],[.5,1,'ns'],[0,1,'nesw'],[0,.5,'ew']];
function layer(){let L=$('cadVpLayer');if(!L||L.parentElement!==page){L?.remove();L=document.createElement('div');L.id='cadVpLayer';page.append(L)}const k=mm();L.replaceChildren();
 for(const v of views()){const o=document.createElement('div');o.className='o'+(VP.active===v.id?' in':sel===v.id?' on':'');Object.assign(o.style,{left:v.x*k+'px',top:v.y*k+'px',width:v.w*k+'px',height:v.h*k+'px'});L.append(o);
  if(sel===v.id)for(const [a,b,c] of H){const h=document.createElement('div');h.className='h';h.dataset.h=a+','+b;Object.assign(h.style,{left:(v.x+v.w*a)*k+'px',top:(v.y+v.h*b)*k+'px',cursor:c+'-resize'});L.append(h)}}}
function paintCard(){const v=!drag&&!VP.busy&&views().find(q=>q.id===sel);if(!v){card?.remove();card=null;return}
 const key=JSON.stringify(v)+VP.active+es()+us(),n=views().indexOf(v)+1;
 if(!card||card.dataset.k!==key){const keep=card?.contains(document.activeElement)?document.activeElement.dataset.f:'';card?.remove();card=document.createElement('section');card.id='cadVpCard';card.dataset.k=key;card.dataset.noCadTranslate='';card.setAttribute('translate','no');card.setAttribute('aria-label','Viewport '+n);
  const opt=LIST().slice(),cur=v.scale==='fit'?'fit':+v.scale;if(cur!=='fit'&&!opt.some(q=>q[0]===cur))opt.unshift([cur,nameOf(v)]);const q=s=>String(s).replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c])),b=(k,t,p)=>`<button type="button" data-f="${k}"${p===undefined?'':` aria-pressed="${!!p}"`}>${t}</button>`;
  card.innerHTML=`<header><strong>Viewport ${n}</strong>${b('x','×')}</header><label>${T('Scale','Escala')}<select data-f="scale"${v.locked?' disabled':''}>${v.scale==='fit'?`<option value="fit" selected>${T('Fitted to the frame','Ajustada al recuadro')}</option>`:''}${opt.map(([k,t])=>`<option value="${k}"${k===cur?' selected':''}>${q(t)}</option>`).join('')}</select></label>
<label>${T('Other scale, 1:','Otra escala, 1:')}<input type="number" min="0.1" step="any" data-f="other" value="${cur==='fit'?'':cur}"${v.locked?' disabled':''}></label><label>${T('Title','Título')}<input type="text" maxlength="40" data-f="title" value="${q(v.title||'')}" placeholder="${T('Plan, Section A-A…','Planta, Corte A-A…')}"></label>
<label>${T('Visual style','Estilo visual')}<select data-f="look">${LOOKS().map(([k,t])=>`<option value="${k}"${k===(v.look||'')?' selected':''}>${t}</option>`).join('')}</select></label>
${b('pan',T('Pan the drawing','Encuadrar el dibujo'),VP.active===v.id)}<div class="r">${b('frame',T('Show all','Ver todo'))}${b('dup',T('Duplicate','Duplicar'))}${b('det',T('Details','Detalles'))}${b('border',T('Border','Borde'),v.frame!==false)}${b('label',T('Label','Rótulo'),v.label!==false)}${b('lock',T('Lock','Fijar'),v.locked)}${b('del',T('Remove','Quitar'))}</div>`;
  card.querySelector('[data-f=x]').setAttribute('aria-label',T('Close','Cerrar'));card.querySelector('[data-f=lock]').title=T('Keeps scale and framing from changing','Evita cambiar la escala y el encuadre');
  card.onclick=e=>{const f=e.target.closest('button')?.dataset.f,v=views().find(q=>q.id===sel);if(!f||!v)return;if(f==='x'){sel=null;VP.active=null;ui()}else if(f==='pan'){if(v.locked)return CORE.toast(T('This viewport is locked','Este viewport está fijado'));VP.active=VP.active===v.id?null:v.id;ui()}else if(f==='frame'){if(!v.locked)patch(v.id,frame(v))}else if(f==='dup')duplicate(v);else if(f==='det'){/* Detalles constructivos: la franja con la biblioteca; el detalle entra en el modelo a tamaño real y se encuadra en este viewport a 1:10 o 1:20. */const R=window.BlacklineRoomsBar;if(R){R.open('detail');CORE.toast(T('Choose a construction detail: it goes into the model at real size. Frame it in this viewport at 1:10 or 1:20.','Elegí un detalle constructivo: entra en el modelo a tamaño real. Encuadralo en este viewport a 1:10 o 1:20.'))}}else if(f==='border')patch(v.id,{frame:v.frame===false});else if(f==='label')patch(v.id,{label:v.label===false});else if(f==='lock'){VP.active=null;patch(v.id,{locked:!v.locked})}else if(f==='del')remove(v.id)};
  card.onchange=e=>{const f=e.target.dataset.f,v=views().find(q=>q.id===sel);if(!v)return;if(f==='title')return patch(v.id,{title:e.target.value.slice(0,40)});if(f==='look'){const{look,...rest}=v;return VP.save(views().map(q=>q.id===v.id?(LOOK_IDS.includes(e.target.value)?{...rest,look:e.target.value}:rest):q))}const n=Number(e.target.value);if(!(n>0))return;const r=VP.resolve(v);patch(v.id,{cx:r.cx,cy:r.cy,scale:String(n),us:us()&&LIST().some(q=>q[0]===n)})};
  for(const t of ['pointerdown','keydown','wheel'])card.addEventListener(t,e=>e.stopPropagation());ws.append(card);if(keep)card.querySelector(`[data-f="${keep}"]`)?.focus({preventScroll:true})}
 const W=ws.getBoundingClientRect(),B=board.getBoundingClientRect(),r=page.getBoundingClientRect(),k=mm(),L=r.left+v.x*k,R=L+v.w*k,t=r.top+v.y*k,w=card.offsetWidth,h=card.offsetHeight,x=R+12+w<=B.right?R+12:L-12-w>=B.left?L-12-w:Math.min(R-w-10,B.right-w-16);
 card.style.left=Math.max(B.left+4,x)-W.left+'px';card.style.top=Math.max(B.top+4,Math.min(B.bottom-h-6,t))-W.top+'px'}
function ui(){document.body.classList.toggle('cad-in-layout',on());if(!on()){card?.remove();card=null;return}if(sel&&!views().some(v=>v.id===sel))sel=null;board.classList.toggle('lens',tool==='lens');board.classList.toggle('hand',tool==='hand'||space);paintBar();layer();paintCard()}

/* ---------- Mouse, lápiz y teclado: se atiende antes que el resto ---------- */
const stop=e=>{e.preventDefault();e.stopImmediatePropagation()},typing=e=>/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable;
addEventListener('pointerdown',e=>{if(!on()||!board.contains(e.target))return;const q=at(e),h=e.target.dataset?.h;
 if(e.button===1||tool==='hand'||space){stop(e);drag={m:'hand',x:e.clientX,y:e.clientY,l:board.scrollLeft,t:board.scrollTop};return}
 if(e.button)return;if(tool==='lens'){stop(e);drag={m:'lens',q,x:e.clientX,y:e.clientY,alt:e.altKey};return}
 if(VP.creating)return;
 if(h&&sel){stop(e);const v=views().find(v=>v.id===sel);drag={m:'size',q,h:h.split(',').map(Number),v:{...v},f:VP.resolve(v)};paintCard();return}
 const v=page.contains(e.target)?hit(q):null;if(v){if(sel!==v.id){sel=v.id;if(VP.active&&VP.active!==v.id)VP.active=null}drag={m:'pass',x:e.clientX,y:e.clientY};setTimeout(ui)}
 else{sel=null;if(VP.active)VP.active=null;drag={m:'hand',soft:true,x:e.clientX,y:e.clientY,l:board.scrollLeft,t:board.scrollTop};setTimeout(ui)}},true);
addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(drag.m==='hand'){if(drag.soft&&!drag.on&&Math.hypot(dx,dy)<4)return;drag.on=true;stop(e);board.scrollLeft=drag.l-dx;board.scrollTop=drag.t-dy;paintCard()}
 else if(drag.m==='lens'){stop(e);let r=$('cadLens');if(!r){r=document.createElement('div');r.id='cadLens';page.append(r)}const q=at(e),k=mm();drag.b=q;Object.assign(r.style,{left:Math.min(q.x,drag.q.x)*k+'px',top:Math.min(q.y,drag.q.y)*k+'px',width:Math.abs(q.x-drag.q.x)*k+'px',height:Math.abs(q.y-drag.q.y)*k+'px'})}
 else if(drag.m==='size'){stop(e);const q=at(e),{v,h,f}=drag,x=q.x-drag.q.x,y=q.y-drag.q.y,r={x:v.x,y:v.y,w:v.w,h:v.h};if(h[0]===0){r.x=Math.min(v.x+x,v.x+v.w-10);r.w=v.x+v.w-r.x}else if(h[0]===1)r.w=Math.max(10,v.w+x);if(h[1]===0){r.y=Math.min(v.y+y,v.y+v.h-10);r.h=v.y+v.h-r.y}else if(h[1]===1)r.h=Math.max(10,v.h+y);for(const n in r)r[n]=+r[n].toFixed(1);
  // El dibujo queda quieto en el papel: se corre el centro, no la escala.
  drag.r=v.scale==='fit'?r:{...r,cx:f.cx+(r.x+r.w/2-v.x-v.w/2)/f.factor,cy:f.cy-(r.y+r.h/2-v.y-v.h/2)/f.factor};const L=$('cadVpLayer')?.querySelector('.on,.in'),k=mm();if(L)Object.assign(L.style,{left:r.x*k+'px',top:r.y*k+'px',width:r.w*k+'px',height:r.h*k+'px'})}},true);
addEventListener('pointerup',e=>{const d=drag;if(!d)return;drag=null;
 if(d.m==='hand'){if(d.on||!d.soft)stop(e)}
 else if(d.m==='lens'){stop(e);$('cadLens')?.remove();const q=at(e),w=Math.abs(q.x-d.q.x),h=Math.abs(q.y-d.q.y);if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>8)zoomTo(Math.min(q.x,d.q.x),Math.min(q.y,d.q.y),Math.max(w,2),Math.max(h,2));else setZoom(d.alt?zoom/1.6:zoom*1.6,e.clientX,e.clientY)}
 else if(d.m==='size'){stop(e);if(d.r)patch(d.v.id,d.r)}setTimeout(ui)},true);
addEventListener('pointercancel',()=>{drag=null;$('cadLens')?.remove();setTimeout(ui)},true);
addEventListener('wheel',e=>{if(!on()||!board.contains(e.target))return;const v=VP.active&&page.contains(e.target)&&hit(at(e));if(v&&v.id===VP.active&&!v.locked)return;stop(e);setZoom(zoom*Math.exp(-Math.max(-120,Math.min(120,e.deltaMode?e.deltaY*30:e.deltaY))*(e.ctrlKey?.01:.0022)),e.clientX,e.clientY)},{capture:true,passive:false});
board.addEventListener('scroll',paintCard,{passive:true});
addEventListener('keydown',e=>{if(!on()||typing(e)||document.querySelector('dialog[open],.modal-backdrop.show'))return;const k=e.key;
 if(k===' '){stop(e);if(!space){space=true;ui()}}else if((k==='Delete'||k==='Backspace')&&sel){stop(e);remove(sel)}
 else if(k==='Escape'&&(tool||VP.creating||VP.active||sel)){stop(e);if(tool)tool='';else if(VP.creating)VP.create(false);else if(VP.active)VP.active=null;else sel=null;ui()}
 else if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='z'&&!e.shiftKey&&past.length){stop(e);const p=past.pop();last=p;VP.save(JSON.parse(p))}},true);
addEventListener('keyup',e=>{if(e.key===' '&&space){space=false;ui()}},true);
const note=()=>{const n=JSON.stringify(views());if(n!==last){if(past.at(-1)!==last)past.push(last);past.splice(0,Math.max(0,past.length-40));last=n}},fresh=()=>{past=[];last=JSON.stringify(views())};
addEventListener('cad2d-viewports',e=>{note();if(e.detail?.added)sel=e.detail.added;ui()});
addEventListener('cad2d-sheet-drawn',()=>{size();ui()});
addEventListener('cad2d-layout-changed',()=>{sel=null;zoom=1;fresh();setTimeout(()=>{size();ui()})});
new MutationObserver(()=>{if(on()&&!last)fresh();ui()}).observe(ws,{attributes:true,attributeFilter:['hidden']});
addEventListener('cad2d-language-changed',ui);addEventListener('storage',ui);
window.CAD2D_SHEET=Object.freeze({get visible(){return on()},get zoom(){return zoom},setZoom,fit,zoomTo,frame,get selected(){return sel},select:id=>{sel=id;ui()}});ui();
})();
