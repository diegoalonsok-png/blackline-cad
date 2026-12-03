/* Blackline · Render IA por ejemplo — worker. Runs locally; no image leaves the computer.
   GPU (WebGL through TensorFlow.js) when available; otherwise the plain JS engine at a lower resolution. */
importScripts('vendor/tfjs/tf-core.min.js?v=4.22.0','vendor/tfjs/tf-backend-cpu.min.js?v=4.22.0','vendor/tfjs/tf-backend-webgl.min.js?v=4.22.0',
 'cad3d-example-core.js?v=1','render-ai/v1/cad3d-example-model.js');
var backend=null;
async function ready(){
 if(backend)return backend;
 try{if(typeof OffscreenCanvas!=='undefined'&&await self.tf.setBackend('webgl')){await self.tf.ready();backend='webgl';return backend;}}catch(e){}
 backend='js';return backend;
}
function resize(px,w,h,W,H){
 var out=new Uint8ClampedArray(W*H*4);
 for(var y=0;y<H;y++){var sy=Math.min(h-1,Math.floor((y+.5)*h/H));for(var x=0;x<W;x++){var sx=Math.min(w-1,Math.floor((x+.5)*w/W)),s=(sy*w+sx)*4,d=(y*W+x)*4;out[d]=px[s];out[d+1]=px[s+1];out[d+2]=px[s+2];out[d+3]=255;}}
 return out;
}
self.onmessage=async function(e){
 try{
  var d=e.data,core=self.BlacklineExampleRender,model=self.BlacklineExampleModel;
  if(!model)throw Error('Modelo de render IA no disponible');
  if(!(d.pixels instanceof ArrayBuffer)||d.pixels.byteLength!==d.width*d.height*4||d.width*d.height>1200000)throw Error('Imagen inválida');
  if(!(d.example instanceof ArrayBuffer)||d.example.byteLength!==d.ew*d.eh*4||d.ew*d.eh>70000)throw Error('Ejemplo inválido');
  var px=new Uint8ClampedArray(d.pixels),code=core.styleCode(model,new Uint8ClampedArray(d.example),d.ew,d.eh),b=await ready(),out;
  self.postMessage({progress:.05,backend:b});
  if(b==='webgl'){
   out=await core.paintTF(self.tf,model,px,d.width,d.height,code);
  }else{
   var f=Math.min(1,448/Math.max(d.width,d.height)),sw=Math.max(8,Math.round(d.width*f)),sh=Math.max(8,Math.round(d.height*f));
   var small=core.paint(model,f<1?resize(px,d.width,d.height,sw,sh):px,sw,sh,code,function(p){self.postMessage({progress:p});});
   out=f<1?resize(small,sw,sh,d.width,d.height):small;
  }
  self.postMessage({width:d.width,height:d.height,pixels:out.buffer,backend:b},[out.buffer]);
 }catch(err){self.postMessage({error:err.message||String(err)});}
};
