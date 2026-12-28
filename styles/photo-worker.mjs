import {loadInteriorBlocks,interiorPhoto} from './interior-photo.mjs?v=1';
let latest;
self.onmessage=async({data:{id,scene,options}})=>{
 latest=id;
 try{
  let fallback=false;
  if(options.enhanced)try{await loadInteriorBlocks(scene.extra)}catch{fallback=true}
  if(id!==latest)return;
  const result=interiorPhoto(scene,options);
  self.postMessage({id,result,fallback},[result.bytes.buffer]);
 }catch(error){self.postMessage({id,error:String(error)})}
};
