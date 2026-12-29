/* Same-origin, explicit Mind <-> Convert floor-plan handoff. Browser Cache Storage only.
 * Token metadata binds every source/result to one originating chat; never clear the shared cache.
 * The original file is kept byte-for-byte until this session expires. No network request.
 */
export const VECTOR_CACHE='blackline-vector-pass-v1',TTL_MS=2*60*60*1000,MAX_BYTES=50*1048576;
const ROOT='/blackline/plan-transfer/',TOKEN=/^[0-9a-f]{32}$/,CHAT=/^[A-Za-z0-9_-]{1,80}$/,PARTS=['source','source-meta','result','result-meta'];
export const vectorToken=()=>crypto.randomUUID().replace(/-/g,'');
export const parseVectorHash=(hash,kind)=>{const m=/^(mind-source|mind-result)=([0-9a-f]{32})$/.exec(String(hash||'').replace(/^#/,''));return m&&m[1]===kind?m[2]:null};
export const vectorKey=(token,part)=>{if(!TOKEN.test(String(token||''))||!PARTS.includes(part))throw Error('invalid-token');return ROOT+token+'/'+part};
const validName=name=>typeof name==='string'&&name.length>0&&name.length<=255&&!/[\\/\u0000-\u001f]/.test(name);
export const supportedSource=file=>!!file&&file instanceof Blob&&validName(file.name)&&/\.(?:jpe?g|png|pdf)$/i.test(file.name)&&file.size>0&&file.size<=MAX_BYTES;
const validChat=chat=>typeof chat==='string'&&CHAT.test(chat);
const headers=(expires,type='application/octet-stream')=>({'Content-Type':type,'x-blackline-expires':String(expires)});
const record=(obj,expires)=>new Response(JSON.stringify(obj),{headers:headers(expires,'application/json')});
const validMeta=(m,token,now)=>m?.version===1&&m.token===token&&validChat(m.chatId)&&Number.isSafeInteger(m.createdAt)&&Number.isSafeInteger(m.expiresAt)&&m.createdAt<=now&&m.expiresAt===m.createdAt+TTL_MS&&now<m.expiresAt&&validName(m.name)&&Number.isInteger(m.size)&&m.size>0&&m.size<=MAX_BYTES;
const getMeta=async(cache,token,part)=>{const r=await cache.match(vectorKey(token,part));return r?await r.json():null};
export async function cleanupVectorCache(storage,now=Date.now()){
 const c=await storage.open(VECTOR_CACHE);let removed=0;
 for(const k of await c.keys()){
  const path=new URL(typeof k==='string'?k:k.url,'https://local.invalid').pathname;
  if(!/^\/blackline\/plan-transfer\/[0-9a-f]{32}\/(?:source|source-meta|result|result-meta)$/.test(path))continue;
  const r=await c.match(k),expires=Number(r?.headers.get('x-blackline-expires'));
  if(Number.isSafeInteger(expires)&&expires>0&&expires<=now){if(await c.delete(k))removed++}
 }
 return removed;
}
export async function putVectorSource(storage,file,chatId,{now=Date.now(),token=vectorToken()}={}){
 if(!supportedSource(file)||!validChat(chatId)||!TOKEN.test(token)||!Number.isSafeInteger(now))throw Error('invalid-source');
 await cleanupVectorCache(storage,now);const c=await storage.open(VECTOR_CACHE),expiresAt=now+TTL_MS,meta={version:1,token,chatId,name:file.name,size:file.size,type:file.type||'application/octet-stream',createdAt:now,expiresAt};
 if(await c.match(vectorKey(token,'source-meta')))throw Error('token-exists');
 try{await c.put(vectorKey(token,'source'),new Response(file,{headers:headers(expiresAt,meta.type)}));await c.put(vectorKey(token,'source-meta'),record(meta,expiresAt))}catch(e){await Promise.allSettled([c.delete(vectorKey(token,'source')),c.delete(vectorKey(token,'source-meta'))]);throw e}
 return meta;
}
export async function readVectorSource(storage,token,now=Date.now()){
 if(!TOKEN.test(String(token||'')))return null;const c=await storage.open(VECTOR_CACHE),meta=await getMeta(c,token,'source-meta');
 if(meta&&Number.isSafeInteger(meta.expiresAt)&&meta.expiresAt<=now){await cleanupVectorCache(storage,now);return null}if(!validMeta(meta,token,now)||!(/\.(?:jpe?g|png|pdf)$/i.test(meta.name)))return null;
 const r=await c.match(vectorKey(token,'source'));if(!r)return null;const file=new File([await r.blob()],meta.name,{type:meta.type||'application/octet-stream'});
 return supportedSource(file)&&file.size===meta.size?{meta,file}:null;
}
const KINDS=['dimension','known','door-estimate','wc-estimate'],finite=n=>typeof n==='number'&&Number.isFinite(n),count=n=>Number.isSafeInteger(n)&&n>=0;
const copyRef=r=>{if(!r||!KINDS.includes(r.kind)||!Array.isArray(r.points)||r.points.length!==2||r.points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(finite))||!finite(r.metres)||r.metres<=0||!finite(r.pixels)||r.pixels<2||!finite(r.metresPerPixel)||r.metresPerPixel<=0)return null;if(Math.abs(Math.hypot(r.points[1][0]-r.points[0][0],r.points[1][1]-r.points[0][1])-r.pixels)>1e-7||Math.abs(r.metres/r.pixels-r.metresPerPixel)>Math.abs(r.metresPerPixel)*1e-9)return null;return {kind:r.kind,points:r.points.map(p=>p.slice()),pixels:r.pixels,metres:r.metres,metresPerPixel:r.metresPerPixel,estimated:r.kind.endsWith('-estimate')}};
export function scaleRecord(c){
 const a=copyRef(c?.primary),b=c?.secondary?copyRef(c.secondary):null,use=c?.reference==='secondary'?b:a,other=use===a?b:a;
 if(c?.ok!==true||!a||c.secondary&&!b||!['primary','secondary'].includes(c.reference)||!use||!finite(c.k)||c.k<=0||Math.abs(c.k-use.metresPerPixel)>Math.abs(c.k)*1e-9||use.estimated!==c.estimated||c.estimated&&c.confirmedEstimate!==true||!count(c.rasterWidth)||c.rasterWidth<2||!count(c.rasterHeight)||c.rasterHeight<2||!(c.pdfPage===null||count(c.pdfPage)&&c.pdfPage>0))throw Error('invalid-scale');
 const discrepancy=other?Math.abs(other.metresPerPixel-c.k)/c.k:null;if(discrepancy!==null&&discrepancy>.05+1e-12)throw Error('invalid-scale');
 return {ok:true,k:c.k,reference:c.reference,primary:a,secondary:b,estimated:use.estimated,confirmedEstimate:!!use.estimated,discrepancy,tolerance:.05,rasterWidth:c.rasterWidth,rasterHeight:c.rasterHeight,pdfPage:c.pdfPage,unit:'metres',qualification:'Declared-reference calibration only; verify dimensions. Single uniform scale.'};
}
export function reviewRecord(loop,raster){
 if(!loop)return {mode:raster?'outline-trace':'vector-pdf',status:'not-run',semantic:'pending',passes:0,selected:null,reason:null,metrics:null};
 const selected=loop.choices?.find(c=>c.index===loop.selected);if(!selected||!count(selected.index)||selected.index<1||!Array.isArray(loop.passes))throw Error('invalid-review');
 const m=selected.metrics||{},passes=loop.passes.length,passed=m.gate===true&&passes>=3&&loop.reason!=='cancelled';
 const metrics={};for(const k of ['precision','recall','structuralRecall','wallPrecision','reviewFraction'])if(finite(m[k])&&m[k]>=0&&m[k]<=1)metrics[k]=m[k];
 for(const k of ['wallCount','doorCount','windowLines','reviewEntities','unsupportedWalls','unsupportedWindows','bridged','contacts','overlaps'])if(count(m[k]))metrics[k]=m[k];
 return {mode:'geometric-loop',status:passed?'geometry-gate-passed':'geometry-gate-not-passed',semantic:'pending',passes,selected:selected.index,reason:['gate','stable','time','memory','cancelled','limit'].includes(loop.reason)?loop.reason:'unknown',metrics};
}
const validReview=r=>r&&['geometric-loop','outline-trace','vector-pdf'].includes(r.mode)&&['not-run','geometry-gate-passed','geometry-gate-not-passed'].includes(r.status)&&r.semantic==='pending'&&count(r.passes)&&((r.mode==='geometric-loop'&&r.status!=='not-run'&&count(r.selected)&&r.selected>0&&(r.status!=='geometry-gate-passed'||r.passes>=3&&r.reason!=='cancelled'))||(r.mode!=='geometric-loop'&&r.status==='not-run'&&r.passes===0&&r.selected===null));
export async function putVectorResult(storage,sourceToken,text,calibration,review,{now=Date.now(),token=vectorToken()}={}){
 if(!TOKEN.test(String(token||''))||token===sourceToken)throw Error('invalid-token');
 if(typeof text!=='string'||!text.includes('SECTION')||!text.includes('ENTITIES'))throw Error('invalid-dxf');
 const c=await storage.open(VECTOR_CACHE),source=await getMeta(c,sourceToken,'source-meta');
 if(!validMeta(source,sourceToken,now)||!await c.match(vectorKey(sourceToken,'source')))throw Error('expired-source');
 const scale=scaleRecord(calibration);if(!validReview(review))throw Error('invalid-review');
 const blob=new Blob([text],{type:'application/dxf'});if(blob.size>MAX_BYTES)throw Error('invalid-dxf');
 const name=source.name.replace(/\.[^.]+$/,'')+(scale.pdfPage?'-p'+scale.pdfPage:'')+(scale.estimated?'-estimated':'-calibrated')+'.dxf';if(!validName(name))throw Error('invalid-name');
 const meta={version:1,token,sourceToken,chatId:source.chatId,sourceName:source.name,name,size:blob.size,createdAt:source.createdAt,expiresAt:source.expiresAt,scale,review};
 // Each explicit return has its own token; metadata becomes visible only after its DXF.
 if(await c.match(vectorKey(token,'result-meta')))throw Error('token-exists');
 try{await c.put(vectorKey(token,'result'),new Response(blob,{headers:headers(meta.expiresAt,'application/dxf')}));await c.put(vectorKey(token,'result-meta'),record(meta,meta.expiresAt))}catch(e){await Promise.allSettled([c.delete(vectorKey(token,'result')),c.delete(vectorKey(token,'result-meta'))]);throw e}
 return meta;
}
export async function readVectorResult(storage,token,now=Date.now()){
 if(!TOKEN.test(String(token||'')))return null;const c=await storage.open(VECTOR_CACHE),meta=await getMeta(c,token,'result-meta');
 if(meta&&Number.isSafeInteger(meta.expiresAt)&&meta.expiresAt<=now){await cleanupVectorCache(storage,now);return null}if(!validMeta(meta,token,now)||!TOKEN.test(String(meta.sourceToken||'')))return null;const source=await getMeta(c,meta.sourceToken,'source-meta');
 if(!validMeta(source,meta.sourceToken,now)||meta.chatId!==source.chatId||meta.createdAt!==source.createdAt||meta.sourceName!==source.name||! /\.dxf$/i.test(meta.name)||!validReview(meta.review))return null;
 const scale=scaleRecord(meta.scale),r=await c.match(vectorKey(token,'result'));if(!r)return null;const file=new File([await r.blob()],meta.name,{type:'application/dxf'});
 return file.size===meta.size?{meta:{...meta,scale},file}:null;
}
/** Never redirect a result to another available chat, even if the owner was deleted. */
export function resultChat(meta,chats){if(!validChat(meta?.chatId)||!Array.isArray(chats))return null;const hits=chats.filter(c=>c?.id===meta.chatId);return hits.length===1?hits[0]:null}
