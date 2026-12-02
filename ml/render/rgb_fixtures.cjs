'use strict';
// Export only RGB images from existing original procedural scenes.
// No CAD geometry, edge buffers or material IDs are passed to the CNN.
const {scene}=require('./gbuffer_scenes.cjs');
const studio=require('../../cad3d-croquis-studio.js');
const styles=['estudio','acuarela','plumilla','lineaclara'];
const rows=[];
for(let f=0;f<4;f++)for(let v=0;v<2;v++){
 const gb=scene(f,v);
 for(let s=0;s<styles.length;s++){
  const rgba=studio.paint(gb,{style:styles[s],seed:7});
  const rgb=Buffer.alloc(gb.w*gb.h*3);
  for(let i=0,j=0;i<rgba.length;i+=4){rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2];}
  rows.push({family:f,view:v,style:s,w:gb.w,h:gb.h,rgb:rgb.toString('base64')});
 }
}
process.stdout.write(JSON.stringify({schema:'rgb-only-croquis-v1',styles,rows}));
