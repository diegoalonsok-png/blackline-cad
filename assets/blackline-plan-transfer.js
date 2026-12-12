(function(root){const api=(function transferFactory(){
 const mime="application/x-blackline-plan+json";
 const native=/^(?:plan-\d{3}|T-[A-Z0-9-]{1,8}-\d{3}[a-z])$/;
 const dxf=/^\/assets\/(?:user-cad\/v1\/[a-z0-9_-]+-[0-9a-f]{12}|arq-room-cad\/v1\/[a-z0-9-]+|seleccion\/v1\/sel-[a-z0-9-]+|architecture-references\/[a-zA-Z0-9_/-]+)\.dxf$/;
 const excluded=new Set(["plan-901","plan-902","plan-904","plan-066"]);
 function validate(x){
  if(!x||x.v!==1||typeof x.id!=="string"||x.id.length>100||!/^[A-Za-z0-9_-]+$/.test(x.id)||typeof x.title!=="string"||x.title.length>180||excluded.has(x.id))return null;
  if(x.kind==="native"&&native.test(x.id))return {v:1,kind:"native",id:x.id,title:x.title};
  if(x.kind==="dxf"&&typeof x.path==="string"&&x.path.length<250&&dxf.test(x.path)&&!x.path.includes("..")&&!x.path.includes("//"))return {v:1,kind:"dxf",id:x.id,title:x.title,path:x.path};
  return null;
 }
 function fromCard(x){
  if(!x||x.block||x.g||x.drawing&&x.drawing!=="floor")return null;
  const title=String(x.name||x.id||"").slice(0,180),id=x.id;
  if(native.test(id)&&((x.kind==="native"&&x.files?.JSON==="/assets/arq-catalogue/v1/"+id+".json")||(/^T-/.test(id)&&x.files?.DXF==="/assets/arq-tipologias/v1/"+id+".dxf.gz")))return validate({v:1,kind:"native",id,title});
  return validate({v:1,kind:"dxf",id,title,path:x.files?.DXF});
 }
 function read(dt){try{const raw=dt.getData(mime);return raw&&raw.length<1200?validate(JSON.parse(raw)):null}catch{return null}}
 function has(dt){return Array.from(dt?.types||[]).includes(mime)}
 function write(dt,payload){const p=validate(payload);if(!p)return false;dt.setData(mime,JSON.stringify(p));dt.effectAllowed="copy";return true}
 return Object.freeze({mime,validate,fromCard,read,has,write});
})();if(typeof module==='object'&&module.exports)module.exports=api;else root.BlacklinePlanTransfer=api;})(globalThis);
