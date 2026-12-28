// Single worker per tab. Ignore stale frames after switching drawings, rooms
// or exposure. A failed download still leaves the parametric AXO pieces.
let worker,token=0,timer;
export function cancelPhoto(){
 token++;clearTimeout(timer);
 if(worker){worker.terminate();worker=null}
}
export function makePhoto(scene,options,done,fail){
 const id=++token;
 clearTimeout(timer);
 const finish=({result,error,fallback})=>{
  if(id!==token)return;
  if(error)return fail(error);
  try{
   const {width,height,bytes,...stats}=result;
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   canvas.getContext('2d').putImageData(new ImageData(bytes,width,height),0,0);
   const url=canvas.toDataURL('image/png');
   done({W:240,H:240,fits:true,photo:true,solarCut:stats.litPixels>0,...stats,fallback,url,
    svg:'<svg xmlns="http://www.w3.org/2000/svg" width="240mm" height="240mm" viewBox="0 0 240 240" data-view="photo"><image width="240" height="240" href="'+url+'"/></svg>'});
  }catch(e){fail(e)}
 };
 const local=async()=>{
  try{
   const m=await import('./interior-photo.mjs?v=1');
   let fallback=false;
   if(options.enhanced)try{await m.loadInteriorBlocks(scene.extra)}catch{fallback=true}
   if(id===token)finish({result:m.interiorPhoto(scene,options),fallback});
  }catch(error){finish({error})}
 };
 timer=setTimeout(()=>{
  if(id!==token)return;
  try{
   worker??=new Worker(new URL('./photo-worker.mjs?v=1',import.meta.url),{type:'module'});
   worker.onmessage=({data})=>{if(data.id===id)finish(data)};
   worker.onerror=()=>{worker?.terminate();worker=null;if(id===token)local()};
   worker.postMessage({id,scene,options});
  }catch{local()}
 },65);
}
