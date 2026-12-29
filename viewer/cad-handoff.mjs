/* Local one-shot Viewer → existing CAD2D3D receiver. Same protocol as Convert, but no reusable sender record. */
const CHANNEL='blackline-convert-file-v1',MAX=100*1024*1024;
const validID=s=>typeof s==='string'&&/^[-a-z0-9]{20,80}$/i.test(s);
export function isNativeDwg(bytes){return bytes instanceof ArrayBuffer&&bytes.byteLength>=6&&bytes.byteLength<=MAX&&/^AC10\d{2}$/.test(new TextDecoder().decode(new Uint8Array(bytes,0,6)))}
export function createCadHandoff(bytes,name,{onDelivered=()=>{},onExpire=()=>{},timeout=120000}={}){
 if(!isNativeDwg(bytes)||!/^.+\.dwg$/i.test(name||''))throw Error('Invalid DWG file');
 if(typeof BroadcastChannel!=='function'||typeof globalThis.crypto?.randomUUID!=='function')throw Error('Local transfer is unavailable');
 const id=crypto.randomUUID(),ch=new BroadcastChannel(CHANNEL),safeName=name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,250).replace(/(?:\.dwg)?$/i,'.dwg');let payload=new Blob([bytes],{type:'application/acad'}),done=false,timer;
 const close=()=>{if(done)return;done=true;clearTimeout(timer);payload=null;ch.close()};
 timer=setTimeout(()=>{close();onExpire()},timeout);
 ch.onmessage=e=>{const m=e.data;if(done||m?.type!=='request'||m.id!==id||!validID(m.request))return;
  // A matching receiver consumes this specific immutable DWG once. The old drawing is never edited here.
  ch.postMessage({type:'file',id,request:m.request,name:safeName,blob:payload,dim:'2d'});close();onDelivered();
 };
 return {id,url:'/?convertFile='+encodeURIComponent(id),close};
}
