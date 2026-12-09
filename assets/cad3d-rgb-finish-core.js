/* Inference for explicitly loaded PyTorch RGB checkpoints; no network, no CAD data.
   Tensors are signed int8 with per-layer scale; replicate padding matches train_rgb.py. */
(function(g){
'use strict';
const SHAPES=[[24,7,3,3],[24,24,3,3],[16,24,3,3],[3,16,1,1]];
function decode(pack){
 const shapes=pack?.format==='blackline-direct-rgb-v1'&&pack.cap===.85?[[8,7,3,3],[8,8,3,3],[3,8,1,1]]:pack?.format==='blackline-rgb-finish-v1'&&pack.cap===.18?SHAPES:null;
 if(!shapes||!Array.isArray(pack.layers)||pack.layers.length!==shapes.length)throw Error('Modelo RGB incompatible');
 return pack.layers.map((l,i)=>{
  const shape=shapes[i],n=shape.reduce((a,b)=>a*b,1);
  if(!Array.isArray(l.shape)||JSON.stringify(l.shape)!==JSON.stringify(shape)||!Number.isFinite(l.scale)||l.scale<=0||l.scale>1||!Array.isArray(l.bias)||l.bias.length!==shape[0]||l.bias.some(x=>!Number.isFinite(x)||Math.abs(x)>32)||typeof l.weights!=='string'||l.weights.length>n*2)throw Error('Tensor inválido');
  const bytes=atob(l.weights);if(bytes.length!==n)throw Error('Longitud de tensor inválida');
  const weights=new Float32Array(n);
  for(let j=0;j<n;j++){const q=bytes.charCodeAt(j);weights[j]=(q>127?q-256:q)*l.scale;}
  return {shape,weights,bias:Float32Array.from(l.bias)};
 });
}
function infer(pixels,w,h,style,pack){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>(pack?.format==='blackline-direct-rgb-v1'?384:192)||h>(pack?.format==='blackline-direct-rgb-v1'?384:192)||!Number.isInteger(style)||style<0||style>3||pixels.length!==w*h*4)throw Error('Imagen de prueba inválida');
 const layers=decode(pack),n=w*h,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 let a=new Float32Array(7*n);
 for(let i=0;i<n;i++){for(let c=0;c<3;c++)a[c*n+i]=pixels[4*i+c]/255;a[(3+style)*n+i]=1;}
 const xprev=new Int32Array(w),xnext=new Int32Array(w),yprev=new Int32Array(h),ynext=new Int32Array(h);
 for(let x=0;x<w;x++){xprev[x]=Math.max(0,x-1);xnext[x]=Math.min(w-1,x+1);}
 for(let y=0;y<h;y++){yprev[y]=Math.max(0,y-1)*w;ynext[y]=Math.min(h-1,y+1)*w;}
 for(let layer=0;layer<layers.length;layer++){
  const L=layers[layer],[oc,ic,k]=L.shape,weights=L.weights,b=new Float32Array(oc*n);
  for(let o=0;o<oc;o++){
   const oo=o*n;
   b.fill(L.bias[o],oo,oo+n);
   for(let c=0;c<ic;c++){
    const ii=c*n,ww=(o*ic+c)*k*k;
    if(k===1){const v=weights[ww];for(let j=0;j<n;j++)b[oo+j]+=a[ii+j]*v;continue;}
    const v0=weights[ww],v1=weights[ww+1],v2=weights[ww+2],v3=weights[ww+3],v4=weights[ww+4],v5=weights[ww+5],v6=weights[ww+6],v7=weights[ww+7],v8=weights[ww+8];
    for(let y=0;y<h;y++){const u=ii+yprev[y],m=ii+y*w,d=ii+ynext[y],bo=oo+y*w;
     for(let x=0;x<w;x++){const l=xprev[x],r=xnext[x];b[bo+x]+=a[u+l]*v0+a[u+x]*v1+a[u+r]*v2+a[m+l]*v3+a[m+x]*v4+a[m+r]*v5+a[d+l]*v6+a[d+x]*v7+a[d+r]*v8;}
    }
   }
   if(layer<layers.length-1)for(let j=oo;j<oo+n;j++)b[j]=Math.max(0,b[j]);
  }
  a=b;
 }
 const delta=new Float32Array(3*n);
 for(let c=0;c<3;c++)for(let j=0;j<n;j++){const v=pixels[j*4+c]/255;delta[c*n+j]=clamp(v+pack.cap*Math.tanh(a[c*n+j]),0,1)-v;}
 return delta;
}
function applyDelta(pixels,w,h,delta,sw,sh,cap=.18,guide=null){
 if(pixels.length!==w*h*4||delta.length!==3*sw*sh||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>4000000||sw<1||sh<1||sw>384||sh>384||![.18,.85].includes(cap))throw Error('Dimensiones inválidas');
 if(!Number.isInteger(sw)||!Number.isInteger(sh)||guide!==null&&guide.length!==sw*sh*4)throw Error('Guía RGB inválida');
 const out=new Uint8ClampedArray(pixels),n=sw*sh;
 // Cache horizontal sample coordinates once per column, not once per pixel.
 const xl=new Int32Array(w),xr=new Int32Array(w),xu=new Float64Array(w);
 for(let x=0;x<w;x++){const sx=Math.max(0,Math.min(sw-1,(x+.5)*sw/w-.5));xl[x]=Math.floor(sx);xr[x]=Math.min(sw-1,xl[x]+1);xu[x]=sx-xl[x];}
 // RGB-guided residual upsampling: suppress interpolation from differently
 // colored neighboring samples. No geometry, depth or edge buffer is used.
 const weights=new Float64Array(4),indices=new Int32Array(4);
 const colorWeight=(i,j)=>{
  const k=j*4,dr=pixels[i]-guide[k],dg=pixels[i+1]-guide[k+1],db=pixels[i+2]-guide[k+2];
  const q=(dr*dr+dg*dg+db*db)/(3*36*36);
  return 1/(1+q*q);
 };
 for(let y=0;y<h;y++){const sy=Math.max(0,Math.min(sh-1,(y+.5)*sh/h-.5)),a=Math.floor(sy),b=Math.min(sh-1,a+1),v=sy-a;
  for(let x=0;x<w;x++){const l=xl[x],r=xr[x],u=xu[x],i=(y*w+x)*4;
   indices[0]=a*sw+l;indices[1]=a*sw+r;indices[2]=b*sw+l;indices[3]=b*sw+r;
   weights[0]=(1-v)*(1-u);weights[1]=(1-v)*u;weights[2]=v*(1-u);weights[3]=v*u;
   let sum=1;
   if(guide){sum=0;for(let k=0;k<4;k++){weights[k]*=colorWeight(i,indices[k]);sum+=weights[k];}}
   for(let c=0;c<3;c++){const j=c*n;let d=0;for(let k=0;k<4;k++)d+=weights[k]*delta[j+indices[k]];d/=sum;out[i+c]=pixels[i+c]+255*Math.max(-cap,Math.min(cap,d));}
  }
 }
 return out;
}
const api={decode,infer,applyDelta};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else g.BlacklineRgbFinish=api;
})(typeof self!=='undefined'?self:globalThis);
