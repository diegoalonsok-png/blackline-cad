/* Blackline neural inference: independent, bounded, no network inside computation.
 * Weights exported from PyTorch; int8 storage, float inference. Experimental only. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BlacklineLocalAI=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const clip=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const product=a=>a.reduce((x,y)=>x*y,1);
const models={'arq-ranker-62':{'0.weight':[64,62],'0.bias':[64],'2.weight':[32,64],'2.bias':[32],'4.weight':[1,32],'4.bias':[1]},'sketch-cnn-11':{'net.0.weight':[12,11,3,3],'net.0.bias':[12],'net.2.weight':[12,12,3,3],'net.2.bias':[12],'net.4.weight':[1,12,1,1],'net.4.bias':[1]}};
function decode(pack,arch){
 if(!pack||pack.version!==1||pack.arch!==arch||!models[arch]||!pack.tensors)throw Error('Invalid model package');
 const tensors={};
 for(const [key,shape] of Object.entries(models[arch])){
  const t=pack.tensors[key],n=product(shape);
  if(!t||!Array.isArray(t.shape)||t.shape.join(',')!==shape.join(',')||!Number.isFinite(t.scale)||t.scale<=0||t.scale>10||typeof t.data!=='string'||t.data.length!==4*Math.ceil(n/3))throw Error('Invalid tensor: '+key);
  const raw=atob(t.data);if(raw.length!==n)throw Error('Incorrect tensor length');
  const a=new Float32Array(n);for(let i=0;i<n;i++){let v=raw.charCodeAt(i);a[i]=(v>127?v-256:v)*t.scale;}tensors[key]=a;
 }
 if(arch==='arq-ranker-62'){
  if(!Array.isArray(pack.mean)||!Array.isArray(pack.std)||pack.mean.length!==62||pack.std.length!==62||!pack.mean.every(Number.isFinite)||!pack.std.every(x=>Number.isFinite(x)&&x>=.0009))throw Error('Invalid normalisation');
  return {arch,tensors,mean:pack.mean.slice(),std:pack.std.slice()};
 }
 return {arch,tensors};
}
function dense(x,w,b,act){const y=new Float32Array(b.length);for(let o=0;o<b.length;o++){let s=b[o];for(let i=0;i<x.length;i++)s+=x[i]*w[o*x.length+i];y[o]=act?Math.max(0,s):s;}return y;}
function score(m,features){
 if(m?.arch!=='arq-ranker-62'||features.length!==62||!Array.from(features).every(Number.isFinite))throw Error('Invalid candidate features');
 const t=m.tensors,x=Float32Array.from(features,(v,i)=>(v-m.mean[i])/m.std[i]);
 return dense(dense(dense(x,t['0.weight'],t['0.bias'],true),t['2.weight'],t['2.bias'],true),t['4.weight'],t['4.bias'],false)[0];
}
function rank(m,candidates,validate){
 if(!Array.isArray(candidates)||candidates.length>512||typeof validate!=='function')throw Error('Invalid candidate batch');
 return candidates.map((c,index)=>({c,index})).filter(({c})=>validate(c)===true).map(({c,index})=>({index,candidate:c,score:score(m,c.features)})).filter(v=>Number.isFinite(v.score)).sort((a,b)=>b.score-a.score||a.index-b.index);
}
function conv(x,w,h,ci,co,k,weights,bias,relu){const n=w*h,y=new Float32Array(n*co),pad=(k-1)/2;for(let o=0;o<co;o++)for(let j=0;j<h;j++)for(let i=0;i<w;i++){let v=bias[o];for(let c=0;c<ci;c++)for(let ky=0;ky<k;ky++){const sy=j+ky-pad;if(sy<0||sy>=h)continue;for(let kx=0;kx<k;kx++){const sx=i+kx-pad;if(sx<0||sx>=w)continue;v+=x[c*n+sy*w+sx]*weights[((o*ci+c)*k+ky)*k+kx];}}y[o*n+j*w+i]=relu?Math.max(0,v):1/(1+Math.exp(-v));}return y;}
function tones(m,x,w,h){
 if(m?.arch!=='sketch-cnn-11'||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>64||h>64||x.length!==11*w*h||!Array.from(x).every(Number.isFinite))throw Error('Invalid bounded raster');
 const t=m.tensors,a=conv(x,w,h,11,12,3,t['net.0.weight'],t['net.0.bias'],true),b=conv(a,w,h,12,12,3,t['net.2.weight'],t['net.2.bias'],true);
 return conv(b,w,h,12,1,1,t['net.4.weight'],t['net.4.bias'],false);
}
function sketchInput(gb,style=0){
 if(!gb||!Number.isInteger(gb.w)||!Number.isInteger(gb.h)||gb.w<1||gb.h<1||gb.w*gb.h>8000000||gb.id?.length!==gb.w*gb.h||gb.light?.length!==gb.w*gb.h||!Number.isInteger(style)||style<0||style>3)throw Error('Invalid render buffer');
 const w=48,h=48,n=w*h,x=new Float32Array(n*11),ids=new Uint16Array(n),mask=new Uint8Array(n),edge=new Uint8Array(n);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const q=j*w+i,p=Math.min(gb.h-1,Math.floor((j+.5)*gb.h/h))*gb.w+Math.min(gb.w-1,Math.floor((i+.5)*gb.w/w));const id=gb.id[p],m=gb.materials?.[id];ids[q]=id;mask[q]=id?1:0;x[q]=id?gb.light[p]/255:1;x[n+q]=m?.rgb?clip((.2126*m.rgb[0]+.7152*m.rgb[1]+.0722*m.rgb[2])/255):1;x[2*n+q]=mask[q];x[4*n+q]=(i+2*j)%6===0?1:0;let z=Math.imul(q+1,0x9e3779b1);z^=z>>>16;x[5*n+q]=(z>>>0)/4294967295;x[6*n+q]=Math.sin((i+j)/8);x[(7+style)*n+q]=1;}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const q=j*w+i;if(mask[q]&&((i&&ids[q-1]!==ids[q])||(i+1<w&&ids[q+1]!==ids[q])||(j&&ids[q-w]!==ids[q])||(j+1<h&&ids[q+w]!==ids[q])))edge[q]=1;x[3*n+q]=edge[q];}
 return {w,h,x,mask,edge};
}
function sketch(m,gb,style){const s=sketchInput(gb,style),p=tones(m,s.x,s.w,s.h),pixels=new Uint8ClampedArray(p.length*4);for(let i=0;i<p.length;i++){const v=s.edge[i]?41:s.mask[i]?Math.round(255*clip(p[i])):255;pixels.set([v,v,v,255],i*4);}return {...s,pixels};}
// Use a conservative tonal adjustment only on interior pixels, never on the geometry, background or protected edges.
function blendSketch(m,gb,rgba,edgeMap,style,strength=.2){
 if(rgba.length!==gb.w*gb.h*4||edgeMap?.length!==gb.w*gb.h||!Number.isFinite(strength)||strength<0||strength>.25)throw Error('Invalid preview parameters');
 const s=sketch(m,gb,style),out=new Uint8ClampedArray(rgba);for(let y=0;y<gb.h;y++)for(let x=0;x<gb.w;x++){const i=y*gb.w+x,id=gb.id[i],mat=gb.materials?.[id];if(!id||edgeMap[i]||mat?.glass||mat?.cutout||mat?.ground)continue;const q=Math.min(47,Math.floor((y+.5)*48/gb.h))*48+Math.min(47,Math.floor((x+.5)*48/gb.w));if(!s.mask[q]||s.edge[q])continue;const p=i*4,l=(rgba[p]+rgba[p+1]+rgba[p+2])/3,delta=clip(s.pixels[q*4]-l,-30,30)*strength;for(let c=0;c<3;c++)out[p+c]=clip(rgba[p+c]+delta,0,255);}
 return out;
}
return Object.freeze({decode,score,rank,tones,sketchInput,sketch,blendSketch});
});
