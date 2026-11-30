/* CAD2D3D: explicit activation, sequential dependencies, retry after failure.
 * This file is the only 3D startup dependency of the 2D workspace. */
(function(root){
'use strict';
const files=[
 ['cad3d-solid-ops.js?v=20261127-loft1','CAD3DSolidOps'],
 ['cad3d-entourage.js?v=20261125-entourage-v1','BlacklineEntourage'],
 ['cad3d-croquis-studio.js?v=20261125-studio-v1','BlacklineCroquisStudio'],
 ['cad3d-lab.js?v=20261130-bim-lazy1','BlacklineCAD3D'],
 ['cad3d-ai-croquis.js?v=20261125-art-retouch-v1',null]
];
function createLoader(load,ready,activate){
 let pending=null,index=0;
 async function prepare(){
  while(index<files.length){const [url,key]=files[index];if(!key||!ready(key))await load(url);if(key&&!ready(key))throw Error('Module did not initialize: '+key);index++;}
 }
 function open(){
  if(pending)return pending;
  pending=Promise.resolve().then(prepare).then(activate).finally(()=>{pending=null;});
  return pending;
 }
 return {open,get loaded(){return index===files.length}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createLoader,files};
if(!root?.document)return;
const doc=root.document;
function load(url){return new Promise((resolve,reject)=>{
 const script=doc.createElement('script');script.src=url;script.async=false;
 script.onload=()=>{script.onload=script.onerror=null;resolve();};
 script.onerror=()=>{script.remove();reject(Error('Could not load '+url.split('?')[0]));};
 doc.head.appendChild(script);
});}
const loader=createLoader(load,key=>!!root[key],()=>root.BlacklineCAD3D.open());
root.BlacklineCAD3DLoader=Object.freeze({open(){
 const btn=doc.getElementById('cad3dOpen');if(btn?.getAttribute('aria-busy')==='true')return;
 btn?.setAttribute('aria-busy','true');
 if(!loader.loaded)root.CAD2D_CORE?.toast('Cargando módulo 3D / Loading 3D…');
 return loader.open().catch(e=>{root.CAD2D_CORE?.toast('CAD3D: '+e.message+' · Retry / Reintentar');}).finally(()=>btn?.removeAttribute('aria-busy'));
}});
if(root.BlacklineCAD3DOpenRequested){delete root.BlacklineCAD3DOpenRequested;root.BlacklineCAD3DLoader.open();}
})(typeof window!=='undefined'?window:null);
