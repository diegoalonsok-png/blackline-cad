/* Dedicated opening worker, with an identical main-thread fallback. No
 * persistent cache; canceling a pending job also releases its allocations. */
export function createRecognizer(read,parse,{makeWorker=()=>new Worker(new URL('./opening-worker.mjs?v=3',import.meta.url),{type:'module'})}={}){
 let worker=null,active=null,serial=0;
 const dispose=()=>{worker?.terminate();worker=null};
 const cancel=()=>{if(!active)return;const r=active;active=null;clearTimeout(r.timer);dispose();r.reject(new DOMException('Plan change','AbortError'))};
 async function fallback(text,whole,phase){
  phase('parse');await new Promise(r=>setTimeout(r,20));
  const begin=performance.now(),parsed=parse(text,{explodeInserts:true,tagBlocks:true}),p=performance.now();
  phase('recognize');
  const t=performance.now(),scene=read(parsed,null,{fullDrawing:whole,rawDXF:text});
  return {parsed,scene,stats:{worker:false,hit:false,parseMs:p-begin,readMs:performance.now()-t}};
 }
 function recognize(text,whole,phase=()=>{}){
  cancel();
  try{if(!worker)worker=makeWorker()}catch{return fallback(text,whole,phase)}
  const id=++serial;
  return new Promise((resolve,reject)=>{
   const job={id,reject};active=job;job.timer=setTimeout(()=>{if(active!==job)return;active=null;dispose();reject(Error('styles-open-timeout'))},90000);
   const retry=()=>{if(active!==job)return;active=null;clearTimeout(job.timer);dispose();fallback(text,whole,phase).then(resolve,reject)};
   worker.onerror=retry;worker.onmessageerror=retry;
   worker.onmessage=({data:d})=>{
    if(active!==job||d?.id!==id)return;
    if(d.type==='phase'){phase(d.phase);return}
    if(d.type==='unavailable'){retry();return}
    active=null;clearTimeout(job.timer);
    if(d.type==='result')resolve({parsed:d.parsed,scene:d.scene,stats:d.stats});
    else reject(Error(d.message||'Cannot read plan'));
   };
   try{worker.postMessage({id,text,whole:!!whole})}catch{retry()}
  });
 }
 return {recognize,cancel};
}
