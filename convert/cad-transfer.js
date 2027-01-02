/* Same-origin, in-memory Convert → CAD transfer. No upload, no persistent file store. */
(function(){
'use strict';
const MIME='application/x-blackline-convert-file',channel='blackline-convert-file-v1',MAX=100*1024*1024;
let generation=0;
const records=new Map(),ch=typeof BroadcastChannel==='function'?new BroadcastChannel(channel):null;
const es=()=>document.documentElement.lang!=='en',L=(a,b)=>es()?a:b;
async function classify(name,blob){
 if(!(blob instanceof Blob)||!blob.size||blob.size>MAX)return null;
 if(typeof name!=='string'||!name.includes('.'))return null;
 const ext=name.split('.').at(-1).toLowerCase();
 if(ext==='dwg')return /^AC10\d{2}/.test(await blob.slice(0,6).text())?'2d':null;
 if(ext==='dxf'){
   const header=(await blob.slice(0,65536).text()).replace(/^\uFEFF/,'');
   // The native importer consumes ASCII group-code pairs, not binary DXF.
   if(header.startsWith('AutoCAD Binary DXF')||header.includes('\0'))return null;
   const lines=header.split(/\r\n|\n|\r/);
   for(let i=0;i+1<lines.length;i+=2){
     const code=lines[i].trim(),value=lines[i+1].trim();
     if(code==='0'&&value==='SECTION')return '2d';
     if(code!=='999')return null;
   }
   return null;
 }
 if(!['json','cadjson','json3d','3djson'].includes(ext))return null;
 try{const d=JSON.parse(await blob.text());if(d?.format==='BLACKLINE-CAD3D-1'&&Array.isArray(d.records)&&d.records.length<=1000)return '3d';if(Array.isArray(d?.entities)&&Array.isArray(d?.layers))return '2d';}catch{}
 return null;
}
if(ch)ch.onmessage=e=>{const m=e.data;if(m?.type!=='request'||!/^[-a-z0-9]{20,80}$/i.test(m.id||'')||!/^[-a-z0-9]{20,80}$/i.test(m.request||''))return;const p=records.get(m.id);if(!p||!p.container.isConnected||Date.now()-p.time>30*60*1000)return;ch.postMessage({type:'file',id:m.id,request:m.request,name:p.name,blob:p.blob,dim:p.dim});};
function clear(){generation++;records.clear();}
async function attach(container,name,blob){
 const epoch=generation;
 const dim=await classify(name,blob);if(!dim||epoch!==generation||!container.isConnected)return false;
 const n=document.createElement('div');n.className='cad-transfer-actions';
 if(!ch||typeof globalThis.crypto?.randomUUID!=='function'){n.textContent=L('Arrastrá el archivo descargado a CAD2D3D.','Drag the downloaded file into CAD2D3D.');container.append(n);return true;}
 for(const [key,p] of records)if(!p.container.isConnected||Date.now()-p.time>30*60*1000)records.delete(key);const id=crypto.randomUUID();records.set(id,{name,blob,dim,container,time:Date.now()});
 const drag=document.createElement('button');drag.type='button';drag.draggable=true;drag.className='cad-drag-handle';drag.textContent=L('⠿ Arrastrar a CAD'+dim.toUpperCase(),'⠿ Drag to CAD'+dim.toUpperCase());drag.title=L('Arrastrá a la pestaña de CAD2D3D y soltá sobre el dibujo.','Drag to the CAD2D3D tab and drop on the drawing.');
 drag.addEventListener('dragstart',e=>{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData(MIME,JSON.stringify({id}));});
 drag.addEventListener('click',()=>{const a=document.createElement('a');a.href='/?convertFile='+encodeURIComponent(id);a.target='_blank';a.rel='noopener';a.click();});
 const open=document.createElement('a');open.className='cad-open-link';open.href='/?convertFile='+encodeURIComponent(id);open.target='_blank';open.rel='noopener';open.textContent=L('Abrir en CAD'+dim.toUpperCase(),'Open in CAD'+dim.toUpperCase());
 n.append(drag,open);
 /* Una planta 2D también sigue en Axo (3D, cortes y láminas) y, si es DXF, en Styles (planta a color), con el paso común de la suite. */
 const S=window.BlacklineSuite;if(dim==='2d'&&S?.menu){const ext=name.split('.').at(-1).toLowerCase(),ds=ext==='dxf'?['axo','styles']:ext==='dwg'?['axo']:[];if(ds.length)n.append(S.menu(()=>({blob,name}),{dests:ds,className:'cad-suite-open',onResult:r=>{if(!r.ok&&r.message){const p=document.createElement('p');p.className='cad-suite-note';p.textContent=r.message;n.append(p);setTimeout(()=>p.remove(),8000)}}}))}
 container.append(n);return true;
}
window.BlacklineConvertTransfer=Object.freeze({attach,clear,classify});
function init(){
 const input=document.getElementById('cadDirectFile'),out=document.getElementById('cadDirectResult');if(!input||!out)return;
 const take=async f=>{out.replaceChildren();if(!f)return;const row=document.createElement('div');row.className='selected-file';row.textContent=f.name;out.append(row);try{if(!await attach(row,f.name,f)&&row.isConnected)row.append(document.createTextNode(' · '+L('Formato CAD no reconocido o no compatible.','Unrecognized or unsupported CAD format.')));}catch{if(row.isConnected)row.append(document.createTextNode(' · '+L('No se pudo leer el archivo.','Could not read the file.')));}};
 input.addEventListener('change',()=>take(input.files[0]));
 // También se puede soltar el archivo sobre el renglón.
 const strip=input.closest('.cad-direct');if(strip)for(const [k,f] of [['dragover',()=>strip.classList.add('over')],['dragleave',()=>strip.classList.remove('over')],['drop',e=>{strip.classList.remove('over');take(e.dataTransfer.files[0]);}]])strip.addEventListener(k,e=>{if(![...(e.dataTransfer?.types||[])].includes('Files'))return;e.preventDefault();f(e);});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();