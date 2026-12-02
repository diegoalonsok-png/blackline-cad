/* Image-only local beta inference. No image is uploaded. */
importScripts('cad3d-rgb-finish-core.js?v=1');
self.onmessage=function(e){
 try{
  const d=e.data;
  if(!(d.pixels instanceof ArrayBuffer)||d.pixels.byteLength!==d.width*d.height*4||!(d.small instanceof ArrayBuffer)||d.small.byteLength!==d.sw*d.sh*4||d.width*d.height>4000000)throw Error('Imagen inválida');
  const core=self.BlacklineRgbFinish;
  const delta=core.infer(new Uint8ClampedArray(d.small),d.sw,d.sh,d.style,d.model);
  const out=core.applyDelta(new Uint8ClampedArray(d.pixels),d.width,d.height,delta,d.sw,d.sh);
  self.postMessage({width:d.width,height:d.height,pixels:out.buffer},[out.buffer]);
 }catch(err){self.postMessage({error:err.message||String(err)});}
};
