/* One-time local handoff. Only a random rendezvous id enters the URL.
 * The model travels as DXF and each view travels on its own, without handles.
 * Never insert received markup into the AXO document. SVG is image data only. */
const finite=Number.isFinite,clip=(s,n=90)=>String(s??'').replace(/\s+/g,' ').trim().slice(0,n);
const hex=s=>/^#[\da-f]{6}$/i.test(s)?s:'#ffffff';
const key=id=>'blackline-styles-sheet-'+id;
export const arrival=hash=>/^#styles-sheet=([a-f0-9]{32})$/.exec(hash)?.[1];
export function packet({source,layer,layout,sheet,view,label,title,studio,paper}){
 const {base=sheet,tables=[]}=sheet.transferArt||{};
 const items=layout?.items||[{render:base,x:0,y:0,w:base.W,h:base.H,view,label}];
 return {format:'blackline-styles-v1',source,layer:typeof layer==='string'?layer:null,
  W:sheet.W,H:sheet.H,w:base.W,h:base.H,paper:sheet.houseData?.paperColor||layout?.paper||paper,
  title,studio,labels:layout?.labels||[],footer:!!layout,inner:layout?.paper,
  items:[...items.map(({x,y,w,h,render,caption='',titleSize,border,view,label})=>({
    x,y,w,h,caption,titleSize,border,view,label,scale:view==='plan'?render.scale:null,svg:render.svg,artH:render.H
  })),...tables]};
}
function svgImage(svg){
 if(typeof svg!=='string'||!/^\s*(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(svg))throw Error('Invalid sheet image');
 const data=new TextEncoder().encode(svg.replace(/<[^!?][^>]*>/g,t=>t.replace(/(\sdata-[\w:-]+)(?=\s|\/?>)(?!\s*=)/g,'$1=""')));
 let binary='';for(let i=0;i<data.length;i+=24576)binary+=String.fromCharCode(...data.subarray(i,i+24576));
 return 'data:image/svg+xml;base64,'+btoa(binary);
}
export function readPacket(p){
 if(p?.format!=='blackline-styles-v1'||!p.source||typeof p.source!=='string'||!Array.isArray(p.items)||!p.items.length||
   ![p.W,p.H,p.w,p.h].every(n=>finite(n)&&n>=100&&n<=6000)||p.w>p.W||p.h>p.H)throw Error('Invalid Styles sheet');
 const views=p.items.map((q,i)=>{
  const {x,y,w,h,artH=h}=q;
  if(![x,y,w,h,artH].every(finite)||Math.min(x,y)<0||Math.min(w,h,artH)<=0||artH>h+.01||x+w>p.W+.01||y+h>p.H+.01)throw Error('Invalid viewport');
  const scale=finite(q.scale)&&q.scale>=1&&q.scale<=5000?q.scale:null;
  return {id:'styles'+i,n:'Styles · '+clip(q.label||q.view,75),on:true,
   styles:{x,y,w,h,artH,scale,k:scale||100,caption:clip(q.caption,100),size:finite(q.titleSize)?Math.min(12,Math.max(2,q.titleSize)):3.5,border:q.border===true,url:svgImage(q.svg)}};
 });
 return {W:p.W,H:p.H,w:p.w,h:p.h,paper:hex(p.paper),inner:hex(p.inner),footer:p.footer===true,
  title:clip(p.title),studio:clip(p.studio),views,labels:Array.isArray(p.labels)?p.labels.slice(0,30).map(l=>({text:clip(l.text,160),size:finite(l.size)?Math.min(16,Math.max(2,l.size)):4,x:finite(l.x)?l.x:1,y:finite(l.y)?l.y:12,color:hex(l.color),bold:l.bold===true})):[]};
}
export function sendSheet(payload,es,onStatus){
 const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 const c=new BroadcastChannel(key(id)),url='/axo/?lang='+(es?'es':'en')+'#styles-sheet='+id;
 let sent=false;
 const end=()=>{clearTimeout(timer);c.close()};
 const timer=setTimeout(()=>{end();onStatus('timeout')},120000);
 c.onmessage=e=>{
  if(e.data==='ready'&&!sent){sent=true;c.postMessage(payload);onStatus('loading')}
  else if(sent&&(e.data==='done'||e.data==='error')){end();onStatus(e.data)}
 };
 try{window.open(url,'_blank','noopener');onStatus('waiting',url)}catch(e){end();throw e}
 return end;
}
export async function receiveSheet(id,open){
 const c=new BroadcastChannel(key(id));let timer;
 try{
  const p=await new Promise((resolve,reject)=>{
   timer=setTimeout(()=>reject(Error('Styles transfer expired')),20000);
   c.onmessage=e=>{if(e.data?.format==='blackline-styles-v1')resolve(e.data)};
   c.postMessage('ready')
  });
  const sheet=readPacket(p);
  await open(p.source,typeof p.layer==='string'?p.layer:null,sheet);
  c.postMessage('done')
 }catch(e){c.postMessage('error');throw e}
 finally{clearTimeout(timer);c.close()}
}
