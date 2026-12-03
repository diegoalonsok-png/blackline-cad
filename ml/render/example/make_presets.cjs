'use strict';
/* Preloaded examples for "Render IA por ejemplo": one original building painted by the
   Croquis Studio in each style (no third-party images). node make_presets.cjs <outdir> */
const fs=require('fs'),path=require('path');
const {createCanvas}=require('@napi-rs/canvas');
const studio=require(path.join(__dirname,'../../../cad3d-croquis-studio.js'));
const {scene}=require('./scenes.cjs');
const out=process.argv[2]||path.join(__dirname,'../../../assets/render-examples');
fs.mkdirSync(out,{recursive:true});
const PRESETS=[['acuarela','Acuarela'],['sucio','Acuarela sucia'],['estudio','Grafito de estudio'],['plumilla','Plumilla'],['aguada','Aguada de tinta'],
 ['lineaclara','Línea clara'],['grabado','Grabado'],['bicromia','Bicromía'],['riso','Risografía']];
const W=256,H=170,s=scene(+process.env.PRESET_SEED||1234,W,H),list=[];
for(const [id,label] of PRESETS){
 const c=createCanvas(W,H),ctx=c.getContext('2d');studio.render(ctx,s.gb,{style:id,seed:7});
 fs.writeFileSync(path.join(out,id+'.png'),c.toBuffer('image/png'));list.push({id,label,file:'assets/render-examples/'+id+'.png'});
}
fs.writeFileSync(path.join(out,'presets.json'),JSON.stringify(list,null,1)+'\n');
console.log(list.length+' presets → '+out);
