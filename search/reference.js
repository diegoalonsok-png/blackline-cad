// Read the user's file in a canvas. Never persist, upload or attach it to a URL.
(function(root){
"use strict";
async function inspect(file){
 if(!file||!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>15000000)throw Error("file");
 if(!root.BlacklineVisual||!root.BlacklineVisualData)throw Error("index");
 const bitmap=await createImageBitmap(file);
 try{
   const {size,describe}=root.BlacklineVisual;
   const scale=size/Math.max(bitmap.width,bitmap.height);
   const w=Math.max(1,Math.round(bitmap.width*scale)),h=Math.max(1,Math.round(bitmap.height*scale));
   const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext("2d",{willReadFrequently:true});
   ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);
   ctx.imageSmoothingQuality="high";ctx.drawImage(bitmap,0,0,w,h);
   const rgba=ctx.getImageData(0,0,w,h).data,gray=new Uint8ClampedArray(w*h);
   for(let i=0;i<gray.length;i++)gray[i]=.2126*rgba[i*4]+.7152*rgba[i*4+1]+.0722*rgba[i*4+2];
   const hash=describe(gray,w,h);
   if(!hash)throw Error("blank");
   return {hash,canvas};
 }finally{bitmap.close()}
}
function message(error,es){
 if(error?.message==="index")return es?"No se cargó el índice visual. Recargá la página.":"Visual index unavailable. Reload the page.";
 if(error?.message==="blank")return es?"Probá con una imagen con más contraste.":"Try a higher contrast drawing.";
 return es?"Elegí un archivo PNG, JPEG, WebP o GIF de hasta 15 MB.":"Choose a PNG, JPEG, WebP or GIF up to 15 MB.";
}
root.BlacklineReference={inspect,message};
})(window);
