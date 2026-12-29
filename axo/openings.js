import {assignFamilyType} from './family-types.mjs';
import {isOpening,preservesOpeningHosts} from './opening-host.mjs';
/* Blackline Axo · menú del botón derecho sobre una puerta o ventana (24 dic 2026): cada estilo se muestra con las medidas del vano elegido. */
import {MATS,openingLayer,layerOf} from './colors.mjs';
import {solids,faces} from './model.mjs';import {pick} from './pick.mjs';import {LOOKS} from './looks.js?v=3';import {stylesOf,styleOf} from './leaves.mjs';
const NS='http://www.w3.org/2000/svg',el=(n,o={},...k)=>{const e=Object.assign(document.createElement(n),o);e.append(...k);return e};
/** Vano que hay en un punto del modelo, con el muro que lo aloja. */
export function openingAt(parts,q,top=false){let best=null;for(const w of parts){if(w.t!=='wall')continue;const a=((w.rot||0)+(w.along==='y'?90:0))*Math.PI/180,dx=q[0]-w.x,dy=q[1]-w.y,u=dx*Math.cos(a)+dy*Math.sin(a),v=Math.abs(-dx*Math.sin(a)+dy*Math.cos(a)),z=q[2]-w.z;if(v>w.th/2+.12)continue;for(const o of w.openings)if(!o.void&&Math.abs(u-o.at)<=o.w/2+.02&&(z>=o.sill-.02&&z<=o.sill+o.h+.02||top&&z>=-.02&&z<=w.h+.02)&&(!best||v<best.v))best={w,o,v}}return best}
/** Lista de piezas con el estilo cambiado: en ese vano o en todos los del mismo tipo. */
export function restyle(extra,hit,st,all){const door=!!hit.o.door,same=e=>door?e.o==='door':e.o==='window'||e.o==='glassdoor',own=hit.o.own||0,host=hit.w.own||0;let at=-1;
 if(!own&&host){const op=extra[host-1]?.op||[];op.forEach((o,i)=>{if(!!o.door===door&&!o.void&&(at<0||Math.abs(o.at-hit.o.at)<Math.abs(op[at].at-hit.o.at)))at=i})}
 return extra.map((e,i)=>same(e)&&(all||i===own-1)?{...e,leaves:undefined,p:{...e.p,st}}:e.o==='wall'&&e.op&&(all||i===host-1&&at>=0)?{...e,op:e.op.map((o,j)=>!o.void&&!!o.door===door&&(all||j===at)?{...o,leaves:undefined,st}:o)}:e)}
/** Alzado de una carpintería, dibujado con las mismas piezas que el modelo. */
export function elevation(o,st,ink){const inks=LOOKS[ink]?.inks||LOOKS.plugin.inks,w=o.w,h=o.h,s=document.createElementNS(NS,'svg'),m=Math.max(w,h)*.06,wide=st==='shutters'?w/2:0;s.setAttribute('viewBox',[-w/2-wide-m,-h-m,w+wide*2+m*2,h+m*2].join(' '));s.setAttribute('aria-hidden','true');
 const L=[];for(const p of solids([{t:'wall',x:0,y:0,z:0,len:w,th:.2,h,along:'x',c:4,openings:[{at:0,w,h,sill:0,door:o.door,c:o.c,own:1,st}]}]))faces(p,(v,n)=>{if(n[1]<-.5)L.push([Math.min(...v.map(q=>q[1])),p.c,v,p.t==='mesh',MATS[p.m]?.[3]])});
 for(const [,c,v,flat,finish] of L.sort((a,b)=>b[0]-a[0])){const g=document.createElementNS(NS,'polygon');g.setAttribute('points',v.map(q=>q[0].toFixed(3)+','+(-q[2]).toFixed(3)).join(' '));g.setAttribute('fill',finish||inks[c]||inks[0]);if(flat)g.style.stroke=finish||inks[c]||inks[0];s.append(g)}return s}
