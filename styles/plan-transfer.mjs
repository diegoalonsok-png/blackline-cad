/* A single-use, same-origin pass. Keep the CAD source separate from its
   presentation so switching styles never reapplies a drawing effect. */
import {PASS_CACHE,passKey,receiveTransfer,requireDXF} from '../mind/local-handoff.mjs?v=1';
import {resolveStyle,paletteChanges} from './plan-catalogue.mjs?v=1';

const header='X-Blackline-Style',ttl=10*60*1000;
function metadata(target,{id,name,scale,custom}){
  if(!['styles','mind'].includes(target)||!resolveStyle(id))throw Error('style');
  const title=String(name||'').replace(/\.(?:dwg|dxf)$/i,'').replace(/[\x00-\x1f/\\]/g,' ').trim();
  return {target,id,name:[...title].slice(0,100).join('')||'CAD',
    scale:Number.isFinite(scale)&&scale>=1&&scale<=100000?scale:100,
    custom:paletteChanges(id,custom)};
}
export async function passPlan(target,params,readDXF,host=window){
  const meta=metadata(target,params);
  const token=crypto.randomUUID().replaceAll('-','').slice(0,24),key=passKey(token);
  // Reserve the tab in the click handler, even if a library plan still needs to load.
  const tab=host.open('about:blank','_blank');
  if(!tab)throw Error('popup');
  let cache;
  try{
    tab.opener=null;
    const text=requireDXF(await readDXF());
    cache=await host.caches.open(PASS_CACHE);
    const data=encodeURIComponent(JSON.stringify({...meta,version:1,expires:Date.now()+ttl}));
    await cache.put(key,new Response(text,{headers:{[header]:data}}));
    if(tab.closed)throw Error('popup');
    tab.location.replace('/'+target+'/?lang='+(params.es?'es':'en')+'#style-plan='+token);
    host.setTimeout(()=>cache.delete(key).catch(()=>{}),ttl);
  }catch(e){
    tab.close();
    if(cache)await cache.delete(key).catch(()=>{});
    throw e;
  }
}
export async function takePlan(hash,target,accept,storage=window.caches){
  const m=/^#?style-plan=([a-f0-9]{24})$/.exec(hash);
  if(!m)return {status:'invalid'};
  return receiveTransfer({kind:'plan',token:m[1]},{storage,attempts:1,accept:async r=>{
    const data=JSON.parse(decodeURIComponent(r.headers.get(header)||''));
    if(data.version!==1||data.target!==target||!Number.isFinite(data.expires)||data.expires<Date.now())return false;
    const meta=metadata(target,data);
    return accept({...meta,dxf:requireDXF(await r.text())});
  }});
}
