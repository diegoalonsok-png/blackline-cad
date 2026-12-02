'use strict';
// Original procedural orthographic 3D scenes, CPU ray/box intersections.
// Exercise the actual Croquis Studio paint/prepare functions, not WebGL capture.
const studio=require('../../cad3d-croquis-studio.js');
const size=48, styles=['plumilla','estudio','acuarela','lineaclara'];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const add=(a,b,t)=>a.map((v,i)=>v+b[i]*t);
function hit(o,d,box){
 let lo=-Infinity,hi=Infinity,n=[0,0,0];
 for(let k=0;k<3;k++){
  if(Math.abs(d[k])<1e-9){if(o[k]<box.a[k]||o[k]>box.b[k])return null;continue;}
  let t=(box.a[k]-o[k])/d[k],u=(box.b[k]-o[k])/d[k],sign=-1;
  if(t>u){[t,u]=[u,t];sign=1;}
  if(t>lo){lo=t;n=[0,0,0];n[k]=sign;}
  hi=Math.min(hi,u);if(lo>hi)return null;
 }
 return lo>1e-5?{t:lo,n,id:box.id}:null;
}
function scene(family,view){
 const w=size,h=size,n=w*h,materials=[null,{rgb:[194,186,168]},{rgb:[156,149,137]},{rgb:[84,110,130],glass:true},{rgb:[207,202,187]},{rgb:[155,145,124],ground:true}];
 const box=(a,b,id)=>({a,b,id});
 const objects=[box([-2,-1.5,0],[2,1.5,2.35],1),box([-2.18,-1.7,2.35],[2.18,1.7,2.52],4)];
 for(const x of [-1.45,.60])objects.push(box([x,-1.53,.75],[x+.85,-1.49,1.85],3));
 if(family===1)objects.push(box([1.95,-.5,0],[3.15,1.5,1.9],2));
 if(family===2)objects.push(box([-.95,-2.25,2.12],[1.75,-1.45,2.3],4),box([1.50,-2.18,0],[1.7,-1.98,2.12],2));
 if(family===3)objects.push(box([-.9,-.65,2.52],[1.1,.9,3.65],2),box([-1.05,-.8,3.65],[1.25,1.05,3.8],4));
 const back=unit(view?[6,-8,5]:[-5,-8,4]),right=unit(cross([0,0,1],back)),up=cross(back,right),pos=add([.35,0,1.2],back,12),d=back.map(v=>-v);
 const sun=unit(view?[-.7,-.4,1]:[.65,-.55,1]);
 const gb={w,h,id:new Uint16Array(n),depth:new Float32Array(n),normal:new Int8Array(n*3),light:new Uint8Array(n),lightFree:new Uint8Array(n),materials,up:[0,0,1],segments:[],camera:{pos,right,up,back,ortho:true,halfW:4.6,halfH:4.6}};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,o=add(add(pos,right,((x+.5)/w*2-1)*4.6),up,(1-(y+.5)/h*2)*4.6);
  let nearest=null;
  for(const b of objects){const q=hit(o,d,b);if(q&&(!nearest||q.t<nearest.t))nearest=q;}
  const ground=-o[2]/d[2];if(ground>0&&(!nearest||ground<nearest.t)){const p=add(o,d,ground);if(Math.abs(p[0])<5.5&&Math.abs(p[1])<5.5)nearest={t:ground,n:[0,0,1],id:5};}
  if(!nearest)continue;
  const p=add(o,d,nearest.t),shadow=objects.some(b=>hit(add(p,nearest.n,.0002),sun,b));
  gb.id[i]=nearest.id;gb.depth[i]=nearest.t;for(let k=0;k<3;k++)gb.normal[i*3+k]=Math.round(nearest.n[k]*127);
  const light=.35+.65*Math.max(0,dot(nearest.n,sun));
  gb.lightFree[i]=Math.round(light*255);gb.light[i]=Math.round(light*(shadow?.56:1)*255);
 }
 return gb;
}
function fixtures(){
 const rows=[];
 for(let family=0;family<4;family++)for(let view=0;view<2;view++){
  const gb=scene(family,view),pre=studio.prepare(gb);
  for(let style=0;style<styles.length;style++){
   const rgba=studio.paint(gb,{style:styles[style],seed:7});
   const mask=Array.from(gb.id,v=>v?1:0),edge=Array.from(pre.kind,v=>v?1:0);
   const protectedMask=Array.from(gb.id,(v,i)=>!v||edge[i]||gb.materials[v].glass||gb.materials[v].ground?1:0);
   rows.push({family,view,style,light:Array.from(pre.light),lum:Array.from(gb.id,v=>v?dot(gb.materials[v].rgb,[.2126,.7152,.0722])/255:1),mask,edge,protected:protectedMask,
   base:Array.from(gb.id,(_,i)=>dot([rgba[i*4],rgba[i*4+1],rgba[i*4+2]],[.2126,.7152,.0722])/255)});
  }
 }
 return rows;
}
if(require.main===module)process.stdout.write(JSON.stringify({schema:'blackline-procedural-gbuffer-v1',size,styles,scenes:fixtures()}));
module.exports={scene,fixtures};