export function openingMenu({A,ed,C}){
 const {stage,t,num,say}=A,box=el('div',{id:'openmenu',hidden:true});box.setAttribute('role','menu');document.body.append(box);let from=null,all=false;
 const close=()=>{box.hidden=true};
 function open(x,y){
  if(ed.tool)return false;
  const h=pick(stage,x,y),top=stage.el>80;
  let hit=h&&openingAt(A.model.parts,h.p,top);
  // The rendered leaf carries its own BIM piece id, even on a thin sash.
  // Prefer that identity to the nearest geometric wall when both exist.
  const source=h?.own&&A.spec.extra?.[h.own-1];
  if(isOpening(source)){
   const matches=A.model.parts.flatMap(w=>w.t==='wall'?w.openings.filter(o=>o.own===h.own&&!o.void).map(o=>({w,o,v:Math.hypot(w.x-h.p[0],w.y-h.p[1])})):[]);
   if(matches.length)hit=matches.sort((a,b)=>a.v-b.v)[0];
  }
  if(!hit)return false;
  if(h?.own&&h.own!==hit.o.own&&h.own!==hit.w.own&&!isOpening(source))return false;
  const o=hit.o,door=!!o.door,now=styleOf(o.st,door);all=false;
  const edit=()=>{if(!o.own||!isOpening(A.spec.extra?.[o.own-1]))return;const item=A.spec.extra[o.own-1],locked=[layerOf(hit.w),'openings',openingLayer(o),item.l].some(l=>l&&A.spec.lock?.includes(l));if(locked){close();say(t('Unlock the layer first.','Desbloqueá la capa primero.'));return}close();ed.choose([o.own]);ed.open('edit')};
  const apply=st=>{const isLinked=(A.spec.extra||[]).some((e,i)=>e.typeId&&(door?e.o==='door':e.o==='window'||e.o==='glassdoor')&&(all||i===o.own-1));if(isLinked){close();if(o.own){ed.choose([o.own]);ed.open('edit')}say(t('Edit the linked type or unlink the individual opening first.','Editá el tipo vinculado o desvinculá primero la abertura.'));return}const locked=w=>[layerOf(w),'openings',...w.openings.filter(q=>!q.void&&!!q.door===door&&(all||q===o)).flatMap(q=>[openingLayer(q),openingLayer({...q,st}),A.spec.extra?.[q.own-1]?.l])].some(l=>l&&A.spec.lock?.includes(l));
   if((all?A.model.parts.filter(w=>w.t==='wall'&&w.openings.some(q=>!q.void&&!!q.door===door)):[hit.w]).some(locked)){close();return say(t('Unlock the layer first.','Desbloqueá la capa primero.'))}
   let H=hit;if(A.spec.type!=='blank'){ed.separate();H=openingAt(A.model.parts,h.p,top)}if(!H)return close();const old=A.spec.extra||[],next=restyle(old,H,st,all),ids=next.flatMap((q,j)=>q!==old[j]&&isOpening(q)?[j+1]:[]);if(!preservesOpeningHosts(A.spec,A.model,next,ids)){close();say(t('The change would move or clip a hosted opening.','El cambio desplazaría o recortaría un vano de muro.'));return}A.show({...A.spec,extra:next});close();const n=stylesOf(door).find(s=>s[0]===st);say((all?door?t('All doors: ','Todas las puertas: '):t('All windows: ','Todas las ventanas: '):door?t('Door: ','Puerta: '):t('Window: ','Ventana: '))+t(n[1],n[2]).toLowerCase()+'.',{undo:true});ed.refresh()};
  const unlink=()=>{const e=A.spec.extra?.[o.own-1];if(!e?.typeId)return;if([layerOf(hit.w),'openings',openingLayer(o),e.l].some(l=>l&&A.spec.lock?.includes(l))){close();say(t('Unlock the layer first.','Desbloqueá la capa primero.'));return}const r=assignFamilyType(A.spec,[o.own],null);if(!r.ok){close();say(t(r.en,r.es));return}A.show(r.spec,{view:false});close();ed.choose([o.own]);ed.open('edit');say(t('Opening unlinked from its type.','Abertura desvinculada de su tipo.'),{undo:true})};
  const tick=el('input',{type:'checkbox',onchange(){all=tick.checked}}),grid=el('div',{className:'styles'},...stylesOf(door).filter(([k])=>!k.startsWith("bl-carp3-")||k===now).map(([k,en,es])=>{const b=el('button',{type:'button',onclick:()=>apply(k)},elevation(o,k,A.spec.ink),el('span',{textContent:t(en,es)}));b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(k===now));return b}));
  box.setAttribute('aria-label',t('Change style','Cambiar estilo'));box.replaceChildren(el('p',{},el('b',{textContent:door?t('Change door','Cambiar puerta'):t('Change window','Cambiar ventana')}),' '+num(o.w,2)+' × '+num(o.h,2)+' m'),...(o.own&&isOpening(A.spec.extra?.[o.own-1])?[el('button',{type:'button',textContent:t('Edit parameters and family','Editar parámetros y familia'),onclick:edit})]:[]),...(A.spec.extra?.[o.own-1]?.typeId?[el('button',{type:'button',textContent:t('Unlink instance','Desvincular instancia'),onclick:unlink})]:[]),grid,el('button',{type:'button',textContent:t('Change family / BIM type…','Cambiar familia / tipo BIM…')+' ('+stylesOf(door).length+')',onclick:()=>{close();A.styles({kind:door?'door':'window',choose:v=>apply(v.p.st)})}}),el('label',{},tick,door?t('Apply to all doors','Aplicar a todas las puertas'):t('Apply to all windows','Aplicar a todas las ventanas')));
  box.hidden=false;const r=box.getBoundingClientRect();box.style.left=Math.max(8,Math.min(x+6,innerWidth-r.width-8))+'px';box.style.top=Math.max(8,Math.min(y+6,innerHeight-r.height-8))+'px';(box.querySelector('[aria-checked=true]')||box.querySelector('button')).focus({preventScroll:true});return true}
 // El arrastre con el botón derecho sigue moviendo la vista: el menú sale sólo si no hubo arrastre.
 C.addEventListener('pointerdown',e=>{from=e.button===2||e.button===0&&e.ctrlKey?[e.clientX,e.clientY]:null},true);C.addEventListener('pointerup',e=>{if(from&&Math.hypot(e.clientX-from[0],e.clientY-from[1])<5){const [x,y]=from;setTimeout(()=>open(x,y))}from=null});
 C.addEventListener('contextmenu',e=>{if(e.pointerType==='touch')open(e.clientX,e.clientY)});
 document.addEventListener('pointerdown',e=>{if(!box.hidden&&!box.contains(e.target))close()},true);
 addEventListener('keydown',e=>{if(box.hidden)return;const l=[...box.querySelectorAll('button')],i=l.indexOf(document.activeElement),d={ArrowRight:1,ArrowLeft:-1,ArrowDown:3,ArrowUp:-3}[e.key];if(e.key==='Escape'){close();C.focus()}else if(d&&i>=0)l[Math.max(0,Math.min(l.length-1,i+d))].focus();else return;e.preventDefault();e.stopImmediatePropagation()},true);
 return {open,close}
}
