/* In-place Styles compositor: actual independent Styles render requests,
   AXO viewport gestures and placement. Interaction overlays never export. */
import {viewports,nest} from '../axo/sheets.mjs?v=styles-native2';
const F=n=>+n.toFixed(3),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),clone=structuredClone,num=Number.isFinite;
export const MAX_VIEWPORTS=6;
export function frame(W,H){const m=Math.min(8,Math.min(W,H)*.028);return {x:m,y:m,w:W-2*m,h:H-2*m-Math.min(17,H*.08)}}
export function bounded(q,W,H){const b=frame(W,H),w=Math.max(25,Math.min(b.w,num(q.w)?q.w:b.w)),h=Math.max(25,Math.min(b.h,num(q.h)?q.h:b.h));return {x:F(Math.max(b.x,Math.min(b.x+b.w-w,num(q.x)?q.x:b.x))),y:F(Math.max(b.y,Math.min(b.y+b.h-h,num(q.y)?q.y:b.y))),w:F(w),h:F(h)}}
export function arranged(list,W,H){const b=frame(W,H),n=list.length,cols=n===1?1:n===2?(W>=H?2:1):2,rows=Math.ceil(n/cols),gap=4,w=(b.w-(cols-1)*gap)/cols,h=(b.h-(rows-1)*gap)/rows;return list.map((q,i)=>({...q,...bounded({x:b.x+(i%cols)*(w+gap),y:b.y+Math.floor(i/cols)*(h+gap),w,h},W,H)}))}
export function uniqueArt(src,id,q){
 if(!src?.svg||!num(src.W)||!num(src.H))throw Error('missing viewport drawing');
 const bare=src.svg.replace(/<[^!?][^>]*>/g,t=>t.replace(/(\sdata-[\w:-]+)(?=\s|\/?>)(?!\s*=)/g,'$1=""'));
 const ids=new Map();for(const m of bare.matchAll(/(?:^|\s)id=(["'])([^"']+)\1/g))ids.set(m[2],id+'-'+m[2]);
 let svg=bare.replace(/(\s)id=(["'])([^"']+)\2/g,(m,space,a,b)=>space+'id='+a+(ids.get(b)||b)+a)
  .replace(/url\(\s*#([^\s)]+)\s*\)/g,(m,k)=>'url(#'+(ids.get(k)||k)+')')
  .replace(/((?:xlink:)?href=)(["'])#([^"']+)\2/g,(m,a,b,k)=>a+b+'#'+(ids.get(k)||k)+b);
 const h=svg.match(/<svg\b[^>]*>/i);if(!h)throw Error('viewport SVG');
 const open=h[0].replace(/\s(?:width|height|x|y|overflow)=(?:"[^"]*"|'[^']*')/gi,'').replace(/>$/,' x="'+F(q.x)+'" y="'+F(q.y)+'" width="'+F(q.w)+'" height="'+F(q.h)+'" overflow="hidden">');
 return svg.slice(h.index).replace(h[0],open);
}
// Keep the printable caption within the frame, outside the drawing itself.
const artH=q=>q.caption?F(q.h-Math.min(9,q.h*.2)):q.h;
export function sheetSvg(items,W,H,{paper='#ffffff',title='',studio='',es=false}={}){
 const bg=/^#[0-9a-f]{6}$/i.test(paper)?paper:'#ffffff',rgb=[1,3,5].map(i=>parseInt(bg.slice(i,i+2),16)),ink=rgb.reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0)>128?'#25272b':'#ffffff',L=(e,s)=>es?s:e,b=frame(W,H);
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+F(W)+'mm" height="'+F(H)+'mm" viewBox="0 0 '+F(W)+' '+F(H)+'" font-family="Arial, sans-serif" data-styles-native-sheet="true"><rect width="'+F(W)+'" height="'+F(H)+'" fill="'+bg+'"/>';
 for(const q of items){
  if(!q.render?.svg||Math.abs(q.render.W-q.w)>.01||Math.abs(q.render.H-artH(q))>.01)throw Error('stale viewport');
  const style=q.cfg.view==='plan'?q.cfg.style.id:q.cfg.look;
  svg+='<g data-vp-art="'+esc(q.id)+'" data-native-view="'+esc(q.cfg.view)+'" data-native-style="'+esc(style)+'" data-native-dims="'+String(!!(q.cfg.view==='plan'?q.cfg.show.dims:q.cfg.cot.on))+'" data-native-border="'+String(q.border)+'">'+uniqueArt(q.render,'sv-'+q.id,{...q,h:artH(q)});
  if(q.caption){
   const h=q.h-artH(q),fs=F(Math.min(3.6,h*.5)),run=q.w-4,fit=q.caption.length*fs*.6>run?' textLength="'+F(run)+'" lengthAdjust="spacingAndGlyphs"':'';
   svg+='<text data-viewport-caption="true" x="'+F(q.x+2)+'" y="'+F(q.y+q.h-h*.5+fs*.34)+'" fill="'+ink+'" font-size="'+fs+'" font-weight="600"'+fit+'>'+esc(q.caption)+'</text>';
  }
  if(q.border)svg+='<rect x="'+q.x+'" y="'+q.y+'" width="'+q.w+'" height="'+q.h+'" fill="none" stroke="'+ink+'" stroke-width=".28" data-native-viewport-border="true"/>';
  svg+='</g>';
 }
 const y=H-b.y-7;svg+='<path d="M'+F(b.x)+' '+F(y-4)+' H'+F(W-b.x)+'" stroke="'+ink+'" stroke-width=".32"/><text x="'+F(b.x)+'" y="'+F(y)+'" font-size="4.2" font-weight="bold" fill="'+ink+'">'+esc(title||L('Architectural sheet','Lámina de arquitectura'))+'</text><text x="'+F(W-b.x)+'" y="'+F(y)+'" text-anchor="end" font-size="3.3" fill="'+ink+'">'+esc(studio||'Blackline Styles')+'</text></svg>';
 return {svg,W,H,fits:items.every(q=>q.render.fits!==false),nativeSheet:true};
}
export function nativeSheets({panel,host,render,apply,commit,read,styleOf,styleOptions,notice,views,t}){
 let active=false,items=[],sel='',seq=0,rev=0,W=297,H=420,info={},paper='#ffffff',vw=null,viewHost=null,busy=false,running=false,queued=false,globalKey=null,overlaying=false;
 const $=id=>panel.querySelector('#'+id),selected=()=>items.find(q=>q.id===sel),make=(n,o={})=>Object.assign(document.createElement(n),o),status=s=>{$('native-vp-status').textContent=s||''};
 const label=q=>{const v=views.find(v=>v[0]===q.cfg.view);return v?t(v[1],v[2]):q.cfg.view};
 function ui(){
  panel.hidden=!active;if(!active)return;
  $('native-vp-list').replaceChildren(...items.map((q,i)=>new Option((i+1)+'. '+(q.caption||label(q)),q.id,false,q.id===sel)));$('native-vp-list').disabled=!items.length;
  const q=selected();for(const id of ['delete','copy','up','down','view','style','dims','border','caption','x','y','w','h'])$('native-vp-'+id).disabled=!q;
  $('native-vp-add').disabled=items.length>=MAX_VIEWPORTS;$('native-vp-paper').value=paper;
  const caption=$('native-vp-caption');
  if(caption!==document.activeElement||caption.dataset.id!==q?.id){caption.value=q?.caption||'';caption.dataset.id=q?.id||''}
  if(!q)return;$('native-vp-view').replaceChildren(...views.map(v=>new Option(t(v[1],v[2]),v[0],false,q.cfg.view===v[0])));
  $('native-vp-style').replaceChildren(...styleOptions(q.cfg).map(([id,n])=>new Option(n,id,false,id===(q.cfg.view==='plan'?q.cfg.style.id:q.cfg.look))));
  $('native-vp-dims').checked=!!(q.cfg.view==='plan'?q.cfg.show.dims:q.cfg.cot.on);$('native-vp-border').checked=q.border;
  for(const k of ['x','y','w','h'])$('native-vp-'+k).value=q[k];
  $('native-vp-scale').textContent=q.cfg.view==='plan'?(q.render?.scale?'1:'+q.render.scale:t('Plan scale in Styles controls','Escala de planta en controles Styles')):t('Perspective · not to scale','Perspectiva · sin escala');
 }
 function select(id,fromDrag=false){if(!items.some(q=>q.id===id)||sel===id)return;sel=id;ui();apply(clone(selected().cfg));if(!fromDrag&&vw){overlaying=true;try{vw.select(id)}finally{overlaying=false}}}
 function placement(cfg,{caption='',border=true}={}){
  const q={id:'v'+(++seq),cfg:clone(cfg),caption,border,render:null},b=frame(W,H),w=F((W>=H?b.w/2:b.w)-4),h=F(b.h/2-4);
  if(!items.length)items.push({...q,...bounded(b,W,H)});
  else{
   const S={room:b,frame:b,kind:'strip',w:W,h:H},pos=nest([{w,h}],S,4,items.map(v=>({x:v.x,y:v.y,w:v.w,h:v.h})))?.at(-1);
   if(pos&&pos.x+pos.w<=b.x+b.w+.1&&pos.y+pos.h<=b.y+b.h+.1&&pos.w===w&&pos.h===h)items.push({...q,...bounded(pos,W,H)});
   else{items=arranged([...items,q],W,H);for(const a of items)a.render=null}
  }
  sel=q.id;ui();apply(clone(selected().cfg));refresh()
 }
 function start(cfg,meta){
  if(active)return;active=true;W=meta.W;H=meta.H;info=meta;globalKey=meta.globalKey;items=[];sel='';paper=meta.paper||'#ffffff';viewHost=make('div',{className:'native-vp-host',id:'native-vp-host'});host.replaceChildren(viewHost);
  const K={scaleName:()=>'',SCALES:{metric:[],imperial:[]}},adapter={select:id=>{if(!overlaying)select(id,true)},remove:()=>remove(),copy:()=>duplicate(),noChip:true};
  vw=viewports({t,el:make,K,compose:gestureCommit,model:{bounds:{min:[0,0,0],max:[W,H,0]}},views:[],us:()=>false,native:adapter});vw.fresh(true);vw.sheet('styles-native');globalThis.BlacklineSheets?.zoom(viewHost,{lang:()=>t('en','es')});ui();placement(cfg)
 }
 function stop(){if(!active)return;active=false;rev++;items=[];sel='';vw=null;viewHost?.remove();viewHost=null;panel.hidden=true;commit(null);notice(false)}
 function gestureCommit(){
  if(!active||!vw)return;let size=false;
  for(const q of items){const p=vw.at(q.id),c=vw.crop(q.id);if(!p&&!c)continue;const a=bounded(c?{x:(p?.x??q.x)+c.x,y:(p?.y??q.y)+c.y,w:c.w,h:c.h}:{...q,...p},W,H);if(a.w!==q.w||a.h!==q.h){q.render=null;size=true}Object.assign(q,a)}
  vw.reset(true);ui();if(size)refresh();else commitSheet()
 }
 function overlay(){
  if(!active||!vw||!viewHost?.isConnected)return;
  const b=frame(W,H),S={room:b,frame:b,kind:'strip',w:W,h:H},list=items.map(q=>({...q,v:{id:q.id,n:q.caption||label(q)},s:true,k:1,pad:[0,0]}));
  overlaying=true;try{vw.keep(list);vw.show(viewHost,list,S,1);vw.select(sel)}finally{overlaying=false}
 }
 function commitSheet(){
  if(!active||!viewHost||items.some(q=>!q.render)||busy)return;
  try{const base=sheetSvg(items,W,H,{paper,title:info.title,studio:info.studio,es:info.es}),result=items.length?commit(base):base;if(!result)return;if(!items.length)commit(null);viewHost.innerHTML=result.svg;overlay();ui();status(items.some(q=>q.render.fits===false)?t('A viewport clips at its chosen scale. Enlarge it or choose another scale.','Un viewport queda recortado a su escala. Agrandalo o elegí otra escala.'):t('Sheet ready. Export includes every viewport.','Lámina lista. Se exportan todos los viewports.'))}catch(e){commit(null);status(t('Could not compose the sheet.','No pude componer la lámina.'))}
 }
 async function refresh(){
  if(!active)return;rev++;commit(null);busy=true;status(t('Drawing viewports…','Dibujando viewports…'));
  if(running){queued=true;return}running=true;
  try{do{queued=false;const ticket=rev;for(const q of items){if(ticket!==rev||!active)break;if(q.render)continue;const [w,h]=[q.w,artH(q)],cfg=clone(q.cfg);
     try{const r=await render(cfg,w,h);if(ticket===rev&&active&&items.includes(q)&&q.w===w&&artH(q)===h)q.render=r}catch(e){if(ticket===rev&&active){q.render=null;busy=false;status(t('A viewport could not be drawn. Try another view.','No pude dibujar un viewport. Probá otra vista.'));commit(null);return}}}
    if(ticket===rev&&active){busy=false;commitSheet()}
   }while(queued&&active)}finally{running=false;if(queued&&active){queued=false;refresh()}}
 }
 function sync(cfg,meta){
  if(!active)return false;const q=selected(),changed=globalKey!==meta.globalKey||meta.es!==info.es;info=meta;
  if(W!==meta.W||H!==meta.H){const old=frame(W,H),next=frame(meta.W,meta.H);for(const a of items){Object.assign(a,bounded({x:next.x+(a.x-old.x)*next.w/old.w,y:next.y+(a.y-old.y)*next.h/old.h,w:a.w*next.w/old.w,h:a.h*next.h/old.h},meta.W,meta.H));a.render=null}W=meta.W;H=meta.H;vw?.reset(true)}
  if(changed){globalKey=meta.globalKey;for(const a of items)a.render=null}
  if(q&&JSON.stringify(q.cfg)!==JSON.stringify(cfg)){q.cfg=clone(cfg);q.render=null}
  ui();if(items.some(a=>!a.render)||busy)refresh();else commitSheet();return true
 }
 function duplicate(){const q=selected();if(q&&items.length<MAX_VIEWPORTS)placement(q.cfg,q)}
 function remove(id=sel){if(!items.some(q=>q.id===id))return;items=items.filter(q=>q.id!==id);sel=items.at(-1)?.id||'';vw?.reset(true);ui();if(sel)apply(clone(selected().cfg));refresh()}
 function edit(fn){const q=selected();if(!q)return;fn(q.cfg);q.render=null;apply(clone(q.cfg));ui();refresh()}
 $('native-vp-list').onchange=e=>select(e.target.value);$('native-vp-add').onclick=()=>{if(items.length<MAX_VIEWPORTS)placement(clone(selected()?.cfg||read()))};$('native-vp-copy').onclick=duplicate;$('native-vp-delete').onclick=()=>remove($('native-vp-list').value);
 $('native-vp-up').onclick=()=>{const i=items.findIndex(q=>q.id===sel);if(i>0){[items[i-1],items[i]]=[items[i],items[i-1]];ui();commitSheet()}};
 $('native-vp-down').onclick=()=>{const i=items.findIndex(q=>q.id===sel);if(i>=0&&i<items.length-1){[items[i+1],items[i]]=[items[i],items[i+1]];ui();commitSheet()}};
 $('native-vp-view').onchange=e=>edit(c=>{c.view=e.target.value});
 $('native-vp-style').onchange=e=>edit(c=>{if(c.view==='plan')c.style=styleOf(e.target.value);else c.look=e.target.value});
 $('native-vp-dims').onchange=e=>edit(c=>{if(c.view==='plan')c.show.dims=e.target.checked;else c.cot.on=e.target.checked});
 $('native-vp-caption').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}};
 $('native-vp-caption').onchange=e=>{
  const q=selected();if(!q)return;const h=artH(q);q.caption=e.target.value.trim().slice(0,68);ui();
  if(h!==artH(q)){q.render=null;refresh()}else commitSheet()
 };
 $('native-vp-border').onchange=e=>{const q=selected();if(q){q.border=e.target.checked;commitSheet()}};
 for(const k of ['x','y','w','h'])$('native-vp-'+k).onchange=e=>{const q=selected();if(!q)return;const a=bounded({...q,[k]:+e.target.value},W,H),size=q.w!==a.w||q.h!==a.h;Object.assign(q,a);vw?.reset(true);ui();if(size){q.render=null;refresh()}else commitSheet()};
 $('native-vp-arrange').onclick=()=>{items=arranged(items,W,H);for(const q of items)q.render=null;vw?.reset(true);ui();refresh()};
 $('native-vp-paper').oninput=e=>{paper=e.target.value;commitSheet()};
 $('native-vp-exit').onclick=()=>{stop();notice(true)};
 return {get active(){return active},start,stop,sync,refreshAll:()=>{if(active){for(const q of items)q.render=null;refresh()}},get count(){return items.length}};
}
