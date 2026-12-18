'use strict';
(function(){
 const $=id=>document.getElementById(id),mime='application/x-blackline-drawing-selection',url=new URL(location.href);
 let session=url.searchParams.get('session'),fresh=!/^[a-z0-9-]{8,60}$/.test(session||'');
 if(fresh){session='split-'+crypto.randomUUID();url.searchParams.set('session',session);history.replaceState(null,'',url)}
 let transfer=null,initialReceived=false;
 const paneKey=p=>session+'-'+p;
 const bridge=p=>{try{return $('frame-'+p).contentWindow.CAD2D_SPLIT_BRIDGE}catch(e){return null}};
 const report=message=>{$('notice').textContent=String(message)};
 // Arrastre directo desde el dibujo: el panel de origen informa la posición del puntero en sus coordenadas.
 const ghost=document.createElement('div');ghost.id='splitCarryGhost';ghost.hidden=true;
 ghost.style.cssText='position:fixed;z-index:50;pointer-events:none;padding:4px 9px;border-radius:6px;background:#123a2e;border:1px solid #51df92;color:#ecfff4;font:600 12px system-ui,sans-serif;box-shadow:0 4px 14px #0008;white-space:nowrap';
 document.body.append(ghost);
 const paneAt=(x,y)=>['a','b'].find(p=>{const r=$('frame-'+p).getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom});
 async function carry(sourceKey,x,y,phase,count){
  const src=['a','b'].find(p=>paneKey(p)===sourceKey);if(!src)return;
  const fr=$('frame-'+src).getBoundingClientRect(),px=fr.left+x,py=fr.top+y,dst=paneAt(px,py);
  for(const p of ['a','b'])$('pane-'+p).classList.toggle('drop-target',phase==='move'&&p===dst&&p!==src);
  if(phase==='move'){ghost.hidden=false;ghost.style.left=(px+14)+'px';ghost.style.top=(py+12)+'px';ghost.textContent=dst&&dst!==src?'+ Copiar '+(count||'')+' a '+dst.toUpperCase():'Soltá dentro del otro dibujo';return}
  ghost.hidden=true;if(phase!=='drop')return;
  if(!dst||dst===src)return report('Soltá los objetos dentro del otro dibujo');
  const from=bridge(src),to=bridge(dst);if(!from||!to)return report('Drawing is still loading');
  const r=$('frame-'+dst).getBoundingClientRect(),payload=from.exportSelection();
  const n=await to.importSelection(payload,px-r.left,py-r.top);$('frame-'+dst).focus();report(n+' objects copied · '+payload.name+' → '+dst.toUpperCase());
 }
 window.BlacklineSplitWorkspace=Object.freeze({take(token,target){if(!transfer||transfer.token!==token||transfer.source===target||![paneKey('a'),paneKey('b')].includes(target))return null;const payload=transfer.payload;transfer=null;return payload},report,carry});
 for(const p of ['a','b']){
  $('frame-'+p).src='/?splitPane='+encodeURIComponent(paneKey(p));
  const button=$('drag-'+p);
  button.addEventListener('dragstart',ev=>{
   try{const payload=bridge(p).exportSelection(),token=crypto.randomUUID();transfer={token,source:paneKey(p),payload};ev.dataTransfer.effectAllowed='copy';ev.dataTransfer.setData(mime,token);report('Copy '+payload.count+' objects from '+payload.name+' · drop on the other canvas')}
   catch(e){ev.preventDefault();report(e.message)}
  });
  button.addEventListener('dragend',()=>{transfer=null});
  // Un clic (sin arrastrar) copia la selección y pide el punto de inserción en el otro dibujo.
  button.addEventListener('click',()=>{const other=p==='a'?'b':'a',from=bridge(p),to=bridge(other);if(!from||!to)return report('Drawing is still loading');
   try{const payload=from.exportSelection();$('frame-'+other).focus();to.armPaste(payload);report('Clic en el dibujo '+other.toUpperCase()+' para ubicar '+payload.count+' objetos · Esc cancela')}catch(e){report(e.message)}});
 }
 document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{const a=bridge(b.dataset.pane);if(!a)return report('Drawing is still loading');try{Promise.resolve(a[b.dataset.act]()).catch(e=>report(e.message))}catch(e){report(e.message)}});
 $('orientation').onclick=()=>{const stacked=$('panes').classList.toggle('stacked');$('orientation').textContent=stacked?'↔ Side by side':'↕ Stack'};
 $('ratio').oninput=()=>{$('panes').style.setProperty('--a',$('ratio').value+'fr');$('panes').style.setProperty('--b',(100-Number($('ratio').value))+'fr')};
 const waitFor=async(p)=>{for(let i=0;i<300;i++){const a=bridge(p);if(a)return a;await new Promise(r=>setTimeout(r,100))}throw Error('CAD pane failed to load')};
 if(fresh&&window.opener){
  addEventListener('message',async ev=>{if(initialReceived||ev.origin!==location.origin||ev.source!==window.opener||ev.data?.type!=='blackline-split-initial'||typeof ev.data.snapshot!=='string')return;initialReceived=true;try{const a=await waitFor('a');await a.loadSnapshot(ev.data.snapshot);report('Drawing A is a copy of the original. Open Drawing B; save both separately.')}catch(e){report(e.message)}});
  try{opener.postMessage({type:'blackline-split-ready'},location.origin)}catch(e){}
 }
 setInterval(()=>{for(const p of ['a','b']){const a=bridge(p);if(!a)continue;const name=a.name(),n=a.selected();$('name-'+p).textContent=name;$('name-'+p).title=name;$('drag-'+p).disabled=!n;$('drag-'+p).textContent='⇄ Copy '+(n?n:'selection');$('pane-'+p).classList.toggle('active',document.activeElement===$('frame-'+p))}},300);
 addEventListener('beforeunload',ev=>{if(['a','b'].some(p=>bridge(p)?.count()>0)){ev.preventDefault();ev.returnValue=''}});
})();