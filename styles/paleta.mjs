/* Blackline Styles · paleta de muebles (26 dic 2026). Flota sobre la lámina, se mueve tomándola del título y cambia de tamaño
   desde la esquina. Se elige un mueble de la casa (en la lista o tocándolo en la vista) y un clic en un modelo lo cambia en la vista. */
const el=(n,o={},...k)=>{const e=document.createElement(n);for(const [a,v] of Object.entries(o))a.startsWith('aria-')||a==='role'?e.setAttribute(a,v):e[a]=v;e.append(...k);return e};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),plain=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/**
 * L(en,es) traduce; store guarda lugar y tamaño; lib() trae el catálogo {rows, by, sprite}; swaps(o) da los modelos de cada mueble.
 * onPick(thing, kit|null) cambia el mueble; onSelect(index) marca el elegido en la vista; onFurnish() amuebla una casa vacía.
 */
export function palette({L,store,lib,more,swaps,onPick,onSelect,onFurnish,defaultLabel}){
 let list=[],sel=0,all=false,size=clamp(+store.get('pal3s')||96,60,170),busy=false,C=null,X=null,ask='';
 const close=el('button',{type:'button',className:'pal-x','aria-label':L('Close the furniture palette','Cerrar la paleta de muebles'),textContent:'×'});
 const title=el('b',{textContent:L('Furniture','Muebles')}),count=el('span',{className:'pal-n'});
 const head=el('div',{className:'pal-h',title:L('Drag to move it','Arrastrala para moverla')},title,count,close);
 const which=el('select',{'aria-label':L('Piece to change','Mueble a cambiar')}),prev=el('button',{type:'button',className:'pal-s','aria-label':L('Previous piece','Mueble anterior'),textContent:'‹'}),next=el('button',{type:'button',className:'pal-s','aria-label':L('Next piece','Mueble siguiente'),textContent:'›'});
 const turn=el('button',{type:'button',className:'pal-s','aria-label':L('Turn the model 90°','Girar el modelo 90°'),title:L('Turn the model 90°','Girar el modelo 90°'),textContent:'⟳'});
 const row=el('div',{className:'pal-w'},prev,which,next,turn);
 const wide=el('input',{type:'checkbox'}),wideL=el('label',{className:'ck'},wide,L('The whole library','Todo el surtido de la biblioteca'));
 const find=el('input',{type:'search',className:'pal-q',placeholder:L('Search the library: chair, lamp, piano…','Buscar en la biblioteca: silla, lámpara, piano…'),'aria-label':L('Search the library','Buscar en la biblioteca')});
 const zoom=el('input',{type:'range',min:60,max:170,step:2,value:size,'aria-label':L('Size of the samples','Tamaño de las muestras')}),zoomL=el('label',{className:'pal-z'},el('span',{textContent:L('Samples','Muestras')}),zoom);
 const grid=el('div',{className:'pal-g',role:'list'}),note=el('p',{className:'pal-m','aria-live':'polite'});
 const body=el('div',{className:'pal-b'},row,find,el('div',{className:'pal-o'},wideL,zoomL),grid,note);
 const box=el('section',{className:'pal',hidden:true,role:'dialog','aria-label':L('Furniture palette','Paleta de muebles')},head,body);
 document.body.append(box);
 /* Lugar y tamaño: los últimos que se usaron, siempre dentro de la ventana. */
 const fit=()=>{const r=box.getBoundingClientRect(),x=clamp(r.left,4,Math.max(4,innerWidth-80)),y=clamp(r.top,4,Math.max(4,innerHeight-48));box.style.left=x+'px';box.style.top=y+'px'};
 const place=()=>{let p=null;try{p=JSON.parse(store.get('pal3p')||'null')}catch{}const w=clamp(p?.w||380,260,Math.min(900,innerWidth-8)),h=clamp(p?.h||Math.min(560,innerHeight-120),220,innerHeight-8);Object.assign(box.style,{width:w+'px',height:h+'px',left:(p?.x??innerWidth-w-24)+'px',top:(p?.y??Math.max(70,innerHeight-h-24))+'px'});fit()};
 const save=()=>{const r=box.getBoundingClientRect();store.set('pal3p',JSON.stringify({x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}))};
 let drag=null;head.addEventListener('pointerdown',e=>{if(e.target.closest('button')||e.button)return;const r=box.getBoundingClientRect();drag={dx:e.clientX-r.left,dy:e.clientY-r.top};head.setPointerCapture(e.pointerId);e.preventDefault()});
 head.addEventListener('pointermove',e=>{if(!drag)return;box.style.left=clamp(e.clientX-drag.dx,4-box.offsetWidth+80,innerWidth-80)+'px';box.style.top=clamp(e.clientY-drag.dy,4,innerHeight-40)+'px'});
 head.addEventListener('pointerup',()=>{if(drag){drag=null;save()}});
 /* Con el teclado: el título también la mueve, con las flechas. */
 head.tabIndex=0;head.addEventListener('keydown',e=>{const d={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];if(!d)return;e.preventDefault();const r=box.getBoundingClientRect();box.style.left=r.left+d[0]+'px';box.style.top=r.top+d[1]+'px';fit();save()});
 new ResizeObserver(()=>{if(!box.hidden)save()}).observe(box);addEventListener('resize',()=>{if(!box.hidden)fit()});
 box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();hide()}});
 close.onclick=()=>hide();
 zoom.oninput=()=>{size=+zoom.value;box.style.setProperty('--tile',size+'px');store.set('pal3s',String(size))};box.style.setProperty('--tile',size+'px');
 wide.onchange=()=>{all=wide.checked;if(all)extra();tiles()};let wait=0;find.oninput=()=>{clearTimeout(wait);wait=setTimeout(()=>{ask=plain(find.value.trim());if(ask)extra();tiles()},160)};
 turn.onclick=()=>{const t=list[sel];if(t?.kit)pick(t.kit,((t.kt||0)+1)%4)};
 /* Los modelos detallados se piden recién cuando se quiere ver todo o se busca. */
 function extra(){if(X||!more)return;X='wait';more().then(d=>{X=d;tiles()}).catch(()=>{X=null})}
 which.onchange=()=>choose(+which.value);prev.onclick=()=>choose((sel-1+list.length)%list.length);next.onclick=()=>choose((sel+1)%list.length);
 function choose(i,quiet){sel=clamp(i,0,Math.max(0,list.length-1));which.value=String(sel);tiles();if(!quiet)onSelect(sel)}
 const hit=(i,txt)=>!ask||ask.split(/\s+/).every(w=>txt.includes(w));
 const sizeOf=i=>[i.w,i.d].map(v=>(Math.round(v*100)/100).toString().replace('.',L('.',','))).join(' × ')+' m';
 function tile(id,far){const t=list[sel],on=(t?.kit||null)===id;
  if(!id){const b=el('button',{type:'button',className:'pal-t pal-0','aria-pressed':String(on),role:'listitem'},el('i',{textContent:L('Plan','Planta')}),el('span',{textContent:defaultLabel?.()||L('As in the plan','Como en la planta')}));b.onclick=()=>pick(null);return b}
  if(far){const i=far,b=el('button',{type:'button',className:'pal-t','aria-pressed':String(on),role:'listitem',title:i.name},el('i'),el('span',{textContent:i.name}),el('small',{textContent:i.w&&i.d?sizeOf(i):''})),p=b.firstChild;p.style.backgroundImage=`url(${X.thumb(i.id)})`;p.style.backgroundSize='cover';p.style.backgroundPosition='center';b.onclick=()=>pick(id);return b}
  const i=C.by.get(id),n=i.s,R=C.rows[i.cat]||1,b=el('button',{type:'button',className:'pal-t','aria-pressed':String(on),role:'listitem',title:L(i.en,i.es)},el('i'),el('span',{textContent:L(i.en,i.es)}),el('small',{textContent:sizeOf(i)})),p=b.firstChild;
  p.style.backgroundImage=`url(${C.sprite(i.cat)})`;p.style.backgroundPosition=(n%6)*20+'% '+(R>1?Math.floor(n/6)/(R-1)*100:0)+'%';p.style.backgroundSize='600% '+R*100+'%';b.onclick=()=>pick(id);return b}
 const sect=t=>el('h3',{className:'pal-c',textContent:t});
 function tiles(){if(!list.length){grid.replaceChildren(el('p',{textContent:L('This plan has no furniture yet.','Esta planta todavía no tiene muebles.')}),el('button',{type:'button',className:'pal-f',textContent:L('Furnish the rooms','Amueblar los ambientes'),onclick:furnish}));row.hidden=true;return}
  row.hidden=false;if(!C){grid.replaceChildren(el('p',{textContent:L('Bringing the library…','Trayendo la biblioteca…')}));return}
  const t=list[sel],own=(swaps(t.o)||[]).filter(id=>C.by.has(id)),out=[];
  if(!ask)out.push(tile(null),...own.map(id=>tile(id)));
  if(all||ask){const text=i=>plain(i.en+' '+i.es+' '+(C.cats.find(c=>c[0]===i.cat)||[]).join(' '));
   for(const [k,en,es] of C.cats){const l=[...C.by.values()].filter(i=>i.cat===k&&(ask||!own.includes(i.id))&&hit(i,text(i)));if(l.length)out.push(sect(L(en,es)),...l.map(i=>tile(i.id)))}
   if(X&&X!=='wait'){const l=X.items.filter(i=>hit(i,i.text));if(l.length)out.push(sect(L('Detailed models, downloaded one by one (CC0, Poly Haven)','Modelos detallados, se bajan de a uno (CC0, Poly Haven)')),...l.slice(0,ask?120:400).map(i=>tile('ph:'+i.id,i)))}
   else if(X==='wait')out.push(el('p',{className:'pal-m',textContent:L('Bringing the detailed models…','Trayendo los modelos detallados…')}))}
  if(ask&&!out.length)out.push(el('p',{textContent:L('Nothing with that name. Try another word.','No hay nada con ese nombre. Probá otra palabra.')}));
  grid.replaceChildren(...out);turn.disabled=!t.kit}
 async function pick(id,kt=0){const t=list[sel];if(!t||busy)return;if((t.kit||null)===id&&(t.kt||0)===kt)return;busy=true;box.setAttribute('aria-busy','true');const i=id&&(C.by.get(id)||X?.items?.find(q=>'ph:'+q.id===id));note.textContent=id?.startsWith('ph:')?L('Downloading the model and changing it in the view…','Bajando el modelo y cambiándolo en la vista…'):L('Changing it in the view…','Cambiándolo en la vista…');
  try{await onPick(t,id,kt);note.textContent=i?`${t.name}: ${i.cat&&C.by.has(id)?L(i.en,i.es):i.name}${kt?L(', turned',', girado'):''}.`:L(`${t.name}: as in the plan.`,`${t.name}: como en la planta.`)}catch(e){console.warn('MUEBLE',e);note.textContent=L('That piece could not be changed. Try another model.','No se pudo cambiar ese mueble. Probá otro modelo.')}
  finally{busy=false;box.removeAttribute('aria-busy')}}
 async function furnish(){if(busy)return;busy=true;note.textContent=L('Furnishing the empty rooms…','Amueblando los ambientes vacíos…');try{await onFurnish();note.textContent=list.length?L(`${list.length} pieces placed. Choose one to change it.`,`${list.length} muebles colocados. Elegí uno para cambiarlo.`):L('I found no closed rooms to furnish.','No encontré ambientes cerrados para amueblar.')}catch(e){console.warn('AMUEBLAR',e);note.textContent=L('The rooms could not be furnished.','No se pudieron amueblar los ambientes.')}finally{busy=false}}
 /** La lista de muebles de la casa, ya con nombre y ambiente. keep: el que estaba elegido sigue elegido. */
 function set(l,{keep=true}={}){const was=list[sel]?.i;list=l||[];count.textContent=list.length?'· '+list.length:'';which.replaceChildren(...list.map((t,i)=>new Option(t.room?t.name+' · '+t.room:t.name,String(i))));const at=keep?list.findIndex(t=>t.i===was):-1;choose(at>=0?at:0,true)}
 function show(){if(box.hidden){box.hidden=false;place()}lib().then(c=>{C=c;tiles()}).catch(()=>{grid.replaceChildren(el('p',{textContent:L('The furniture library did not download. Check your connection and try again.','La biblioteca de muebles no se bajó. Revisá tu conexión y probá de nuevo.')}))});tiles();onSelect(sel);(list.length?which:grid.querySelector('button')||close).focus()}
 function hide(){if(box.hidden)return;box.hidden=true;onSelect(-1)}
 return {set,show,hide,choose:i=>{choose(i);if(box.hidden)show()},get open(){return !box.hidden},get sel(){return box.hidden?-1:sel},get list(){return list}}}
