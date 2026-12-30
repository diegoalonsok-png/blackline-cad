/* Screen-only sheet navigation. The drawing, its crop and its print scale
   belong to viewports() in sheets.mjs. Never serialize this UI into SVG. */
export function mountViewportEditor({dialog, form, t, el, select, refresh}) {
 const {view,zoom}=form, header=dialog.querySelector('.hd');
 const button=(title,text,fn)=>el('button',{type:'button',title,ariaLabel:title,textContent:text,onclick:fn});
 const toggle=el('button',{type:'button',className:'vpExpand'});
 const tools=el('div',{className:'vpTools',role:'group',ariaLabel:t('Edit viewports','Editar viewports')});
 const picker=el('select',{ariaLabel:t('Viewport on this sheet','Viewport de esta lámina')});
 const prev=button(t('Previous viewport','Viewport anterior'),'‹',()=>step(-1));
 const next=button(t('Next viewport','Viewport siguiente'),'›',()=>step(1));
 const focus=button(t('Zoom to selected viewport','Acercar al viewport seleccionado'),t('Focus','Enfocar'),()=>go(picker.value));
 const dock=el('div',{className:'vpDock',role:'region',ariaLabel:t('Viewport properties','Propiedades del viewport')});
 const hint=el('p',{textContent:t('Select a viewport on the sheet or from the list above. Drag its frame to move it or its handles to crop it.','Elegí un viewport en la lámina o en la lista de arriba. Arrastrá el marco para moverlo y los tiradores para recortarlo.')});
 const empty=t('Choose a viewport','Elegir viewport');
 let active=false,ids=[],signature='',shown=null,mode=false,card=null;
 tools.append(prev,picker,next,focus);
 header.querySelector('.x').before(tools,toggle);
 view.after(dock);
 picker.onchange=()=>go(picker.value);
 toggle.onclick=()=>expand(!active);
 dialog.addEventListener('cancel',e=>{if(active){e.preventDefault();expand(false);toggle.focus()}});
 function labels(){
  const name=active?t('Restore','Restaurar'):t('Expand viewports','Ampliar viewports');
  toggle.textContent=name;
  toggle.title=active?t('Restore sheet and printing controls (Esc)','Volver a la lámina y a la impresión (Esc)'):name;
  toggle.setAttribute('aria-expanded',String(active));
  tools.hidden=dock.hidden=!active;
 }
 function expand(value){
  if(active===value)return;
  active=value;dialog.classList.toggle('vpExpanded',active);labels();
  // Start with the whole sheet even if the original preview was very zoomed in.
  zoom.set(1);refresh();
 }
 function go(id){
  if(!id||!ids.includes(id))return;
  if(!active)expand(true);
  const rect=select(id);
  if(rect)zoom.fitBox(rect);
 }
 function step(offset){
  const i=ids.indexOf(picker.value);
  go(ids[i<0?(offset>0?0:ids.length-1):(i+offset+ids.length)%ids.length])
 }
 function sync(list,selected,label,pan){
  ids=list.map(q=>q.id);
  if(!active){dock.replaceChildren();shown=card=null;return false}
  const rows=list.map(q=>[q.id,label(q)]),key=JSON.stringify(rows);
  if(key!==signature){
   const first=new Option(empty,'');first.disabled=true;
   picker.replaceChildren(first,...rows.map(([id,name],i)=>new Option((i+1)+' · '+name,id)));signature=key;
  }
  picker.value=selected?.id||'';
  picker.disabled=prev.disabled=next.disabled=!ids.length;
  focus.disabled=!selected;
  if(!selected){dock.replaceChildren(hint);card=shown=null;return false}
  // Zoom and resize only change the overlay. Keep focus, typed values and scroll.
  if(shown===selected&&pan===mode&&card?.isConnected)return true;
  if(shown?.id!==selected.id)card=null;
  shown=selected;mode=pan;return false
 }
 function display(node){
  const scroll=card?.scrollTop||0;dock.replaceChildren(node);card=node;node.scrollTop=scroll
 }
 // At 100% the common zoom controller has no work on resize. Recalculate
 // the mm-to-pixel ratio for the handles after rotating or resizing the window.
 if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(()=>{if(dialog.open&&zoom.zoom===1)refresh()});
  observer.observe(view);dialog.addEventListener('close',()=>observer.disconnect(),{once:true})
 }
 labels();
 return {get active(){return active},go,sync,display,fitSheet(){zoom.set(1);refresh()}};
}

/** Explicit paper dimensions are independent of the scale of the view. */
export function frameInputs({el,t,box,canCrop,paper,apply}){
 const items=[['x','X'],['y','Y']];
 if(canCrop)items.push(['w',t('Width','Ancho')],['h',t('Height','Alto')]);
 const fields=el('fieldset',{className:'vpFrame'},el('legend',{textContent:t('Frame on paper (mm)','Marco en papel (mm)')}));
 const inputs=items.map(([k,name])=>{
  const i=el('input',{type:'number',required:true,step:'any',value:String(+box[k].toFixed(2))});
  i.dataset.vpDimension=k;
  if(k==='w'||k==='h'){i.min=k==='w'?15:12;i.max=k==='w'?paper.w:paper.h}
  else{i.min=-(k==='x'?box.w:box.h);i.max=k==='x'?paper.w:paper.h}
  fields.append(el('label',{},name,i));return i
 });
 function commit(){
  if(inputs.some(i=>!i.reportValidity()))return;
  const next={...box};
  inputs.forEach((i,j)=>{if(i.value!==i.defaultValue)next[items[j][0]]=i.valueAsNumber});
  apply(next)
 }
 for(const i of inputs){
  i.defaultValue=i.value;
  i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();commit()}}
 }
 fields.append(el('button',{type:'button',textContent:t('Apply frame','Aplicar marco'),onclick:commit}));
 return fields
}
