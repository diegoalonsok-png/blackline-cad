/* Blackline Axo · qué parte de las láminas es del plan Pro (24 dic 2026). Los primeros 90 días está todo abierto; después, los cortes automáticos y las planillas piden plan.
   La fecha es la misma que usa el CAD. Si el servidor no contesta no se bloquea a nadie. */
const KEY='cad2d-guest-first-use-v1',DAYS=90,DAY=864e5;
export const PAID=new Set(['long','cross','cross2','long2','data']);
export function trialEnd(store=globalThis.localStorage,now=Date.now()){let t=NaN;try{t=Number(store.getItem(KEY))}catch{}if(!Number.isFinite(t)||t<Date.UTC(2020,0,1)||t>now){t=now;try{store.setItem(KEY,String(t))}catch{}}return t+DAYS*DAY}
/** true: puede armar cortes y planillas automáticas. */
export async function autoSheets({store=globalThis.localStorage,now=Date.now(),host=globalThis.location?.hostname||'',ask=globalThis.fetch}={}){if(trialEnd(store,now)>now||!/(^|\.)blackline-cad\.org$/.test(host))return true;
 try{const r=await ask('https://api.blackline-cad.org/api/status',{credentials:'include',headers:{accept:'application/json'}});if(!r.ok)return true;const j=await r.json();return ['pro','studio'].includes(j.plan)||j.plan==='trial'&&Date.parse(j.trialEndsAt)>now}catch{return true}}
