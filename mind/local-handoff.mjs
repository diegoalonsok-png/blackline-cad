/* Local handoff and drawing ownership. Never clear a shared cache or use another chat's plan. */
export const PASS_CACHE='blackline-paso';
export function parseTransfer(hash){
 const m=/^(plan|study|file)=(\w{6,24})$/.exec(String(hash||'').replace(/^#/,''));
 return m?{kind:m[1],token:m[2]}:null;
}
export function passKey(token){if(!/^\w{6,24}$/.test(String(token||'')))throw Error('token');return '/axo/paso/'+token}
/** Poll only the addressed token, because the sender may open this tab before storing it.
 * Delete just that token, and only after the caller has accepted its content. 
 * Expiry here is the bounded waiting window, not an invented age for legacy tokens.
 */
export async function receiveTransfer(transfer,{storage,accept,attempts=60,delay=()=>new Promise(r=>setTimeout(r,200))}={}){
 if(!transfer||!['plan','study','file'].includes(transfer.kind)||!/^\w{6,24}$/.test(String(transfer.token||''))||typeof accept!=='function')return {status:'invalid'};
 const key=passKey(transfer.token);let cache;
 try{cache=await storage.open(PASS_CACHE)}catch{return {status:'unavailable'}}
 const n=Math.max(1,Math.min(60,Math.floor(attempts)||1));
 for(let i=0;i<n;i++){
  let response;try{response=await cache.match(key)}catch{return {status:'unavailable'}}
  if(response){
   try{if(await accept(response,transfer.kind)!==true)return {status:'rejected'}}catch{return {status:'rejected'}}
   try{await cache.delete(key);return {status:'accepted'}}catch{return {status:'accepted',cleanup:false}}
  }
  if(i+1<n)await delay();
 }
 return {status:'expired'};
}
export const ownedPlan=(plan,owner)=>typeof owner==='string'&&owner.length&&plan?.id===owner?plan:null;
export const ownedDXF=(plan,owner)=>{const d=ownedPlan(plan,owner)?.dxf;return typeof d==='string'&&d.trim()?d:null};
export function requireDXF(d){if(typeof d!=='string'||!d.trim())throw Object.assign(Error('reattach'),{why:'reattach'});return d}
export const needsOwnedPlan=plans=>Array.isArray(plans)&&plans.some(p=>p?.code==='mine');
export const sameOwner=(owner,chat)=>typeof owner==='string'&&owner.length>0&&chat?.id===owner;
