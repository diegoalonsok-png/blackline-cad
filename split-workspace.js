'use strict';
(function(){
 const $=id=>document.getElementById(id),mime='application/x-blackline-drawing-selection',url=new URL(location.href);
 let session=url.searchParams.get('session'),fresh=!/^[a-z0-9-]{8,60}$/.test(session||'');
 if(fresh){session='split-'+crypto.randomUUID();url.searchParams.set('session',session);history.replaceState(null,'',url)}
 let transfer=null,initialReceived=false;
 const paneKey=p=>session+'-'+p;
 const bridge=p=>{try{return $('frame-'+p).contentWindow.CAD2D_SPLIT_BRIDGE}catch(e){return null}};
 const report=message=>{$('notice').textContent=String(message)};
 window.BlacklineSplitWorkspace=Object.freeze({take(token,target){if(!transfer||transfer.token!==token||transfer.source===target||![paneKey('a'),paneKey('b')].includes(target))return null;const payload=transfer.payload;transfer=null;return payload},report});
 for(const p of ['a','b']){
  $('frame-'+p).src='/?splitPane='+encodeURIComponent(paneKey(p));
  const button=$('drag-'+p);
  button.addEventListener('dragstart',ev=>{
   try{const payload=bridge(p).exportSelection(),token=crypto.randomUUID();transfer={token,source:paneKey(p),payload};ev.dataTransfer.effectAllowed='copy';ev.dataTransfer.setData(mime,token);report('Copy '+payload.count+' objects from '+payload.name+' · drop on the other canvas')}
   catch(e){ev.preventDefault();report(e.message)}
  });
  button.addEventListener('dragend',()=>{transfer=null});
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