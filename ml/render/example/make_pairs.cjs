'use strict';
/* Training data for the example-based render AI (no images are downloaded).
   For every sample:
   - input:   plain 3D camera image of a procedural building (what the CAD captures);
   - example: ANOTHER building painted by the Croquis Studio in a random style;
   - target:  the input building painted in exactly that same style.
   The network learns: (camera image, example) → new painting in the example's style.
   Usage: node make_pairs.cjs <out.bin> <count> <seed> [width] [height] */
const fs=require('fs'),path=require('path');
const {createCanvas}=require('@napi-rs/canvas');
const studio=require(path.join(__dirname,'../../../cad3d-croquis-studio.js'));
const {scene,rng}=require('./scenes.cjs');

const STYLES=['acuarela','sucio','estudio','plumilla','aguada','lineaclara','grabado','bicromia','riso'];
const hex=c=>'#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
function jitter(base,r,amt){const v=studio.DEFAULTS[base];return v;}
function styleOptions(r){
 const style=STYLES[Math.floor(r()*STYLES.length)],d=studio.DEFAULTS[style];
 const tone=(h,a)=>{const s=h.replace('#','');const c=[0,2,4].map(i=>parseInt(s.slice(i,i+2),16));return hex(c.map(v=>v+(r()-.5)*2*a));};
 return {style,seed:Math.floor(r()*1e6),ink:tone(d.ink,28),paper:tone(d.paper,14),accent:tone(d.accent,50),sky:tone(d.sky,30),
  color:Math.max(0,Math.min(100,d.color+(r()-.5)*40)),density:Math.max(0,Math.min(100,d.density+(r()-.5)*40)),
  shadow:Math.max(20,Math.min(100,d.shadow+(r()-.5)*30)),grain:Math.max(0,Math.min(100,d.grain+(r()-.5)*40)),
  lineWeight:.7+r()*.7,jitter:Math.max(0,d.line.jitter*(.5+r())),warp:d.warp!=null?Math.max(0,Math.min(100,d.warp+(r()-.5)*40)):undefined};
}
function paintScene(s,opts){
 const c=createCanvas(s.gb.w,s.gb.h),ctx=c.getContext('2d');
 studio.render(ctx,s.gb,opts);
 return ctx.getImageData(0,0,s.gb.w,s.gb.h).data;
}
/* camera augmentation: exposure, white balance, gamma, sensor noise, optional outlines like the viewport */
function augment(cam,gb,r){
 const n=gb.w*gb.h,out=new Uint8ClampedArray(n*3),ex=.85+r()*.35,g=.85+r()*.3,wb=[1+(r()-.5)*.12,1,1+(r()-.5)*.12],noise=r()*6,lines=r()<.35;
 for(let i=0;i<n;i++)for(let c=0;c<3;c++){
  let v=255*Math.pow(Math.max(0,cam[i*4+c]*ex*wb[c])/255,g)+(r()-.5)*noise;
  out[i*3+c]=v;
 }
 if(lines){const w=gb.w,h=gb.h,dark=40+r()*60;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(gb.id[i]!==gb.id[i+1]||gb.id[i]!==gb.id[i+w])for(let c=0;c<3;c++)out[i*3+c]=dark;}}
 return out;
}
function rgbOnly(rgba,n){const o=new Uint8ClampedArray(n*3);for(let i=0;i<n;i++){o[i*3]=rgba[i*4];o[i*3+1]=rgba[i*4+1];o[i*3+2]=rgba[i*4+2];}return o;}

function main(){
 const [out,countS,seedS,wS,hS]=process.argv.slice(2);
 const N=+countS||64,seed=+seedS||1,W=+wS||192,H=+hS||128,n=W*H,r=rng(seed*2654435761);
 const fd=fs.openSync(out,'w'),meta={format:'blackline-example-pairs-v1',count:N,width:W,height:H,layout:'per sample: input RGB, example RGB, target RGB (uint8 HWC)',styles:[]};
 const header=Buffer.alloc(4096);fs.writeSync(fd,header);
 for(let k=0;k<N;k++){
  const opts=styleOptions(r);meta.styles.push(opts.style);
  const a=scene(Math.floor(r()*1e9),W,H),b=scene(Math.floor(r()*1e9),W,H);
  const input=augment(a.camera,a.gb,r),target=rgbOnly(paintScene(a,opts),n);
  const example=rgbOnly(paintScene(b,Object.assign({},opts,{seed:opts.seed+17})),n);
  fs.writeSync(fd,Buffer.from(input.buffer));fs.writeSync(fd,Buffer.from(example.buffer));fs.writeSync(fd,Buffer.from(target.buffer));
 }
 const js=Buffer.from(JSON.stringify(meta));if(js.length>4096)meta.styles=[];
 fs.writeSync(fd,Buffer.from(JSON.stringify(meta).padEnd(4096,' ')),0,4096,0);fs.closeSync(fd);
 process.stdout.write(JSON.stringify({out,count:N,width:W,height:H})+'\n');
}
if(require.main===module)main();
module.exports={styleOptions,STYLES};
