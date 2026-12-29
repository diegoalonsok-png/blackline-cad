/* Paper-space cream annotations. No model geometry or source-file writes. */
const NS='http://www.w3.org/2000/svg',PAD=3.2,FONT=2.8,LEAD=3.9,WIDTH=62,MAX=300;
const round=v=>+Number(v).toFixed(3),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export const noteText=s=>Array.from(String(s||'').replace(/\r\n?/g,'\n').replace(/\t/g,' ').replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'')).slice(0,MAX).join('').trim();
// Conservative Arial glyph estimates; wrap before the physical inner edge.
const weight=c=>/[MW@%#]/.test(c)?.98:/[A-Z0-9]/.test(c)?.72:/[ilI.,:;'!| ]/.test(c)?.34:c.codePointAt(0)>255?1:.62;
export function wrapNote(text,width=WIDTH){
 const cap=Math.max(3,(width-PAD*2)/FONT),lines=[];
 for(const paragraph of noteText(text).split('\n')){
  let row='',sum=0;
  for(const token of paragraph.split(/(\s+)/)){
   let value=token.replace(/\s+/g,' ');if(!row)value=value.trimStart();if(!value)continue;
   const n=Array.from(value).reduce((a,c)=>a+weight(c),0);
   if(row&&sum+n>cap){lines.push(row.trimEnd());row='';sum=0;value=value.trimStart()}
   for(const c of Array.from(value)){const v=weight(c);if(sum+v>cap&&row){lines.push(row.trimEnd());row='';sum=0}if(!row&&c===' ')continue;row+=c;sum+=v}
  }
  lines.push(row.trimEnd());
 }
 return lines.length?lines:[''];
}
const overlap=(a,b)=>b?Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)):0;
export function noteLayout(note,S){
 if(!note||!S?.room)return null;
 const R=S.room,w=Math.min(WIDTH,Math.max(12,R.w)),lines=wrapNote(note.text,w),h=PAD*2+lines.length*LEAD;
 if(!Number.isFinite(h)||h>R.h||w>R.w)return null;
 const x0=R.x,y0=R.y,x1=R.x+R.w-w,y1=R.y+R.h-h, x=clamp(Number.isFinite(note.x)?note.x:x0,x0,x1),y=clamp(Number.isFinite(note.y)?note.y:y0,y0,y1);
 const B=S.block;let q={x,y,w,h,lines};
 if(overlap(q,B)>0){
  const candidates=[{...q,x:Math.min(q.x,B.x-w-1)},{...q,y:Math.min(q.y,B.y-h-1)},{...q,x:x0,y:y0}]
   .filter(a=>a.x>=x0&&a.y>=y0&&a.x<=x1&&a.y<=y1&&!overlap(a,B));
  if(candidates.length)q=candidates.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];else return null;
 }
 return {...q,x:round(q.x),y:round(q.y),w:round(w),h:round(h)};
}
export function placeNote(note,S,notes=[]){
 const R=S.room,layout=noteLayout(note,S);if(!layout)return null;
 const D=S.drawing&&S.T?(()=>{const a=S.T({x:S.drawing.x0,y:S.drawing.y1}),b=S.T({x:S.drawing.x1,y:S.drawing.y0});return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)}})():null,
 previous=notes.map(n=>noteLayout(n,S)).filter(Boolean),xs=[R.x+2,R.x+(R.w-layout.w)/2,R.x+R.w-layout.w-2],ys=[R.y+2,R.y+(R.h-layout.h)/2,R.y+R.h-layout.h-2],
 candidates=xs.flatMap(x=>ys.map(y=>noteLayout({...note,x,y},S))).filter(Boolean);
 if(!candidates.length)return layout;
 const score=q=>overlap(q,D)+previous.reduce((a,b)=>a+2*overlap(q,b),0);
 return candidates.sort((a,b)=>score(a)-score(b))[0];
}
export function notesSVG(notes,S){
 const art=(Array.isArray(notes)?notes:[]).slice(0,30).map(n=>{
  const q=noteLayout(n,S);if(!q||!noteText(n.text))return '';
  const id=xml(n.id),x=PAD,y=PAD+FONT,lines=q.lines.map((l,i)=>`<tspan x="${x}" y="${round(y+i*LEAD)}">${xml(l)}</tspan>`).join('');
  return `<g data-paper-note="${id}" transform="translate(${q.x} ${q.y})"><rect x="0" y="0" width="${q.w}" height="${q.h}" rx=".8" fill="#fff2ce" stroke="#b6a46b" stroke-width=".26"/><text font-family="Arial,Helvetica,sans-serif" font-size="${FONT}" fill="#383326">${lines}</text></g>`;
 }).join('');
 return art?`<g data-viewer-paper-notes="true">${art}</g>`:'';
}
export function mountPaperNotes({host,getSheet,onRender,openEditor,L}){
 const $=id=>document.getElementById(id),input=$('sticky-text'),add=$('sticky-add'),save=$('sticky-update'),remove=$('sticky-remove'),list=$('sticky-list'),status=$('sticky-status'),quick=$('sticky-quick');
 let seq=0,notes=[],selected=null,drag=null,consumeClick=false;
 const values=()=>notes.map(n=>({...n})),current=()=>notes.find(n=>n.id===selected),usable=()=>!!getSheet()?.fit;
 const say=s=>{status.textContent=s};
 function select(id,focus=false){selected=notes.some(n=>n.id===id)?id:null;input.value=current()?.text||'';sync();if(focus){openEditor();requestAnimationFrame(()=>input.focus())}}
 function sync(){
  const ok=usable(),n=current();add.disabled=!ok||notes.length>=30;save.disabled=!ok||!n;remove.disabled=!n;quick.disabled=!ok;input.disabled=!ok;
  list.replaceChildren(...notes.map(q=>{const b=document.createElement('button');b.type='button';b.className='sticky-item';b.textContent=q.text.replace(/\s+/g,' ').slice(0,72);b.setAttribute('aria-pressed',String(q.id===selected));b.onclick=()=>select(q.id);return b}));
  for(const g of host.querySelectorAll('[data-paper-note]')){g.classList.toggle('note-selected',Number(g.dataset.paperNote)===selected);g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',L('Paper note, drag or edit','Nota en papel, arrastrar o editar'))}
 }
 add.onclick=()=>{const text=noteText(input.value),S=getSheet();if(!usable()||!text){say(L('Enter a note first.','Escribí primero una nota.'));input.focus();return}if(notes.length>=30)return;const n={id:++seq,text,x:S.room.x,y:S.room.y},q=placeNote(n,S,notes);if(!q){say(L('There is no room for this note.','No hay espacio para esta nota.'));return}Object.assign(n,{x:q.x,y:q.y});notes.push(n);selected=n.id;input.value=n.text;say(L('Note added on paper. Drag it to reposition.','Nota agregada al papel. Arrastrala para moverla.'));onRender()};
 save.onclick=()=>{const n=current(),text=noteText(input.value);if(!n||!text||!usable()){say(L('Enter a note first.','Escribí primero una nota.'));return}const q=noteLayout({...n,text},getSheet());if(!q){say(L('The note does not fit this sheet.','La nota no entra en esta lámina.'));return}Object.assign(n,{text,x:q.x,y:q.y});input.value=text;say(L('Note updated.','Nota actualizada.'));onRender()};
 remove.onclick=()=>{if(!current())return;notes=notes.filter(n=>n.id!==selected);selected=null;input.value='';say(L('Note removed.','Nota eliminada.'));onRender()};
 quick.onclick=()=>{openEditor();requestAnimationFrame(()=>input.focus())};
 const paperPoint=e=>{const svg=host.querySelector('svg'),T=svg?.getScreenCTM();if(!T)return null;const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(T.inverse());return {x:q.x,y:q.y}};
 host.addEventListener('pointerdown',e=>{const group=e.target.closest?.('[data-paper-note]');consumeClick=false;if(!group||e.button!==0||!usable())return;const id=+group.dataset.paperNote,n=notes.find(q=>q.id===id),S=getSheet(),q=noteLayout(n,S),p=paperPoint(e);if(!q||!p)return;e.stopPropagation();e.preventDefault();consumeClick=true;select(id);drag={id:e.pointerId,n,group,p,q,start:{x:n.x,y:n.y}};try{host.setPointerCapture(e.pointerId)}catch{}});
 host.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;e.stopPropagation();const p=paperPoint(e),S=getSheet();if(!p||!S)return;const q=noteLayout({...drag.n,x:drag.q.x+p.x-drag.p.x,y:drag.q.y+p.y-drag.p.y},S);if(!q)return;Object.assign(drag.n,{x:q.x,y:q.y});drag.group.setAttribute('transform',`translate(${q.x} ${q.y})`)});
 const finish=(e,restore=false)=>{if(!drag||e.pointerId!==drag.id)return;e.stopPropagation();const d=drag;drag=null;if(restore)Object.assign(d.n,d.start);try{host.releasePointerCapture(e.pointerId)}catch{}onRender()};
 host.addEventListener('pointerup',e=>finish(e));host.addEventListener('pointercancel',e=>finish(e,true));host.addEventListener('lostpointercapture',e=>finish(e,true));
 host.addEventListener('click',e=>{const g=e.target.closest?.('[data-paper-note]');if(!g&&!consumeClick)return;consumeClick=false;e.preventDefault();e.stopImmediatePropagation();if(g)select(+g.dataset.paperNote)},true);
 host.addEventListener('dblclick',e=>{const g=e.target.closest?.('[data-paper-note]');if(!g)return;e.preventDefault();e.stopImmediatePropagation();select(+g.dataset.paperNote,true)},true);
 host.addEventListener('keydown',e=>{const g=e.target.closest?.('[data-paper-note]');if(!g||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','Delete'].includes(e.key))return;const n=notes.find(q=>q.id===+g.dataset.paperNote);if(!n)return;e.preventDefault();e.stopPropagation();select(n.id);if(e.key==='Enter'){select(n.id,true);return}if(e.key==='Delete'){remove.click();return}const q0=noteLayout(n,getSheet()),step=e.shiftKey?5:1;if(!q0)return;const q=noteLayout({...n,x:q0.x+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0),y:q0.y+(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0)},getSheet());if(q){Object.assign(n,{x:q.x,y:q.y});onRender();host.querySelector('[data-paper-note="'+n.id+'"]')?.focus()}});
 return {values,sync,clear(){notes=[];selected=null;drag=null;consumeClick=false;input.value='';say('')},select};
}
