/* The menu is an editor-only sibling of the SVG, never part of printed artwork. */
export function mountViewportContext({dialog,view,t,el,target,select,selected,hasCopy,canRemove,isLocked,toggleLock,isFrozen=()=>false,toggleFreeze=()=>{},copy,paste,duplicate,remove,more=()=>[]}){
 const menu=el('div',{className:'vpContextMenu',hidden:true,role:'menu'});menu.dataset.viewportContext='';menu.tabIndex=-1;menu.setAttribute('aria-label',t('Viewport actions','Acciones de viewport'));dialog.append(menu);
 let owner=null,returnFocus=null;const top=el('div',{className:'vpContextMore'});menu.append(top);
 /* Detalle, texto y escala de lo que se tocó. */
 const act=(q,role='menuitem')=>{const b=el('button',{type:'button',role},el('span',{textContent:q.label}));if(q.on!==undefined){b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(!!q.on))}if(q.colour){/* Muestra de color: el nombre queda para quien no ve el color. */b.className='vpSwatch';b.title=q.label;b.setAttribute('aria-label',q.label);b.replaceChildren();b.style.background=q.colour}b.onclick=()=>{close(false);q.run()};return b};
 const fill=()=>{top.replaceChildren(...more(owner).map(q=>{if(q.chips){const g=el('div',{className:'vpContextChips',role:'group'},el('span',{textContent:q.label}));g.setAttribute('aria-label',q.label);g.append(...q.chips.map(c=>act(c)));return g}if(q.list){const l=el('div',{className:'vpContextList',role:'group',hidden:true}),b=el('button',{type:'button',role:'menuitem'},el('span',{textContent:q.label}),el('kbd',{textContent:'▸'}));l.append(...q.list.map(c=>act(c)));b.dataset.viewportContextDetail='';b.setAttribute('aria-expanded','false');b.onclick=()=>{const open_=l.hidden;for(const o of top.querySelectorAll('.vpContextList'))if(o!==l&&!o.hidden){o.hidden=true;const c=o.previousElementSibling;c.setAttribute('aria-expanded','false');c.lastChild.textContent='▸'}l.hidden=!open_;b.setAttribute('aria-expanded',String(!l.hidden));b.lastChild.textContent=l.hidden?'▸':'▾';place()};const g=el('div');g.append(b,l);return g}return act(q)}));top.hidden=!top.childElementCount};
 let spot=[8,8];const place=()=>{const r=menu.getBoundingClientRect();menu.style.left=Math.max(4,Math.min(spot[0],innerWidth-r.width-4))+'px';menu.style.top=Math.max(4,Math.min(spot[1],innerHeight-r.height-4))+'px'};
 const buttons=[['copy',t('Copy','Copiar'),t('Ctrl/Cmd+C','Ctrl/Cmd+C'),()=>copy(owner)],['paste',t('Paste','Pegar'),t('Ctrl/Cmd+V','Ctrl/Cmd+V'),()=>paste()],['duplicate',t('Duplicate viewport','Duplicar viewport'),'',()=>duplicate(owner)],['erase',t('Erase viewport','Borrar viewport'),t('Del','Supr'),()=>remove(owner)],['lock',t('Lock viewport','Bloquear viewport'),'',()=>toggleLock(owner)],['freeze',t('Freeze viewport','Congelar viewport'),'',()=>toggleFreeze(owner)]].map(([id,label,key,action])=>{
  const b=el('button',{type:'button',role:'menuitem'},el('span',{textContent:label}),el('kbd',{textContent:key}));b.dataset.viewportContextAction=id;b.onclick=()=>{if(b.disabled)return;close(false);action()};menu.append(b);return b
 });
 function close(restore=false){if(menu.hidden)return;menu.hidden=true;delete menu.dataset.owner;if(restore&&returnFocus?.isConnected)returnFocus.focus({preventScroll:true})}
 const items=()=>[...menu.querySelectorAll('button')].filter(b=>!b.disabled&&b.offsetParent!==null);
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return}if(!['ArrowDown','ArrowUp','Home','End','Tab'].includes(e.key))return;const L=items();if(!L.length)return;const i=L.indexOf(document.activeElement);e.preventDefault();e.stopPropagation();const n=e.key==='Home'?0:e.key==='End'?L.length-1:(i+(e.key==='ArrowUp'||e.key==='Tab'&&e.shiftKey?-1:1)+L.length)%L.length;L[n].focus({preventScroll:true})});
 function open(e){
  if(!dialog.open||!e.target.closest?.('svg')||e.target.closest?.('.vpCard,.blZoom,input,textarea,select,button,[contenteditable],[data-cutline],[data-path-handle]'))return;
  const q=target(e.target);e.preventDefault();e.stopPropagation();select(q);owner=q;returnFocus=q?view.querySelector('[data-vp="'+q+'"]'):view.querySelector('svg');buttons[0].disabled=!owner;buttons[1].disabled=!hasCopy();buttons[2].disabled=!owner;buttons[3].disabled=!owner||!canRemove(owner);buttons[4].disabled=!owner;buttons[4].querySelector("span").textContent=owner&&isLocked(owner)?t("Unlock viewport","Desbloquear viewport"):t("Lock viewport","Bloquear viewport");buttons[5].disabled=!owner;buttons[5].querySelector("span").textContent=owner&&isFrozen(owner)?t("Thaw viewport","Descongelar viewport"):t("Freeze viewport","Congelar viewport");
  menu.dataset.owner=owner||'';fill();menu.hidden=false;const d=dialog.getBoundingClientRect(),a=returnFocus?.getBoundingClientRect();const x=e.clientX||a?.left||d.left+8,y=e.clientY||a?.top||d.top+8;
  spot=[x,y];place();(items()[0]||menu).focus({preventScroll:true})
 }
 view.addEventListener('contextmenu',open);
 const outside=e=>{if(!menu.contains(e.target))close(false)};
 document.addEventListener('pointerdown',outside,true);
 dialog.addEventListener('close',()=>{close(false);document.removeEventListener('pointerdown',outside,true);view.removeEventListener('contextmenu',open)},{once:true});
 dialog.addEventListener('cancel',e=>{if(!menu.hidden){e.preventDefault();e.stopImmediatePropagation();close(true)}},true);
 return {close};
}
